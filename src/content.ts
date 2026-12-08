/**
 * Y-Paper — all site copy lives in this file.
 * Design direction: "The Marking Desk".
 */

export const site = {
  name: "Y-Paper",
  logoMark: "y-Paper",
  title: "Y-Paper — every IGCSE past paper, split by topic",
  description:
    "Y-Paper splits IGCSE past papers by topic, so you can practise exactly what you need — questions and mark schemes, one topic at a time.",
  tagline: "past papers, split by topic",
  copyright: "© 2026 Y-Paper",
} as const;

export const header = {
  nav: [
    { label: "How it works", href: "#how" },
    { label: "Topics", href: "#topics" },
    { label: "Tools", href: "#tools" },
    { label: "FAQ", href: "#faq" },
  ],
  previewLink: { label: "Open preview", href: "/app-preview" },
  waitlistLink: { label: "Join the waitlist", href: "#waitlist" },
} as const;

export const auth = {
  signIn: "Sign in with Google",
  signInShort: "Sign in",
  signOut: "Sign out",
  signedInAs: "Signed in as",
  signingIn: "Signing in…",
  error: "Sign-in didn't go through. Try again.",
} as const;

export const hero = {
  headlineLead: "Every IGCSE past paper, ",
  headlineMarked: "split by topic.",
  sub: "Open one paper, keep the questions you need, leave the rest. Every topic links straight to its questions and the matching mark scheme.",
  primaryCta: { label: "Join the waitlist", href: "#waitlist" },
  secondaryCta: { label: "Open the preview", href: "/app-preview" },
  note: "one topic at a time — that's the trick",
  noteArrowLabel: "hand-drawn arrow pointing at the dashboard preview",
  preview: {
    badge: "Live preview",
    date: "Friday, 8 December",
    continueLabel: "Continue",
    continueDetail: "Mathematics · Paper 4 · Question 12 of 40",
    ringsLabel: "This term",
    sidebar: ["Dashboard", "Subjects", "Timed mode"],
    subjectsLabel: "Subjects",
  },
} as const;

export const grinder = {
  eyebrow: "The paper grinder",
  headingLead: "One paper in, ",
  headingMarked: "every topic out.",
  caption: "Feed in a past paper. Topic-sorted question strips come out the other side.",
  sheet: {
    title: "IGCSE past paper",
    meta: "Mathematics · Paper 2 · November",
    lines: 6,
  },
  slotLabel: "paper goes in here",
  strips: [
    { tag: "Algebra", detail: "24 questions" },
    { tag: "Forces", detail: "18 questions" },
    { tag: "Cells", detail: "21 questions" },
  ],
  stripsLabel: "topic strips coming out of the grinder",
  counter: {
    number: 6412,
    label: "papers ground this week",
    streakLabel: "daily streak",
    streakDays: ["M", "T", "W", "T", "F", "S", "S"],
    streakDone: 5,
    streakNote: "5 days straight",
  },
} as const;

export const howItWorks = {
  eyebrow: "How it works",
  headingLead: "Three steps to a ",
  headingMarked: "marked paper.",
  sub: "No setup, no folders to organise. Pick up where the paper stopped.",
  steps: [
    {
      title: "Feed in a paper",
      body: "Open any past paper from your board — or pick one from the shelf.",
    },
    {
      title: "Grind it by topic",
      body: "The grinder splits the paper into question strips tagged by topic.",
    },
    {
      title: "Practise, then mark",
      body: "Answer in timed mode or at your own pace, then mark against the scheme.",
    },
  ],
} as const;

