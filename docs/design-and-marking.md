# y-Paper — the surface, the examiner, and the five credits

This is the reference for the three things that describe y-Paper as it stands: the
liquid glass material and the new dashboard, the marking pipeline end to end, and the
credit rules that keep every account but the owner at five pages a day.

---

## 1. The material: liquid glass

One surface treatment, applied by name, so a component only has to be a *surface* —
it never has to know it is glass.

**The four parts of a pane**

| Part | What it is | Why it is there |
| --- | --- | --- |
| Body | translucent white, `rgba(255,255,255,.46)`–`.62` | what is behind the pane still matters |
| Tint | one diagonal linear-gradient, top-left lift | reads as a thick slab, not a flat white fill |
| Edge | 1px white rim + inner highlight + darker hairline outside | that is what reads as thickness, and it keeps an edge on white |
| Catch-light | a single sheen that stops before the middle | a pane of glass catches light once, not all over |

Blur is `blur(26–28px) saturate(175–185%)`. The material is composited with
`backdrop-filter`, so **what sits behind it must have colour**, which is the job of the
ambient field.

**The ambient field** lives on `body`'s own background — never in a pseudo-element —
so nothing has to be stacked or raised to keep the page above it. Four soft radial
washes (mint, lilac, mint, sky) plus a fine SVG grain, fixed to the viewport. It is
light *under* the glass, never in front of the words.

**Where it is applied** (`src/app/globals.css`, `src/app/app.css`)

- bars: `.ws-bar`, `.reader__bar`, `.mp-bar`, `.site-bar` — thin pane, bright top edge
- rails and page strips: `.ws-pages`, `.ws-rail`, `.mp-rail` — deeper pane, small type
- cards: `.dash__card`, `.admin__card`, `.series`, `.pick`, `.confirm__card`, `.credit-pill`, `.liquid`
- the paper itself (`.mp-paper`, `.ws-paper`) stays **pure white**: it is the page, not glass

**Rules that keep it readable**

- Text is always full-contrast indigo. Glass is the surface, never the ink.
- Cards carrying small text use the denser tint (`--lg-tint-strong`).
- `@supports not (backdrop-filter)` → a 94% white pane, never a transparent one.
- `prefers-reduced-transparency: reduce` → solid white, field removed.
- `forced-colors: active` → `Canvas` / `CanvasText`, no shadows, no sheen.

---

## 2. The shell and the dashboard

**Shell** — `.side` is a floating glass rail (rounded 22px, 14px inset, blur 28px) rather
than a wall painted down the page; the active item is its own small pane with a 3px ink
marker. `.app-main` is a 1220px desk. Under 1020px the rail hides and the tab bar becomes
a floating glass bar above the safe area.

**Dashboard** (`src/app/dashboard/page.tsx`)

1. **Hero** — date, handwritten greeting, a sentence about your own numbers, Choose a
   paper / Back to page.
2. **Three numbers** — a credits ring (SVG, 30r, animates its `stroke-dashoffset` once on
   load), average score, marks lost.
3. **Where you left off** — paper, session, a strip of page tabs (marked pages mint, the
   current page ink), how many pages are left.
4. **Recent corrections** — last five, each with its score chip coloured by outcome.
5. **How it works** — three steps: write, mark, read.
6. Whole board arrives in one staggered movement (60 ms apart), disabled under
   `prefers-reduced-motion`.

---

## 3. Marking, end to end

```
page (canvas) ──renderInk──▶ JPEG 1654px, q0.92 ──▶ POST /api/mark
   │                                                     │
   │                                     identity from the Firebase token
   │                                     one credit taken (or owner, or none)
   │                                                     │
   │                            prompt = paper + questions + own mark scheme (16k chars)
   │                                                     │
   │                            aiTargets(): ask each service what it has (10 min cache)
   │                                                     │
   │                            widening waves: 2 channels, +2 every 3.5 s
   │                            first usable answer wins, the rest are dropped
   │                                                     │
   └─────────────────────── coerce() ────────────────────┘
                              │
                   MarkResult { rows, total, available }
                              │
                 /marked/[id] opens by itself in 0.56 s
```

**What the model is told** (`src/app/api/mark/route.ts`, `instruction()`)

