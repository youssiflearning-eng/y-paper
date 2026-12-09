import type { Paper, SubjectId } from "./catalogue";

export type SchemeLine = {
  text: string;
  marks: number;
};

export type Question = {
  id: string;
  number?: number;
  title: string;
  prompt: string;
  marks: number;
  scheme: SchemeLine[];
  model: string;
  tip: string;
  options?: string[];
  /** set when the mark scheme expects a particular form of a correct answer */
  differs?: { yourAnswer: string; schemeSays: string; why: string };
  notFound: string;
};

type Bank = Record<SubjectId, Record<2 | 4 | 6, Question[]>>;

const CHEM_P4: Question[] = [
  {
    id: "chem-metal-properties",
    title: "Metal properties",
    prompt: "State two properties of metals.",
    marks: 2,
    scheme: [
      { text: "Conducts electricity (or heat)", marks: 1 },
      { text: "High melting point (or high boiling point)", marks: 1 },
    ],
    model: "Metals conduct electricity and have high melting points.",
    tip: "Two separate properties, not one property said twice.",
    notFound: "No properties of metals were found on the page.",
  },
  {
    id: "chem-crystals",
    title: "Making crystals",
    prompt: "Copper(II) sulfate crystals are made from copper(II) sulfate solution. Describe how crystals are made from the solution.",
    marks: 3,
    scheme: [
      { text: "Heats the solution (to evaporate some water)", marks: 1 },
      { text: "Stops heating when crystals begin to form", marks: 1 },
      { text: "Leaves it to cool, then filters and dries the crystals", marks: 1 },
    ],
    model: "Heat to evaporate some of the water, stop when crystals begin to form, leave to cool, filter, dry between filter paper.",
    tip: "For crystals, say stop heating early and cool slowly.",
    notFound: "No method for making crystals was found on the page.",
  },
  {
    id: "chem-mr",
    title: "Mr of CaCO₃",
    prompt: "Calculate the Mr of CaCO₃. (Ar: Ca = 40, C = 12, O = 16)",
    marks: 2,
    scheme: [
      { text: "Adds the Ar values: 40 + 12 + 3 × 16", marks: 1 },
      { text: "Answer 100", marks: 1 },
    ],
    model: "40 + 12 + (3 × 16) = 100",
    tip: "Even a first step earns a mark. Write the sum of the Ar values.",
    notFound: "No working or answer was found for this question on the page.",
  },
  {
    id: "chem-zinc-gas",
    title: "Gas from zinc",
    prompt: "Zinc reacts with dilute hydrochloric acid. Name the gas made.",
    marks: 1,
    scheme: [{ text: "Hydrogen (the name)", marks: 1 }],
    model: "Hydrogen",
    tip: "The question asks for the name, so write the word, not only the formula.",
    differs: {
      yourAnswer: "H₂",
      schemeSays: "hydrogen (the name)",
      why: "H₂ is the formula of hydrogen, so it is the same gas. The question asks for the name and the mark scheme expects the word hydrogen. Your chemistry is correct.",
    },
    notFound: "No gas was named on the page.",
  },
  {
    id: "chem-mg-equation",
    title: "Mg equation",
    prompt: "Magnesium burns in oxygen. Write the balanced equation for the reaction.",
    marks: 3,
    scheme: [
      { text: "Formula MgO", marks: 1 },
      { text: "Correct formulae for magnesium and oxygen", marks: 1 },
      { text: "Balances: 2Mg + O₂ → 2MgO", marks: 1 },
    ],
    model: "2Mg + O₂ → 2MgO",
    tip: "Balance first, then check every symbol is right.",
    notFound: "No equation was found on the page.",
  },
  {
    id: "chem-rate-temp",
    title: "Rate and temperature",
    prompt: "Explain why the rate of a chemical reaction increases when the temperature is raised.",
    marks: 3,
    scheme: [
      { text: "Particles move faster / have more kinetic energy", marks: 1 },
      { text: "More frequent collisions between particles", marks: 1 },
      { text: "More collisions have energy greater than the activation energy", marks: 1 },
    ],
    model: "Particles gain kinetic energy and move faster, so they collide more often, and more of those collisions have enough energy to react.",
    tip: "Three ideas: more energy, more collisions, more successful collisions.",
    notFound: "No explanation was found for this question.",
  },
  {
    id: "chem-co2-test",
    title: "Testing for CO₂",
    prompt: "Describe the test for carbon dioxide gas and the result you would see.",
    marks: 2,
    scheme: [
      { text: "Bubble through limewater", marks: 1 },
      { text: "Limewater turns milky / cloudy", marks: 1 },
    ],
    model: "Bubble the gas through limewater; it turns milky.",
    tip: "Name the reagent and the colour change, both.",
    differs: {
      yourAnswer: "limewater goes cloudy",
      schemeSays: "carbon dioxide turns limewater milky",
      why: "Cloudy and milky mean the same thing here, so your observation is right. The scheme expects the word milky with limewater named. Your chemistry is correct.",
    },
    notFound: "No test was described on the page.",
  },
  {
    id: "chem-graphite",
    title: "Graphite",
    prompt: "Explain why graphite conducts electricity but diamond does not.",
    marks: 2,
    scheme: [
      { text: "Graphite has delocalised electrons between the layers", marks: 1 },
      { text: "Diamond has no free electrons: all outer electrons are used in bonds", marks: 1 },
    ],
    model: "Each carbon in graphite has one delocalised electron that can move, while in diamond all four outer electrons are held in covalent bonds.",
    tip: "Say where the electrons are and why they can move.",
    notFound: "No explanation was found for this question.",
  },
  {
    id: "chem-electrolysis",
    title: "Electrolysis",
    prompt: "State what is meant by the term electrolysis.",
    marks: 2,
    scheme: [
      { text: "Breaking down (a compound) using electricity", marks: 1 },
      { text: "An ionic compound, molten or in aqueous solution", marks: 1 },
    ],
    model: "The breakdown of an ionic compound, molten or in aqueous solution, by the passage of an electric current.",
    tip: "Definition marks come in parts: breakdown, electricity, ionic.",
    notFound: "No definition was found on the page.",
  },
  {
    id: "chem-separate",
    title: "Sand and salt",
    prompt: "Describe how you would separate a mixture of sand and salt.",
    marks: 3,
    scheme: [
      { text: "Add water and stir to dissolve the salt", marks: 1 },
      { text: "Filter to remove the sand as the residue", marks: 1 },
      { text: "Heat the filtrate to evaporate the water and leave salt", marks: 1 },
    ],
    model: "Add water and stir, filter to remove the sand, then heat the filtrate to crystallise the salt.",
    tip: "Three verbs: dissolve, filter, evaporate.",
    notFound: "No separation method was found on the page.",
  },
];

