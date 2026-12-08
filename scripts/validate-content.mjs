#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { validateManifest } from "./content-manifest.mjs";

const [, , manifestPath, ...flags] = process.argv;
if (!manifestPath || flags.includes("--help")) {
  console.log("Usage: node scripts/validate-content.mjs <manifest.json> [--report <path>]\n\nValidates local metadata only. It does not download, scrape, upload, or publish files.");
  process.exit(manifestPath ? 0 : 2);
}

const fullPath = path.resolve(process.cwd(), manifestPath);
let manifest;
try {
  manifest = JSON.parse(fs.readFileSync(fullPath, "utf8"));
} catch (error) {
  console.error(`Could not read JSON manifest: ${error.message}`);
  process.exit(2);
}

const result = validateManifest(manifest);
const report = {
  manifest: path.relative(process.cwd(), fullPath),
  valid: result.valid,
  totalRows: Array.isArray(manifest) ? manifest.length : 0,
  readyRecords: result.records.filter((record) => !record.placeholder).length,
  placeholders: result.records.filter((record) => record.placeholder).length,
  errors: result.errors,
  warnings: result.warnings,
};
console.log(JSON.stringify(report, null, 2));

const reportIndex = flags.indexOf("--report");
if (reportIndex !== -1 && flags[reportIndex + 1]) {
  const reportPath = path.resolve(process.cwd(), flags[reportIndex + 1]);
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`\nReport written to ${path.relative(process.cwd(), reportPath)}`);
}

process.exitCode = result.valid ? 0 : 1;
