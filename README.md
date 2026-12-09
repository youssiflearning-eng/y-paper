# y-Paper

Mark a paper, page by page.

Three screens, and nothing else:

| Route | What it is |
|---|---|
| `/` | The hero: the wordmark, one line, a live demonstration of a page being solved and then corrected, **Continue with Google** |
| `/papers` | The picker: subject → year → session → paper |
| `/p/[code]/[year]/[session]/[component]` | The workspace: the paper, the ink, **Mark this page**, the quota chip |
| `/settings` | One item: delete my account and my papers |
| `/api/*` | `auth`, `quota`, `mark`, `ink`, `paper-file` |

No dashboard, no progress page, no pricing, no streaks, no notebook, no search.
The product gets smaller on purpose: **the product gets smaller, so the performance budgets get
easier and the acceptance list gets shorter.**

The only name a student ever sees for the AI is **Y-Paper AI** (`lib/brand.ts`). No model name, no
provider, no version — in the copy, the errors, the metadata or the marked PDF.

---

## 1. Run it locally

```bash
npm install
cp .env.example .env.local     # fill it in with the values from section 3
npm run dev                    # http://localhost:3000
```

The database:

```bash
createdb ypaper                 # or point DATABASE_URL at Neon (section 3.3)
psql "$DATABASE_URL" -f db/migrations/0001_init.sql
```

The migration creates the users table, the papers, the ink op log, the mark runs, **the quota
ledger** (`page_marks`) and the `claim_page_mark()` function that enforces the five-pages-a-day
limit inside one transaction under an advisory lock.

---

## 2. What is where

```
app/
  page.tsx                              the hero
  papers/page.tsx                       the picker
  p/[code]/[year]/[session]/[component] the workspace
  settings/page.tsx                     one destructive action
  api/auth/[...nextauth]/route.ts       Google sign-in
  api/quota/route.ts                    the chip's state
  api/papers/[id]/pages/[page]/ink      the op log
  api/papers/[id]/pages/[page]/mark     mark one page
  api/paper-file/route.ts               upload and stream the student's own files
lib/
  brand.ts                              AI_NAME lives here and nowhere else
  ai/                                   the marking adapters (server-side only)
  marking/schema.ts                     the spec shape + the validator
  quota.ts                              the ledger: claim, commit, release
  db.ts, papers.ts, blob.ts, worker.ts  the server's side of things
components/
  hero/HeroDemo.tsx                     the demonstration (the product's own components)
  mark/Overlay.tsx                      ONE renderer for a marked page (hero + workspace)
  workspace/                            the viewer, the ink, the marking
worker/                                 the Python annotator (FastAPI + PyMuPDF)
db/migrations/0001_init.sql             the schema
scripts/make-sample.mjs                 builds the hero's sample page + its fixture
```

There is **not one public environment variable in this repository**: nothing configuration-shaped
reaches the browser.

---

## 3. Adding the AI — the whole thing, step by step

The product has **one** AI job: mark one page of a student's paper against its mark scheme, and
return where the highlighter goes, what the handwritten score says, and what the feedback card
says. Everything else in this document is plumbing.

### 3.1 The marking key

1. Open **aistudio.google.com** and sign in with the Google account that will own this project.
2. Left sidebar → **Get API key** → **Create API key**.
3. If it asks for a project, choose **Create new project** and name it `y-paper-marking`.
4. Copy the key. It starts with `AIza` and is about 39 characters. **There is no trailing newline.**

**Restrict it** so a leaked key cannot call anything else:

- `console.cloud.google.com` → the same project → **APIs & Services** → **Credentials** → the key →
  **API restrictions** → **Restrict key** → tick **Generative Language API** → Save.

**Cap it**: **Billing** → **Budgets & alerts** → **Create budget** → scope it to the project →
amount `$1` → alerts at 50 %, 90 %, 100 %.

### 3.2 Where the key is used

`lib/ai/providers/gemini.ts` is the only file that talks to the model. It reads
`process.env.GEMINI_API_KEY` on the server, sends the page image and the prompt, and returns JSON.
The browser never sees the key: the only request a student can watch is to `/api/mark`.

The model name is one constant in the same file:

```python
# lib/ai/providers/gemini.ts
export const MARKING_MODEL = 'gemini-2.5-flash';
```

Change it there and nowhere else.

### 3.3 The other nine variables