const BIO_P4: Question[] = [
  {
    id: "bio-enzymes-ph",
    title: "Enzymes and pH",
    prompt: "Explain how the activity of an enzyme changes as the pH moves away from its optimum.",
    marks: 3,
    scheme: [
      { text: "The active site changes shape", marks: 1 },
      { text: "The substrate no longer fits / enzyme–substrate complex cannot form", marks: 1 },
      { text: "The enzyme is denatured", marks: 1 },
    ],
    model: "The active site loses its shape, so the substrate can no longer bind and the enzyme is denatured.",
    tip: "Shape, fit, denatured — in that order.",
    notFound: "No explanation of enzyme activity was found on the page.",
  },
  {
    id: "bio-erythrocyte",
    title: "Red blood cells",
    prompt: "State two adaptations of a red blood cell for carrying oxygen.",
    marks: 2,
    scheme: [
      { text: "No nucleus, so more room for haemoglobin", marks: 1 },
      { text: "Contains haemoglobin, which binds oxygen", marks: 1 },
    ],
    model: "A red blood cell has no nucleus so it holds more haemoglobin, and haemoglobin binds oxygen.",
    tip: "Give the feature and say what it does.",
    notFound: "No adaptations were described on the page.",
  },
  {
    id: "bio-transpiration",
    title: "Transpiration",
    prompt: "Describe how water moves from the soil to the leaves of a plant.",
    marks: 3,
    scheme: [
      { text: "Osmosis from soil into root hair cells", marks: 1 },
      { text: "Movement up the xylem", marks: 1 },
      { text: "Evaporation from the leaf / transpiration pull", marks: 1 },
    ],
    model: "Water enters root hair cells by osmosis, travels up the xylem, and evaporates from the leaves, pulling more water up.",
    tip: "Root, xylem, leaf: name each step.",
    notFound: "No description of water movement was found on the page.",
  },
  {
    id: "bio-breathing",
    title: "Breathing rate",
    prompt: "Explain why a person's breathing rate increases during exercise.",
    marks: 3,
    scheme: [
      { text: "Muscles respire faster and need more oxygen", marks: 1 },
      { text: "They produce more carbon dioxide", marks: 1 },
      { text: "More oxygen in and carbon dioxide out / more aerobic respiration", marks: 1 },
    ],
    model: "Muscles respire more and need extra oxygen while making more carbon dioxide, so breathing removes the carbon dioxide and brings in oxygen faster.",
    tip: "Link the exercise to the gas the blood must clear.",
    notFound: "No explanation was found for this question.",
  },
  {
    id: "bio-glucose",
    title: "Blood glucose",
    prompt: "Describe how the body responds to a rise in blood glucose concentration.",
    marks: 3,
    scheme: [
      { text: "The pancreas detects the rise and secretes insulin", marks: 1 },
      { text: "Insulin makes the liver take up glucose", marks: 1 },
      { text: "Glucose is converted to glycogen and stored", marks: 1 },
    ],
    model: "The pancreas releases insulin, the liver takes glucose from the blood and stores it as glycogen.",
    tip: "Name the organ, the hormone and the storage molecule.",
    notFound: "No response was described on the page.",
  },
  {
    id: "bio-mitosis",
    title: "Mitosis and meiosis",
    prompt: "State two differences between mitosis and meiosis.",
    marks: 2,
    scheme: [
      { text: "Mitosis makes two cells, meiosis makes four", marks: 1 },
      { text: "Mitosis keeps the chromosome number, meiosis halves it", marks: 1 },
    ],
    model: "Mitosis gives two genetically identical diploid cells; meiosis gives four haploid gametes.",
    tip: "Two clear pairs: number of cells, number of chromosomes.",
    notFound: "No differences were stated on the page.",
  },
  {
    id: "bio-photosynthesis",
    title: "Photosynthesis",
    prompt: "State the word equation for photosynthesis.",
    marks: 2,
    scheme: [
      { text: "Carbon dioxide + water", marks: 1 },
      { text: "Glucose + oxygen, with light and chlorophyll", marks: 1 },
    ],
    model: "Carbon dioxide + water → glucose + oxygen, using light energy and chlorophyll.",
    tip: "Products and reactants, not the balanced symbols.",
    differs: {
      yourAnswer: "6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂",
      schemeSays: "carbon dioxide + water → glucose + oxygen",
      why: "The balanced symbol equation says exactly what the word equation says. The question asks for the word equation, so the symbols were not credited. Your chemistry is correct.",
    },
    notFound: "No equation was found on the page.",
  },
  {
    id: "bio-competition",
    title: "Competition",
    prompt: "Explain why organisms in the same habitat compete with each other.",
    marks: 2,
    scheme: [
      { text: "Resources such as food, water or space are limited", marks: 1 },
      { text: "Individuals best suited to obtain them survive and reproduce", marks: 1 },
    ],
    model: "Food, water and space are in short supply, so the individuals best at getting them survive and pass on their genes.",
    tip: "Name the resource, then say what happens to the winners.",
    notFound: "No explanation was found for this question.",
  },
];

