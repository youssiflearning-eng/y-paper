#!/usr/bin/env node
/**
 * Copies pdf.js' worker and its asset folders out of node_modules into public/
 * so the browser can load them. They are build inputs, not source, so they are
 * not committed.
 */
import { cp, mkdir, access } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const from = (p) => resolve(root, "node_modules/pdfjs-dist", p);
const to = (p) => resolve(root, "public", p);

try {
  await access(from("build/pdf.worker.min.mjs"));
} catch {
  console.log("pdfjs-dist is not installed; skipping the worker copy");
  process.exit(0);
}

await mkdir(to("pdfjs"), { recursive: true });
await cp(from("build/pdf.worker.min.mjs"), to("pdf.worker.min.mjs"));
for (const dir of ["wasm", "standard_fonts", "cmaps", "iccs"]) {
  await cp(from(dir), to(`pdfjs/${dir}`), { recursive: true });
}
console.log("pdf.js worker and assets copied into public/");
