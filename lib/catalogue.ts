/**
 * The paper catalogue.
 *
 * Two qualifications, six subjects:
 *
 *   A Level    9700 Biology · 9701 Chemistry · 9702 Physics
 *   IGCSE      0610 Biology · 0620 Chemistry · 0625 Physics
 *
 * It is METADATA ONLY. No Cambridge paper, mark scheme or examiner report is
 * stored, fetched or rendered anywhere in this product: the student brings his
 * own file for the paper he is working on, which is what the workspace then
 * writes on and marks.
 *
 * The list is generated rather than typed out, so a new year is one line.
 */

export type LevelSlug = 'a-level' | 'igcse';
export type SessionSlug = 'march-june' | 'october-november';

export type ComponentKind =
  | 'multiple-choice'
  | 'structured'
  | 'practical-skills'
  | 'practical'
  | 'planning'
  | 'alternative-to-practical';

export interface ComponentDef {
  /** The url segment, e.g. "paper-1". */
  slug: string;
  /** The full title, e.g. "Paper 1 · Multiple choice". */
  title: string;
  /** The short title, e.g. "Paper 1". */
  short: string;
  marks: number;
  minutes: number;
  kind: ComponentKind;
  /** The sessions that sit this component. Absent means both. */
  sessions?: SessionSlug[];
}

export interface Subject {
  slug: string;
  name: string;
  blurb: string;
  code: string;
  level: string;
  levelSlug: LevelSlug;
  components: ComponentDef[];
}

export interface Level {
  slug: LevelSlug;
  name: string;
  short: string;
  note: string;
}

export interface PaperRef {
  code: string;
  year: number;
  /** A session slug, e.g. "march-june". */
  session: SessionSlug;
  component: string;
}

/** The two qualifications, in the order a student meets them. */
export const LEVELS: Level[] = [
  {
    slug: 'a-level',
    name: 'A Level',
    short: 'A Level',
    note: '9700 · 9701 · 9702',
  },
  {
    slug: 'igcse',
    name: 'IGCSE',
    short: 'IGCSE',
    note: '0610 · 0620 · 0625',
  },
];

/**
 * The IGCSE papers.
 *
 * Papers 1 and 3 are the Core tier, 2 and 4 the Extended tier: same syllabus,
 * two depths. Paper 5 is the practical test and Paper 6 its written
 * alternative, and both are sat in the May/June series only.
 */
function igcseComponents(subject: 'biology' | 'chemistry' | 'physics'): ComponentDef[] {
  return [
    {
      slug: 'paper-1',
      title: 'Paper 1 · Multiple choice (Core)',
      short: 'Paper 1',
      marks: 40,
      minutes: 45,
      kind: 'multiple-choice',
    },
    {
      slug: 'paper-2',
      title: 'Paper 2 · Multiple choice (Extended)',
      short: 'Paper 2',
      marks: 40,
      minutes: 45,
      kind: 'multiple-choice',
    },
    {
      slug: 'paper-3',
      title: 'Paper 3 · Theory (Core)',
      short: 'Paper 3',
      marks: 80,
      minutes: 75,
      kind: 'structured',
    },
    {
      slug: 'paper-4',
      title: 'Paper 4 · Theory (Extended)',
      short: 'Paper 4',
      marks: 80,
      minutes: 75,
      kind: 'structured',
    },
    {
      slug: 'paper-5',
      title: 'Paper 5 · Practical test',
      short: 'Paper 5',
      marks: 40,
      minutes: 75,
      kind: 'practical',
      sessions: ['march-june'],
    },
    {
      slug: 'paper-6',
      title: 'Paper 6 · Alternative to practical',
      short: 'Paper 6',
      marks: 40,
      minutes: 60,
      kind: 'alternative-to-practical',
      sessions: ['march-june'],
    },
  ].map((component) => ({ ...component })) as ComponentDef[];
}

