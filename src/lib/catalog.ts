import seed from "@/data/cambridge-subjects.json";

export type Subject = (typeof seed.subjects)[number];
export type SubjectGroup = { id: string; name: string; category: string; variants: Subject[] };
export const catalog = seed;
export const subjects: Subject[] = seed.subjects;
export const subjectById = (id: string) => subjects.find(subject => subject.id === id || subject.code === id);
export const subjectByCode = (code: string) => subjects.find(subject => subject.code === code);

const displayNames: Record<string, string> = {
  "0510": "English as a Second Language",
  "0475": "Literature in English",
  "0654": "Co-ordinated Sciences (Double Award)",
  "0606": "Additional Mathematics",
  "0607": "Mathematics International",
  "0444": "Mathematics (US)",
};
const grouped = new Map<string, SubjectGroup>();
for (const subject of subjects) {
  const key = subject.variant_group;
  const main = subjectByCode(key) ?? subject;
  const group = grouped.get(key) ?? { id: key, name: displayNames[key] ?? main.name, category: main.category, variants: [] };
  group.variants.push(subject);
  grouped.set(key, group);
}
export const subjectGroups = [...grouped.values()].map(group => ({
  ...group,
  variants: group.variants.sort((a,b) => a.code === group.id ? -1 : b.code === group.id ? 1 : a.code.localeCompare(b.code)),
})).sort((a,b) => a.name.localeCompare(b.name));

function normalized(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();
}
export function searchSubjectGroups(query: string, groups = subjectGroups): SubjectGroup[] {
  const input = normalized(query);
  if (!input) return groups;
  const terms = input.split(/\s+/);
  const score = (group: SubjectGroup) => {
    const codes = group.variants.map(v => v.code);
    if (codes.includes(input)) return 1000;
    const names = normalized(`${group.name} ${group.variants.map(v => v.name).join(" ")}`);
    const aliases = group.id === "0625" ? ["phys", "physics"] : group.id === "0510" ? ["esl", "english second language"] : group.id === "0500" ? ["first language english", "english first language"] : group.id === "0580" ? ["math", "maths", "mathematics"] : [];
    const haystack = `${names} ${aliases.join(" ")} ${codes.join(" ")}`;
    if (normalized(group.name) === input || aliases.includes(input)) return 800;
    if (names.startsWith(input)) return 700;
    if (terms.every(term => haystack.includes(term))) return 500 - names.length / 100;
    // A simple subsequence match catches small typing errors without inventing results.
    if (input.length >= 4) {
      let i = 0;
      for (const ch of haystack) if (ch === input[i]) i++;
      if (i === input.length) return 100;
    }
    return 0;
  };
  return groups.map(group => ({group, rank: score(group)})).filter(item => item.rank > 0)
    .sort((a,b) => b.rank-a.rank || a.group.name.localeCompare(b.group.name)).map(item => item.group);
}
export function materialDomain(url: string) { try { return new URL(url).hostname; } catch { return ""; } }
export function syllabusIncludesYear(years: string, year: number) {
  const values = years.match(/\d{4}/g)?.map(Number) ?? [];
  return values.length === 1 ? year === values[0] : values.length >= 2 ? year >= values[0] && year <= values[1] : false;
}

/** Assessment ranges and paper combinations checked against the linked syllabus versions.
 * Science and mathematics use different Extended grade ranges; never assume one scale.
 */
export type TierDescription = { core:string; extended:string; corePapers:string; extendedPapers:string; family:"science"|"math"|"international-math"; availability?:string };
const science = (core:string,extended:string):TierDescription => ({core,extended,corePapers:"Papers 1 and 3, plus either Paper 5 or 6",extendedPapers:"Papers 2 and 4, plus either Paper 5 or 6",family:"science"});
const math = (core:string,extended:string):TierDescription => ({core,extended,corePapers:"Papers 1 and 3",extendedPapers:"Papers 2 and 4",family:"math"});
const tierDetails:Record<string,TierDescription> = {
  "0610":science("C to G","A* to G"), "0620":science("C to G","A* to G"), "0625":science("C to G","A* to G"),
  "0652":{...science("C to G","A* to G"),availability:"This syllabus is listed for 2025–2026 only."}, "0653":science("C to G","A* to G"),
  "0970":science("5 to 1","9 to 1"), "0971":science("5 to 1","9 to 1"), "0972":science("5 to 1","9 to 1"),
  "0654":science("CC to GG","A*A* to GG"), "0973":science("5-5 to 1-1","9-9 to 1-1"),
  "0580":math("C to G","A* to E"), "0980":math("5 to 1","9 to 3"), "0444":{...math("C to G","A* to E"),availability:"This syllabus is listed for 2025 only."},
  "0607":{core:"C to G",extended:"A* to E",corePapers:"Papers 1, 3 and 5",extendedPapers:"Papers 2, 4 and 6",family:"international-math"},
};
export const getTierDetails = (code:string):TierDescription|undefined => tierDetails[code];

/** Paper names come from the linked syllabus for tiered codes; other subjects show the seed's component text. */
export function componentDescriptions(subject:Subject):string[] {
  const details=getTierDetails(subject.code);
  if(details?.family==="science")return ["Paper 1 – Multiple Choice (Core)","Paper 2 – Multiple Choice (Extended)","Paper 3 – Theory (Core)","Paper 4 – Theory (Extended)","Paper 5 – Practical Test","Paper 6 – Alternative to Practical"];
  if(details?.family==="international-math")return ["Paper 1 – Non-calculator (Core)","Paper 2 – Non-calculator (Extended)","Paper 3 – Calculator (Core)","Paper 4 – Calculator (Extended)","Paper 5 – Investigation (Core)","Paper 6 – Investigation and Modelling (Extended)"];
  if(details?.family==="math")return ["Paper 1 – Non-calculator, Core (Core route with Paper 3)","Paper 2 – Non-calculator, Extended (Extended route with Paper 4)","Paper 3 – Calculator, Core (Core route with Paper 1)","Paper 4 – Calculator, Extended (Extended route with Paper 2)"];
  return subject.components.split(";").map(value=>value.trim()).filter(Boolean);
}
