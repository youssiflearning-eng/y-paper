# Y-Paper

A Cambridge IGCSE revision app built with Next.js, React, TypeScript and Firebase. This repository is in Phase 1; sample records are explicitly labelled and do not represent a complete past-paper library.

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Google sign-in and private student data

The current deployment uses Firebase Authentication (Google provider) and Cloud Firestore. User profiles, Cambridge IGCSE setup preferences, topic status, self-assessed sample marks and personal notes are stored under `users/{uid}/...`, isolated by [`firestore.rules`](./firestore.rules).

1. Enable **Google** in Firebase Authentication → Sign-in method.
2. Add `y-paper.vercel.app` and `localhost` under Authentication → Settings → Authorized domains.
3. Create Cloud Firestore and publish [`firestore.rules`](./firestore.rules) in Firestore Database → Rules.
4. Put the Firebase web config in `.env.local` and in the Vercel project's Production, Preview and Development environments.

Firebase web config values are public identifiers, not server credentials. Never put a service-account key in the browser or commit `.env.local`.

## Phase 1 surface currently implemented

- `/` — compact public landing page with Google sign-in as its only product action, the Y-Paper SVG wordmark, reduced-motion-safe reveals and a small refractive-glass illustration.
- `/app` — Google sign-in; first-login wizard for Cambridge IGCSE, subjects grouped by category, core/extended tier where applicable, exam session/year, optional target grades and dates, and an on-screen nudge preference. Existing users can edit subjects in the app.
- Per-account dashboard, topic checklist/search, a small topic progress map, one clearly identified Mathematics demonstration question, self-awarded marks, and private notes.
- An in-app past-paper list with subject/year/session/paper/document filters. It opens a supplied `source_url` in a new tab; PDFs remain hosted by the source provider. The current manifest has no real paper URLs yet.
- Cambridge discovery catalogue lives in [`src/data/cambridge-subjects.json`](./src/data/cambridge-subjects.json). Catalogue entries do not imply that paper files or notes have been imported.

## Content manifest validation

The content pipeline checks Cambridge IGCSE hierarchy fields, subject codes, document types, rights declarations and external URLs. It rejects local paper files, and never downloads or scrapes source sites. `content:publish` builds a small static index of approved `source_url` links for the app; it does not copy PDFs into the repo or a database. At the moment the sample manifest has placeholders only, so the published link index is empty.

```bash
npm run content:validate
npm run content:publish
node scripts/validate-content.mjs content/manifest.sample.json --report content/validation-report.json
npm test
```

For real documents, put files in `content/files/` and add a `file_path`, or add a `source_url` only when you have permission to link to it. Replace `rights: "placeholder"` with an accurate permission declaration. Do not add exam-board materials without the right to store or link them. The current sample manifest contains metadata-only placeholders; it contains no past-paper PDFs.

## Still required to complete Phase 1

- A user-provided archive of materials you have permission to use, plus the missing brand-logo source file if you want a specific logo rather than the included Y-Paper SVG wordmark.
- The detailed past-paper/topic navigation, searchable document viewer, question-level marks and verified notes/material records.
- Backend decision for the new brief: the deployed app currently uses Firebase from the earlier setup. PostgreSQL/Supabase or Neon migration has not been made; it needs an enabled backend connection and database configuration.
- Privacy/terms owner contact and data deletion process before wider launch.

No exam-board site was scraped or bulk-downloaded. The current example topic list and single sample question are illustrative, not a complete official syllabus or question bank.
