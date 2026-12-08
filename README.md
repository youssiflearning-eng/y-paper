# Y-Paper

An IGCSE revision workspace built with Next.js, React, TypeScript and Firebase.

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Firebase setup

Y-Paper uses Google sign-in only. Firestore stores each student's profile, topic status, self-assessed practice marks and notebook notes under `users/{uid}/...`, with real-time listeners so the same Google account sees its work on other devices.

1. Enable **Google** under Firebase Authentication → Sign-in method.
2. Add `y-paper.vercel.app` and `localhost` under Authentication → Settings → Authorized domains.
3. Create a Cloud Firestore database and publish [`firestore.rules`](./firestore.rules) in Firestore Database → Rules.
4. Copy the Firebase web config values to `.env.local` and the Vercel project's Production, Preview and Development environments.

The web config values are public Firebase identifiers, not server credentials. Never put a service-account key in the browser or commit `.env.local`.

## Current study desk

- `/app` — Google sign-in, subject topic tracker, timed practice room with self-assessed sample marks, and a per-user synced mistake notebook.
- `/` — public product home, subject links and sign-in entry.
- `/privacy` and `/terms` — draft notices that still need the operator's contact and data-deletion process before wider public launch.

The bundled topic counts and practice question are starter/sample data, not a complete official past-paper library. Add verified question-bank content before presenting it as official exam material.
