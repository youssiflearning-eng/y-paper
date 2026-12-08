# Y-Paper

An IGCSE past-paper app, designed around “The Marking Desk”.

## Local development

```bash
npm install
npm run dev
```

## Firebase setup (Google sign-in + private cloud sync)

Y-Paper uses Firebase Authentication for Google sign-in only and Cloud Firestore for student data. Each account's documents are stored below `users/{uid}/...`; the included Firestore rules deny access to any other user's data. Since this data is stored in Firestore rather than only in browser storage, signing into the same Google account on another device loads that account's saved data.

1. Create a Firebase project and register a Web app.
2. In **Authentication → Sign-in method**, enable **Google**. Add your local and production hostnames under **Authentication → Settings → Authorized domains**.
3. Create a **Cloud Firestore** database. Publish the contents of [`firestore.rules`](./firestore.rules) in **Firestore Database → Rules**.
4. Copy `.env.example` to `.env.local` and fill in the six web-app config values from **Project settings → Your apps → SDK setup and configuration**.
5. Add those same six `NEXT_PUBLIC_FIREBASE_*` values to the Vercel project's Production, Preview, and Development environments, then redeploy.

The web config values are public Firebase project identifiers, not server credentials. Never put a service-account key in the browser or commit `.env.local`.

### Data model

- `users/{uid}` — profile and timestamps
- `users/{uid}/attempts/{attemptId}` — answer history / recent marks
- `users/{uid}/progress/{subject}` — per-topic progress
- `users/{uid}/mistakes/{mistakeId}` — mistake notebook (reserved collection)
- `users/{uid}/streak/current` — daily streak state (reserved document)

The data helpers are in `src/lib/userData.ts`. Connect app actions to `recordAttempt` and `saveSubjectProgress`, then load the matching account's records with `getRecentAttempts` and `getSubjectProgress`. Firestore retains data until it is explicitly deleted; this app does not configure automatic expiry.
