import { serverEnv } from '../env';
import {
  callProvider as callGemini,
  ProviderBusyError,
  ProviderUnreadableError,
} from './providers/gemini';
import { callProvider as callOpenRouter } from './providers/openrouter';
import type { ProviderRequest, ProviderResponse } from './providers/gemini';

export { ProviderBusyError, ProviderUnreadableError } from './providers/gemini';

export interface MarkPageInput extends ProviderRequest {}

export interface MarkPageResult {
  spec: unknown;
  model: string;
}

/**
 * One place decides which adapter marks a page.
 *
 * The student's error copy never names a provider: a busy provider and an
 * unreadable page become two sentences, and the provider's own message is
 * logged server-side with the request id.
 */
export async function markPage(input: MarkPageInput): Promise<MarkPageResult> {
  const env = serverEnv();
  if (!env.modelKey) {
    throw new ProviderBusyError('no marking key is configured');
  }

  let response: ProviderResponse;
  if (env.markingProvider === 'openrouter') {
    response = await callOpenRouter(env.modelKey, input);
  } else {
    response = await callGemini(env.modelKey, input);
  }

  let spec: unknown;
  try {
    spec = JSON.parse(extractJson(response.text));
  } catch (error) {
    throw new ProviderUnreadableError(
      `the provider did not return JSON: ${(error as Error).message}`,
    );
  }
  return { spec, model: env.markingProvider };
}

/** Models like to wrap JSON in a fence or a sentence. Take the object out of it. */
export function extractJson(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1].trim() : trimmed;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('no JSON object found');
  }
  return body.slice(start, end + 1);
}