- It is a Cambridge IGCSE examiner marking **one handwritten page**.
- Five-step procedure, per question: read the printed number and its mark allowance →
  find that question in the scheme → read the student's words including crossings out →
  award each scheme point into `points[]` with `awarded: true|false` → count `awarded`
  from those points, never from an impression.
- Strict but not mean: a misspelt but clear word earns its point; the wrong unit loses
  only the unit's point; an allowed alternative earns full marks.
- Illegible is not wrong: mark what is readable and say so in `why`.
- Never credit a point that was not written; never invent a question.
- Self-check before replying: `awarded ≤ marks`, state agrees with `awarded`, every lost
  mark has a `costYou`, one row per printed question.

**Output shape** — `rows[]` with `number, marks, question, awarded, state, yourAnswer,
schemeSays, why, costYou, model, tip, points[]`. `state` is one of `full | lost | zero |
differs | unmarked`.

**Coercion** (`coerce()`) is where honesty is enforced, not the model: `awarded` is
clamped to `0…marks`, `state` is derived from `awarded` when absent, totals and counts
are recomputed from the rows, and `available` is the sum of the **printed** allowances.

**Which model answers** (`src/lib/ai.ts`)

- Nothing is hard-coded. Each service is asked for its own model list, cached ten minutes,
  fetched in parallel with a 4 s cap.
- Google: every `gemini*` that supports `generateContent`, minus embedding/imagen/veo/tts;
  plain GA `-flash` and `-flash-lite` rank ahead of previews (they are the names a free key
  can actually call).
- Groq / NIM: vision-looking names first, then the rest of the service's list — a text-only
  name costs one fast 400 instead of a service never being used.
- Up to 5 names per service (6 for Groq/NIM), any name that answers `404/410` is forgotten
  for three minutes, a `429/503` rests a target for 45 s, and a `429` gets one retry after
  1.6 s. If nothing answered, the best four names get a second pass.
- The model that answered is remembered per service and asked first next time.

**Failure line** — `G/Q/N` is the service, then its status and its own words, e.g.
`G 429 RESOURCE_EXHAUSTED` (quota, Google's own limit) or `Q 404 model_not_found` (the
name is not in that service's list).

**Speed** — a page usually comes back in 3–8 s: two channels at t=0, two more at 3.5 s,
two more at 7 s, and the first usable answer ends the wait. Budget 55 s.

---

## 4. Five credits, and only the owner above that

| Layer | Rule |
| --- | --- |
| Ceiling | `DAILY_CREDITS = min(5, env)` — five is a **ceiling**, no value can raise it |
| Record | Firestore `users/{uid}` → `credits.remaining`; a hand-edited larger number is clamped to 5 on read |
| Charge | taken **before** the model is called; refunded if every channel fails |
| Empty | `402 no_credits`; the browser never sends the page at all |
| Firestore rules | a client may lower its own count and start a new day; it may never raise it |
| Outage | if Firestore cannot be read, the page is still marked but counted **per server instance**, so an outage is not a way past five |
| Owner | exactly one address (`youssif.a.ibrahim@gmail.com`, or `NEXT_PUBLIC_OWNER_EMAILS`), decided from the **signed token** on the server, never from the browser; unlimited pages, and the only account that can load `/admin` |

---

## 5. Where things live

| Path | What it does |
| --- | --- |
| `src/app/globals.css` | tokens, ambient field, the glass material, print + accessibility fallbacks |
| `src/app/app.css` | the material pass for app surfaces, the shell, the dashboard |
| `src/app/dashboard/page.tsx` | the new dashboard |
| `src/components/AppShell.tsx` | floating rail, tab bar, `RequireUser`, credit pill |
| `src/app/paper/[slug]/page.tsx` | writing surface, real progress bar, confirm and failure cards, auto-open |
| `src/app/marked/[id]/page.tsx` | the correction: sheet, rail, score count-up, staggered rows |
| `src/app/api/mark/route.ts` | the examiner: prompt, channel walk, coercion, credits |
| `src/lib/ai.ts` | discovery, ranking, budgets, the one call to a service |
| `src/lib/quota.ts` | five a day, ceiling, refund, outage counter |
| `src/lib/renderInk.ts` | the page rendered for a model: 1654px, JPEG 0.92 |
| `src/lib/markScheme.ts` | the paper's own mark scheme, read as text and cached |
| `src/lib/owner.ts` | the single owner address, checked on the server |