const PHY_P4: Question[] = [
  {
    id: "phy-speed",
    title: "Speed calculation",
    prompt: "A car travels 240 m in 12 s. Calculate its average speed.",
    marks: 2,
    scheme: [
      { text: "Uses speed = distance ÷ time", marks: 1 },
      { text: "20 m/s", marks: 1 },
    ],
    model: "speed = 240 ÷ 12 = 20 m/s",
    tip: "Write the equation first: it is worth a mark on its own.",
    notFound: "No working or answer was found for this question on the page.",
  },
  {
    id: "phy-thermistor",
    title: "Thermistor",
    prompt: "Describe how the resistance of a thermistor changes as its temperature rises.",
    marks: 2,
    scheme: [
      { text: "Resistance decreases", marks: 1 },
      { text: "Because more charge carriers are released / ions vibrate less", marks: 1 },
    ],
    model: "The resistance falls, because the material releases more charge carriers as it warms.",
    tip: "Say the direction of the change before the reason.",
    notFound: "No description was found on the page.",
  },
  {
    id: "phy-generator",
    title: "The generator",
    prompt: "Explain how a current is produced in a simple a.c. generator.",
    marks: 3,
    scheme: [
      { text: "A coil turns in a magnetic field", marks: 1 },
      { text: "The field lines through the coil change", marks: 1 },
      { text: "This induces an e.m.f. / voltage", marks: 1 },
    ],
    model: "A coil rotates in a magnetic field, so the field through it changes continuously and an e.m.f. is induced.",
    tip: "Motion, changing field, induced voltage.",
    notFound: "No explanation was found for this question.",
  },
  {
    id: "phy-pressure",
    title: "Pressure in liquid",
    prompt: "Explain why the pressure in a liquid increases with depth.",
    marks: 2,
    scheme: [
      { text: "The weight of the liquid above increases", marks: 1 },
      { text: "More liquid above means a greater force on the same area", marks: 1 },
    ],
    model: "Deeper down there is more liquid above, so its weight presses on a given area with a greater force.",
    tip: "Weight above, force per area.",
    notFound: "No explanation was found for this question.",
  },
  {
    id: "phy-mass-weight",
    title: "Mass and weight",
    prompt: "State the difference between mass and weight.",
    marks: 2,
    scheme: [
      { text: "Mass is the amount of matter, measured in kilograms", marks: 1 },
      { text: "Weight is the force of gravity on it, measured in newtons", marks: 1 },
    ],
    model: "Mass is the quantity of matter in kilograms; weight is the gravitational force on it in newtons.",
    tip: "Give both the meaning and the unit.",
    differs: {
      yourAnswer: "mass is kg, weight is N",
      schemeSays: "mass is the amount of matter; weight is the force of gravity on it",
      why: "The units are right and they identify the two quantities. The scheme asks for what each one is, so the units alone were not credited. Your physics is correct.",
    },
    notFound: "No difference was stated on the page.",
  },
  {
    id: "phy-half-life",
    title: "Half-life",
    prompt: "State what is meant by the half-life of a radioactive isotope.",
    marks: 2,
    scheme: [
      { text: "The time taken for the activity to halve", marks: 1 },
      { text: "Or for half the nuclei in a sample to decay", marks: 1 },
    ],
    model: "The time for half the unstable nuclei in a sample to decay, or for the count rate to halve.",
    tip: "Half of the nuclei, or half the count rate.",
    notFound: "No definition was found on the page.",
  },
  {
    id: "phy-fuse",
    title: "The fuse",
    prompt: "Explain how a fuse protects a circuit.",
    marks: 2,
    scheme: [
      { text: "Too high a current melts the fuse wire", marks: 1 },
      { text: "This breaks the circuit and stops the current", marks: 1 },
    ],
    model: "A current above the rating melts the fuse wire, breaking the circuit before the wiring overheats.",
    tip: "Say what melts and what that does.",
    notFound: "No explanation was found for this question.",
  },
  {
    id: "phy-gas-compress",
    title: "Compressing a gas",
    prompt: "Explain why the temperature of a gas rises when it is compressed quickly.",
    marks: 2,
    scheme: [
      { text: "Work done on the gas transfers energy to it", marks: 1 },
      { text: "The molecules gain kinetic energy, so temperature rises", marks: 1 },
    ],
    model: "Work is done on the gas, so its molecules move faster and the temperature rises.",
    tip: "Work done on the gas is the first mark.",
    notFound: "No explanation was found for this question.",
  },
];