export const SUBJECTS: Subject[] = [
  /* ---------------------------------------------------------------- A Level */
  {
    slug: 'a-level-physics',
    name: 'Physics',
    blurb: 'Physical quantities, energy, forces, waves and electricity.',
    code: '9702',
    level: 'A Level',
    levelSlug: 'a-level',
    components: [
      { slug: 'paper-1', title: 'Paper 1 · Multiple choice', short: 'Paper 1', marks: 60, minutes: 70, kind: 'multiple-choice' },
      { slug: 'paper-2', title: 'Paper 2 · Structured questions', short: 'Paper 2', marks: 80, minutes: 90, kind: 'structured' },
      { slug: 'paper-3', title: 'Paper 3 · Advanced practical skills', short: 'Paper 3', marks: 40, minutes: 120, kind: 'practical-skills' },
      { slug: 'paper-4', title: 'Paper 4 · Practical', short: 'Paper 4', marks: 40, minutes: 135, kind: 'practical' },
      {
        slug: 'paper-5',
        title: 'Paper 5 · Planning, Analysis and Evaluation',
        short: 'Paper 5',
        marks: 40,
        minutes: 120,
        kind: 'planning',
        sessions: ['october-november'],
      },
    ],
  },
  {
    slug: 'a-level-chemistry',
    name: 'Chemistry',
    blurb: 'Atomic structure, bonding, energetics, rates and organic chemistry.',
    code: '9701',
    level: 'A Level',
    levelSlug: 'a-level',
    components: [
      { slug: 'paper-1', title: 'Paper 1 · Multiple choice', short: 'Paper 1', marks: 40, minutes: 60, kind: 'multiple-choice' },
      { slug: 'paper-2', title: 'Paper 2 · Structured questions', short: 'Paper 2', marks: 80, minutes: 90, kind: 'structured' },
      { slug: 'paper-3', title: 'Paper 3 · Practical', short: 'Paper 3', marks: 40, minutes: 120, kind: 'practical' },
      { slug: 'paper-4', title: 'Paper 4 · Structured questions', short: 'Paper 4', marks: 60, minutes: 120, kind: 'structured' },
      {
        slug: 'paper-5',
        title: 'Paper 5 · Planning, Analysis and Evaluation',
        short: 'Paper 5',
        marks: 40,
        minutes: 120,
        kind: 'planning',
        sessions: ['october-november'],
      },
    ],
  },
  {
    slug: 'a-level-biology',
    name: 'Biology',
    blurb: 'Cells, physiology, genetics, ecology and the organisms around you.',
    code: '9700',
    level: 'A Level',
    levelSlug: 'a-level',
    components: [
      { slug: 'paper-1', title: 'Paper 1 · Multiple choice', short: 'Paper 1', marks: 60, minutes: 70, kind: 'multiple-choice' },
      { slug: 'paper-2', title: 'Paper 2 · Structured questions', short: 'Paper 2', marks: 80, minutes: 90, kind: 'structured' },
      { slug: 'paper-3', title: 'Paper 3 · Advanced practical skills', short: 'Paper 3', marks: 40, minutes: 120, kind: 'practical-skills' },
      { slug: 'paper-4', title: 'Paper 4 · Practical', short: 'Paper 4', marks: 40, minutes: 135, kind: 'practical' },
      {
        slug: 'paper-5',
        title: 'Paper 5 · Planning, Analysis and Evaluation',
        short: 'Paper 5',
        marks: 40,
        minutes: 120,
        kind: 'planning',
        sessions: ['october-november'],
      },
    ],
  },

  /* ------------------------------------------------------------------ IGCSE */
  {
    slug: 'igcse-physics',
    name: 'Physics',
    blurb: 'Motion, forces, waves, electricity, magnetism and thermal physics.',
    code: '0625',
    level: 'IGCSE',
    levelSlug: 'igcse',
    components: igcseComponents('physics'),
  },
  {
    slug: 'igcse-chemistry',
    name: 'Chemistry',
    blurb: 'Particles, atoms, the Periodic Table, reactions, and organic chemistry.',
    code: '0620',
    level: 'IGCSE',
    levelSlug: 'igcse',
    components: igcseComponents('chemistry'),
  },
  {
    slug: 'igcse-biology',
    name: 'Biology',
    blurb: 'Cells, nutrition, transport, reproduction, inheritance and ecology.',
    code: '0610',
    level: 'IGCSE',
    levelSlug: 'igcse',
    components: igcseComponents('biology'),
  },
];

