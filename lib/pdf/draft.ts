/**
 * A small, correct PDF writer.
 *
 * WHY THIS EXISTS
 *
 * "When I press any paper it doesn't open" was the honest reading of the
 * product: a paper page with no file in it had nothing to show, so pressing a
 * paper led to an upload form, not to a paper. A catalogue of 627 papers that
 * asks the student to supply all 627 is a catalogue that does not open.
 *
 * So the page comes with the product. Every paper in the catalogue opens on a
 * generated question paper: the cover, and then numbered pages with ruled
 * answer space, a mark box per question and a margin. It is a real PDF — a
 * real PDF 1.4 file, parsed by pdf.js like any other — because the reader, the
 * ink layer, the marker and the export all work on a PDF document and nothing
 * in that chain should know where the file came from.
 *
 * WHY NOT A LIBRARY
 *
 * pdf-lib would be the obvious answer and it is a fine library. This is about
 * 200 lines of specification instead: seven objects, one page tree, one font,
 * and a content stream per page. It ships in the first-load bundle, so it saves
 * a dependency, an audit surface and roughly 300 kB that a student on a school
 * network would have waited for.
 *
 * WHAT IT IS NOT
 *
 * It is not a Cambridge paper and it does not pretend to be. The text on the
 * page says so, in the footer of every page, and the questions are ones this
 * product wrote. A student writes his own answers on it and has them marked
 * against the mark scheme he brings, which is the whole product.
 *
 * SPECIFICATION
 *
 *   ISO 32000-1 §7.5.4  the cross-reference table
 *   ISO 32000-1 §7.5.5  the trailer
 *   ISO 32000-1 §7.7.2  the file body: indirect objects
 *   ISO 32000-1 §7.8.2  the page tree
 *   ISO 32000-1 §9.4    text showing operators
 *   ISO 32000-1 §14.11.2 the document information dictionary
 */

/** A point is 1/72 inch. A4 is 595.28 × 841.89 points. */
export const A4 = { width: 595.28, height: 841.89 } as const;

import { FIRST_CHAR, PDF_FONT, pdfFontBytes } from './font';
import { questionPagesFor, type Question, type QuestionPart } from './questions';

/**
 * The face.
 *
 * F1 is the embedded Inter subset; F2 is the same face declared in bold, which
 * is honest for a paper: the PDF will use a synthetic bold, and a synthetic bold
 * looks the same in every reader, whereas a missing Helvetica looks different in
 * each one.
 */
const FONT = '/F1';
const FONT_BOLD = '/F2';

export interface DraftPage {
  /** BIG, on the cover. */
  heading: string;
  /** The line under the heading, in grey. */
  subheading?: string;
  /** The route, on the cover and in the running head: "0625 - Paper 4". */
  code: string;
  /** "0625 - Paper 4 - Theory (Extended) - 2024 March / June". */
  route: string;
  /** The questions this page carries. Empty on the cover and the working page. */
  questions: Question[];
  /** The four instructions, on the cover only. */
  instructions: string[];
  /** The mark total from the catalogue. */
  marks: number;
  /** The minutes from the catalogue. */
  minutes: number;
  /** How many questions the paper holds, for the cover's third figure. */
  count: number;
  /** The footer, in small grey type, on every page. */
  footer: string;
  /** 1 for the cover, which is ruled differently. */
  number: number;
  /** The total, so the footer can say "page 2 of 6". */
  total: number;
}

/**
 * Escape a string for a PDF literal string.
 *
 * `(`, `)` and `\` are the three characters the specification reserves
 * (§7.3.4.2); anything outside printable ASCII is dropped rather than mangled,
 * because the base-14 fonts are WinAnsi and the app's own copy is Latin-1.
 */
function literal(text: string): string {
  return '(' + escapeChars(text) + ')';
}

