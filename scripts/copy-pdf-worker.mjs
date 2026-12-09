/**
 * pdf.js ships its worker as a separate file. We serve it from our own origin
 * (no third-party script, no CDN), so it is copied into public/ before a build.
 */
import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const source = resolve(root, 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs');
const target = resolve(root, 'public/pdf.worker.min.mjs');

await mkdir(dirname(target), { recursive: true });
await copyFile(source, target);
console.log('pdf.worker.min.mjs → public/');