/** Every year of the current syllabus, newest first. */
export const YEARS: number[] = Array.from({ length: 11 }, (_, i) => 2026 - i);

export const SESSIONS: { slug: SessionSlug; name: string; note: string }[] = [
  { slug: 'march-june', name: 'March / June', note: 'Series s' },
  { slug: 'october-november', name: 'October / November', note: 'Series m' },
];

export function subjectBySlug(slug: string): Subject | undefined {
  return SUBJECTS.find((s) => s.slug === slug);
}

export function subjectOf(code: string): Subject | undefined {
  return SUBJECTS.find((s) => s.code === code);
}

export function levelOf(slug: LevelSlug): Level | undefined {
  return LEVELS.find((l) => l.slug === slug);
}

/** The subjects of one qualification, in catalogue order. */
export function subjectsOfLevel(level: LevelSlug): Subject[] {
  return SUBJECTS.filter((s) => s.levelSlug === level);
}

export function componentOf(code: string, component: string): ComponentDef | undefined {
  return subjectOf(code)?.components.find((c) => c.slug === component);
}

export function componentTitle(code: string, component: string): string {
  return componentOf(code, component)?.title ?? component;
}

export function sessionName(session: string): string {
  return SESSIONS.find((s) => s.slug === session)?.name ?? session;
}

/** The components that were actually sat in that session. */
export function componentsFor(code: string, session: SessionSlug): ComponentDef[] {
  const subject = subjectOf(code);
  if (!subject) return [];
  return subject.components.filter((c) => !c.sessions || c.sessions.includes(session));
}

/** The papers of one subject, one year, one session. */
export function papersFor(code: string, year: number, session: SessionSlug): PaperRef[] {
  return componentsFor(code, session).map((c) => ({ code, year, session, component: c.slug }));
}

/** How many papers one subject holds across the whole catalogue. */
export function subjectSize(code: string): number {
  let total = 0;
  for (const year of YEARS) {
    for (const session of SESSIONS) {
      total += componentsFor(code, session.slug).length;
    }
  }
  return total;
}

/** How many papers a student sits in one subject in one year: both sessions. */
export function perYear(code: string): number {
  return SESSIONS.reduce((total, session) => total + componentsFor(code, session.slug).length, 0);
}

/** How many papers the catalogue holds. Used by the picker and the tests. */
export function catalogueSize(): number {
  let total = 0;
  for (const subject of SUBJECTS) {
    for (const year of YEARS) {
      for (const session of SESSIONS) {
        total += componentsFor(subject.code, session.slug).length;
      }
    }
  }
  return total;
}

export function paperPath(ref: PaperRef): string {
  return `/p/${ref.code}/${ref.year}/${ref.session}/${ref.component}`;
}

export function paperTitle(ref: PaperRef): string {
  const subject = subjectOf(ref.code);
  const level = subject ? `${subject.level} ` : '';
  return `${level}${subject?.name ?? ref.code} · ${ref.code} · ${ref.year} ${sessionName(ref.session)} · ${componentTitle(ref.code, ref.component)}`;
}

/** The stable id of a paper, used as the storage key and the document id. */
export function paperKey(ref: PaperRef): string {
  return `${ref.code}-${ref.year}-${ref.session}-${ref.component}`;
}
