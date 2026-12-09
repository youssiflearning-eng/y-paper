# y-Paper

Choose a paper, write your answers on the page, and have it marked page by page.

| Route | What it is | Signed in? |
|---|---|---|
| `/` | The landing page: the wordmark, the demonstration on a tablet, the catalogue, how it works, what comes back, **Continue with Google** | No |
| `/papers` | The catalogue and the picker: subject → year → session → paper. The catalogue is readable signed out; opening a paper asks for the sign-in and comes straight back | No, mostly |
| `/dashboard` | The dashboard: the greeting, the four real numbers, the papers already open, and the next paper to start | Yes |
| `/p/[code]/[year]/[session]/[component]` | The workspace: the paper, the black pen, the eraser, **Mark this page**, the quota chip, the correction on the right | Yes |
| `/settings` | One item: delete my account and my papers | Yes |
| `/api/*` | `/api/quota`, `/api/stats`, `/api/papers/[paperId]/pages/[page]/mark`, `/api/account` | Yes |

The app's bar is the same on every signed-in page — wordmark, Dashboard,
Papers, Settings, account — so moving between them never redraws the chrome.

The platform is **Firebase**: Firebase Auth (Google only) for sign-in, Cloud
Firestore for the student's papers, ink, marking runs and the quota ledger, and
Cloud Storage for the question paper, the mark scheme and the marked PDF.

The student-facing name for the AI is always **Y-Paper AI**. No provider, model
or version appears in the interface, in the metadata, in the PDF, in the client
bundle or in any accessible name. `lib/brand.ts` is the only place the name
lives, and `tests/naming.test.ts` proves it.

---

## 1. What is already working, and what you have to add

| Piece | State |
|---|---|
| The three screens, the landing hero, the picker, the workspace, the correction panel | Done |
| Firebase Auth (Google), Firestore, Cloud Storage, the security rules | Done — needs your project enabled and the rules deployed (section 2.4) |
| The quota: five pages per rolling 24 hours, claimed atomically, refunded on failure | Done, and proved against a real Firestore (section 3) — needs the service account |
| The marking model | **Needs one key from you** (section 5) |
| The Python annotator worker | **Needs deploying from you** (section 6) |

Nothing in this repository talks to a database, a bucket or a model until those
three secrets are in place. Until then the app signs in, writes, and says
plainly that it cannot mark yet.

Nothing above needs a database you have to run, a bucket you have to create, or
an OAuth application to register: the Firebase project `y-papers` already
exists, and its web configuration is already in the deployment.

---

## 2. The Firebase project

The project is `y-papers` (`https://console.firebase.google.com/project/y-papers`).

### 2.1 Turn the services on

1. **Authentication** → **Get started** → **Sign-in method** → **Google** → enable
   it, and give it a support email and a public-facing name (`y-Paper`).
   Nothing else is needed: the browser gets an OAuth client from the project
   automatically, so there is no client id or client secret in this repository.
2. **Firestore Database** → **Create database** → production mode.
3. **Storage** → **Get started**. The bucket is `y-papers.firebasestorage.app`.
4. **Authentication** → **Settings** → **Authorized domains** → add
   `y-paper.vercel.app` and your own domain if you have one.

### 2.2 The web configuration

These six values are public by design — they are in every Firebase web app, and
they are protected by the security rules rather than by secrecy. They are
already set on the Vercel project:

```
NEXT_PUBLIC_FIREBASE_API_KEY
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
NEXT_PUBLIC_FIREBASE_PROJECT_ID
NEXT_PUBLIC_FIREBASE_APP_ID
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
```

For local development, copy `.env.example` to `.env.local` and fill them in from
**Project settings** → **Your apps** → **Web app** → *SDK setup and
configuration* → *Config*.

### 2.3 The service account (this is what makes the quota trustworthy)

The server has to be the record of the quota ledger, the marking runs and the
marked PDF. A browser cannot be trusted with that, so the server signs in with a
service account, and the service account bypasses the security rules.

1. **Project settings** → **Service accounts** → **Generate new private key**
   (the role `Firebase Admin` is enough, and it is already selected).
2. Download the JSON file.
3. Put it on the deployment as one variable — **not** in the repository:

```bash
# from the repository, with the Vercel CLI
printf '%s' "$(cat /path/to/y-papers-xxxx.json)" \
  | vercel env add FIREBASE_SERVICE_ACCOUNT_JSON --environment production,preview --sensitive --yes
```

   Or, if you prefer three variables instead of one blob:

```bash
printf '%s' 'firebase-adminsdk-xxxxx@y-papers.iam.gserviceaccount.com' \
  | vercel env add FIREBASE_CLIENT_EMAIL --environment production,preview --sensitive --yes
printf '%s' '-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----\n' \
  | vercel env add FIREBASE_PRIVATE_KEY --environment production,preview --sensitive --yes
```