const CHEM_P2: Question[] = [
  {
    id: "mc-chem-1",
    title: "Particle arrangement",
    prompt: "Which row describes the particles in a gas?",
    marks: 1,
    options: ["A far apart and moving randomly", "B close together and fixed", "C close together and sliding", "D far apart and fixed"],
    scheme: [{ text: "A", marks: 1 }],
    model: "A: far apart and moving randomly.",
    tip: "A gas fills its container, so its particles are far apart.",
    notFound: "No answer letter was found for this question.",
  },
  {
    id: "mc-chem-2",
    title: "Acid and carbonate",
    prompt: "Which gas is produced when dilute hydrochloric acid reacts with calcium carbonate?",
    marks: 1,
    options: ["A hydrogen", "B oxygen", "C carbon dioxide", "D chlorine"],
    scheme: [{ text: "C", marks: 1 }],
    model: "C: carbon dioxide.",
    tip: "Acid plus carbonate always gives carbon dioxide.",
    notFound: "No answer letter was found for this question.",
  },
  {
    id: "mc-chem-3",
    title: "Moles",
    prompt: "How many moles are in 8 g of oxygen gas, O₂? (Ar: O = 16)",
    marks: 1,
    options: ["A 0.25", "B 0.5", "C 2", "D 8"],
    scheme: [{ text: "A 0.25 mol", marks: 1 }],
    model: "A: 8 ÷ 32 = 0.25 mol.",
    tip: "O₂ has Mr 32, not 16.",
    notFound: "No answer letter was found for this question.",
  },
  {
    id: "mc-chem-4",
    title: "Electrolysis product",
    prompt: "What is produced at the cathode when concentrated sodium chloride solution is electrolysed?",
    marks: 1,
    options: ["A chlorine", "B hydrogen", "C oxygen", "D sodium"],
    scheme: [{ text: "B hydrogen", marks: 1 }],
    model: "B: hydrogen.",
    tip: "Cathode is the negative electrode and attracts positive ions.",
    notFound: "No answer letter was found for this question.",
  },
  {
    id: "mc-chem-5",
    title: "pH and indicators",
    prompt: "Which pH shows a weak acid?",
    marks: 1,
    options: ["A 1", "B 4", "C 7", "D 10"],
    scheme: [{ text: "B 4", marks: 1 }],
    model: "B: pH 4.",
    tip: "Below 7 is acidic; nearer 7 is weaker.",
    notFound: "No answer letter was found for this question.",
  },
];

