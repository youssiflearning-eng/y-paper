import { getSession } from '@/lib/auth';
import { createPaper, findPaper, getLatestExport, getPaper } from '@/lib/papers';
import {
  blobConfigured,
  MAX_FILE_BYTES,
  putPaperFile,
  readPaperFile,
} from '@/lib/blob';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isPdf(bytes: Buffer): boolean {
  return bytes.length > 4 && bytes.subarray(0, 4).toString('latin1') === '%PDF';
}

/**
 * The student's own files.
 *
 * The store is private and every read goes through here, which checks ownership
 * first. Nothing else in the product serves a file.
 */
export async function GET(request: Request) {
  const session = await getSession();
  if (!session?.user) return Response.json({ error: 'unauthenticated' }, { status: 401 });

  const url = new URL(request.url);
  const paperId = url.searchParams.get('paper');
  const kind = url.searchParams.get('kind') ?? 'question';
  if (!paperId) {
    return Response.json({ error: 'bad_request', detail: 'paper missing' }, { status: 400 });
  }

  const paper = await getPaper(session.user.id, paperId);
  if (!paper) return Response.json({ error: 'forbidden' }, { status: 403 });

  const exportBlob = await getLatestExport(session.user.id, paperId);

  if (url.searchParams.get('check') === '1') {
    const ready = kind === 'export' ? Boolean(exportBlob) : Boolean(paper.question_blob);
    return Response.json({ ready });
  }

  const pathname =
    kind === 'mark-scheme'
      ? paper.mark_scheme_blob
      : kind === 'export'
        ? exportBlob
        : paper.question_blob;
  if (!pathname) {
    return Response.json({ error: 'not_found' }, { status: 404 });
  }

  const file = await readPaperFile(pathname);
  if (!file) return Response.json({ error: 'not_found' }, { status: 404 });

  return new Response(file.stream, {
    headers: {
      'content-type': file.contentType,
      'content-length': String(file.size),
      'cache-control': 'private, no-store',
      'content-disposition':
        kind === 'export' ? 'attachment; filename="marked.pdf"' : 'inline',
    },
  });
}

/**
 * Bring a paper: the question paper and its mark scheme.
 *
 * The mark scheme is required, because the mark scheme is law: without it there
 * is nothing to mark against.
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session?.user) return Response.json({ error: 'unauthenticated' }, { status: 401 });

  if (!blobConfigured()) {
    return Response.json(
      { error: 'storage_unavailable', detail: 'file storage is not configured yet' },
      { status: 503 },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: 'bad_request', detail: 'malformed upload' }, { status: 400 });
  }

  const code = String(form.get('code') ?? '');
  const year = Number(form.get('year'));
  const sessionSlug = String(form.get('session') ?? '');
  const component = String(form.get('component') ?? '');
  const markSchemeText = String(form.get('markSchemeText') ?? '').slice(0, 200_000);

  const question = form.get('question');
  const markScheme = form.get('markScheme');

  if (!code || !component || !Number.isFinite(year) || !sessionSlug) {
    return Response.json({ error: 'bad_request', detail: 'paper reference missing' }, { status: 400 });
  }
  if (!(question instanceof File) || !(markScheme instanceof File)) {
    return Response.json(
      { error: 'bad_request', detail: 'the question paper and the mark scheme are both needed' },
      { status: 400 },
    );
  }
  if (question.size > MAX_FILE_BYTES || markScheme.size > MAX_FILE_BYTES) {
    return Response.json({ error: 'bad_request', detail: 'file too large' }, { status: 400 });
  }

  const questionBytes = Buffer.from(await question.arrayBuffer());
  const markSchemeBytes = Buffer.from(await markScheme.arrayBuffer());
  if (!isPdf(questionBytes) || !isPdf(markSchemeBytes)) {
    return Response.json({ error: 'bad_request', detail: 'both files must be PDFs' }, { status: 400 });
  }

  const existing = await findPaper(session.user.id, {
    code,
    year,
    session: sessionSlug,
    component,
  });

  const paperId = existing?.id ?? `p_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
  const questionBlob = await putPaperFile(paperId, 'question', questionBytes, 'application/pdf');
  const markSchemeBlob = await putPaperFile(
    paperId,
    'mark-scheme',
    markSchemeBytes,
    'application/pdf',
  );

  const paper = await createPaper({
    userId: session.user.id,
    code,
    year,
    session: sessionSlug,
    component,
    questionBlob,
    markSchemeBlob,
    markSchemeText: markSchemeText || null,
  });

  return Response.json({ paper: { id: paper.id, code, year, session: sessionSlug, component } });
}
