// האבחון: מתי קרש חסר, ומה סוג הקושי. לוגיקה בלבד, בלי מסך.
import { checkAnswer } from './skills.js';

// טעויות מוכרות שהן פליטה בחישוב ולא בלבול ברעיון.
const SLIP_KEYS = new Set(['offByOne']);

// תשובה קרובה מאוד לנכונה, או כזו ששונה בעשרת אחת, נראית כמו טעות חישוב.
function isClose(value, answer) {
  if (!Number.isInteger(value) || value * answer < 0) return false;
  const diff = Math.abs(value - answer);
  const size = Math.abs(answer);
  return diff <= (size > 10 ? Math.max(2, size * 0.1) : 1) || (size >= 20 && diff === 10);
}

// kind: correct, concept (בלבול מוכר), slip (טעות חישוב), unclear
export function classify(question, value) {
  const { correct, mistake = null } = checkAnswer(question, value);
  if (correct) return { kind: 'correct', mistake: null };
  if (mistake) return { kind: SLIP_KEYS.has(mistake) ? 'slip' : 'concept', mistake };
  return { kind: isClose(value, question.answer) ? 'slip' : 'unclear', mistake: null };
}

const passed = (list) => list.some((a) => a.kind === 'correct');

// answers: לכל מיומנות רשימת תשובות לפי הסדר. known: קרשים שכבר במקום.
// תשובה אחת לא נכונה, וגם "לא יודע/ת" אחד, רק סודקים את הקרש. קרש נופל אחרי שתי תשובות,
// ואם הצליחו בקרש שנשען עליו או שהייתה טעות חישוב, שואלים שאלת אימות שלישית.
export function evaluate(skills, known, answers) {
  const of = (s) => answers[s] ?? [];
  const status = Object.fromEntries(
    skills.map((s) => [s, known.includes(s) || passed(of(s)) ? 'solid' : of(s).length ? 'cracked' : 'unknown']),
  );
  const first = skills.find((s) => status[s] !== 'solid' && of(s).length < 2);
  if (first) return { status, next: { skill: first, round: of(first).length + 1 } };
  const builtAbove = (s) => skills.slice(skills.indexOf(s) + 1).some((x) => status[x] === 'solid');
  const verify = skills.find(
    (s) => status[s] === 'cracked' && of(s).length === 2 && (builtAbove(s) || of(s).some((a) => a.kind === 'slip')),
  );
  if (verify) return { status, next: { skill: verify, round: 3 } };
  for (const s of skills) if (status[s] === 'cracked') status[s] = 'missing';
  return { status, next: null };
}

// סוג הקושי בקרש חסר: concept, slip, light (הצליחו במה שנשען עליו), או unsure.
export function difficulty(skill, skills, status, answers) {
  const list = answers[skill] ?? [];
  if (list.some((a) => a.kind === 'concept')) return 'concept';
  if (list.filter((a) => a.kind === 'slip').length * 2 >= Math.max(list.length, 1)) return 'slip';
  if (skills.slice(skills.indexOf(skill) + 1).some((s) => status[s] === 'solid')) return 'light';
  return 'unsure';
}

// קרשים שבמקום, אבל בדרך הייתה בהם טעות.
export const shaky = (skills, status, answers) =>
  skills.filter((s) => status[s] === 'solid' && (answers[s] ?? []).some((a) => a.kind !== 'correct'));
