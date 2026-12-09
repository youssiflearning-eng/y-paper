import { serverEnv } from './env';
import type { MarkingSpec } from './marking/schema';

/**
 * The Python annotator.
 *
 * The worker holds exactly one secret (WORKER_TOKEN) and it never sees a
 * database credential or a model key: it receives the paper's bytes and a spec,
 * and returns a marked PDF.
 */
export interface WorkerResult {
  bytes: Buffer;
  qa: unknown;
}

export class WorkerError extends Error {}

export async function renderAnnotatedPdf(
  pdfBytes: Buffer,
  spec: MarkingSpec,
  paperName: string,
): Promise<WorkerResult> {
  const env = serverEnv();
  if (!env.workerUrl) throw new WorkerError('the worker is not configured');
  if (!env.workerToken) throw new WorkerError('the worker token is not configured');

  const form = new FormData();
  form.append('paper_name', paperName);
  form.append('spec', JSON.stringify(spec));
  form.append('pdf', new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' }), 'paper.pdf');

  let response: Response;
  try {
    response = await fetch(`${env.workerUrl}/render`, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.workerToken}` },
      body: form,
      signal: AbortSignal.timeout(120_000),
    });
  } catch (error) {
    throw new WorkerError(`the worker did not answer: ${(error as Error).message}`);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new WorkerError(`the worker answered ${response.status}: ${detail.slice(0, 200)}`);
  }

  const qaHeader = response.headers.get('x-qa-report');
  const bytes = Buffer.from(await response.arrayBuffer());
  let qa: unknown = null;
  if (qaHeader) {
    try {
      qa = JSON.parse(qaHeader);
    } catch {
      qa = null;
    }
  }
  return { bytes, qa };
}
