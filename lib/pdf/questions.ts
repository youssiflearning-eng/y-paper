/**
 * The questions.
 *
 * A generated paper used to be a cover and five pages of empty ruled space,
 * which is not a paper: a student opened it, found nothing to answer, and had
 * nothing to be marked on. These are the questions the paper now carries.
 *
 * They are this product's own, written to the shape and the register of the
 * Cambridge IGCSE papers — a stem, lettered parts that build on each other, the
 * mark for each part in the margin, and a command word ("State", "Calculate",
 * "Explain") doing real work in every stem. They are pitched at the Extended
 * tier, which is where a student who is going to be marked on 0610, 0620 or
 * 0625 spends most of his paper.
 *
 * WHAT THEY ARE NOT
 *
 * They are not Cambridge questions, and the paper says so in the footer of
 * every page. They are not lifted from a past paper, not paraphrased from one,
 * and not tied to a syllabus year. They are questions that can be answered,
 * marked part by part, and learned from — which is what the rest of the product
 * needs from them.
 *
 * Each entry carries its own answer space (`lines`) so the layout can divide a
 * page honestly: a two-mark "State" does not get the same room as a six-mark
 * "Explain".
 */

export interface QuestionPart {
  /** "(a)", "(b)", ... or '' for a partless question. */
  label: string;
  /** The command word and the question. */
  text: string;
  /** The mark in brackets in the margin. */
  marks: number;
  /** Ruled lines of answer space. Four is about one sentence of handwriting. */
  lines: number;
}

export interface Question {
  /** "1", "2", ... */
  number: string;
  /** A sentence of context, above the parts. Absent means the parts stand alone. */
  stem?: string;
  parts: QuestionPart[];
}

/** A page of the paper: a heading and the questions it carries. */
export interface QuestionPage {
  heading: string;
  subheading?: string;
  questions: Question[];
}

const PHYSICS_1: Question[] = [
  {
    number: '1',
    stem: 'A student investigates how the extension of a spring depends on the load hung from it.',
    parts: [
      { label: '(a)', text: 'State what is meant by the extension of a spring.', marks: 1, lines: 2 },
      {
        label: '(b)',
        text: 'The student records these results. Load 2.0 N, extension 4.0 cm. Load 4.0 N, extension 8.0 cm. Load 6.0 N, extension 12.0 cm. Describe the relationship shown by these results.',
        marks: 2,
        lines: 3,
      },
      {
        label: '(c)',
        text: 'The spring obeys Hooke\u2019s law up to a load of 8.0 N. Explain what happens to the spring when the load is increased beyond this value.',
        marks: 3,
        lines: 5,
      },
    ],
  },
  {
    number: '2',
    stem: 'A ball of mass 0.20 kg is released from rest and falls vertically from a height of 20 m. Take g = 9.8 N/kg.',
    parts: [
      { label: '(a)', text: 'State the force on the ball and give its size.', marks: 2, lines: 3 },
      { label: '(b)', text: 'Calculate the work done by gravity on the ball as it falls.', marks: 3, lines: 4 },
      {
        label: '(c)',
        text: 'The ball reaches the ground at about 20 m/s. Explain why the ball does not reach the speed you would calculate if air resistance were ignored.',
        marks: 3,
        lines: 5,
      },
    ],
  },
];

const PHYSICS_2: Question[] = [
  {
    number: '3',
    stem: 'A student wears a pair of spectacles. The lenses are diverging.',
    parts: [
      { label: '(a)', text: 'State the type of image formed by a diverging lens.', marks: 1, lines: 2 },
      {
        label: '(b)',
        text: 'Describe what happens to a ray of light that passes through the centre of a diverging lens.',
        marks: 2,
        lines: 3,
      },
      {
        label: '(c)',
        text: 'Explain how a diverging lens corrects short sight. Your answer should refer to the position of the image formed by the eye.',
        marks: 4,
        lines: 6,
      },
    ],
  },
  {
    number: '4',
    stem: 'An electric kettle is connected to a 240 V supply. A current of 8.0 A flows through it.',
    parts: [
      { label: '(a)', text: 'Calculate the power of the kettle.', marks: 3, lines: 4 },
      {
        label: '(b)',
        text: 'The kettle is switched on for 90 s. Calculate the energy transferred to the water.',
        marks: 3,
        lines: 4,
      },
      {
        label: '(c)',
        text: 'Suggest one reason why the energy transferred to the water is less than the energy you calculated.',
        marks: 2,
        lines: 3,
      },
    ],
  },
];

