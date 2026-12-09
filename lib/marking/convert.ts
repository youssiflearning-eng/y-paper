import type { MarkingSpec } from './schema';

/**
 * The model works in the pixels of the image it was shown. The paper is drawn in
 * PDF points. This is the one place the two are reconciled.
 */
export function convertSpecToPoints(
  raw: unknown,
  pageWidthPt: number,
  pageHeightPt: number,
  imageWidthPx: number,
  imageHeightPx: number,
): MarkingSpec {
  const sx = imageWidthPx > 0 ? pageWidthPt / imageWidthPx : 1;
  const sy = imageHeightPx > 0 ? pageHeightPt / imageHeightPx : 1;
  const source = (raw ?? {}) as Record<string, unknown>;
  const items = Array.isArray(source.items) ? source.items : [];

  return {
    page: { width: pageWidthPt, height: pageHeightPt },
    items: items.map((entry) => {
      const item = (entry ?? {}) as Record<string, any>;
      const bands = Array.isArray(item.bands) ? item.bands : [];
      return {
        ...item,
        bands: bands.map((band: Record<string, number>) => ({
          x0: num(band.x0) * sx,
          y0: num(band.y0) * sy,
          x1: num(band.x1) * sx,
          y1: num(band.y1) * sy,
        })),
        score: item.score
          ? {
              ...item.score,
              x: num(item.score.x) * sx,
              y: num(item.score.y) * sy,
            }
          : null,
        card: item.card
          ? {
              ...item.card,
              x: num(item.card.x) * sx,
              y: num(item.card.y) * sy,
              width: num(item.card.width) * sx,
            }
          : null,
      };
    }),
    total: (source.total as MarkingSpec['total']) ?? { awarded: 0, max: 0 },
  } as MarkingSpec;
}

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}