export const topicIndex = {
  headingLead: "Find your ",
  headingMarked: "topic",
  headingTail: " in seconds.",
  sub: "A plain index, straight to the point. Real example topics from three subjects — pick one and go.",
  tabsLabel: "Subjects",
  questionLink: "Questions",
  markSchemeLink: "Mark scheme",
  subjects: [
    {
      id: "mathematics",
      label: "Mathematics",
      topics: [
        { name: "Simultaneous equations", questions: 24 },
        { name: "Quadratic graphs", questions: 19 },
        { name: "Circle theorems", questions: 22 },
        { name: "Vectors", questions: 17 },
        { name: "Tree diagrams", questions: 15 },
        { name: "Cumulative frequency", questions: 18 },
        { name: "Loci and constructions", questions: 14 },
        { name: "Similar shapes", questions: 20 },
      ],
    },
    {
      id: "physics",
      label: "Physics",
      topics: [
        { name: "Forces and motion", questions: 26 },
        { name: "Energy transfers", questions: 21 },
        { name: "Series and parallel circuits", questions: 23 },
        { name: "Refraction of waves", questions: 16 },
        { name: "Specific heat capacity", questions: 14 },
        { name: "Moments", questions: 18 },
        { name: "Radioactivity", questions: 20 },
        { name: "The kinetic model", questions: 15 },
      ],
    },
    {
      id: "biology",
      label: "Biology",
      topics: [
        { name: "Cell structure", questions: 22 },
        { name: "Enzymes", questions: 19 },
        { name: "Photosynthesis", questions: 24 },
        { name: "Respiration", questions: 18 },
        { name: "Transport in plants", questions: 16 },
        { name: "Inheritance and variation", questions: 25 },
        { name: "Natural selection", questions: 17 },
        { name: "Blood glucose control", questions: 14 },
      ],
    },
  ],
} as const;

export const dashboardTour = {
  badge: "Preview",
  headingLead: "Your desk, ",
  headingMarked: "at a glance.",
  sub: "The dashboard is a marked-paper desk: what's due, what's done, and what to open next.",
  notes: {
    countdown: "countdown to mocks",
    continueNote: "pick up where you stopped",
    heatmap: "this week's practice",
  },
  countdown: { label: "Mocks start in", days: 23, date: "12 January" },
  continueCard: {
    label: "Continue",
    subject: "Mathematics",
    paper: "Paper 4",
    question: "Question 12 of 40",
    progress: 68,
    action: "Resume",
  },
  ringsLabel: "Syllabus covered",
  rings: [
    { subject: "Mathematics", value: 68 },
    { subject: "Physics", value: 54 },
    { subject: "Biology", value: 72 },
  ],
  heatmapTitle: "Topic heatmap",
  heatmapSummary: "You practised 5 of the last 7 days.",
  heatmapLegend: ["less", "more"],
  recentMarksTitle: "Recent marks",
  recentMarks: [
    { label: "Mathematics · Paper 2", score: 76, date: "2 Dec" },
    { label: "Physics · Paper 4", score: 84, date: "29 Nov" },
    { label: "Biology · Paper 2", score: 61, date: "26 Nov" },
  ],
} as const;

export const studyTools = {
  headingLead: "Six tools for ",
  headingMarked: "exam weeks.",
  sub: "Everything here exists to get out of your way.",
  items: [
    {
      id: "flashcards",
      title: "Flashcards",
      body: "Cards built from the questions you got wrong, tagged by topic.",
    },
    {
      id: "notebook",
      title: "Mistake notebook",
      body: "Every dropped mark, saved with the topic and the reason.",
    },
    {
      id: "timed",
      title: "Timed mode",
      body: "The real paper's clock, countdown running, no pauses unless you take them.",
    },
    {
      id: "calculator",
      title: "Grade calculator",
      body: "Enter your marks, see where that lands against the boundaries.",
    },
    {
      id: "annotation",
      title: "PDF annotation",
      body: "Write on the paper directly — pen, highlighter, eraser.",
    },
    {
      id: "offline",
      title: "Offline access",
      body: "Download a topic before the bus. It works without a signal.",
    },
  ],
} as const;

export const boards = {
  headingLead: "Pick your ",
  headingMarked: "board.",
  sub: "Same desk, same tools — the syllabus follows your board.",
  items: ["Cambridge (CAIE)", "Edexcel", "Oxford AQA"],
} as const;

export const faq = {
  headingLead: "Questions, ",
  headingMarked: "answered.",
  items: [
    {
      q: "What does Y-Paper do?",
      a: "It splits IGCSE past papers into individual questions tagged by topic, so you can practise one topic at a time instead of working through a whole paper.",
    },
    {
      q: "Which exam boards are covered?",
      a: "Cambridge (CAIE), Edexcel and Oxford AQA. The first release focuses on Mathematics, Physics and Biology.",
    },
    {
      q: "Do the topics include mark schemes?",
      a: "Yes. Every topic row links to its questions and to the matching mark scheme, so you can mark your own work the way an examiner would.",
    },
    {
      q: "Can I use it on a phone?",
      a: "The site and dashboard work on any screen. On a phone the sidebar becomes a bottom tab bar, and downloaded topics keep working offline.",
    },
    {
      q: "When can I start?",
      a: "We are building it now. Waitlist members get access first, in small waves.",
    },
  ],
} as const;

