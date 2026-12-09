import { put, del, get } from '@vercel/blob';

/**
 * Private file storage.
 *
 * The store is private: a public store serves any file to anyone with the URL,
 * which is exactly what an exam paper must never do. Every read goes through a
 * route that checks ownership first.
 *
 * The only objects in this store are the student's own question paper, his mark
 * scheme and the marked export. Composite page images are never stored: they
 * are pictures of a student's handwriting.
 */
export type FileKind = 'question' | 'mark-scheme' | 'export';

export const MAX_FILE_BYTES = 4 * 1024 * 1024;

export function blobConfigured(): boolean {
  return Boolean(
    process.env.BLOB_READ_WRITE_TOKEN ||
      (process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN),
  );
}

function token(): string | undefined {
  return process.env.BLOB_READ_WRITE_TOKEN;
}

export async function putPaperFile(
  paperId: string,
  kind: FileKind,
  data: Buffer,
  contentType: string,
): Promise<string> {
  const pathname = `papers/${paperId}/${kind}.pdf`;
  const result = await put(pathname, data, {
    access: 'private',
    addRandomSuffix: false,
    contentType,
    token: token(),
  });
  return result.pathname;
}

export async function readPaperFile(
  pathname: string,
): Promise<{ stream: ReadableStream<Uint8Array>; size: number; contentType: string } | null> {
  const result = await get(pathname, { access: 'private', token: token() });
  if (!result) return null;
  return {
    stream: result.stream as ReadableStream<Uint8Array>,
    size: result.blob.size ?? 0,
    contentType: result.blob.contentType ?? 'application/pdf',
  };
}

export async function readPaperFileBytes(pathname: string): Promise<Buffer | null> {
  const result = await readPaperFile(pathname);
  if (!result) return null;
  const reader = result.stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.byteLength;
    }
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c)), total);
}

export async function deletePaperFiles(pathnames: (string | null | undefined)[]): Promise<void> {
  const list = pathnames.filter((p): p is string => Boolean(p));
  if (list.length === 0) return;
  try {
    await del(list, { token: token() });
  } catch (error) {
    console.error('[blob] delete failed:', (error as Error).message);
  }
}