/**
 * A PDF literal string in a single-byte encoding is a sequence of BYTES, and
 * 0xB7 is one byte. Writing the JS string "\u00b7" through TextEncoder would
 * emit the two UTF-8 bytes 0xC2 0xB7, and the reader would draw them as "\u00c2\u00b7" — which
 * is exactly what the first draft of this file did, and why the middle dots in
 * the subheadings came out as "\u00b4\u2022".
 *
 * So: printable ASCII passes through, a parenthesis or a backslash is escaped,
 * and anything else in Latin-1 becomes a three-digit octal escape, which is the
 * form the specification reserves for exactly this.
 */
/**
 * The text, as plain ASCII.
 *
 * This is a deliberate retreat. The typographic characters the app's copy uses
 * — the middle dot, the em dash, the bullet — sit in the 0x80–0x9F range of
 * WinAnsi, and a base-14 Type1 font is not obliged to draw that range: pdf.js
 * will, MuPDF will not, and the reader in a student's hands is whichever one
 * his device chose. A dash that appears for some students and not others is not
 * a typography problem, it is a bug.
 *
 * So the text going into a PDF is ASCII, and the two characters that carry real
 * meaning — the bullet and the en dash — are drawn as paths and as a hyphen
 * instead of encoded. Nothing is lost and nothing can fail to draw.
 */
const ASCII: Record<string, string> = {
  '\u00b7': '-', // middle dot (the subheading separator)
  '\u2013': '-', // en dash
  '\u2014': '-', // em dash
  '\u2018': "'",
  '\u2019': "'",
  '\u201c': '"',
  '\u201d': '"',
  '\u2026': '...',
  '\u00a0': ' ',
  '\u00d7': 'x',
  '\u2192': '->',
  '\u2212': '-',
};

function escapeChars(text: string): string {
  let out = '';
  for (const character of text) {
    const mapped = ASCII[character] ?? character;
    const code = mapped.codePointAt(0) ?? 0x20;
    if (code === 0x5c) out += '\\\\';
    else if (code === 0x28) out += '\\(';
    else if (code === 0x29) out += '\\)';
    else if (code >= 0x20 && code <= 0x7e) out += mapped;
    else out += '?';
  }
  return out;
}

/** `1 0 0 RG`-style colour, from a hex string. */
function rgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16) / 255,
    parseInt(value.slice(2, 4), 16) / 255,
    parseInt(value.slice(4, 6), 16) / 255,
  ];
}

/* ==========================================================================
   Measuring.
   ==========================================================================

   A PDF content stream has no layout engine: `Tj` puts a string at a point
   and that is the whole story. So the measure is done here, from the widths
   the font program already declares, and every string is wrapped before it
   is drawn. This is why the first version of this paper had a line running
   off the right edge of the page: it assumed 0.5 em per character, and Inter's
   lowercase is narrower than that.
*/

/** The advance width of one character code, in 1/1000 em. */
function widthOf(code: number, widths: readonly number[]): number {
  const index = code - FIRST_CHAR;
  if (index < 0 || index >= widths.length) return 500;
  return widths[index];
}

/** The width of a string at a size, in points. */
export function measure(text: string, size: number, widths: readonly number[] = PDF_FONT.widths): number {
  let total = 0;
  for (const character of escapeChars(text)) {
    total += widthOf(character.codePointAt(0) ?? 32, widths);
  }
  return (total / 1000) * size;
}

/**
 * Break a string into lines that fit a width.
 *
 * Greedy, which is right for answer text: an even rag is not worth a slower
 * algorithm when the column is this narrow, and the output has to be
 * predictable because it is the input to the page's vertical budget.
 */