const PHYSICS_3: Question[] = [
  {
    number: '5',
    stem: 'A student uses a transformer to light a lamp from a 240 V supply. The primary coil has 1200 turns. The secondary coil has 60 turns.',
    parts: [
      {
        label: '(a)',
        text: 'Calculate the voltage across the secondary coil. Assume the transformer is 100% efficient.',
        marks: 3,
        lines: 4,
      },
      {
        label: '(b)',
        text: 'Explain why a transformer cannot be used to change the voltage of a direct current.',
        marks: 3,
        lines: 5,
      },
      {
        label: '(c)',
        text: 'Real transformers are not 100% efficient. Suggest what happens to the energy that is not transferred to the secondary coil.',
        marks: 2,
        lines: 3,
      },
    ],
  },
];

const CHEMISTRY_1: Question[] = [
  {
    number: '1',
    stem: 'A student adds a piece of magnesium ribbon to dilute hydrochloric acid. The test tube becomes warm.',
    parts: [
      {
        label: '(a)',
        text: 'Write the word equation for the reaction between magnesium and hydrochloric acid.',
        marks: 2,
        lines: 4,
      },
      { label: '(b)', text: 'Name the gas produced in this reaction.', marks: 1, lines: 2 },
      {
        label: '(c)',
        text: 'Describe the test used to identify the gas, and state the result of the test.',
        marks: 2,
        lines: 3,
      },
      {
        label: '(d)',
        text: 'The student says the reaction is exothermic. Explain how the observation supports this statement.',
        marks: 2,
        lines: 3,
      },
    ],
  },
  {
    number: '2',
    stem: 'The diagram shows the structure of an atom of an element. [A diagram is not reproduced in this paper.]',
    parts: [
      {
        label: '(a)',
        text: 'State the name of the particle found in the nucleus of an atom that has no charge.',
        marks: 1,
        lines: 2,
      },
      {
        label: '(b)',
        text: 'An atom of the element has 11 protons and 12 neutrons. State its mass number and its proton number.',
        marks: 2,
        lines: 3,
      },
      {
        label: '(c)',
        text: 'Explain why an atom of the element is electrically neutral, even though it contains charged particles.',
        marks: 3,
        lines: 5,
      },
    ],
  },
];

const CHEMISTRY_2: Question[] = [
  {
    number: '3',
    stem: 'A student separates a mixture of sand and salt by filtration and crystallisation.',
    parts: [
      {
        label: '(a)',
        text: 'Describe how the student would obtain pure, dry crystals of salt from the filtrate.',
        marks: 4,
        lines: 6,
      },
      {
        label: '(b)',
        text: 'State why filtration separates the sand from the salt solution.',
        marks: 2,
        lines: 3,
      },
      {
        label: '(c)',
        text: 'Explain how the student could tell that the salt was pure.',
        marks: 2,
        lines: 3,
      },
    ],
  },
  {
    number: '4',
    stem: 'Hydrogen is a fuel that can be burned in a fuel cell to generate electricity.',
    parts: [
      { label: '(a)', text: 'Write the chemical equation for the combustion of hydrogen.', marks: 2, lines: 3 },
      {
        label: '(b)',
        text: 'State one environmental advantage of using hydrogen as a fuel rather than petrol.',
        marks: 1,
        lines: 2,
      },
      {
        label: '(c)',
        text: 'Suggest one reason why hydrogen is not used as a fuel for most cars at present.',
        marks: 2,
        lines: 3,
      },
    ],
  },
];

const CHEMISTRY_3: Question[] = [
  {
    number: '5',
    stem: 'Ethene is an alkene. A student reacts ethene with bromine water.',
    parts: [
      { label: '(a)', text: 'State the colour change seen in this reaction.', marks: 1, lines: 2 },
      {
        label: '(b)',
        text: 'Explain why ethene reacts with bromine water but ethane does not.',
        marks: 3,
        lines: 5,
      },
      {
        label: '(c)',
        text: 'Name the product formed when ethene reacts with steam in the presence of a catalyst.',
        marks: 1,
        lines: 2,
      },
    ],
  },
];