const BIO_P2: Question[] = [
  {
    id: "mc-bio-1",
    title: "Enzyme optimum",
    prompt: "At which temperature does a human enzyme usually work fastest?",
    marks: 1,
    options: ["A 4 °C", "B 20 °C", "C 37 °C", "D 60 °C"],
    scheme: [{ text: "C 37 °C", marks: 1 }],
    model: "C: 37 °C.",
    tip: "Human body temperature.",
    notFound: "No answer letter was found for this question.",
  },
  {
    id: "mc-bio-2",
    title: "Gas exchange",
    prompt: "Which structure in the leaf lets carbon dioxide enter?",
    marks: 1,
    options: ["A xylem", "B stoma", "C cuticle", "D phloem"],
    scheme: [{ text: "B stoma", marks: 1 }],
    model: "B: stoma.",
    tip: "Plural is stomata; the gap is controlled by guard cells.",
    notFound: "No answer letter was found for this question.",
  },
  {
    id: "mc-bio-3",
    title: "Blood pathway",
    prompt: "Which vessel carries oxygenated blood to the body?",
    marks: 1,
    options: ["A pulmonary artery", "B vena cava", "C aorta", "D pulmonary vein"],
    scheme: [{ text: "C aorta", marks: 1 }],
    model: "C: aorta.",
    tip: "Away from the heart, high pressure.",
    notFound: "No answer letter was found for this question.",
  },
  {
    id: "mc-bio-4",
    title: "Genetics ratio",
    prompt: "Two heterozygous parents (Bb × Bb) are crossed. What fraction of the offspring are expected to be bb?",
    marks: 1,
    options: ["A 0", "B 1/4", "C 1/2", "D 3/4"],
    scheme: [{ text: "B 1/4", marks: 1 }],
    model: "B: 1/4.",
    tip: "Draw the 2 × 2 grid.",
    notFound: "No answer letter was found for this question.",
  },
  {
    id: "mc-bio-5",
    title: "Food chain",
    prompt: "In a food chain, what is the name of an organism that makes its own food?",
    marks: 1,
    options: ["A producer", "B consumer", "C decomposer", "D predator"],
    scheme: [{ text: "A producer", marks: 1 }],
    model: "A: producer.",
    tip: "Photosynthesis starts every chain.",
    notFound: "No answer letter was found for this question.",
  },
];