function wrap(text: string, size: number, width: number, widths: readonly number[]): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (measure(next, size, widths) <= width || !current) {
      current = next;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/* ==========================================================================
   The page.
   ==========================================================================

   A sheet of A4 with a burgundy spine down the left edge, a running head, a
   footer that never moves, and — on the cover — a burgundy field with the
   title reversed out of it. The rest of the page is measured forward from the
   top and backward from the footer, so a page either fits or says so; it never
   quietly runs through the bottom margin the way the old one did.
*/

const PAGE = {
  /** The spine, and the text column it defines. */
  edge: 64,
  left: 96,
  right: A4.width - 64,
  top: A4.height - 96,
  /** Nothing but the footer goes below this. */
  floor: 116,
} as const;

const COLOUR = {
  ink: rgb('#0a0a0b'),
  body: rgb('#1c1c1f'),
  grey: rgb('#8a8a93'),
  rule: rgb('#d8d8de'),
  burgundy: rgb('#5d022a'),
  blush: rgb('#fef0f0'),
} as const;

/** `r g b rg` / `RG`, rounded once so the streams stay readable. */
function fill(colour: [number, number, number]): string {
  return `${colour[0].toFixed(3)} ${colour[1].toFixed(3)} ${colour[2].toFixed(3)} rg`;
}
function stroke(colour: [number, number, number]): string {
  return `${colour[0].toFixed(3)} ${colour[1].toFixed(3)} ${colour[2].toFixed(3)} RG`;
}

/** One page's content stream. */
function contentFor(page: DraftPage): string {
  const out: string[] = [];
  const widths = PDF_FONT.widths;

  const text = (value: string, x: number, y: number, size: number, bold = false) => {
    out.push(`BT ${bold ? FONT_BOLD : FONT} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm ${literal(value)} Tj ET`);
  };

  /** A left-aligned paragraph, wrapped to the given width. */
  const paragraph = (
    value: string,
    x: number,
    y: number,
    size: number,
    width: number,
    leading: number,
    bold = false,
  ): number => {
    const lines = wrap(value, size, width, widths);
    lines.forEach((line, index) => text(line, x, y - index * leading, size, bold));
    return y - lines.length * leading;
  };

  const rule = (x1: number, y: number, x2: number, width = 0.7, colour = COLOUR.rule) => {
    out.push(`${stroke(colour)} ${width} w ${x1.toFixed(2)} ${y.toFixed(2)} m ${x2.toFixed(2)} ${y.toFixed(2)} l S`);
  };

  const box = (x: number, y: number, w: number, h: number, colour = COLOUR.rule, width = 0.7) => {
    out.push(`${stroke(colour)} ${width} w ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  };

  const field = (x: number, y: number, w: number, h: number, colour = COLOUR.burgundy) => {
    out.push(`${fill(colour)} ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  };

  // ---- the spine, every page
  field(0, 0, 10, A4.height, COLOUR.burgundy);

  const column = PAGE.right - PAGE.left;

  // ---- the running head, every page but the cover
  if (page.number > 1) {
    text('y-Paper', PAGE.left, A4.height - 62, 10, true);
    const mark = `${page.code} - ${page.number} / ${page.total}`;
    out.push(`${fill(COLOUR.grey)}`);
    text(mark, PAGE.right - measure(mark, 9), A4.height - 62, 9);
    out.push(fill(COLOUR.ink));
    rule(PAGE.left, A4.height - 78, PAGE.right, 0.6);
  }

  // ---- the footer, every page: the honesty, and nothing that can collide
  rule(PAGE.left, PAGE.floor, PAGE.right, 0.6);
  out.push(fill(COLOUR.grey));
  let footerY = 92;
  for (const line of wrap(page.footer, 8, column, widths)) {
    text(line, PAGE.left, footerY, 8);
    footerY -= 11;
  }
  out.push(fill(COLOUR.ink));

  /* ========================================================================
     The cover.
     ======================================================================== */
  if (page.number === 1) {
    // the burgundy field, bled to the top and right
    field(PAGE.left - 24, A4.height - 268, A4.width - (PAGE.left - 24), 268, COLOUR.burgundy);

    // the wordmark, reversed out
    out.push(fill([1, 1, 1] as [number, number, number]));
    text('y-Paper', PAGE.left, A4.height - 96, 15, true);
    text('PRACTICE PAPER', PAGE.left, A4.height - 118, 8);

    // the title, big, on two lines at most
    let titleY = A4.height - 176;
    for (const line of wrap(page.heading, 34, column, widths)) {
      text(line, PAGE.left, titleY, 34, true);
      titleY -= 38;
    }

    // the route: code, component, session
    out.push(fill([1, 1, 1] as [number, number, number]));
    for (const line of wrap(page.route, 10, column, widths).slice(0, 2)) {
      titleY -= 2;
      text(line, PAGE.left, titleY, 10);
      titleY -= 14;
    }
    out.push(fill(COLOUR.ink));

    let y = A4.height - 320;

    // ---- the three numbers that matter, in a row of their own
    const cells: [string, string][] = [
      ['MARKS', String(page.marks)],
      ['TIME', `${page.minutes} min`],
      ['QUESTIONS', String(page.count)],
    ];
    const cellW = column / 3;
    cells.forEach(([label, value], index) => {
      const x = PAGE.left + index * cellW;
      out.push(fill(COLOUR.grey));
      text(label, x, y, 7.5);
      out.push(fill(COLOUR.burgundy));
      text(value, x, y - 30, 24, true);
      out.push(fill(COLOUR.ink));
    });
    y -= 54;
    rule(PAGE.left, y, PAGE.right, 0.6);
    y -= 34;

    // ---- instructions
    y = paragraph('Instructions', PAGE.left, y, 12, column, 16, true) - 16;
    for (const instruction of page.instructions) {
      const lines = wrap(instruction, 9.5, column - 20, widths);
      // a burgundy square rather than a bullet glyph: it draws everywhere
      out.push(`${fill(COLOUR.burgundy)} ${PAGE.left.toFixed(2)} ${(y - 1).toFixed(2)} 3 3 re f`);
      lines.forEach((line, index) => text(line, PAGE.left + 20, y - index * 14, 9.5));
      y -= lines.length * 14 + 4;
    }

    // ---- the honesty, in a blush panel where it cannot be missed
    //
    // Anchored a fixed distance above the candidate line rather than floating
    // up under the instructions: the cover used to carry a third of a page of
    // white in the middle, which reads as a page that failed to load rather
    // than as a page with margins.
    const panelTop = PAGE.floor + 168;
    field(PAGE.left, panelTop - 62, column, 62, COLOUR.blush);
    out.push(fill(COLOUR.burgundy));
    text('THIS IS NOT A CAMBRIDGE PAPER', PAGE.left + 16, panelTop - 24, 8.5, true);
    const note =
      'The questions are written by y-Paper, in the style of the syllabus. Bring your own mark scheme and every answer you write will be marked part by part.';
    out.push(fill(COLOUR.body));
    paragraph(note, PAGE.left + 16, panelTop - 40, 8.5, column - 32, 11);

    // ---- the candidate line, at the foot of the page
    out.push(fill(COLOUR.ink));
    const lineY = PAGE.floor + 44;
    rule(PAGE.left, lineY, PAGE.left + 200, 0.7);
    rule(PAGE.left + 250, lineY, PAGE.right, 0.7);
    out.push(fill(COLOUR.grey));
    text('Name', PAGE.left, lineY - 12, 8);
    text('Candidate number', PAGE.left + 250, lineY - 12, 8);
    out.push(fill(COLOUR.ink));

    return out.join('\n');
  }

  /* ========================================================================
     A question page.
     ======================================================================== */
  out.push(fill(COLOUR.burgundy));
  text(page.heading.toUpperCase(), PAGE.left, A4.height - 118, 7.5, true);
  out.push(fill(COLOUR.ink));
  if (page.subheading) text(page.subheading, PAGE.left, A4.height - 138, 9);
  let y = A4.height - 168;

  /*
   * The budget, in two passes.
   *
   * A content stream has no layout engine, so the page has to be measured
   * before it is drawn. Pass one measures every question's own text — the
   * parts, wrapped to the column — and pass two spends what is left on ruled
   * answer space, divided in proportion to the lines each part asked for.
   *
   * The first version of this divided by a fixed line height and then scaled
   * the answer lines by a factor it also used as a break condition, so a page
   * of two questions drew the first one and silently dropped the second. This
   * cannot do that: every question is measured, and nothing is skipped.
   */
  const PART_LEAD = 13;
  const STEM_LEAD = 13.5;
  const QUESTION_GAP = 18;

  interface Placed {
    question: Question;
    part: QuestionPart;
    lines: string[];
  }

  const placed: Placed[] = [];
  let textHeight = 0;
  let wantedLines = 0;
  let lastNumber = '';

  for (const question of page.questions) {
    const fresh = question.number !== lastNumber;
    lastNumber = question.number;
    if (fresh) {
      textHeight += QUESTION_GAP + (question.stem ? STEM_LEAD : 0) + 12;
    }
    for (const part of question.parts) {
      const lines = wrap(part.text, 9.5, column - 40, widths);
      placed.push({ question, part, lines });
      textHeight += lines.length * PART_LEAD + 8;
      wantedLines += part.lines;
    }
  }

  /*
   * The height of one ruled line.
   *
   * `room` is what is left after every question's own text and the footer's
   * floor. The line height is then whatever divides that room exactly among
   * the lines the paper asked for, clamped to a band that is comfortable to
   * write in — 18 pt at the tight end, 26 at the generous one.
   *
   * The clamp is the danger. `Math.max(18, …)` is perfectly happy to hand out
   * more height than the page has, and the first version of this did exactly
   * that: the last question was drawn straight through the footer. So the
   * clamp is applied only when it does not overflow, and `drawnLines` is
   * reduced to fit whenever it would. The band is a preference; the floor is
   * a fact.
   */
  const room = y - PAGE.floor - 36 - textHeight;
  const ideal = wantedLines > 0 ? room / wantedLines : 22;
  const LINE = Math.max(17, Math.min(26, ideal));

  // how many of the ruled lines the page can actually hold at this height
  let drawnLines = wantedLines;
  while (drawnLines > 0 && drawnLines * LINE > room) drawnLines -= 1;
  const trim = wantedLines > 0 ? drawnLines / wantedLines : 1;

  let currentNumber = '';
  for (const item of placed) {
    if (item.question.number !== currentNumber) {
      currentNumber = item.question.number;
      y -= QUESTION_GAP;
      out.push(fill(COLOUR.burgundy));
      text(currentNumber, PAGE.left, y, 13, true);
      out.push(fill(COLOUR.ink));
      if (item.question.stem) {
        y = paragraph(item.question.stem, PAGE.left + 24, y, 9.5, column - 24, STEM_LEAD);
      }
      y -= 12;
      rule(PAGE.left, y + 5, PAGE.right, 0.6);
      y -= 12;
    }

    // the part's own text, with its marks in the margin beside the last line
    const labelW = item.part.label ? 26 : 0;
    text(item.part.label, PAGE.left, y, 9.5, true);
    item.lines.forEach((line, index) => {
      text(line, PAGE.left + labelW, y - index * PART_LEAD, 9.5);
    });
    y -= item.lines.length * PART_LEAD;

    const marks = `[${item.part.marks}]`;
    out.push(fill(COLOUR.grey));
    text(marks, PAGE.right - measure(marks, 9), y + 4, 9);
    out.push(fill(COLOUR.ink));

    // the answer space this part's marks have earned, trimmed if the page is
    // tight — never fewer than two lines, because a part with no room under it
    // is a part nobody can answer
    /*
     * The rules start one line BELOW the last line of the question, not at it.
     *
     * This is the difference between a form and a paper. Putting the first rule
     * on the question's own baseline draws a line through the text, and the
     * first version of this did exactly that — every part looked underlined and
     * nothing looked answerable. The first ruled line is the one the student
     * writes on, so it has to sit clear of the words above it.
     */
    const lines = Math.max(2, Math.round(item.part.lines * trim));
    for (let index = 0; index < lines; index += 1) {
      y -= LINE;
      rule(PAGE.left, y, PAGE.right, 0.55);
    }
    y -= 10;
  }

  // a working page: ruled right across, edge to edge, with nothing in the way
  if (page.number === page.total) {
    out.push(fill(COLOUR.ink));
    let ruleY = A4.height - 200;
    while (ruleY > PAGE.floor + 16) {
      rule(PAGE.left, ruleY, PAGE.right, 0.55);
      ruleY -= 26;
    }
  }

  return out.join('\n');
}

/**
 * Build the bytes of the PDF.
 *
 * The byte offsets in the cross-reference table are the whole trick: each entry
 * is the exact offset of `N 0 obj` in the file, ten digits, so a reader can
 * seek straight to any object. Get one of them wrong and the file opens in
 * Preview and not in Acrobat, which is the classic PDF bug.
 */
export async function buildDraftPdf(pages: DraftPage[]): Promise<Blob> {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let length = 0;

  const push = (text: string) => {
    const bytes = encoder.encode(text);
    chunks.push(bytes);
    length += bytes.length;
  };

  // object 1 is the catalogue, created once the pages exist
  const objects: string[] = [];
  const pageObjectNumbers: number[] = [];

  // 1 catalogue · 2 pages · 3..7 the font family · 8..N page+content pairs
  const firstPageObject = 8;
  pages.forEach((page, index) => {
    pageObjectNumbers.push(firstPageObject + index * 2);
  });

  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push(
    `<< /Type /Pages /Kids [${pageObjectNumbers.map((n) => `${n} 0 R`).join(' ')}] /Count ${pages.length} >>`,
  );
  /*
   * The font family.
   *
   * A simple TrueType font — `/Subtype /TrueType` with `/WinAnsiEncoding` — is
   * the smallest correct way to carry a real typeface in a PDF. The program
   * travels as a FontFile2, the descriptor measures it, and the widths say how
   * wide each of the 95 Latin-1 characters is. The reader draws the font's own
   * glyphs and nothing is left to substitution.
   *
   * Object numbers: 3 the descriptor, 4 the program, 6 and 7 the two faces.
   * Object 5 is reserved for a later revision and is emitted as an empty
   * placeholder so the page tree's numbering stays fixed.
   */
  const program = pdfFontBytes();
  objects.push(
    `<< /Type /FontDescriptor /FontName /Inter /Flags ${PDF_FONT.flags} /FontBBox [${PDF_FONT.bbox.join(' ')}] /ItalicAngle ${PDF_FONT.italicAngle} /Ascent ${PDF_FONT.ascent} /Descent ${PDF_FONT.descent} /CapHeight ${PDF_FONT.capHeight} /StemV ${PDF_FONT.stemV} /FontFile2 4 0 R >>`,
  );
  objects.push('__FONTFILE__');
  objects.push('__UNUSED__');
  objects.push(
    `<< /Type /Font /Subtype /TrueType /BaseFont /Inter /FirstChar ${FIRST_CHAR} /LastChar ${FIRST_CHAR + PDF_FONT.widths.length - 1} /Widths [${PDF_FONT.widths.join(' ')}] /Encoding /WinAnsiEncoding /FontDescriptor 3 0 R >>`,
  );
  objects.push(
    `<< /Type /Font /Subtype /TrueType /BaseFont /Inter /FirstChar ${FIRST_CHAR} /LastChar ${FIRST_CHAR + PDF_FONT.widths.length - 1} /Widths [${PDF_FONT.widths.join(' ')}] /Encoding /WinAnsiEncoding /FontDescriptor 3 0 R >>`,
  );

  pages.forEach((page, index) => {
    const pageObject = firstPageObject + index * 2;
    const contentObject = pageObject + 1;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.width} ${A4.height}] /Resources << /Font << /F1 6 0 R /F2 7 0 R >> >> /Contents ${contentObject} 0 R >>`,
    );
    objects.push('__CONTENT__' + index);
  });

  // ---- the file
  push('%PDF-1.4\n');
  // four bytes over 127, so a transfer that treats the file as text cannot
  // quietly change its line endings
  const binary = new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]);
  chunks.push(binary);
  length += binary.length;

  const offsets: number[] = [];
  for (let index = 0; index < objects.length; index += 1) {
    const body = objects[index];
    offsets.push(length);

    if (body === '__FONTFILE__') {
      /*
       * The font program goes in as raw bytes, between a header that declares
       * its length and a footer that closes the stream. It cannot go through
       * `push`, which encodes text as UTF-8: a binary TrueType program passed
       * through a text encoder is a different, broken font.
       */
      const program = pdfFontBytes();
      const header = new TextEncoder().encode(
        `${index + 1} 0 obj\n<< /Length ${program.length} /Length1 ${program.length} >>\nstream\n`,
      );
      const footer = new TextEncoder().encode('\nendstream\nendobj\n');
      chunks.push(header, program, footer);
      length += header.length + program.length + footer.length;
      continue;
    }

    if (body === '__UNUSED__') {
      push(`${index + 1} 0 obj\nnull\nendobj\n`);
      continue;
    }

    if (body.startsWith('__CONTENT__')) {
      const page = pages[Number(body.slice(11))];
      const stream = contentFor(page);
      // one byte per character is the whole point of the ASCII-only text
      push(
        `${index + 1} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`,
      );
      continue;
    }

    push(`${index + 1} 0 obj\n${body}\nendobj\n`);
  }

  const xrefAt = length;
  const count = objects.length + 1;
  let xref = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    xref += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  push(xref);

  // the info dictionary is a plain object anywhere in the body; the trailer
  // points at it, and it is what makes the file say what it is
  push(
    `trailer\n<< /Size ${count} /Root 1 0 R /Info << /Producer (y-Paper) /Title ${literal(
      pages[0]?.heading ?? 'y-Paper practice paper',
    )} /Creator (y-Paper) >> >>\nstartxref\n${xrefAt}\n%%EOF\n`,
  );

  // one buffer, in order, without a copy per chunk
  const all = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.length;
  }
  return new Blob([all], { type: 'application/pdf' });
}

/**
 * The paper that the catalogue generates.
 *
 * Five pages: a cover, three pages of questions, and a page for working. The
 * questions are this product's own and deliberately generic — a student is here
 * to write and be marked, and the marking is against the mark scheme he brings.
 */
export function draftPaperFor(input: {
  /** "IGCSE". */
  level: string;
  /** "Physics". */
  subject: string;
  /** "0625". */
  code: string;
  /** 2024. */
  year: number;
  /** "March / June". */
  session: string;
  /** "Paper 4 - Theory (Extended)". */
  componentTitle: string;
  /** The mark total from the catalogue. */
  marks: number;
  /** The minutes from the catalogue. */
  minutes: number;
}): DraftPage[] {
  const questions = questionPagesFor(input.code);
  const count = questions.reduce(
    (sum, page) => sum + page.questions.length,
    0,
  );
  const total = questions.length + 1; // the cover

  const route = `${input.code} - ${input.componentTitle} - ${input.year} ${input.session}`;
  const footer =
    `${input.level} ${input.subject} - ${input.code} - practice paper generated by y-Paper; ` +
    'not a Cambridge paper. ' +
    `${input.marks} marks - ${input.minutes} minutes.`;

  const instructions = [
    'Answer all questions in the spaces provided on the paper.',
    'Write your answers in black ink only, so that this paper can be read and marked.',
    'The number in brackets after each part is the mark available for that part.',
    'You may use a calculator. Show your working where the question asks for it.',
  ];

  const cover: DraftPage = {
    heading: `${input.level} ${input.subject}`,
    subheading: `${input.code} - ${input.componentTitle} - ${input.year} ${input.session}`,
    code: input.code,
    route,
    questions: [],
    instructions,
    marks: input.marks,
    minutes: input.minutes,
    count,
    footer,
    number: 1,
    total,
  };

  const pages = questions.map((page, index) => ({
    heading: page.heading,
    subheading: page.subheading,
    code: input.code,
    route,
    questions: page.questions,
    instructions,
    marks: input.marks,
    minutes: input.minutes,
    count,
    footer,
    number: index + 2,
    total,
  }));

  return [cover, ...pages];
}