| # | Name | What it is for | Type | Environments |
|---|---|---|---|---|
| 1 | `GEMINI_API_KEY` | the marking model | **Secret** | Production, Preview |
| 2 | `GOOGLE_CLIENT_ID` | Google sign-in | Config | Production, Preview |
| 3 | `GOOGLE_CLIENT_SECRET` | Google sign-in | **Secret** | Production, Preview |
| 4 | `AUTH_SECRET` | signs the session cookie | **Secret** | Production, Preview |
| 5 | `AUTH_URL` | the public origin the callbacks are built from | Config | Production |
| 6 | `DATABASE_URL` | Postgres: users, papers, ink, mark runs, the quota ledger | **Secret** | Production, Preview |
| 7 | `WORKER_URL` | where the Python annotator lives (no trailing slash) | Config | Production, Preview |
| 8 | `WORKER_TOKEN` | the shared secret between the app and the worker | **Secret** | Production, Preview |
| 9 | `MARKING_PROVIDER` | which adapter to use: `gemini` | Config | Production, Preview |
| 10 | `QUOTA_LIMIT` | pages per user per rolling 24 hours: `5` | Config | Production, Preview |

**Google sign-in** — `console.cloud.google.com` → the `y-paper-marking` project → **Google Auth
Platform** → **Clients** → **Create client** → application type **Web application** (a desktop
client has no secret and you need one) → add the origins `https://<your-domain>` and
`http://localhost:3000`, and the redirect URIs `https://<your-domain>/api/auth/callback/google`
and `http://localhost:3000/api/auth/callback/google`. Copy the secret (`GOCSPX-…`) — it is shown
once. Then **publish** the app: while it says *Testing*, everybody but your test users sees
"Access blocked".

**`AUTH_SECRET`** — generate it once and never regenerate it per deploy, or every deploy signs
everyone out:

```bash
openssl rand -base64 32
```

**`DATABASE_URL`** — Vercel → **Storage** → **Marketplace** → **Neon** → Install, then read the
injected values. The app reads `DATABASE_URL` (the **pooled** one). Run the migration against the
**unpooled** one:

```bash
psql "$DATABASE_URL_UNPOOLED" -f db/migrations/0001_init.sql
```

**File storage** — Vercel → **Storage** → **Blob** → create a store with **access: private**. A
public store serves any file to anyone with the URL, which is exactly what an exam paper must
never do. Every read goes through `/api/paper-file`, which checks ownership first.

**The worker** — see section 4.

### 3.4 Put them in Vercel

Dashboard: Project → **Settings** → **Environment Variables** → add each one → tick **Production**
and **Preview** → set the type → Save. Then **Deployments** → the newest → **Redeploy**, because a
variable added now does not apply to a deployment that already exists.

CLI (the `-` in `printf` is deliberate: `echo` adds a newline and a newline at the end of a key
produces a 400 that reads like a permissions error):

```bash
printf '%s' 'AIza...'                        | vercel env add GEMINI_API_KEY        --environment production,preview --sensitive --yes
printf '%s' '1234...apps.googleusercontent.com' | vercel env add GOOGLE_CLIENT_ID    --environment production,preview --type config --yes
printf '%s' 'GOCSPX-...'                     | vercel env add GOOGLE_CLIENT_SECRET --environment production,preview --sensitive --yes
printf '%s' "$(openssl rand -base64 32)"     | vercel env add AUTH_SECRET          --environment production,preview --sensitive --yes
printf '%s' 'https://y-paper.vercel.app'     | vercel env add AUTH_URL             --environment production --type config --yes
printf '%s' 'https://y-paper-marker.fly.dev' | vercel env add WORKER_URL           --environment production,preview --type config --yes
printf '%s' "$(openssl rand -hex 32)"        | vercel env add WORKER_TOKEN         --environment production,preview --sensitive --yes
printf '%s' 'gemini'                         | vercel env add MARKING_PROVIDER     --environment production,preview --type config --yes
printf '%s' '5'                              | vercel env add QUOTA_LIMIT          --environment production,preview --type config --yes
vercel env ls
```

`DATABASE_URL` is the one line you do not type: the Neon integration injects it.

### 3.5 The first-run checklist

1. The Google Cloud project `y-paper-marking` exists, with billing attached or the free tier active.
2. The marking key exists, is restricted to one API, and has a `$1` budget alert.
3. One `curl` to the model with that key returns 200.
4. The OAuth client is type **Web application**, with both origins and both redirect URIs listed exactly.
5. The OAuth app is **published**, not left in Testing.
6. `AUTH_SECRET` is generated once and stored, never regenerated per deploy.
7. Neon is connected, `DATABASE_URL` is present in Production and Preview, and the migration has run.
8. The Blob store is **private**, and an uploaded file is not readable without a signed URL.
9. The worker answers `GET /health` with 200 and a version string.
10. `WORKER_TOKEN` is identical in the Fly secrets and in Vercel, with no whitespace on either side.
11. All ten variables are present in **both** Production and Preview.
12. A redeploy has happened since the last variable was added, and the deployed build marks one page end to end.

---

## 4. The annotator worker (Fly.io)