const PHY_P2: Question[] = [
  {
    id: "mc-phy-1",
    title: "Units",
    prompt: "Which unit measures energy?",
    marks: 1,
    options: ["A newton", "B joule", "C watt", "D ampere"],
    scheme: [{ text: "B joule", marks: 1 }],
    model: "B: joule.",
    tip: "Watt is a joule per second.",
    notFound: "No answer letter was found for this question.",
  },
  {
    id: "mc-phy-2",
    title: "Ohm's law",
    prompt: "A 12 V supply drives 3 A through a resistor. What is its resistance?",
    marks: 1,
    options: ["A 0.25 Ω", "B 4 Ω", "C 9 Ω", "D 36 Ω"],
    scheme: [{ text: "B 4 Ω", marks: 1 }],
    model: "B: 12 ÷ 3 = 4 Ω.",
    tip: "R = V ÷ I.",
    notFound: "No answer letter was found for this question.",
  },
  {
    id: "mc-phy-3",
    title: "Refraction",
    prompt: "Light passes from air into glass. How does it change?",
    marks: 1,
    options: ["A speeds up and bends away", "B slows down and bends towards the normal", "C slows down and bends away", "D keeps the same speed"],
    scheme: [{ text: "B slows down and bends towards the normal", marks: 1 }],
    model: "B: slows down and bends towards the normal.",
    tip: "Denser medium, slower light, towards the normal.",
    notFound: "No answer letter was found for this question.",
  },
  {
    id: "mc-phy-4",
    title: "Half-life",
    prompt: "A sample has a half-life of 5 days. What fraction remains after 15 days?",
    marks: 1,
    options: ["A 1/2", "B 1/4", "C 1/8", "D 1/16"],
    scheme: [{ text: "C 1/8", marks: 1 }],
    model: "C: 1/8.",
    tip: "Three half-lives: 1/2 → 1/4 → 1/8.",
    notFound: "No answer letter was found for this question.",
  },
  {
    id: "mc-phy-5",
    title: "Moments",
    prompt: "A force of 10 N acts 0.3 m from a pivot. What is the moment?",
    marks: 1,
    options: ["A 0.03 N m", "B 3 N m", "C 10.3 N m", "D 33 N m"],
    scheme: [{ text: "B 3 N m", marks: 1 }],
    model: "B: 10 × 0.3 = 3 N m.",
    tip: "Moment = force × perpendicular distance.",
    notFound: "No answer letter was found for this question.",
  },
];