The code accepts either form (`lib/firebase/server.ts`). The private key is
written with real `\n` line breaks; a key pasted as one long line is repaired
automatically.

Until the service account is there, the app still signs in, still writes, still
marks nothing: the mark route answers `503` and the quota chip shows nothing
rather than a guess.

### 2.4 Deploy the rules

The rules are the ownership policy: *your own, and nobody else's*. They are in
`firestore.rules` and `storage.rules`.

```bash
npm i -g firebase-tools
firebase login
firebase use y-papers
firebase deploy --only firestore:rules,storage
```

The browser may write the student's own papers, ink and files. It may **not**
write the marking runs or the quota ledger: those are the server's record.

---

## 3. The quota: five pages per rolling 24 hours

The limit is server-authoritative:

- The count is derived from the ledger on every read (`GET /api/quota`), never
  from a counter in the browser.
- The claim happens inside one Firestore transaction
  (`lib/quota.ts`), so ten parallel requests produce five pages and five `429`s.
- A page that produced no marking — the model failed, or the answer did not
  survive the validator — is marked as released. It stops counting against the
  limit and the student may take that page again, so a failed page costs
  nothing.
- A repeated request with the same idempotency key returns the same claim
  instead of a second one.
- A request whose ink version is stale is refused with `409` before anything is
  claimed.

`QUOTA_LIMIT` (default `5`) is the only thing that sets the number, and it is
read from the server's own configuration.

The ledger is `users/{uid}/quotaClaims/{claimId}`, one row per claim, with the
state on the row (`reserved`, `committed`, `released`). The rules let the owner
read it and nobody write it.

The transaction is proved against a real Firestore, not only on paper:

```bash
npm run test:firebase   # starts a local Firestore and runs tests/firestore-quota.test.ts
```

Those tests claim five pages in parallel and show that the sixth is refused,
that the same request twice is one claim, that a released page can be taken
again, and that one student's pages never touch another's.

---

## 4. Local development

```bash
npm install
cp .env.example .env.local     # fill in the six public values
npm run dev                    # http://localhost:3000
```

Without a service account in `.env.local` the app runs, sign-in works, and the
marking route answers `503`.

```bash
npm run typecheck      # both TypeScript projects
npm test               # the whole suite
npm run test:firebase  # the suite plus the quota against a real Firestore
npm run build          # the production build
```

`npm test` skips the Firestore tests when there is no emulator, so it stays
honest on a machine without one. `npm run test:firebase` starts one (no Java
needed) and runs them.

The Python worker runs on its own:

```bash
python3 -m venv .venv && . .venv/bin/activate
pip install -r worker/requirements.txt
WORKER_TOKEN=$(openssl rand -hex 32) npm run worker
```

---

## 5. Adding the AI

Two things, and they are separate: **the model** reads the handwriting and
scores each part, and **the worker** draws the marks onto the PDF. The student's
page goes to the model; the student's paper never leaves the database it is
already in, except as the one picture that is being marked.

### 5.1 The model key

The marking model is called from the server only. The key never reaches the
browser, never appears in a URL and is never logged.

1. **Google AI Studio** → **Get API key** → **Create API key**. If it asks for a
   project, create one named `y-paper-marking`, so the key, the quota and the
   budget sit together.
2. **Copy the key once.** It starts with `AIza` and is about 39 characters. Do
   not leave a space or a newline at the end — that is the single most common
   cause of a key that "does not work".
3. **Restrict it**: *Cloud console* → the same project → **APIs & Services** →
   **Credentials** → the key → **API restrictions** → *Restrict key* → tick
   **Generative Language API** → Save. A key that can call one API cannot be
   used to spin up anything else if it leaks.
4. **Cap it**: *Cloud console* → **Billing** → **Budgets & alerts** → **Create
   budget** → amount `1` → alerts at 50%, 90%, 100%.
5. Put it on the deployment:

```bash
printf '%s' 'AIza...' | vercel env add GEMINI_API_KEY --environment production,preview --sensitive --yes
```

`printf '%s'` and not `echo`: `echo` adds a newline, and a newline at the end of
a key produces an error that reads like a permissions problem.

Which adapter is used is one variable, `MARKING_PROVIDER` (default `gemini`).
The adapter lives in `lib/ai/providers/`, and no provider name reaches the
student: `lib/brand.ts` owns the only name they ever see.

### 5.2 The worker: the marked PDF

`worker/` is a small FastAPI service that runs the annotator: it draws the
highlight bands, writes the handwritten scores, puts the correction card on the
page, and returns a QA report. It holds one secret, `WORKER_TOKEN`, and it
refuses a request without it before it even looks at the body.

Deploy it anywhere that runs Python. On Fly.io:

```bash
cd worker
fly launch --no-deploy --name y-paper-marker --region iad
fly deploy
fly secrets set WORKER_TOKEN=$(openssl rand -hex 32) -a y-paper-marker
```

Then give the web app the same token and the worker's address — **no trailing
slash** on the address, because a trailing slash turns every request into
`//render` and the worker answers 404:

```bash
printf '%s' 'https://y-paper-marker.fly.dev' | vercel env add WORKER_URL --environment production,preview --type config --yes
printf '%s' '<the same token>'                | vercel env add WORKER_TOKEN --environment production,preview --sensitive --yes
```

The marked PDF is a bonus, never a blocker: the marks are saved the moment the
model answers, and the PDF is produced in the background afterwards.

### 5.3 What the student sees

Nothing about the model. The only two sentences a student can read about a
marking failure are in `lib/brand.ts`:

> Y-Paper AI is busy. Try again in a moment.

> Y-Paper AI could not read that page. The page was not used up. Try again, or
> mark it again with a little more writing on it.

The privacy line on the landing page says the same thing without naming
anything:

> Marking sends a picture of the page to Y-Paper AI, which reads the handwriting
> and scores each part.

---

## 6. The annotation

The output of a marked page is fixed by the annotation specification, and the
renderer in `worker/annotator.py` implements it:

- a multiply-blended band on **every written word** — `#99E58B` for credited
  work, `#FFA6A6` for work that lost a mark;
- the score written in the handwritten face at **22 pt** beside the printed mark
  boxes, and the page total at **19 pt** on page 1;
- a handwritten correction card with the issue, the model answer and the tip;
- a QA report that fails the page if a band has no area, if a score does not
  match the marks, if a card falls off the page, or if two bands collide.

`npm test` runs the whole engine over a real PDF and asserts the QA passes with
zero collisions.

Inside the app the marks do **not** paint themselves over the student's
writing: the correction arrives in its own column on the right, part by part.
The bands and the handwritten scores are what the marked PDF carries.

---

## 7. The catalogue

Every past paper of Biology, Physics and Chemistry is in the picker: the
Cambridge International A Level codes `9700` (Biology), `9701` (Chemistry) and
`9702` (Physics), from 2016 to 2026, in both the March/June and the
October/November series, with the components that were sat in each session.

The catalogue is **metadata only**. No Cambridge paper, mark scheme or examiner
report is stored, fetched or rendered anywhere in this product: the student
brings his own file for the paper he is working on, and that file is his, in his
own private space in Cloud Storage.

---

## 8. The mark scheme

A paper is marked against a mark scheme, never against the model's memory: a
point is credited only when the answer satisfies the scheme. The student can
open a paper without one and write on it straight away, and the paper shows a
small panel offering to add the mark scheme; the moment it arrives, the paper
can be marked.

The server refuses a paper with no mark scheme outright (`422`,
`mark_scheme_missing`) before it claims a page, so a page is never spent on a
marking that cannot happen.

---

## 9. The layout of the repository

```
app/            the three screens and the three API routes
components/     the hero, the picker, the workspace, the correction panel, the quota chip
components/landing/ the landing sections: the three steps, and the correction
lib/firebase/   the browser SDK, the admin SDK, and the student's own data
lib/ai/         the prompt, the dispatch, the adapters
lib/marking/    the marking schema, the validator, the image-to-PDF geometry
lib/            the catalogue, the quota ledger, the papers, the storage paths
worker/         the Python annotator and its FastAPI service
tests/          the suite
firestore.rules the ownership policy
storage.rules   the ownership policy for the files
```

---

## 10. The landing page

The landing page is one long, light page in six movements: the bar, the hero
with the live demonstration, the papers, the three steps, the correction that
comes back, and the way in.

- **White, burgundy, black. Nothing else.** `#ffffff` is the background
  everywhere: there is no second page colour, no tinted panel and no dark
  theme. Burgundy `#5d022a` is the brand and appears only where the brand has
  to speak — the wordmark, the eyebrow of a section, the primary action, the
  italic word in a title. Black is the ink: the headings, the body, and the
  pen. Hierarchy comes from weight, size and space instead of colour blocks.
- **Two faces, both served from our own origin.** Instrument Serif is the
  display face — high contrast and editorial, with a real italic, which is
  what separates a considered page from a generated one. Inter is the
  interface face, with tabular figures where a number has to line up. Gochi
  Hand is kept for the handwriting, exactly as it appears in the product.
  `app/fonts/` holds the files and `app/layout.tsx` declares them, so there is
  no third-party font request in the critical path.
- **The bar fills the width.** It is a full-bleed sticky bar: the wordmark at
  the left gutter, the page's own links, and one quiet "Get started" at the
  right gutter, over a hairline. Nothing floats in the middle of the viewport
  in a pill.
