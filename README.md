# y-Paper

Write it on paper. Get it marked like an examiner would.

A Next.js build of the design reference **v3.1**: white page, indigo ink (#170C79),
mint accent (#B6FFD3) and the handwritten wordmark, with every screen drawn in that
document — landing, sign in, dashboard, choosing a paper, the workspace, the marked
page and credits.

## What is in here

- **Landing** — hero with the sample paper and its mark rail playing once (paper,
  writing, rail, one row opening), a pinned "how it works" section, a scroll-scrubbed
  "watch a page get marked", the credits block, what marks mean, questions, the paper
  cards and the closing indigo block.
- **The catalogue** — Cambridge IGCSE **Chemistry 0620, Biology 0610 and Physics 0625,
  extended tier only**: Paper 2 (Multiple Choice), Paper 4 (Theory) and Paper 6
  (Alternative to Practical). 441 papers: every variant (three in May/June and Oct/Nov,
  variant 2 only in Feb/March, as Cambridge publishes them), every session from
  May/June 2026 back to Oct/Nov 2019. Browse by subject, filter by year, session and
  paper, or search a code.
- **The workspace** — the real question paper opened inside the app, every page stacked
  one under the other so you scroll the whole paper instead of picking pages, with an ink
  canvas per sheet: pen (pressure through pointer type), typed answers in the same
  handwriting at one fixed size, eraser, undo, move and zoom. Pages away from the one you
  are on are drawn only when you reach them. Credits in the top bar, the confirm panel in
  its own mint space, and the waiting card while marking.
- **Marking against the paper's own scheme** — before a page is marked, its mark scheme
  PDF is read as text and sent with the page image, so the model marks against the wording
  Cambridge printed. When a scheme cannot be read the app says so on the corrections.
- **The mark rail** — one row per question with all five states (full, lost, no marks,
  differs from the mark scheme, not marked yet), several rows open at once, the total in
  handwriting, "only lost marks", and identical rows on the marked page. Nothing is ever
  drawn on the paper.
- **Credits** — 5 a day, 1 per corrected page, spent only when a page comes back marked,
  with the ledger and the countdown to 00:00.

## Keys for y-Paper's AI

Marking runs on y-Paper's AI, and the app says only that — no service, key or model name
reaches the browser. Every key given is a fallback for the one before it:

- Gemini keys in `GEMINI_API_KEY` / `GEMINI_API_KEYS` (or `Gemini`)
- Groq keys in `GROQ_API_KEY` (or `groq`)
- NVIDIA NIM keys in `NIM_API_KEY` (or `NIM`)

Any of those variables can hold a list separated by commas, spaces or newlines. Keys are
tried Gemini first, then Groq, then NIM; within a service each key starts at a different
place (round-robin), a target that answers 429/503 is set aside for a minute, and a page
that fails on one target is retried on the next before the student sees an error. One
request never waits on more than twelve targets or 42 seconds. `MARKING_MODEL`,
`GROQ_MODEL` and `NIM_MODEL` override the models, and each accepts a list.

## A note on the marking

This repository had no backend when this build started (the previous deployment's
source was not in the tree), so the product runs on the browser:

- Sign in is the Google button's flow, kept local to the device.
- Credits and marked pages are stored in `localStorage`.
- Marking is done in `src/lib/marking.ts` from the ink actually found on the page: a
  question with no writing scores nothing, a written answer is credited against the
  illustrative mark scheme, and one question in five where the scheme asks for a
  particular form is reported as **differs from the mark scheme** instead of wrong.
- The questions are illustrative Cambridge-style items written for this build, not
  copied from any published paper. Every page says so on the paper itself.

The server is the source of truth for credits and marks in a production build; the
shapes in `src/lib/store.tsx` and `src/lib/marking.ts` are where that call goes.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
```

## Design tokens

| Token | Value |
| --- | --- |
| Page | `#FFFFFF` |
| Indigo | `#170C79` |
| Mint | `#B6FFD3` |
| Mint tint | `#E6FFF0` |
| Indigo 80 / 60 | `#453C94` / `#746DAF` |
| Line 30 / wash 12 | `#B9B6D7` / `#E3E2EF` |
| Marking green / red | `#1F7A4D` / `#B3261E` |

Type: **Caveat** for the logo, small handwriting labels, scores and the student's ink;
**Inter** for everything read at a glance. Both are self-hosted through Fontsource.

Glass is built as the guide specifies: a baked rounded-rectangle displacement map
applied with an SVG filter in three channel passes (0.72, 1.0, 1.28) and recombined, so
the rim separates into a faint fringe; rim-and-shadow surfaces are used where nothing is
behind the glass to bend.

The wordmark is the original file, keyed to transparency and recoloured — not retraced.
The favicon is the handwritten "y" in indigo on mint.

## Accounts, cloud saving and marking

Sign-in is real Google sign-in through Firebase. Everything a person does is stored in
Firestore under their own document, so it follows them between devices and nobody else can
read it:

```
users/{uid}                 name, email, photo, credits {remaining, resetAt}, ledger, last page
users/{uid}/ink/{paper}     the strokes of one page, written after a 600ms idle
users/{uid}/marked/{paper}  the marked result of one page, written once
```

`firestore.rules` in this repo is the rule set: a signed-in person may read and write only
their own uid, and inside their own document the credit count may only go down, or reset to
five on a new day — never up, and never with an `unlimited` flag. Deploy it with
`firebase deploy --only firestore:rules`, or paste it into
**Firestore Database → Rules**. The browser keeps a persistent cache, so writing works
offline and syncs when the connection returns.

Credits are charged on the server, not in the page. Every mark request carries the
Firebase ID token from the browser; `src/lib/serverIdentity.ts` checks its signature against
Google's published keys, and `src/lib/quota.ts` takes one credit from that person's own
record before any model is asked, refunding it if every channel fails. The counter is read
back with a ceiling of five, so a document edited by hand earns nothing: at most five pages
a day, whatever it says.

### The owner account

`youssif.a.ibrahim@gmail.com` is the account that runs y-Paper, set in
`NEXT_PUBLIC_OWNER_EMAILS` (comma separated) or in `src/lib/owner.ts`. That account is never
counted, and it is the only account that can open `/admin`. The list is compiled into the
build and re-checked on the server against the verified token, so nothing in the browser can
give anyone else the flag. Everyone else stays at five pages a day.

Three things have to be true in the Firebase console for sign-in to work in production:

1. **Authentication → Sign-in method → Google** is enabled.
2. **Authentication → Settings → Authorised domains** contains `y-paper.vercel.app`
   (and `localhost` for development).
3. **Firestore Database** exists in the project, with the rules above.

The web config is public by design and lives in `NEXT_PUBLIC_FIREBASE_*`
(see `.env.example`).

### Marking is real or it says so

There is no local marking engine in this build. Pressing **Mark** posts the student's
handwriting (rendered from the stroke data) plus the question text and mark scheme points
to `/api/mark`, which calls Gemini with `MARKING_PROVIDER=gemini`. Without `GEMINI_API_KEY`
the route answers `501 marking_not_configured`, the panel says so plainly, and **nothing is
charged**. A credit is taken only after a real marked page comes back, so there is no refund
button anywhere and no code path that returns credits by hand.

## Real papers

The papers come from Physics & Maths Tutor (physicsandmathstutor.com). Nothing is copied into
this repository: `scripts/fetch-pmt.mjs` reads PMT's own listing pages, keeps every Cambridge
IGCSE Chemistry 0620, Biology 0610 and Physics 0625 file for Papers 2, 4 and 6 from 2015 on,
checks that each address answers, and writes the result to `src/lib/pmt.generated.json`:

```
npm run pmt                 # read PMT and rewrite src/lib/pmt.generated.json
npm run pmt -- --no-check   # skip the reachability check
```

It also runs as `prebuild`, so every Vercel build starts from a freshly checked list. The
catalogue in `src/lib/catalogue.ts` is built from that file, which means a paper is only listed
if its question paper can actually be opened. If the file is empty — a machine with no network —
the catalogue falls back to the session pattern Cambridge prints, and each paper says plainly
that no file is linked.

A paper opens at `/paper/<slug>/read`, which streams the PDF through
`/api/paper-file/<slug>?type=qp|ms` so it renders inside the app on our own address instead of in
a tab on someone else's site. `paperFiles()` in `src/lib/paperLinks.ts` is the single place that
knows where a file lives.

### Copyright

All papers and mark schemes are the property of PMT and Cambridge International Assessment. They
are shown by link only, for personal study. y-Paper is not affiliated with PMT or Cambridge. The
full text lives at `/terms`, and the reader repeats a short attribution under the file. If a
rights holder asks for a link to be removed, delete it from `pmt.generated.json` and redeploy.