const CHEM_P6: Question[] = [
  {
    id: "p6-chem-titration",
    title: "Titration method",
    prompt: "A student titrates dilute sodium hydroxide with sulfuric acid. State one improvement to make the result more accurate.",
    marks: 2,
    scheme: [
      { text: "Use a white tile under the flask", marks: 1 },
      { text: "Add the acid dropwise near the end point", marks: 1 },
    ],
    model: "Stand the flask on a white tile and add the acid dropwise close to the end point.",
    tip: "Accuracy marks are about seeing the colour change and not overshooting it.",
    notFound: "No improvement was written on the page.",
  },
  {
    id: "p6-chem-table",
    title: "Results table",
    prompt: "Describe how a results table should be drawn for a rate experiment.",
    marks: 2,
    scheme: [
      { text: "Columns with the quantity and its unit", marks: 1 },
      { text: "Repeats included and a mean calculated", marks: 1 },
    ],
    model: "Columns headed with the quantity and unit, with repeats recorded and a mean calculated.",
    tip: "Units in the heading, not in every cell.",
    notFound: "No description of the table was written on the page.",
  },
  {
    id: "p6-chem-gas",
    title: "Collecting gas",
    prompt: "Describe how to collect and measure the volume of hydrogen given off in a reaction.",
    marks: 2,
    scheme: [
      { text: "Collect in a gas syringe connected to the flask", marks: 1 },
      { text: "Read the volume at eye level at set times", marks: 1 },
    ],
    model: "Connect a gas syringe to the flask and read the volume at eye level at timed intervals.",
    tip: "Name the apparatus and say how you read it.",
    notFound: "No method was written on the page.",
  },
  {
    id: "p6-chem-flame",
    title: "Flame test",
    prompt: "Describe the flame test for potassium ions and the result you would see.",
    marks: 2,
    scheme: [
      { text: "Clean a nichrome wire and dip it in the sample", marks: 1 },
      { text: "Hold in a flame; lilac colour", marks: 1 },
    ],
    model: "Clean a nichrome wire, dip it in the sample and hold it in the flame; potassium gives a lilac flame.",
    tip: "Clean wire, then colour.",
    notFound: "No test was described on the page.",
  },
];

const BIO_P6: Question[] = [
  {
    id: "p6-bio-food-test",
    title: "Food test",
    prompt: "Describe the test for reducing sugar in a food sample and the result you would see.",
    marks: 2,
    scheme: [
      { text: "Add Benedict's solution and heat in a water bath", marks: 1 },
      { text: "A brick-red precipitate forms", marks: 1 },
    ],
    model: "Add Benedict's solution and heat in a water bath; a brick-red precipitate shows reducing sugar.",
    tip: "Name the reagent, the heat, and the colour.",
    notFound: "No test was described on the page.",
  },
  {
    id: "p6-bio-transect",
    title: "Quadrats",
    prompt: "A student uses quadrats to estimate the number of daisies in a field. State one way to make the estimate more reliable.",
    marks: 2,
    scheme: [
      { text: "Use a larger number of quadrats", marks: 1 },
      { text: "Place them randomly", marks: 1 },
    ],
    model: "Take more quadrats and place them at random.",
    tip: "More samples and random sampling are two different marks.",
    notFound: "No improvement was written on the page.",
  },
  {
    id: "p6-bio-microscope",
    title: "Microscope",
    prompt: "Describe how to set up a light microscope to view a prepared slide safely.",
    marks: 2,
    scheme: [
      { text: "Start on the lowest power objective", marks: 1 },
      { text: "Focus moving the objective away from the slide", marks: 1 },
    ],
    model: "Begin with the lowest power lens and focus by moving the objective away from the slide.",
    tip: "Lowest power first, never into the slide.",
    notFound: "No method was described on the page.",
  },
];

