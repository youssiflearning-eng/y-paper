/**
 * Builds the landing hero's sample page and the fixture the hero plays back.
 *
 * One source of truth: the printed page image and the fixture are generated from
 * the same geometry, so the handwriting, the highlight bands and the scores can
 * never drift apart.
 *
 * The sample page is a y-Paper ORIGINAL. No Cambridge paper, mark scheme or
 * examiner report is used anywhere in this product.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');

const PAGE = { w: 595, h: 842 };

const GEOMETRY = {
  label: { x: 56, y: 44, text: 'y-Paper original', size: 8, fill: '#6b7280' },
  title: { x: 56, y: 76, text: 'Physics · Paper 2 · Question 3', size: 13, weight: 700, fill: '#111827' },
  stem: [
    { x: 56, y: 112, text: 'A ball of mass 0.20 kg is released from rest and falls vertically.' },
    { x: 56, y: 128, text: 'Take g = 9.8 N/kg.' },
  ],
  partA: {
    label: { x: 56, y: 162, text: '(a)' },
    text: { x: 78, y: 162, text: 'State the force on the ball and give its size.' },
    bracket: { cx: 528, y: 160, text: '[2]' },
    rule: { x1: 78, x2: 500, y: 188 },
  },
  partB: {
    label: { x: 56, y: 236, text: '(b)' },
    text: [
      { x: 78, y: 236, text: 'The ball is dropped from a height of 20 m.' },
      { x: 78, y: 252, text: 'Calculate the work done by gravity.' },
    ],
    bracket: { cx: 528, y: 234, text: '[3]' },
    rule: { x1: 78, x2: 500, y: 272 },
  },
};

const HANDWRITING = [
  {
    id: 'w1',
    text: 'Weight = 0.20 × 9.8 = 1.96 N',
    box: { x: 84, y: 170, w: 230, h: 18 },
    size: 13,
  },
  {
    id: 'w2',
    text: 'W = mgh = 0.20 × 9.8 × 20 = 39',
    box: { x: 84, y: 256, w: 205, h: 18 },
    size: 13,
  },
];

const SPEC = {
  page: { width: PAGE.w, height: PAGE.h },
  items: [
    {
      qid: '3(a)',
      page: 1,
      awarded: 2,
      max: 2,
      verdict: 'correct',
      bands: [{ x0: 80, y0: 167, x1: 320, y1: 191 }],
      score: { text: '2/2', x: 543, y: 155, color: 'green' },
      card: null,
    },
    {
      qid: '3(b)',
      page: 1,
      awarded: 1,
      max: 3,
      verdict: 'wrong',
      bands: [{ x0: 80, y0: 253, x1: 295, y1: 277 }],
      score: { text: '1/3', x: 543, y: 229, color: 'red' },
      card: {
        x: 330,
        y: 236,
        width: 170,
        tag: '[3(b)] · −2 marks',
        issue: 'The unit is missing: the mark scheme wants the answer in joules.',
        correction: 'W = mgh = 0.20 × 9.8 × 20 = 39.2 J',
        tip: 'Write the unit every time.',
      },
    },
  ],
  total: { awarded: 3, max: 5 },
};

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function textEl(t, size = 11, fill = '#111827', weight = 400) {
  return `<text x="${t.x}" y="${t.y}" font-family="DejaVu Sans, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(t.text)}</text>`;
}

function svg() {
  const parts = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE.w * 2}" height="${PAGE.h * 2}" viewBox="0 0 ${PAGE.w} ${PAGE.h}">`);
  parts.push(`<rect width="${PAGE.w}" height="${PAGE.h}" fill="#ffffff"/>`);

  parts.push(textEl(GEOMETRY.label, GEOMETRY.label.size, GEOMETRY.label.fill));
  parts.push(textEl(GEOMETRY.title, GEOMETRY.title.size, GEOMETRY.title.fill, GEOMETRY.title.weight));

  for (const line of GEOMETRY.stem) parts.push(textEl(line, 11));
  parts.push(textEl(GEOMETRY.partA.label, 11, '#111827', 700));
  parts.push(textEl(GEOMETRY.partA.text, 11));
  parts.push(textEl(GEOMETRY.partB.label, 11, '#111827', 700));
  for (const line of GEOMETRY.partB.text) parts.push(textEl(line, 11));

  // the printed marks boxes
  parts.push(
    `<text x="${GEOMETRY.partA.bracket.cx}" y="${GEOMETRY.partA.bracket.y}" text-anchor="middle" font-family="DejaVu Serif, serif" font-size="10" fill="#111827">[2]</text>`,
  );
  parts.push(
    `<text x="${GEOMETRY.partB.bracket.cx}" y="${GEOMETRY.partB.bracket.y}" text-anchor="middle" font-family="DejaVu Serif, serif" font-size="10" fill="#111827">[3]</text>`,
  );

  // the dotted answer rules
  for (const rule of [GEOMETRY.partA.rule, GEOMETRY.partB.rule]) {
    parts.push(
      `<line x1="${rule.x1}" y1="${rule.y}" x2="${rule.x2}" y2="${rule.y}" stroke="#9aa5a1" stroke-width="0.8" stroke-dasharray="1.6 3.2" stroke-linecap="round"/>`,
    );
  }

  parts.push('</svg>');
  return parts.join('\n');
}

const outDir = resolve(root, 'public/landing');
await mkdir(outDir, { recursive: true });

const buffer = Buffer.from(svg());
const webp = await sharp(buffer, { density: 144 }).webp({ quality: 80, effort: 6 }).toBuffer();
await writeFile(resolve(outDir, 'sample-page.webp'), webp);

const fixture = {
  sample: '/landing/sample-page.webp',
  page: { width: PAGE.w, height: PAGE.h },
  handwriting: HANDWRITING,
  spec: SPEC,
};
await writeFile(
  resolve(outDir, 'landing-fixture.json'),
  `${JSON.stringify(fixture, null, 1)}\n`,
);

console.log(`sample-page.webp  ${(webp.length / 1024).toFixed(1)} KB`);
console.log(`landing-fixture.json  ${(JSON.stringify(fixture).length / 1024).toFixed(1)} KB`);
