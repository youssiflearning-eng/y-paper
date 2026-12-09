import { adminStorage } from './firebase/server';
import { serverEnv } from './env';

/**
 * Cloud Storage, the Firebase way.
 *
 * Every object hangs off the owner's uid, so `storage.rules` can say "your own,
 * and nobody else's" in one line:
 *
 *   users/{uid}/papers/{paperId}/source.pdf    the question paper
 *   users/{uid}/papers/{paperId}/mark-scheme.pdf
 *   users/{uid}/papers/{paperId}/export.pdf    the marked PDF
 */
export function sourcePath(uid: string, paperId: string): string {
  return `users/${uid}/papers/${paperId}/source.pdf`;
}

export function markSchemePath(uid: string, paperId: string): string {
  return `users/${uid}/papers/${paperId}/mark-scheme.pdf`;
}

export function exportPath(uid: string, paperId: string): string {
  return `users/${uid}/papers/${paperId}/export.pdf`;
}

/** Read an object on the server. Returns null when it is not there. */
export async function readStorageBytes(path: string): Promise<Buffer | null> {
  try {
    const [bytes] = await adminStorage().bucket(serverEnv().storageBucket).file(path).download();
    return bytes;
  } catch {
    return null;
  }
}

/** Write an object on the server. */
export async function writeStorageBytes(
  path: string,
  bytes: Buffer,
  contentType: string,
): Promise<void> {
  await adminStorage()
    .bucket(serverEnv().storageBucket)
    .file(path)
    .save(bytes, { contentType, resumable: false });
}

/** Delete an object on the server. */
export async function deleteStorageObject(path: string): Promise<void> {
  try {
    await adminStorage().bucket(serverEnv().storageBucket).file(path).delete();
  } catch {
    // already gone
  }
}