const BIO_P6_EXTRA: Question = {
  id: "p6-bio-rate",
  title: "Measuring rate",
  prompt: "A student measures the volume of oxygen produced by pondweed as the lamp moves closer. State one variable that must be controlled.",
  marks: 2,
  scheme: [
    { text: "The temperature of the water", marks: 1 },
    { text: "Kept the same for each distance (or use a water bath)", marks: 1 },
  ],
  model: "Keep the temperature of the water the same, using a water bath, because temperature also changes the rate.",
  tip: "A control variable has to be named and then held constant.",
  notFound: "No controlled variable was written on the page.",
};

const PHY_P6: Question[] = [
  {
    id: "p6-phy-iv",
    title: "Variables",
    prompt: "A student investigates how the length of a wire affects its resistance. State the independent and dependent variables.",
    marks: 2,
    scheme: [
      { text: "Independent: length of wire", marks: 1 },
      { text: "Dependent: resistance", marks: 1 },
    ],
    model: "Independent: the length of the wire. Dependent: its resistance.",
    tip: "The one you change, the one you measure.",
    notFound: "No variables were written on the page.",
  },
  {
    id: "p6-phy-ammeter",
    title: "Circuit reading",
    prompt: "Describe how to connect an ammeter and a voltmeter to measure the resistance of a resistor.",
    marks: 2,
    scheme: [
      { text: "Ammeter in series with the resistor", marks: 1 },
      { text: "Voltmeter in parallel across the resistor", marks: 1 },
    ],
    model: "Ammeter in series with the resistor, voltmeter in parallel across it.",
    tip: "Series for current, parallel for voltage.",
    notFound: "No method was written on the page.",
  },
  {
    id: "p6-phy-table",
    title: "Results table",
    prompt: "A student records current and voltage to find resistance. Describe how the results table should be set out.",
    marks: 2,
    scheme: [
      { text: "A column for each quantity with its unit in the heading", marks: 1 },
      { text: "Repeated readings and a mean resistance column", marks: 1 },
    ],
    model: "One column for current in A, one for voltage in V, repeats recorded, and a mean resistance column in Ω.",
    tip: "Units belong in the heading, once.",
    notFound: "No table was described on the page.",
  },
  {
    id: "p6-phy-pendulum",
    title: "Timing",
    prompt: "A student times 20 swings of a pendulum rather than one. Explain why.",
    marks: 2,
    scheme: [
      { text: "Reaction time is a large fraction of one swing", marks: 1 },
      { text: "Timing many swings and dividing reduces the percentage error", marks: 1 },
    ],
    model: "Human reaction time is a big fraction of a single swing, so timing twenty and dividing by twenty makes the error much smaller.",
    tip: "Say where the error comes from and how dividing helps.",
    notFound: "No explanation was written on the page.",
  },
];

BIO_P6.push(BIO_P6_EXTRA);

const BANKS: Bank = {
  chemistry: { 2: CHEM_P2, 4: CHEM_P4, 6: CHEM_P6 },
  biology: { 2: BIO_P2, 4: BIO_P4, 6: BIO_P6 },
  physics: { 2: PHY_P2, 4: PHY_P4, 6: PHY_P6 },
};

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Questions printed on one page of a paper. Deterministic, so a page is the same every visit. */
export function questionsForPage(paper: Paper, page: number): Question[] {
  const bank = BANKS[paper.subjectId][paper.paper];
  const count = Math.min(paper.paper === 2 ? 5 : 4, bank.length);
  const out: Question[] = [];
  const seed = hash(`${paper.id}:${page}`);
  for (let i = 0; i < bank.length && out.length < count; i++) {
    const q = bank[(seed + i * 7 + page * 3) % bank.length];
    if (!out.find((o) => o.id === q.id)) out.push(q);
  }
  return out.map((q, i) => ({ ...q, number: i + 1 }));
}

export function totalMarks(questions: Question[]): number {
  return questions.reduce((n, q) => n + q.marks, 0);
}

/** Height of the answer space a question gets on the page, in px. */
export function answerHeight(q: Question): number {
  if (q.options) return 54;
  return 34 + q.marks * 32;
}