- **The icons are drawn here.** `components/ui/Icons.tsx` is one 24px grid at
  one stroke weight, and every icon inherits `currentColor` — no icon package,
  no icon font, no sprite request.
- **It moves as it is scrolled.** The reveal, the parallax on the tablet and
  the hairline of progress at the top are CSS scroll-driven animations
  (`animation-timeline: view()` and `scroll()`): the browser ties them to the
  scroll position itself, so there is no script to load and nothing to break.
  The animation is an enhancement and never a requirement: every hidden start
  lives inside `@supports (animation-timeline: view())`, so a browser that
  cannot follow the scroll simply shows the content, and with
  `prefers-reduced-motion: reduce` every one of them is switched off.
- **It shows the product.** The correction panel is built from
  `public/landing/landing-fixture.json` — the same fixture the demonstration
  plays back — so the marks, the issue, the model answer and the tip on the
  landing page are the product's own. The three subject cards are built from
  `lib/catalogue.ts`, so the codes, the years, the sessions and the number of
  papers are the catalogue's own numbers.
- **The sign-in is quick.** `components/SignInButton.tsx` prepares the Firebase
  app and its sign-in storage in the browser's idle time, so by the time a
  student reaches the button the only work left is opening Google's window.

The privacy line names only **Y-Paper AI** (`AI_NAME` in `lib/brand.ts`); no
provider, model or version reaches the page.

---

## 11. Deploying

The repository is the deployment: push the branch, and Vercel builds it.

```bash
git push origin <branch>
```

Then set the variables from sections 2.3, 5.1 and 5.2 on the Vercel project, and
**redeploy** — a variable added now does not apply to a deployment that already
exists.

The canonical address is `https://y-paper.vercel.app`.

### 11.1 One dependency is pinned on purpose

`package.json` carries an override:

```json
"overrides": { "jose": "^5.10.0" }
```

`firebase-admin` verifies the student's Firebase ID token with a JWKS client,
that client asks for `jose`, and `jose@6` is published as an **ES module only**.
The runtime Vercel runs cannot `require` an ES module, so the Admin SDK threw
while a page was still loading it — and every page that reads a session, the
landing page included, answered **500**. `jose@5` ships the same functions as
CommonJS, so the version is pinned to it.

Do not remove the override, and do not delete the `jose` entry from
`package-lock.json`: `npm install` will put `jose@6` back and the site will go
down again. `firebase-admin`'s auth module is also loaded on demand
(`lib/firebase/server.ts`), so that a runtime which cannot load it costs a
signed-out page rather than every page.

If a deployment ever answers 500 again with a clean build, the fastest way to
see why is a route that reports the runtime and answers JSON — never 500 — for
example the one that was used to find this. It is not in the repository,
because it has no business being public.

---

## 12. The go-live checklist

The site is deployed and serving at `https://y-paper.vercel.app` — the landing
page, the picker, the workspace and the settings page all render. What is left
are the secrets and the two console switches, in this order, because each one
depends on the one before it.

| # | What | Where | Until it is done |
|---|---|---|---|
| 1 | **Auth**: enable the Google provider, add `y-paper.vercel.app` to the authorized domains | Firebase console → Authentication | Sign-in fails or bounces |
| 2 | **Firestore**: create the database in production mode | Firebase console → Firestore | Nothing is stored |
| 3 | **Storage**: get the bucket started | Firebase console → Storage | The paper cannot be uploaded |
| 4 | **The rules**: publish `firestore.rules` and `storage.rules` | `npm run deploy:rules` | The browser cannot write, and the quota ledger is not protected |
| 5 | **The service account**: `FIREBASE_SERVICE_ACCOUNT_JSON` on Vercel | `vercel env add …` (section 2.3) | The quota is empty and marking answers `503` |
| 6 | **The model key**: `GEMINI_API_KEY` on Vercel | `vercel env add …` (section 5.1) | Marking answers "Y-Paper AI is busy" |
| 7 | **The worker**: `WORKER_URL` and `WORKER_TOKEN` on Vercel, and the worker deployed | `fly deploy` (section 5.2) | The marks appear, but the annotated PDF never does |

The order matters in one place only: the rules (4) must be published **after**
the database (2) exists, and the service account (5) must exist before the
quota chip or the marking route can do anything at all.

Check each one like this:

```bash
# 5 — the service account reaches Firestore
curl -s -o /dev/null -w '%{http_code}\n' https://y-paper.vercel.app/api/quota   # 401, not 503

# 6 — the model answers
# sign in, open a paper, write on it, press Mark this page
```

A `503` from `/api/quota` means the service account is missing. A `502` with
"Y-Paper AI is busy" means the model key is missing or refused the key.

A variable added to Vercel does not apply to a deployment that already exists:
**redeploy after step 5, 6 or 7.**

