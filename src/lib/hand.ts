/**
 * Typed answers are drawn in the same handwriting as the pen, so a page written
 * on a laptop and a page written with a stylus are the same page to an examiner
 * — and to the marking model, which only ever sees the rendered image.
 *
 * The size is one fixed step: big enough to read on a phone, small enough that
 * six lines still fit an answer space. It never changes, so nothing on the page
 * jumps around.
 */

export const TEXT_SIZE = 0.034; // of the page width
export const HAND_FAMILY = '"Caveat Variable", "Caveat", "Segoe Script", cursive';
export const INK = "#170C79";

/** The handwriting face, ready to draw with. Canvas needs it in the document first. */
export async function loadHand(): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  try {
    await document.fonts.load(`700 100px ${HAND_FAMILY}`, "AaBbCc 0123");
    await document.fonts.ready;
  } catch {
    // a browser without the font falls back to the cursive stack
  }
}

export function fontFor(sizePx: number): string {
  return `700 ${Math.round(sizePx)}px ${HAND_FAMILY}`;
}

/** Lines a typed answer breaks into inside the width it was given. */
export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    if (!paragraph.trim()) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

/**
 * Draws one typed note. `x`/`y` are normalised to the page, `size` is the
 * font size as a fraction of the page width, and the text wraps in the margin
 * to the right rather than running off the paper.
 */
export function drawText(
  ctx: CanvasRenderingContext2D,
  note: { text: string; size: number },
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const sizePx = Math.max(9, note.size * width);
  ctx.font = fontFor(sizePx);
  ctx.fillStyle = INK;
  ctx.textBaseline = "top";
  const left = x * width;
  const top = y * height;
  const maxWidth = Math.max(80, width - left - width * 0.06);
  const lines = wrapText(ctx, note.text, maxWidth);
  const step = sizePx * 1.12;
  lines.forEach((line, i) => {
    const yy = top + i * step;
    if (yy < height - sizePx * 0.4) ctx.fillText(line, left, yy);
  });
}
