import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const subjectCatalog = JSON.parse(fs.readFileSync(path.join(repositoryRoot, "src/data/cambridge-subjects.json"), "utf8"));

export const DOCUMENT_TYPES = [
  "QP", "MS", "ER", "Insert", "Source booklet", "Audio", "Data booklet",
  "Grade thresholds", "Specimen", "Notes",
];
export const EXAM_SESSIONS = ["feb-march", "may-june", "oct-nov"];
const PERMITTED_RIGHTS_VALUES = ["user-provided", "licensed", "permission-link", "placeholder"];
const VALID_FILE_ROOT = path.join(repositoryRoot, "content/files");

function addError(errors, index, field, message) {
  errors.push({ row: index + 1, field, message });
}

/** Validate metadata only; never fetch external links or scrape exam-board sites. */
export function validateManifest(manifest, { fileExists = fs.existsSync } = {}) {
  const errors = [];
  const warnings = [];
  if (!Array.isArray(manifest)) {
    return { valid: false, errors: [{ row: 0, field: "manifest", message: "Expected a JSON array of document records." }], warnings, records: [] };
  }

  const ids = new Set();
  const records = [];
  manifest.forEach((record, index) => {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      addError(errors, index, "record", "Expected an object.");
      return;
    }
    const { id, board, level, subjectCode, year, session, paper, variant, documentType, rights, source_url, file_path, placeholder } = record;
    if (typeof id !== "string" || !/^[a-z0-9][a-z0-9-]{2,80}$/.test(id)) addError(errors, index, "id", "Use a unique lowercase slug (letters, numbers and hyphens). ");
    else if (ids.has(id)) addError(errors, index, "id", `Duplicate id '${id}'.`);
    else ids.add(id);

    if (board !== "cambridge") addError(errors, index, "board", "This first release imports Cambridge only.");
    if (level !== "igcse") addError(errors, index, "level", "This first release imports IGCSE only.");
    if (!subjectCatalog.subjects.some((subject) => subject.code === String(subjectCode))) addError(errors, index, "subjectCode", `Unknown Cambridge IGCSE subject code '${subjectCode}'.`);
    if (!Number.isInteger(year) || year < 1950 || year > new Date().getUTCFullYear() + 1) addError(errors, index, "year", "Year must be a plausible four-digit exam year.");
    if (!EXAM_SESSIONS.includes(session)) addError(errors, index, "session", `Use one of: ${EXAM_SESSIONS.join(", ")}.`);
    if (!Number.isInteger(paper) || paper < 1 || paper > 9) addError(errors, index, "paper", "Paper number must be an integer from 1 to 9.");
    if (!Number.isInteger(variant) || variant < 1 || variant > 9) addError(errors, index, "variant", "Variant must be an integer from 1 to 9.");
    if (!DOCUMENT_TYPES.includes(documentType)) addError(errors, index, "documentType", `Use one of: ${DOCUMENT_TYPES.join(", ")}.`);
    if (!PERMITTED_RIGHTS_VALUES.includes(rights)) addError(errors, index, "rights", `Use one of: ${PERMITTED_RIGHTS_VALUES.join(", ")}.`);

    const hasSource = typeof source_url === "string" && source_url.trim().length > 0;
    const hasFile = typeof file_path === "string" && file_path.trim().length > 0;
    if (placeholder === true) {
      if (rights !== "placeholder") addError(errors, index, "rights", "Placeholder records must use rights='placeholder'.");
      if (hasSource || hasFile) addError(errors, index, "source", "A placeholder must not point to a non-verified file or URL.");
      warnings.push({ row: index + 1, field: "placeholder", message: "Metadata only; no paper or mark scheme will be published." });
    } else {
      if (rights === "placeholder") addError(errors, index, "rights", "A real document needs a permitted source/rights declaration.");
      if (hasSource === hasFile) addError(errors, index, "source", "Provide exactly one of source_url or file_path.");
      if (hasSource) {
        try {
          const url = new URL(source_url);
          if (!["http:", "https:"].includes(url.protocol)) addError(errors, index, "source_url", "Only HTTP(S) links are accepted.");
        } catch {
          addError(errors, index, "source_url", "Enter a valid absolute HTTP(S) URL.");
        }
      }
      if (hasFile) {
        const resolved = path.resolve(VALID_FILE_ROOT, file_path);
        if (!resolved.startsWith(`${VALID_FILE_ROOT}${path.sep}`)) addError(errors, index, "file_path", "File path must stay inside content/files.");
        else if (!fileExists(resolved)) addError(errors, index, "file_path", `File not found: ${file_path}`);
      }
    }

    if (Array.isArray(record.topics) && record.topics.some((topic) => typeof topic !== "string" || !topic.trim())) {
      addError(errors, index, "topics", "Topic tags must be non-empty strings.");
    }
    if (record.sourceQuestion && (!Number.isInteger(record.sourceQuestion) || record.sourceQuestion < 1)) {
      addError(errors, index, "sourceQuestion", "Source question must be a positive integer.");
    }

    if (errors.every((error) => error.row !== index + 1)) {
      records.push({
        id,
        board,
        level,
        subjectCode: String(subjectCode),
        year,
        session,
        paper,
        variant,
        documentType,
        title: String(record.title ?? ""),
        rights,
        source_url: hasSource ? source_url.trim() : null,
        file_path: hasFile ? file_path : null,
        placeholder: placeholder === true,
        topics: Array.isArray(record.topics) ? record.topics : [],
        sourceQuestion: record.sourceQuestion ?? null,
      });
    }
  });

  return { valid: errors.length === 0, errors, warnings, records };
}

export function resolveManifestPath(file) {
  return path.resolve(process.cwd(), file);
}