export const waitlist = {
  headingLead: "Get ",
  headingMarked: "early access.",
  sub: "Join the waitlist and we will open the door in waves — students first.",
  emailLabel: "Email address",
  emailPlaceholder: "you@example.com",
  cta: "Join the waitlist",
  success: "You're on the list — see you at the desk.",
  note: "No spam. One email when it is your turn.",
} as const;

export const footer = {
  tagline: "past papers, split by topic",
  links: [
    { label: "Privacy", href: "/privacy" },
    { label: "Terms", href: "/terms" },
    { label: "Preview", href: "/app-preview" },
    { label: "Waitlist", href: "#waitlist" },
  ],
} as const;

/* ------------------------------------------------------------------ */
/* App preview (clickable static mock)                                 */
/* ------------------------------------------------------------------ */

export const appPreview = {
  badge: "Design preview",
  note: "A clickable mock with sample data — nothing is saved.",
  backLink: { label: "Back to site", href: "/" },
  nav: [
    { id: "dashboard", label: "Dashboard" },
    { id: "subjects", label: "Subjects" },
    { id: "topics", label: "Topics" },
    { id: "timed", label: "Timed mode" },
    { id: "tools", label: "Tools" },
  ],
  screens: {
    dashboard: {
      greeting: "Good afternoon, Amal",
      subtitle: "Friday, 8 December",
    },
    subjects: {
      heading: "Subjects",
      sub: "Three subjects, one desk.",
    },
    subject: {
      backTo: "All subjects",
      statsLabel: "topics",
      questionsLabel: "questions",
      progressLabel: "covered",
      topicsHeading: "Topics",
      nextLabel: "Next up",
      openTopics: "Open topic list",
    },
    topics: {
      heading: "Topics",
      sub: "Pick a topic and start the questions.",
      subjectFilterLabel: "Filter by subject",
      questionsSuffix: "questions",
      doneSuffix: "done",
      startCta: "Start questions",
      schemeCta: "Mark scheme",
      schemeNote:
        "The mark scheme opens right beside the questions — that arrives with the real app.",
    },
    timed: {
      heading: "Timed mode",
      questionOf: "Question",
      of: "of",
      marks: "marks",
      answerLabel: "Your answer",
      answerLines: ["Line one", "Line two", "Line three"],
      pauseCta: "Pause",
      prevCta: "Previous",
      nextCta: "Next",
      markingLabel: "Examiner's mark",
      markingNote: "sample marking",
      correctNote: "4 / 4 — full marks",
    },
    tools: {
      heading: "Tools",
      sub: "Same six tools as the landing page. Preview only.",
      items: [
        "Flashcards",
        "Mistake notebook",
        "Grade calculator",
        "PDF annotation",
        "Offline access",
      ],
      previewChip: "Preview only",
    },
  },
  sidebarStudent: "Amal · Year 11",
  bottomTabsLabel: "Main sections",
} as const;

/* ------------------------------------------------------------------ */
/* Legal placeholders                                                  */
/* ------------------------------------------------------------------ */

export const legal = {
  privacy: {
    title: "Privacy policy",
    updated: "Last updated: December 2026",
    intro:
      "This page is a placeholder. The real privacy policy will be written before launch — no student data is collected on this site today.",
    sections: [
      {
        heading: "What we collect",
        body: "Placeholder: at launch, only the details you choose to give us, such as an email address for the waitlist.",
      },
      {
        heading: "How it is used",
        body: "Placeholder: to give you access to Y-Paper and nothing else. No selling of data, ever.",
      },
      {
        heading: "Contact",
        body: "Placeholder: questions about privacy will go to a published contact address before launch.",
      },
    ],
  },
  terms: {
    title: "Terms of use",
    updated: "Last updated: December 2026",
    intro:
      "This page is a placeholder. The full terms will be published before launch — for now this site is a design preview.",
    sections: [
      {
        heading: "Using the site",
        body: "Placeholder: you may browse the landing page and the app preview freely. Sample data is illustrative only.",
      },
      {
        heading: "Exam board content",
        body: "Placeholder: past papers and mark schemes remain the property of their exam boards and are used according to their terms.",
      },
      {
        heading: "Changes",
        body: "Placeholder: these terms will be updated as the product is finalised, with the date shown above.",
      },
    ],
  },
} as const;
