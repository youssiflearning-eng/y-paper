/**
 * The default marking adapter.
 *
 * The key is read on the server and never leaves it: the client only ever sees
 * our own route. Nothing in this file is reachable by a student.
 */
export interface ProviderRequest {
  prompt: string;
  imageBase64: string;
  imageMimeType: string;
}

export interface ProviderResponse {
  text: string;
}

export class ProviderBusyError extends Error {}
export class ProviderUnreadableError extends Error {}

/** The model this adapter calls. Change it here and nowhere else. */
export const MARKING_MODEL = 'gemini-2.5-flash';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    page: {
      type: 'OBJECT',
      properties: { width: { type: 'NUMBER' }, height: { type: 'NUMBER' } },
      required: ['width', 'height'],
    },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          qid: { type: 'STRING' },
          page: { type: 'INTEGER' },
          awarded: { type: 'NUMBER', nullable: true },
          max: { type: 'NUMBER', nullable: true },
          verdict: { type: 'STRING', enum: ['correct', 'wrong', 'note'] },
          bands: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                x0: { type: 'NUMBER' },
                y0: { type: 'NUMBER' },
                x1: { type: 'NUMBER' },
                y1: { type: 'NUMBER' },
              },
              required: ['x0', 'y0', 'x1', 'y1'],
            },
          },
          score: {
            type: 'OBJECT',
            nullable: true,
            properties: {
              text: { type: 'STRING' },
              x: { type: 'NUMBER' },
              y: { type: 'NUMBER' },
              color: { type: 'STRING', enum: ['green', 'red'] },
            },
            required: ['text', 'x', 'y', 'color'],
          },
          card: {
            type: 'OBJECT',
            nullable: true,
            properties: {
              x: { type: 'NUMBER' },
              y: { type: 'NUMBER' },
              width: { type: 'NUMBER' },
              tag: { type: 'STRING' },
              issue: { type: 'STRING' },
              correction: { type: 'STRING' },
              tip: { type: 'STRING' },
            },
            required: ['x', 'y', 'width', 'tag', 'issue', 'correction', 'tip'],
          },
        },
        required: ['qid', 'page', 'awarded', 'max', 'verdict', 'bands', 'score', 'card'],
      },
    },
    total: {
      type: 'OBJECT',
      properties: { awarded: { type: 'NUMBER' }, max: { type: 'NUMBER' } },
      required: ['awarded', 'max'],
    },
  },
  required: ['page', 'items', 'total'],
};

export async function callProvider(
  apiKey: string,
  request: ProviderRequest,
  timeoutMs = 90_000,
): Promise<ProviderResponse> {
  let response: Response;
  try {
    response = await fetch(`${ENDPOINT}/${MARKING_MODEL}:generateContent`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: request.prompt },
              {
                inline_data: {
                  mime_type: request.imageMimeType,
                  data: request.imageBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 8192,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    // A timeout or a dropped connection is the provider being busy, not the
    // student doing anything wrong.
    throw new ProviderBusyError(`provider request failed: ${(error as Error).message}`);
  }

  if (response.status === 429 || response.status >= 500) {
    const detail = await response.text().catch(() => '');
    throw new ProviderBusyError(`provider status ${response.status}: ${detail.slice(0, 300)}`);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new ProviderUnreadableError(`provider status ${response.status}: ${detail.slice(0, 300)}`);
  }

  const payload = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  if (!text.trim()) {
    throw new ProviderUnreadableError('the provider returned no text');
  }
  return { text };
}
