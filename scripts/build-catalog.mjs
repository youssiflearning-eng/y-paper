import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// The CSV is the source of truth. No Cambridge documents are fetched or hosted here.
const csvPath = new URL('../src/data/cambridge-igcse-subjects.csv', import.meta.url);
const outPath = new URL('../src/data/cambridge-subjects.json', import.meta.url);
const csv = await readFile(csvPath, 'utf8');
const hash = createHash('sha256').update(csv).digest('hex');
function parseLine(line) {
  const fields = []; let field = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"' && quoted && line[i + 1] === '"') { field += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) { fields.push(field); field = ''; }
    else field += char;
  }
  if (quoted) throw new Error('Unclosed quoted field in catalogue');
  fields.push(field); return fields;
}
const lines = csv.split(/\r?\n/).filter(line => line && !line.startsWith('#'));
const header = parseLine(lines.shift());
const rows = lines.map(line => Object.fromEntries(parseLine(line).map((field, i) => [header[i], field])));
if (rows.length !== 105 || new Set(rows.map(r => r.syllabus_code)).size !== 105) throw new Error('Expected 105 unique syllabus codes');
// Groups are explicit, not guessed from names; US Mathematics and the new 0265
// Computer Science syllabus stay separate. All historic IDs are kept for Firebase users.
const variants = [
  ['0508','7184'], ['0472','0772'], ['0500','0990'], ['0510','0511','0991','0993'],
  ['0455','0987'], ['0475','0992'], ['0460','0976'], ['0470','0977'],
  ['0610','0970'], ['0620','0971'], ['0625','0972'], ['0654','0973'],
  ['0580','0980'], ['0452','0985'], ['0400','0989'], ['0264','0774'],
  ['0450','0986'], ['0478','0984'], ['0445','0979'], ['0411','0994'],
  ['0417','0983'], ['0410','0978'], ['0413','0995'],
];
const groupFor = new Map(variants.flatMap(group => group.map(code => [code, group[0]])));
const legacy = {
 '0580':'mathematics','0606':'additional-mathematics','0610':'biology','0620':'chemistry','0625':'physics','0653':'combined-science','0654':'coordinated-sciences','0680':'environmental-management','0600':'agriculture',
 '0500':'english-first-language','0510':'english-second-language','0475':'english-literature','0544':'arabic','0520':'french','0525':'german','0530':'spanish','0547':'chinese','0539':'urdu','0549':'hindi',
 '0460':'geography','0470':'history','0457':'global-perspectives','0493':'islamiyat','0490':'religious-studies','0452':'accounting','0450':'business-studies','0455':'economics','0454':'enterprise','0478':'computer-science','0417':'information-communication-technology','0445':'design-technology',
 '0400':'art-design','0411':'drama','0410':'music','0413':'physical-education','0648':'food-nutrition','0471':'travel-tourism'
};
const category = value => value.startsWith('Group I:') ? 'languages' : value.startsWith('Group II:') || value.startsWith('Group II or') ? 'humanities' : value.startsWith('Group III:') ? 'sciences' : value.startsWith('Group IV:') || value.startsWith('Group IV or') ? 'mathematics' : value.startsWith('Group V:') ? 'professional-creative' : 'other';
const subjects = rows.map(r => ({
  id: legacy[r.syllabus_code] ?? `syllabus-${r.syllabus_code}`,
  name: r.subject.replace(/\s*[–-]\s*\d{4}\s*$/, '').replace(/\s+0989$/, ''),
  code: r.syllabus_code, category: category(r.cambridge_ice_group),
  tiers: r.tier ? ['Core','Extended'] : [], materialStatus: ['0580','0610','0625'].includes(r.syllabus_code) ? 'sample' : 'catalogue',
  variant_group: groupFor.get(r.syllabus_code) ?? r.syllabus_code,
  variant: r.variant, ice_group: r.cambridge_ice_group, components: r.components,
  component_codes: r.component_codes, o_level: r.o_level, o_level_note: r.o_level_note,
  new_in_listing: r.new_in_this_listing === 'yes', syllabus_years: r.syllabus_years,
  syllabus_page: r.syllabus_page, syllabus_pdf: r.syllabus_pdf, past_papers_page: r.past_papers_page,
  past_papers_published: r.past_papers_published, grade_thresholds_page: r.grade_thresholds_page,
  verified_at: '2026-12-09'
}));
const categories = [
  {id:'languages',label:'Languages'}, {id:'humanities',label:'Humanities and social sciences'},
  {id:'sciences',label:'Sciences'}, {id:'mathematics',label:'Mathematics'},
  {id:'professional-creative',label:'Professional and creative'}, {id:'other',label:'Other'},
];
await writeFile(outPath, JSON.stringify({board:'cambridge',level:'igcse',verified_at:'2026-12-09',csv_sha256:hash,source:'https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-upper-secondary/cambridge-igcse/subjects/',categories,subjects},null,2)+'\n');
console.log(`Cambridge seed: ${subjects.length} codes, ${new Set(subjects.map(s=>s.variant_group)).size} explicit variant groups, checked 2026-12-09; CSV SHA-256 ${hash}`);
