-- =============================================================================
--  y-Paper · initial schema
--  users, papers, ink, mark runs, the quota ledger and the audit trail.
--  Run it against the UNPOOLED url:
--    psql "$DATABASE_URL_UNPOOLED" -f db/migrations/0001_init.sql
-- =============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- gen_ulid --
-- A ULID-shaped id: 10 characters of timestamp, 16 of randomness, Crockford
-- base32. Generated in the database so a claim never has to trust the client.
create or replace function gen_ulid() returns text
language plpgsql volatile as $$
declare
  ts_ms   bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
  ts_part bigint := ts_ms;
  rnd_a   bigint := floor(random() * 281474976710656)::bigint; -- 48 bits
  rnd_b   bigint := floor(random() * 4294967296)::bigint;       -- 32 bits
  alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  s text := '';
  i int;
begin
  for i in 1..10 loop
    s := s || substr(alphabet, ((ts_part % 32) + 1)::int, 1);
    ts_part := ts_part / 32;
  end loop;
  for i in 1..10 loop
    s := s || substr(alphabet, ((rnd_a % 32) + 1)::int, 1);
    rnd_a := rnd_a / 32;
  end loop;
  for i in 1..6 loop
    s := s || substr(alphabet, ((rnd_b % 32) + 1)::int, 1);
    rnd_b := rnd_b / 32;
  end loop;
  return s;
end $$;

-- ------------------------------------------------------------------- users --
-- The Auth.js adapter tables, plus one column of ours.
create table if not exists users (
  id             text primary key,
  name           text,
  email          text unique,
  email_verified timestamptz,
  image          text,
  quota_override text not null default 'default'
                 check (quota_override in ('default','unlimited','blocked'))
);

create table if not exists accounts (
  user_id            text not null references users(id) on delete cascade,
  type               text not null,
  provider           text not null,
  provider_account_id text not null,
  refresh_token      text,
  access_token       text,
  expires_at         bigint,
  token_type         text,
  scope              text,
  id_token           text,
  session_state      text,
  primary key (provider, provider_account_id)
);

create table if not exists sessions (
  session_token text primary key,
  user_id       text not null references users(id) on delete cascade,
  expires       timestamptz not null
);

create table if not exists verification_tokens (
  identifier text,
  token      text primary key,
  expires    timestamptz not null
);

create table if not exists admin_actions (
  id     bigserial primary key,
  actor  text not null,
  action text not null,
  target text not null,
  detail text,
  at     timestamptz not null default now()
);

-- ------------------------------------------------------------------ papers --
create table if not exists papers (
  id                  text primary key,
  user_id             text not null references users(id) on delete cascade,
  code                text not null,
  year                int  not null,
  session             text not null,
  component           text not null,
  question_blob       text,
  mark_scheme_blob    text,
  mark_scheme_text    text,
  mark_scheme_version int  not null default 0,
  created_at          timestamptz not null default now(),
  unique (user_id, code, year, session, component)
);

-- --------------------------------------------------------------------- ink --
-- The op log. Storing ops rather than a picture keeps undo, replay and the
-- idempotency key honest.
create table if not exists ink_ops (
  id         text primary key,
  paper_id   text not null references papers(id) on delete cascade,
  user_id    text not null references users(id) on delete cascade,
  page_no    int  not null,
  version    int  not null,
  ops        jsonb not null,
  created_at timestamptz not null default now(),
  unique (paper_id, page_no, version)
);

create index if not exists ink_ops_paper_page_idx on ink_ops (paper_id, page_no, version desc);

-- --------------------------------------------------------------- mark runs --
create table if not exists mark_runs (
  id             text primary key,
  paper_id       text not null references papers(id) on delete cascade,
  user_id        text not null references users(id) on delete cascade,
  page_no        int  not null,
  status         text not null default 'done' check (status in ('done','failed')),
  spec           jsonb not null,
  total_awarded  numeric,
  total_max      numeric,
  export_blob    text,
  qa             jsonb,
  created_at     timestamptz not null default now()
);

create index if not exists mark_runs_paper_page_idx on mark_runs (paper_id, page_no, created_at desc);

-- ----------------------------------------------------------- the quota ledger --
-- Five corrected pages per user per rolling 24 hours. The server counts them.
-- Nothing in the browser can change the count.
create table if not exists page_marks (
  id             text primary key,
  user_id        text not null references users(id) on delete cascade,
  idem_key       text not null,
  paper_id       text not null,
  page_no        int  not null check (page_no between 1 and 200),
  ink_version    int  not null,
  status         text not null default 'reserved'
                 check (status in ('reserved','committed','released')),
  run_id         text references mark_runs(id),
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null default now() + interval '10 minutes',
  committed_at   timestamptz,
  released_at    timestamptz,
  release_reason text,
  unique (user_id, idem_key)
);

create index if not exists page_marks_quota_idx
  on page_marks (user_id, created_at desc)
  where status <> 'released';

create index if not exists page_marks_expiry_idx
  on page_marks (user_id, expires_at)
  where status = 'reserved';

-- ---------------------------------------------------------------- the claim --
-- One advisory lock per user serialises every claim for that user, so ten
-- parallel requests from ten tabs still produce five pages and five 429s.
create or replace function claim_page_mark(
  p_user   text,
  p_idem   text,
  p_paper  text,
  p_page   int,
  p_ink    int,
  p_limit  int
) returns table (claim_id text, claim_status text, already_claimed boolean)
language plpgsql as $$
declare
  v_id       text;
  v_used     int;
  v_row      page_marks;
  v_override text;
begin
  -- 1. serialise this user's claims
  perform pg_advisory_xact_lock(hashtextextended(p_user, 0));

  -- 2. same ink, same page, same mark scheme: hand back the existing claim
  select * into v_row from page_marks
   where user_id = p_user and idem_key = p_idem;
  if found then
    return query select v_row.id, v_row.status, true;
    return;
  end if;

  -- 3. refund abandoned claims before counting
  update page_marks
     set status = 'released', released_at = now(), release_reason = 'expired'
   where user_id = p_user and status = 'reserved' and expires_at <= now();

  -- 4. the owner's override is a database column, never an API or a header
  select coalesce(quota_override, 'default') into v_override from users where id = p_user;
  if v_override = 'blocked' then
    return query select null::text, 'quota_exceeded'::text, false;
    return;
  end if;

  -- 5. count the rolling 24 hour window
  if v_override <> 'unlimited' then
    select count(*) into v_used
      from page_marks
     where user_id = p_user
       and status <> 'released'
       and created_at > now() - interval '24 hours';

    if v_used >= p_limit then
      return query select null::text, 'quota_exceeded'::text, false;
      return;
    end if;
  end if;

  -- 6. claim
  insert into page_marks (id, user_id, idem_key, paper_id, page_no, ink_version)
  values (gen_ulid(), p_user, p_idem, p_paper, p_page, p_ink)
  returning id into v_id;

  return query select v_id, 'reserved'::text, false;
end $$;