const BIOLOGY_1: Question[] = [
  {
    number: '1',
    stem: 'A student investigates the effect of light intensity on the rate of photosynthesis in pondweed.',
    parts: [
      { label: '(a)', text: 'State one variable the student should keep constant in this investigation.', marks: 1, lines: 2 },
      {
        label: '(b)',
        text: 'Suggest how the student could measure the rate of photosynthesis in this investigation.',
        marks: 2,
        lines: 3,
      },
      {
        label: '(c)',
        text: 'The rate increases as the lamp is moved closer, but it stops increasing beyond a certain point. Explain why the rate stops increasing.',
        marks: 3,
        lines: 5,
      },
    ],
  },
  {
    number: '2',
    stem: 'The small intestine has adaptations that help it to absorb the products of digestion.',
    parts: [
      {
        label: '(a)',
        text: 'State the name of one product of the digestion of a protein.',
        marks: 1,
        lines: 2,
      },
      {
        label: '(b)',
        text: 'Describe two adaptations of the small intestine that increase the rate of absorption, and explain how each one helps.',
        marks: 4,
        lines: 6,
      },
      {
        label: '(c)',
        text: 'Explain why a person with a disease that reduces the surface area of the small intestine may lose weight.',
        marks: 3,
        lines: 5,
      },
    ],
  },
];

const BIOLOGY_2: Question[] = [
  {
    number: '3',
    stem: 'A family has a child with a recessive inherited condition.',
    parts: [
      {
        label: '(a)',
        text: 'Define the term recessive allele.',
        marks: 2,
        lines: 3,
      },
      {
        label: '(b)',
        text: 'The parents do not have the condition. Explain how two parents without the condition can have a child who has it.',
        marks: 3,
        lines: 5,
      },
      {
        label: '(c)',
        text: 'State the probability that a second child of the same parents will have the condition. Explain your answer using a genetic diagram.',
        marks: 3,
        lines: 5,
      },
    ],
  },
  {
    number: '4',
    stem: 'Carbon is cycled between living organisms and the atmosphere.',
    parts: [
      { label: '(a)', text: 'Name the process by which plants remove carbon dioxide from the atmosphere.', marks: 1, lines: 2 },
      {
        label: '(b)',
        text: 'Explain how the combustion of fossil fuels affects the carbon cycle.',
        marks: 2,
        lines: 3,
      },
      {
        label: '(c)',
        text: 'Describe two ways in which the carbon cycle in a forest could be changed by the removal of trees.',
        marks: 4,
        lines: 6,
      },
    ],
  },
];

const BIOLOGY_3: Question[] = [
  {
    number: '5',
    stem: 'A student measures his heart rate before and after exercise.',
    parts: [
      { label: '(a)', text: 'State the name of the process by which the heart rate is increased during exercise.', marks: 1, lines: 2 },
      {
        label: '(b)',
        text: 'Explain why an increased heart rate is useful during exercise.',
        marks: 3,
        lines: 5,
      },
      {
        label: '(c)',
        text: 'Explain why the student continues to breathe quickly for a short time after he stops exercising.',
        marks: 2,
        lines: 3,
      },
    ],
  },
];

const WORKING: QuestionPage = {
  heading: 'Working space',
  subheading: 'Any rough work or calculations. This page is not marked.',
  questions: [],
};

/**
 * The three papers.
 *
 * Keyed by code so the catalogue can hand the paper the same route and get the
 * same paper back, every time. A code with no bank falls back to Physics rather
 * than to an empty page: a paper with nothing on it is the failure this file
 * exists to prevent.
 */
const BANKS: Record<string, QuestionPage[]> = {
  '0625': [
    { heading: 'Section A', subheading: 'Answer all questions in this section.', questions: PHYSICS_1 },
    { heading: 'Section B', subheading: 'Answer all questions in this section.', questions: PHYSICS_2 },
    { heading: 'Section C', subheading: 'Answer all questions in this section.', questions: PHYSICS_3 },
  ],
  '0620': [
    { heading: 'Section A', subheading: 'Answer all questions in this section.', questions: CHEMISTRY_1 },
    { heading: 'Section B', subheading: 'Answer all questions in this section.', questions: CHEMISTRY_2 },
    { heading: 'Section C', subheading: 'Answer all questions in this section.', questions: CHEMISTRY_3 },
  ],
  '0610': [
    { heading: 'Section A', subheading: 'Answer all questions in this section.', questions: BIOLOGY_1 },
    { heading: 'Section B', subheading: 'Answer all questions in this section.', questions: BIOLOGY_2 },
    { heading: 'Section C', subheading: 'Answer all questions in this section.', questions: BIOLOGY_3 },
  ],
};

/** The question pages for a subject code, with the working page on the end. */
export function questionPagesFor(code: string): QuestionPage[] {
  const bank = BANKS[code] ?? BANKS['0625'];
  return [...bank, WORKING];
}