The worker draws the marked PDF: the highlighter with Multiply blending, the big handwritten
`a/m` beside the printed marks box, the feedback cards with the model answer in a green box, and
the total box at the top of page 1. It holds **one** secret and never sees a database credential
or a model key.

```bash
cd worker
fly auth login
fly deploy
fly secrets set WORKER_TOKEN=$(openssl rand -hex 32) -a y-paper-marker
```

Put the **same** `WORKER_TOKEN` in Vercel (section 3.4). `WORKER_URL` is
`https://y-paper-marker.fly.dev` with **no trailing slash**: a trailing slash turns every request
into `//render` and the worker answers 404 while being perfectly healthy.

Locally:

```bash
python3 -m venv .venv && .venv/bin/pip install -r worker/requirements.txt
cd worker && WORKER_TOKEN=dev-token ../.venv/bin/uvicorn app:app --port 8080
```

The handwritten font (Gochi Hand) is committed at `worker/fonts/GochiHand-Regular.ttf`. If it is
missing the worker falls back to Helvetica, and **a marked paper in Helvetica is not acceptable**.

---

## 5. The five-pages-a-day limit

**Five corrected pages per user per rolling 24 hours. The server counts them. Nothing in the
browser can change the count.**

- The count is derived from the `page_marks` ledger on every read. There is no counter column and
  no cron job.
- The claim happens in `claim_page_mark()`, inside a transaction, under
  `pg_advisory_xact_lock(hashtextextended(user_id))`. Ten parallel requests from ten tabs produce
  five pages and five `429`s.
- `unique (user_id, idem_key)` makes a double tap, a retry and two tabs on the same ink cost one page.
- Every failure **releases** the claim: a page that produced no marking never costs a page.
- A claim that was never committed expires after ten minutes and is refunded by the next claim.
- The owner's override is a database column (`users.quota_override`), never an API, a header, a
  cookie or an environment variable:

```sql
update users set quota_override = 'unlimited' where id = '<user-id>';
insert into admin_actions (actor, action, target, detail)
values ('owner', 'quota_override', '<user-id>', 'unlimited');
```

---

## 6. The greps that must stay at zero

```bash
# 1. every user-facing surface
#    (the only file in public/ is the vendored pdf.js worker, a build artifact:
#     it is copied in by scripts/copy-pdf-worker.mjs and is not committed.
#     Its two hits are the words "vertex" (a path vertex) and "llama" (inside
#     another word) — not provider names.)
grep -rniE --exclude=pdf.worker.min.mjs \
  'gemini|google ai|aistudio|ai studio|generative language|vertex|openrouter|groq|z\.ai|glm-|cerebras|anthropic|claude|openai|gpt-|llama|mistral|hydrogen' \
  app components messages locales public 2>/dev/null

# 2. metadata and titles
grep -rniE 'gemini|google ai|hydrogen|openrouter|anthropic|openai' \
  app --include='layout.tsx' --include='manifest.json' --include='*.json' 2>/dev/null

# 3. the built client bundle: the provider never ships to a browser
grep -rl -iE 'gemini|hydrogen|openrouter|anthropic' .next/static 2>/dev/null

# 4. the one place the name is defined
grep -rn 'Y-Paper AI' lib/brand.ts

# 5. no configuration-shaped variable reaches the browser
grep -rniE 'public[_-]?(env|variable|prefix)' . --include='*.ts' --include='*.tsx' --include='*.mjs' \
  2>/dev/null | grep -v node_modules | grep -v '^./tests/' 

# 6. the removed features did not come back
grep -rniE 'dashboard|streak|mistake log|planner|spaced|notebook|bookmark|pricing|testimonial|how it works|command palette|notification' \
  app components lib 2>/dev/null
```

`GEMINI_API_KEY` and `MARKING_PROVIDER` are read on the server and never rendered.

---

## 7. What this build does not have

Because the scope is three screens and one hero, these are deliberately absent, and each one was
considered and dropped with the feature it served:

| Not created | Would have been for |
|---|---|
| `CRON_SECRET` | a nightly quota reset — the window rolls by itself |
| an email provider | digests, reminders, weekly reports — there is nothing to send |
| analytics | funnels — there is one button and one flow |
| `SENTRY_DSN` | error tracking — it would need a scrubber before it could be trusted with a page image |
| Redis | rate limiting, streaks — the quota is a Postgres transaction |
| a second model key | the fallback provider — the adapter exists; the key is created the day it is switched on |
| Stripe | a paid tier — the five-page limit is a cost control, not a product tier |
| a dedicated OCR key | scanned papers — the worker has its own OCR |
| Google Drive / Calendar scopes | importing papers — neither feature exists |

And one warning: do not add a session-replay or analytics script to the workspace route. A replay
of a student's paper is a picture of an exam paper with his handwriting on it.
