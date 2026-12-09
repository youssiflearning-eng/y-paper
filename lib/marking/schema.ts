import { z } from 'zod';

/**
 * The shape the marking model returns and the worker draws.
 *
 * It is also the shape the landing hero plays back from a fixture, so the hero
 * and the workspace render the same thing from the same code.
 */
export const BandSchema = z.object({
  x0: z.number(),
  y0: z.number(),
  x1: z.number(),
  y1: z.number(),
});

export const ScoreSchema = z.object({
  text: z.string().max(24),
  x: z.number(),
  y: z.number(),
  color: z.enum(['green', 'red']),
});

export const CardSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  tag: z.string().max(64),
  issue: z.string().max(400),
  correction: z.string().max(600),
  tip: z.string().max(400),
});

export const MarkItemSchema = z.object({
  qid: z.string().max(32),
  page: z.number().int().min(1).max(200),
  awarded: z.number().min(0).nullable(),
  max: z.number().min(0).nullable(),
  verdict: z.enum(['correct', 'wrong', 'note']),
  bands: z.array(BandSchema).max(160),
  score: ScoreSchema.nullable(),
  card: CardSchema.nullable(),
});

export const MarkingSpecSchema = z.object({
  page: z.object({
    width: z.number().positive(),
    height: z.number().positive(),
  }),
  items: z.array(MarkItemSchema).max(120),
  total: z.object({
    awarded: z.number().min(0),
    max: z.number().min(0),
  }),
});

export type Band = z.infer<typeof BandSchema>;
export type Score = z.infer<typeof ScoreSchema>;
export type Card = z.infer<typeof CardSchema>;
export type MarkItem = z.infer<typeof MarkItemSchema>;
export type MarkingSpec = z.infer<typeof MarkingSpecSchema>;

export type ValidationResult =
  | { ok: true; spec: MarkingSpec }
  | { ok: false; detail: string };

/**
 * The validator. A model response that does not survive this never reaches a
 * student and never costs a page: the claim is released and the request ends
 * with 422.
 */
export function validateMarkingSpec(raw: unknown): ValidationResult {
  const parsed = MarkingSpecSchema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const detail = first
      ? `${first.path.join('.') || 'spec'}: ${first.message}`
      : 'the marking did not match the expected shape';
    return { ok: false, detail };
  }
  const spec = parsed.data;

  const { width, height } = spec.page;
  if (width < 50 || width > 5000 || height < 50 || height > 5000) {
    return { ok: false, detail: 'page dimensions are out of range' };
  }

  let sumAwarded = 0;
  let sumMax = 0;

  for (const item of spec.items) {
    if (item.awarded !== null && item.max !== null) {
      if (item.awarded > item.max) {
        return { ok: false, detail: `${item.qid}: awarded ${item.awarded} is above the maximum ${item.max}` };
      }
      if (item.max === 0 && item.awarded > 0) {
        return { ok: false, detail: `${item.qid}: a part with a maximum of 0 cannot carry marks` };
      }
      sumAwarded += item.awarded;
      sumMax += item.max;

      if (item.score) {
        const expected = `${trim(item.awarded)}/${trim(item.max)}`;
        if (item.score.text.replace(/\s/g, '') !== expected) {
          return { ok: false, detail: `${item.qid}: the score does not match the marks` };
        }
        if (item.score.color !== (item.awarded === item.max ? 'green' : 'red')) {
          return { ok: false, detail: `${item.qid}: the score colour does not match the marks` };
        }
      }
    }

    for (const band of item.bands) {
      if (band.x1 <= band.x0 || band.y1 <= band.y0) {
        return { ok: false, detail: `${item.qid}: a highlight band has no area` };
      }
      if (
        band.x0 < -width * 0.05 ||
        band.y0 < -height * 0.05 ||
        band.x1 > width * 1.05 ||
        band.y1 > height * 1.05
      ) {
        return { ok: false, detail: `${item.qid}: a highlight band falls outside the page` };
      }
    }

    if (item.score) {
      if (item.score.x < -width * 0.05 || item.score.x > width * 1.05) {
        return { ok: false, detail: `${item.qid}: the score falls outside the page` };
      }
    }

    if (item.card) {
      if (item.card.width <= 0 || item.card.width > width) {
        return { ok: false, detail: `${item.qid}: the feedback card has an impossible width` };
      }
      if (item.card.x < 0 || item.card.x + item.card.width > width * 1.05) {
        return { ok: false, detail: `${item.qid}: the feedback card falls outside the page` };
      }
    }
  }

  if (Math.abs(sumAwarded - spec.total.awarded) > 0.001) {
    return { ok: false, detail: 'the total does not match the parts' };
  }
  if (Math.abs(sumMax - spec.total.max) > 0.001) {
    return { ok: false, detail: 'the maximum total does not match the parts' };
  }

  if (spec.items.length === 0) {
    return { ok: false, detail: 'no part was marked' };
  }

  return { ok: true, spec };
}

function trim(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2)));
}
