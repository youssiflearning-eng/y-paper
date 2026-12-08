# Y-Paper

An IGCSE revision workspace built with Next.js, React, TypeScript and Firebase.

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Firebase setup

Y-Paper uses Google sign-in only. Firestore stores each student's profile and setup preferences (exam board, chosen subjects, optional exam dates and target grades), topic status, self-assessed practice marks and notebook notes under `users/{uid}/...`, with real-time listeners so the same Google account sees its work on other devices.

1. Enable **Google** under Firebase Authentication → Sign-in method.
2. Add `y-paper.vercel.app` and `localhost` under Authentication → Settings → Authorized domains.
3. Create a Cloud Firestore database and publish [`firestore.rules`](./firestore.rules) in Firestore Database → Rules.
4. Copy the Firebase web config values to `.env.local` and the Vercel project's Production, Preview and Development environments.

The web config values are public Firebase identifiers, not server credentials. Never put a service-account key in the browser or commit `.env.local`.

## Current study desk

- `/app` — Google sign-in, first-run subject and exam-plan setup, personalized dashboard, topic search/checklist/overview map, timed Mathematics sample practice, self-assessed marks, and a per-user synced mistake notebook. Update your subject choices with **Edit desk** / **Setup**.
- `/` — public product home, subject links and sign-in entry.
- `/privacy` and `/terms` — draft notices that still need the operator's contact and data-deletion process before wider public launch.

The bundled topic counts and single Mathematics practice question are starter/sample data, not a complete official past-paper library. The selected board is saved for personalisation, but board-matched content is not available yet; current sample topic codes are Cambridge codes. Full past-paper/mark-scheme/examiner-report ingestion, PDF annotation, offline downloads, flashcards, and grade-boundary calculations need verified content and further implementation before being advertised as available.
