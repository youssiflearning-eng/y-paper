/**
 * The paper catalogue: six codes, three subjects, the years and sessions, and the
 * components inside each one.
 *
 * It is METADATA ONLY. No Cambridge paper, mark scheme or examiner report is
 * stored, fetched or rendered anywhere in this product: the student brings his own
 * file for the paper he is working on.
 */

export type SubjectSlug = 'mathematics' | 'physics' | 'chemistry';
export type SessionSlug = 'march-june' | 'october-november';

export interface Subject {
  slug: SubjectSlug;
  name: string;
  blurb: string;
  codes: string[];
}

export interface PaperCode {
  code: string;
  subject: SubjectSlug;
  name: string;
  level: string;
  components: { slug: string; title: string }[];
}

export interface PaperRef {
  code: string;
  year: number;
  /** A session slug, e.g. "march-june". */
  session: string;
  component: string;
}

export const SUBJECTS: Subject[] = [
  {
    slug: 'mathematics',
    name: 'Mathematics',
    blurb: 'Pure mathematics, mechanics and statistics.',
    codes: ['9709', '0580'],
  },
  {
    slug: 'physics',
    name: 'Physics',
    blurb: 'Physical quantities, energy, forces and electricity.',
    codes: ['9702', '0625'],
  },
  {
    slug: 'chemistry',
    name: 'Chemistry',
    blurb: 'Atomic structure, bonding, energetics and rates.',
    codes: ['9701', '0620'],
  },
];

export const CODES: PaperCode[] = [
  {
    code: '9709',
    subject: 'mathematics',
    name: 'Mathematics A Level',
    level: 'A Level',
    components: [
      { slug: 'paper-1', title: 'Paper 1 · Pure Mathematics 1' },
      { slug: 'paper-2', title: 'Paper 2 · Pure Mathematics 2' },
      { slug: 'paper-4', title: 'Paper 4 · Mechanics' },
      { slug: 'paper-5', title: 'Paper 5 · Probability & Statistics' },
    ],
  },
  {
    code: '0580',
    subject: 'mathematics',
    name: 'Mathematics IGCSE',
    level: 'IGCSE',
    components: [
      { slug: 'paper-1', title: 'Paper 1 · Core (theory)' },
      { slug: 'paper-2', title: 'Paper 2 · Extended (theory)' },
    ],
  },
  {
    code: '9702',
    subject: 'physics',
    name: 'Physics A Level',
    level: 'A Level',
    components: [
      { slug: 'paper-1', title: 'Paper 1 · Multiple choice' },
      { slug: 'paper-2', title: 'Paper 2 · Structured questions' },
      { slug: 'paper-3', title: 'Paper 3 · Advanced practical skills' },
      { slug: 'paper-4', title: 'Paper 4 · Mechanics' },
    ],
  },
  {
    code: '0625',
    subject: 'physics',
    name: 'Physics IGCSE',
    level: 'IGCSE',
    components: [
      { slug: 'paper-1', title: 'Paper 1 · Core (theory)' },
      { slug: 'paper-2', title: 'Paper 2 · Extended (theory)' },
      { slug: 'paper-4', title: 'Paper 4 · Practical (theory)' },
    ],
  },
  {
    code: '9701',
    subject: 'chemistry',
    name: 'Chemistry A Level',
    level: 'A Level',
    components: [
      { slug: 'paper-1', title: 'Paper 1 · Multiple choice' },
      { slug: 'paper-2', title: 'Paper 2 · Structured questions' },
      { slug: 'paper-4', title: 'Paper 4 · Energetics' },
    ],
  },
  {
    code: '0620',
    subject: 'chemistry',
    name: 'Chemistry IGCSE',
    level: 'IGCSE',
    components: [
      { slug: 'paper-1', title: 'Paper 1 · Core (theory)' },
      { slug: 'paper-2', title: 'Paper 2 · Extended (theory)' },
    ],
  },
];

/** The years a student can pick. Past papers only. */
export const YEARS = [2026, 2025, 2024, 2023];

export const SESSIONS: { slug: SessionSlug; name: string; note: string }[] = [
  { slug: 'march-june', name: 'March / June', note: 'Series s' },
  { slug: 'october-november', name: 'October / November', note: 'Series m' },
];

export function codeBySlug(code: string): PaperCode | undefined {
  return CODES.find((c) => c.code === code);
}

export function subjectOf(code: string): Subject | undefined {
  const found = codeBySlug(code);
  return found ? SUBJECTS.find((s) => s.slug === found.subject) : undefined;
}

export function componentTitle(code: string, component: string): string {
  const found = codeBySlug(code);
  if (!found) return component;
  return found.components.find((c) => c.slug === component)?.title ?? component;
}

export function sessionName(session: string): string {
  return SESSIONS.find((s) => s.slug === session)?.name ?? session;
}

export function paperPath(ref: PaperRef): string {
  return `/p/${ref.code}/${ref.year}/${ref.session}/${ref.component}`;
}

export function paperTitle(ref: PaperRef): string {
  const subject = subjectOf(ref.code);
  return `${subject?.name ?? ref.code} · ${ref.code} · ${ref.year} ${sessionName(ref.session)} · ${componentTitle(ref.code, ref.component)}`;
}
