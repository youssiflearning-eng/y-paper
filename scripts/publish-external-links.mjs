#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { validateManifest } from "./content-manifest.mjs";

const inputPath = path.resolve(process.cwd(), process.argv[2] ?? "content/manifest.sample.json");
const outputPath = path.resolve(process.cwd(), process.argv[3] ?? "src/data/external-resource-links.json");

let input;
try {
  input = JSON.parse(fs.readFileSync(inputPath, "utf8"));
} catch (error) {
  console.error(`Unable to read manifest: ${error.message}`);
  process.exit(2);
}

const result = validateManifest(input);
if (!result.valid) {
  console.error(JSON.stringify({ valid: false, errors: result.errors }, null, 2));
  process.exit(1);
}

const links = result.records
  .filter((record) => !record.placeholder && record.source_url)
  .map(({ id, board, level, subjectCode, year, session, paper, variant, documentType, title, source_url, topics, sourceQuestion }) => ({
    id, board, level, subjectCode, year, session, paper, variant, documentType, title,
    source_url, topics, sourceQuestion,
  }));

const output = {
  notice: "All links open at the rights-cleared source site. No PDFs are copied into Y-Paper.",
  items: links,
};
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);
console.log(`Published ${links.length} external resource link(s) to ${path.relative(process.cwd(), outputPath)}. No files were downloaded or uploaded.`);
