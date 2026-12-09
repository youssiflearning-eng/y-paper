#!/usr/bin/env node
/**
 * Builds src/lib/pmt.generated.json from Physics & Maths Tutor's own listings.
 *
 * PMT (physicsandmathstutor.com) hosts the Cambridge IGCSE past papers we point
 * at. Rather than guessing a URL pattern — which changes between years — this
 * script reads the pages PMT publishes, keeps the links that actually exist,
 * and checks every one of them answers before it is written out.
 *
 *   node scripts/fetch-pmt.mjs            # full run
 *   node scripts/fetch-pmt.mjs --no-check # skip the HEAD verification
 *
 * The output is a plain map from our paper slug to the two files PMT hosts:
 *
 *   0620-42-2024-on -> { qp: …question paper…, ms: …mark scheme… }
 *
 * Nothing is copied into the repository: the addresses stay on PMT's servers.
 */

import { writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(HERE, "../src/lib/pmt.generated.json");

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36";

const SUBJECTS = [
  { key: "chemistry", syllabus: "0620", slug: "gcse-chemistry" },
  { key: "biology", syllabus: "0610", slug: "gcse-biology" },
  { key: "physics", syllabus: "0625", slug: "gcse-physics" },
];

const PAPERS = [2, 4, 6];

const SESSIONS = new Map([
  ["june", "mj"],
  ["november", "on"],
  ["march", "fm"],
  ["february", "fm"],
]);

const check = !process.argv.includes("--no-check");

async function get(url) {
  const res = await fetch(url, {
    headers: { "user-agent": UA, accept: "text/html,application/pdf,*/*" },
    redirect: "follow",
    signal: AbortSignal.timeout(30_000),
  });
  return res;
}

/** Every PDF address on a listing page, decoded, de-duplicated. */
function pdfs(rawHtml) {
  // some pages hand the links over inside JSON, where the slashes are escaped
  const html = rawHtml.replace(/\\\//g, "/");
  const found = new Set();
  const add = (raw) => {
    let url = raw.replace(/&amp;/g, "&").trim();
    try {
      url = decodeURIComponent(url);
    } catch {}
    if (!/\.pdf$/i.test(url)) return;
    if (url.startsWith("/")) url = `https://pmt.physicsandmathstutor.com${url}`;
    if (!/^https:\/\//i.test(url)) return;
    found.add(url);
  };
  // PMT wraps each file in its own viewer: /pdf-pages/?pdf=<url-encoded>
  for (const m of html.matchAll(/pdf=([^"'&]+)/gi)) add(m[1]);
  // and some files are linked directly. PMT leaves the spaces in the href, so
  // the match has to allow them: only a quote or an angle bracket ends a URL.
  for (const m of html.matchAll(/https:\/\/pmt\.physicsandmathstutor\.com\/[^"'<>]+?\.pdf/gi)) add(m[0]);
  for (const m of html.matchAll(/\/download\/[^"'<>]+?\.pdf/gi)) add(m[0]);
  return [...found];
}

/** 0620-42-2024-on  <-  Chemistry, Paper 4, variant 2, June 2024 */
function slugFrom(url) {
  const decoded = decodeURIComponent(url);
  const file = decoded.split("/").pop() ?? "";
  const paperMatch = decoded.match(/\/Paper-(\d)\//);
  if (!paperMatch) return null;
  const paper = Number(paperMatch[1]);
  if (!PAPERS.includes(paper)) return null;
  if (/\(9-1\)/i.test(file)) return null; // 0971 sits in the same folder; different syllabus
  const subjectMatch = decoded.match(/\/download\/(Chemistry|Biology|Physics)\//);
  if (!subjectMatch) return null;
  const subject = SUBJECTS.find((s) => s.key === subjectMatch[1].toLowerCase());
  if (!subject) return null;

  const m = file.match(/(June|November|March|February)\s+(\d{4})(?:\s+\(9-1\))?(?:\s+\(v(\d)\))?\s+(QP|MS)/i);
  if (!m) return null;
  const sessionId = SESSIONS.get(m[1].toLowerCase());
  if (!sessionId) return null;
  const year = Number(m[2]);
  // everything PMT publishes for the three syllabuses: it reaches back to 2002
  // and forward to whatever series has just been released
  if (year < 2002 || year > 2031) return null;
  const variant = m[3] ? Number(m[3]) : 1;
  const kind = m[4].toUpperCase();

  return {
    slug: `${subject.syllabus}-${paper}${variant}-${year}-${sessionId}`,
    kind,
    url,
  };
}

/** "ok" if the file answers, "gone" if the host says it is not there, "unknown" otherwise. */
async function head(url) {
  try {
    let res = await fetch(url, {
      method: "HEAD",
      headers: { "user-agent": UA },
      redirect: "follow",
      signal: AbortSignal.timeout(20_000),
    });
    if (res.status === 405 || res.status === 403) {
      // some hosts refuse HEAD but serve GET
      res = await fetch(url, {
        headers: { "user-agent": UA, range: "bytes=0-1" },
        redirect: "follow",
        signal: AbortSignal.timeout(20_000),
      });
    }
    if (res.status === 404 || res.status === 410) return "gone";
    if (!res.ok && res.status !== 206) return "unknown";
    const type = res.headers.get("content-type") ?? "";
    if (!type || type.includes("pdf") || type.includes("octet-stream")) return "ok";
    return "unknown";
  } catch {
    return "unknown";
  }
}

async function pool(items, size, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

async function main() {
  /** @type {Map<string, {qp?: string, ms?: string}>} */
  const table = new Map();
  const listing = [];
  let networkFailures = 0;

  for (const subject of SUBJECTS) {
    for (const paper of PAPERS) {
      const candidates = [
        `https://www.physicsandmathstutor.com/past-papers/${subject.slug}/cie-igcse-paper-${paper}/`,
        `https://www.physicsandmathstutor.com/past-papers/igcse-${subject.key}/cie-igcse-paper-${paper}/`,
      ];
      let html = null;
      let used = null;
      for (const url of candidates) {
        try {
          const res = await get(url);
          const body = res.ok ? await res.text() : "";
          console.log(`try ${res.status} ${body.length}b ${url}`);
          if (res.ok && body.length > 5000) {
            html = body;
            used = url;
            break;
          }
        } catch (err) {
          networkFailures += 1;
          console.log(`miss ${err.message} ${url}`);
          // no route to PMT at all from this machine: stop asking, keep the list
          if (networkFailures >= 2 && table.size === 0) {
            console.log("cannot reach Physics & Maths Tutor from here — keeping the existing list");
            return;
          }
        }
      }
      if (!html) {
        listing.push({ page: `${subject.key} paper ${paper}`, urls: 0 });
        console.log(`!! no listing page for ${subject.key} paper ${paper}`);
        continue;
      }

      const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) ?? [, ""])[1].trim().slice(0, 90);
      const files = pdfs(html);
      console.log(
        `${subject.key} p${paper}: ${html.length}b title="${title}" pdfs=${files.length} download=${html.includes("/download/")}`,
      );
      // what is the most recent paper this listing actually offers, and what is
      // it called? Printed so a gap in the catalogue (a series PMT has not
      // posted yet, or a filename we fail to read) is visible in the build log
      // instead of quietly shrinking the library.
      let newestYear = 0;
      let newestName = "";
      for (const url of files) {
        const name = decodeURIComponent(url).split("/").pop() ?? "";
        const y = name.match(/(June|November|March|February)\s+(\d{4})/i);
        if (y && Number(y[2]) > newestYear) {
          newestYear = Number(y[2]);
          newestName = name;
        }
      }
      let kept = 0;
      for (const url of files) {
        const parsed = slugFrom(url);
        if (!parsed) continue;
        const entry = table.get(parsed.slug) ?? {};
        // keep the shortest address for a given role: PMT sometimes re-publishes
        // the same paper under a longer, duplicated name
        const key = parsed.kind === "QP" ? "qp" : "ms";
        const current = entry[key];
        if (!current || url.length < current.length) entry[key] = url;
        table.set(parsed.slug, entry);
        kept += 1;
      }
      listing.push({ page: `${subject.key} paper ${paper}`, urls: files.length, kept });
      console.log(
        `${subject.key} paper ${paper}: ${files.length} files, ${kept} matched, newest=${newestYear} "${newestName}"`,
      );
    }
  }

  if (table.size === 0) {
    console.error("no papers found — leaving the existing generated file alone");
    process.exit(0);
  }

  let verified = 0;
  let dropped = 0;
  let unverified = 0;
  if (check) {
    const entries = [...table.entries()];
    const urls = [];
    for (const [, v] of entries) {
      if (v.qp) urls.push([v, "qp"]);
      if (v.ms) urls.push([v, "ms"]);
    }
    console.log(`checking ${urls.length} files…`);
    await pool(urls, 8, async ([entry, key]) => {
      const url = entry[key];
      if (!url) return;
      const state = await head(url);
      if (state === "ok") {
        verified += 1;
      } else if (state === "gone") {
        delete entry[key];
        dropped += 1;
      } else {
        unverified += 1;
      }
    });
    for (const [slug, entry] of [...table.entries()]) {
      if (!entry.qp) table.delete(slug);
    }
    console.log(`verified ${verified}, gone ${dropped}, unverifiable ${unverified}`);
  }

  const papers = {};
  for (const [slug, entry] of [...table.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    papers[slug] = entry.ms ? { qp: entry.qp, ms: entry.ms } : { qp: entry.qp };
  }

  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(
    OUT,
    JSON.stringify(
      {
        source: "Physics & Maths Tutor — https://www.physicsandmathstutor.com",
        generatedAt: new Date().toISOString().slice(0, 10),
        verified,
        unverified,
        count: Object.keys(papers).length,
        listing,
        papers,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(`wrote ${Object.keys(papers).length} papers to ${OUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
