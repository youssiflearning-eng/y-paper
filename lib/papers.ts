import { one, query } from './db';

/**
 * Everything the server owns: the papers a student has brought, the ink he has
 * written on them, the marking runs, and the quota ledger.
 */
export interface PaperRow {
  id: string;
  user_id: string;
  code: string;
  year: number;
  session: string;
  component: string;
  question_blob: string | null;
  mark_scheme_blob: string | null;
  mark_scheme_text: string | null;
  mark_scheme_version: number;
  created_at: string;
}

export interface InkOp {
  kind: 'stroke' | 'erase';
  page: number;
  points: [number, number][];
  color?: string;
  width?: number;
  tool?: string;
}

export interface InkOpRow {
  id: string;
  page_no: number;
  version: number;
  ops: InkOp[];
}

export interface MarkRunRow {
  id: string;
  paper_id: string;
  page_no: number;
  status: string;
  spec: unknown;
  total_awarded: string | null;
  total_max: string | null;
  export_blob: string | null;
  qa: unknown;
  created_at: string;
}

export async function findPaper(
  userId: string,
  ref: { code: string; year: number; session: string; component: string },
): Promise<PaperRow | null> {
  return one<PaperRow>(
    `select * from papers
      where user_id = $1 and code = $2 and year = $3 and session = $4 and component = $5`,
    [userId, ref.code, ref.year, ref.session, ref.component],
  );
}

export async function getPaper(userId: string, paperId: string): Promise<PaperRow | null> {
  return one<PaperRow>(`select * from papers where id = $1 and user_id = $2`, [paperId, userId]);
}

export async function listPapers(userId: string): Promise<PaperRow[]> {
  return query<PaperRow>(`select * from papers where user_id = $1 order by created_at desc`, [userId]);
}

export async function createPaper(input: {
  userId: string;
  code: string;
  year: number;
  session: string;
  component: string;
  questionBlob: string | null;
  markSchemeBlob: string | null;
  markSchemeText: string | null;
}): Promise<PaperRow> {
  const id = `p_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
  // Ten columns, nine placeholders: mark_scheme_version is written literally.
  // A new paper starts at version 1; re-uploading a mark scheme for the same
  // paper bumps the version, which is what invalidates the old marking.
  const rows = await query<PaperRow>(
    `insert into papers (id, user_id, code, year, session, component,
                         question_blob, mark_scheme_blob, mark_scheme_text, mark_scheme_version)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, 1)
     on conflict (user_id, code, year, session, component)
       do update set question_blob = excluded.question_blob,
                     mark_scheme_blob = excluded.mark_scheme_blob,
                     mark_scheme_text = excluded.mark_scheme_text,
                     mark_scheme_version = papers.mark_scheme_version + 1
     returning *`,
    [
      id,
      input.userId,
      input.code,
      input.year,
      input.session,
      input.component,
      input.questionBlob,
      input.markSchemeBlob,
      input.markSchemeText,
    ],
  );
  return rows[0];
}

export async function deletePaper(userId: string, paperId: string): Promise<PaperRow | null> {
  const paper = await getPaper(userId, paperId);
  if (!paper) return null;
  await query(`delete from papers where id = $1 and user_id = $2`, [paperId, userId]);
  return paper;
}

/** The ink op log for one page, oldest first. */
export async function getInkOps(
  userId: string,
  paperId: string,
  pageNo: number,
): Promise<InkOpRow[]> {
  return query<InkOpRow>(
    `select id, page_no, version, ops from ink_ops
      where user_id = $1 and paper_id = $2 and page_no = $3
      order by version asc`,
    [userId, paperId, pageNo],
  );
}

export async function getInkVersion(
  userId: string,
  paperId: string,
  pageNo: number,
): Promise<number> {
  const rows = await query<{ version: string | null }>(
    `select max(version) as version from ink_ops
      where user_id = $1 and paper_id = $2 and page_no = $3`,
    [userId, paperId, pageNo],
  );
  return Number(rows[0]?.version ?? '0');
}

export async function appendInkOps(input: {
  userId: string;
  paperId: string;
  pageNo: number;
  baseVersion: number;
  ops: InkOp[];
}): Promise<number> {
  const version = input.baseVersion + 1;
  await query(
    `insert into ink_ops (id, paper_id, user_id, page_no, version, ops)
     values ($1, $2, $3, $4, $5, $6::jsonb)
     on conflict (paper_id, page_no, version) do nothing`,
    [
      `i_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`,
      input.paperId,
      input.userId,
      input.pageNo,
      version,
      JSON.stringify(input.ops),
    ],
  );
  return version;
}

export async function saveMarkRun(input: {
  id: string;
  paperId: string;
  userId: string;
  pageNo: number;
  spec: unknown;
  totalAwarded: number;
  totalMax: number;
  qa: unknown;
}): Promise<void> {
  await query(
    `insert into mark_runs (id, paper_id, user_id, page_no, status, spec,
                            total_awarded, total_max, qa)
     values ($1, $2, $3, $4, 'done', $5::jsonb, $6, $7, $8::jsonb)
     on conflict (id) do update set spec = excluded.spec`,
    [
      input.id,
      input.paperId,
      input.userId,
      input.pageNo,
      JSON.stringify(input.spec),
      input.totalAwarded,
      input.totalMax,
      JSON.stringify(input.qa ?? null),
    ],
  );
}

export async function listMarkRuns(
  userId: string,
  paperId: string,
): Promise<MarkRunRow[]> {
  return query<MarkRunRow>(
    `select * from mark_runs where user_id = $1 and paper_id = $2 order by created_at asc`,
    [userId, paperId],
  );
}

export async function getMarkRun(userId: string, runId: string): Promise<MarkRunRow | null> {
  return one<MarkRunRow>(`select * from mark_runs where id = $1 and user_id = $2`, [runId, userId]);
}

export async function setRunExport(runId: string, pathname: string): Promise<void> {
  await query(`update mark_runs set export_blob = $2 where id = $1`, [runId, pathname]);
}

/** The most recent marked export for a paper, if the worker has produced one. */
export async function getLatestExport(
  userId: string,
  paperId: string,
): Promise<string | null> {
  const row = await one<{ export_blob: string | null }>(
    `select export_blob from mark_runs
      where user_id = $1 and paper_id = $2 and export_blob is not null
      order by created_at desc limit 1`,
    [userId, paperId],
  );
  return row?.export_blob ?? null;
}
