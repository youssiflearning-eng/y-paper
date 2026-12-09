/**
 * The fallback adapter.
 *
 * It exists so that switching providers is one environment variable and one
 * import away. It is NOT a shipped feature and no key for it is created: the
 * key is created the day the fallback is switched on, not before.
 */
import { ProviderBusyError, ProviderUnreadableError } from './gemini';

export interface ProviderRequest {
  prompt: string;
  imageBase64: string;
  imageMimeType: string;
}

export interface ProviderResponse {
  text: string;
}

export async function callProvider(
  apiKey: string,
  request: ProviderRequest,
  timeoutMs = 90_000,
): Promise<ProviderResponse> {
  let response: Response;
  try {
    response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: request.prompt },
              {
                type: 'image_url',
                image_url: { url: `data:${request.imageMimeType};base64,${request.imageBase64}` },
              },
            ],
          },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.1,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new ProviderBusyError(`provider request failed: ${(error as Error).message}`);
  }

  if (response.status === 429 || response.status >= 500) {
    throw new ProviderBusyError(`provider status ${response.status}`);
  }
  if (!response.ok) {
    throw new ProviderUnreadableError(`provider status ${response.status}`);
  }
  const payload = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = payload.choices?.[0]?.message?.content ?? '';
  if (!text.trim()) {
    throw new ProviderUnreadableError('the provider returned no text');
  }
  return { text };
}
