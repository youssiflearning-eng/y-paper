import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateManifest } from "./content-manifest.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sample = JSON.parse(fs.readFileSync(path.join(root, "content/manifest.sample.json"), "utf8"));

test("sample manifest passes and is explicitly marked as placeholders", () => {
  const result = validateManifest(sample);
  assert.equal(result.valid, true);
  assert.equal(result.records.length, 2);
  assert.equal(result.records.every((record) => record.placeholder), true);
  assert.equal(result.warnings.length, 2);
});

test("rejects another board and duplicate identifiers", () => {
  const result = validateManifest([
    { ...sample[0], board: "edexcel" },
    { ...sample[1], id: sample[0].id },
  ]);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((item) => item.field === "board"));
  assert.ok(result.errors.some((item) => item.message.includes("Duplicate id")));
});

test("rejects bad hierarchy fields and unknown subject codes", () => {
  const result = validateManifest([{ ...sample[0], session: "summer", subjectCode: "9999", variant: 0 }]);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((item) => item.field === "session"));
  assert.ok(result.errors.some((item) => item.field === "subjectCode"));
  assert.ok(result.errors.some((item) => item.field === "variant"));
});

test("accepts an explicitly permitted external source without fetching it", () => {
  const record = { ...sample[0], rights: "permission-link", placeholder: false, source_url: "https://example.org/paper.pdf" };
  delete record.file_path;
  const result = validateManifest([record]);
  assert.equal(result.valid, true);
  assert.equal(result.records[0].source_url, record.source_url);
});

test("rejects local paper files because the catalogue is link-only", () => {
  const record = { ...sample[0], rights: "user-provided", placeholder: false, file_path: "paper.pdf" };
  delete record.source_url;
  const result = validateManifest([record]);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((item) => item.field === "file_path" && item.message.includes("link-only")));
});
