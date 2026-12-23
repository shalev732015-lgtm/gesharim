// לוגיקת התרגילים: יצירת שאלה, קריאת תשובה ובדיקה שלה. המחוללים עצמם ב-generators.js.
import { generators } from './generators.js';

const same = (a, b) => Math.abs(a - b) < 1e-9;

export const skillIds = Object.keys(generators);

// כל גשר הוא שרשרת: מהקרש הבסיסי ביותר ועד נושא היעד.
// code הוא חלק מהקוד שנשלח למורה, ולכן לא משנים אותו. world הוא העולם המאויר של הגשר.
export const bridges = [
  { id: 'fractions', code: 5, world: 'islands', skills: ['mult', 'fracEq', 'simplify', 'lcd', 'fracAdd'] },
  { id: 'percent', code: 2, world: 'city', skills: ['mult', 'fracEq', 'fracOf', 'percentOf', 'percentChange'] },
  { id: 'ratio', code: 6, world: 'islands', skills: ['mult', 'simplify', 'ratioScale', 'fracOf', 'ratioSplit'] },
  { id: 'area', code: 8, world: 'construction', skills: ['mult', 'perimeter', 'rectArea', 'triArea', 'house'] },
  { id: 'equations', code: 1, world: 'space', skills: ['negAdd', 'likeTerms', 'distribute', 'oneStep', 'eqBoth'] },
  { id: 'words', code: 7, world: 'city', skills: ['orderOps', 'likeTerms', 'oneStep', 'words', 'wordProblem'] },
  { id: 'slope', code: 3, world: 'mountains', skills: ['orderOps', 'negAdd', 'substitute', 'rate', 'slope'] },
  { id: 'pythagoras', code: 4, world: 'mountains', skills: ['mult', 'orderOps', 'square', 'root', 'pythagoras'] },
  { id: 'stats', code: 9, world: 'datacity', skills: ['divide', 'barChart', 'mean', 'median', 'meanMissing'] },
];

// ערך ששתי טעויות שונות מובילות אליו לא מסגיר איזו מהן קרתה.
// הוא יוצא מ-wrongs ונשמר ב-mixed: בלבול מוכר, בלי לנחש איזה.
function tidy(q) {
  const groups = [];
  for (const [value, key, work = null] of q.wrongs) {
    if (!Number.isFinite(value) || same(value, q.answer)) continue;
    const group = groups.find((g) => same(g.value, value));
    if (group) group.keys.add(key);
    else groups.push({ value, work, keys: new Set([key]) });
  }
  q.wrongs = groups.filter((g) => g.keys.size === 1).map((g) => [g.value, [...g.keys][0], g.work]);
  q.mixed = groups.filter((g) => g.keys.size > 1).map((g) => g.value);
}

// שאלה טובה: לא זהה לקודמת, תוצאות הביניים שלה לא מסגירות את התשובה,
// ואפשר לזהות בה לפחות שתי טעויות שונות.
const fits = (q, previous) =>
  q.key !== previous?.key && !(q.mid ?? []).some((value) => same(value, q.answer)) && new Set(q.wrongs.map(([, key]) => key)).size >= 2;

export function makeQuestion(skill, previous = null, level = 2) {
  const at = Math.min(3, Math.max(1, Math.round(level) || 2));
  let q;
  let tries = 0;
  do {
    q = generators[skill](at);
    q.key = `${q.v ?? ''}${JSON.stringify(q.p)}`;
    tidy(q);
  } while (++tries < 200 && !fits(q, previous));
  delete q.mid;
  q.skill = skill;
  q.level = at;
  q.p.answer = q.answer;
  return q;
}

// מקבל גם 3/4, 0.5, 0,5, מינוס טיפוגרפי וסימנים כמו ₪ או x=.
export function parseAnswer(raw) {
  const text = raw
    .replace(/[\u200e\u200f\u2066-\u2069\s₪%]/g, '')
    .replace(/[−–]/g, '-')
    .replace(/^[xy]=/i, '')
    .replace(',', '.');
  const match = text.match(/^([+-]?\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?$/);
  if (!match) return null;
  const value = match[2] === undefined ? Number(match[1]) : Number(match[1]) / Number(match[2]);
  return Number.isFinite(value) ? value : null;
}

export function checkAnswer(question, value) {
  if (same(value, question.answer)) return { correct: true, mistake: null };
  const hit = question.wrongs.find(([wrong]) => same(wrong, value));
  return { correct: false, mistake: hit ? hit[1] : null };
}
