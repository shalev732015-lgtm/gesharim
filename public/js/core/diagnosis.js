// האבחון המסתגל: מתחילים מהיעד, יורדים אל מה שהוא נשען עליו, ומוצאים את הקרש החסר הנמוך ביותר.
// פונקציות טהורות. ה-state הוא JSON רגיל, אפשר לשמור אותו באמצע ולהמשיך.
//
// הכללים:
// 1. תשובה שגויה אחת לא קובעת שקרש חסר. צריך לפחות שתיים נפרדות, ומשקל כולל של 1.5.
// 2. "לא יודע/ת" וטעות חישוב הם חצי ראיה. סתירה בין תשובות גוררת שאלת אימות.
// 3. הצלחה ביעד נחשבת רק אחרי אישור, ואז מסיקים ממנה על מה שמתחתיו (לפי graph.js).
// 4. ניחוש מוצלח (sure: false) הוא חצי ראיה להצלחה.
import { bridges, checkAnswer } from './skills.js';
import { rootsOf } from './graph.js';

// max: אחרי כמה שאלות לא פותחים קרש חדש. hard: כאן עוצרים ומכריעים לפי מה שיש.
export const LIMITS = { min: 5, max: 8, hard: 10, perSkill: 4 };

const WEIGHT = { concept: 1, unclear: 1, slip: 0.5, skip: 0.5 };
const NEEDED = 1.5; // משקל הראיות שקובע שקרש חסר

// ---------- סיווג תשובה אחת ----------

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
  const { correct, mistake } = checkAnswer(question, value);
  if (correct) return { kind: 'correct', mistake: null };
  if (mistake) return { kind: SLIP_KEYS.has(mistake) ? 'slip' : 'concept', mistake };
  // ערך ששני בלבולים מובילים אליו: יש כאן בלבול, אבל לא יודעים איזה.
  if (question.mixed?.some((v) => Math.abs(v - value) < 1e-9)) return { kind: 'concept', mistake: null };
  return { kind: isClose(value, question.answer) ? 'slip' : 'unclear', mistake: null };
}

// ---------- מצב ----------

export function createDiagnosis(bridge, known = []) {
  const { id, skills } = typeof bridge === 'string' ? bridges.find((b) => b.id === bridge) : bridge;
  return { bridge: id, skills: [...skills], known: skills.filter((s) => known.includes(s)), answers: {}, asked: 0 };
}

export function recordAnswer(state, { skill, level = 2, kind, mistake = null, sure = null }) {
  const answer = { level, kind, mistake, sure };
  return {
    ...state,
    answers: { ...state.answers, [skill]: [...(state.answers[skill] ?? []), answer] },
    asked: state.asked + 1,
  };
}

const answersOf = (state, skill) => state.answers[skill] ?? [];
const isFail = (a) => a.kind !== 'correct';
const add = (list, weight) => list.reduce((total, a) => total + weight(a), 0);

// מה אומרות התשובות על קרש אחד, בלי להסתכל על שכניו.
function evidence(state, skill) {
  const list = answersOf(state, skill);
  const fails = list.filter(isFail);
  const pass = add(list.filter((a) => !isFail(a)), (a) => (a.sure === false ? 0.5 : 1));
  const fail = add(fails, (a) => WEIGHT[a.kind] ?? 1);
  const last = list.length >= LIMITS.perSkill || state.asked >= LIMITS.hard;
  let verdict = 'open';
  if (pass >= 1 && pass - fail >= 0.5) verdict = 'solid';
  else if (fails.length >= 2 && fail - pass >= NEEDED) verdict = 'missing';
  // טעות חישוב לא קובעת לבד: עוד שאלה אחת לפני שמכריזים.
  if (verdict === 'missing' && list.length === 2 && fails.some((a) => a.kind === 'slip')) verdict = 'open';
  if (verdict === 'open' && last && list.length) {
    if (pass && pass >= fail) verdict = 'solid';
    else if (fails.length >= 2) verdict = 'missing';
  }
  return { count: list.length, fails: fails.length, pass, verdict };
}

// התמונה כולה: ראיות ישירות, ומה שמסיקים מהן.
function picture(state) {
  const { skills, known } = state;
  const target = skills.at(-1);
  const direct = Object.fromEntries(skills.map((s) => [s, evidence(state, s)]));
  // ביעד נדרשות שתי הצלחות (או קרש שכבר היה במקום), כי ממנו מסיקים על הכול.
  const confirmed = known.includes(target) || (direct[target].verdict === 'solid' && direct[target].pass >= 2);
  const inferred = new Set();
  for (const s of skills) {
    const strong = s === target ? confirmed : known.includes(s) || direct[s].verdict === 'solid';
    if (strong) rootsOf(s).forEach((root) => skills.includes(root) && inferred.add(root));
  }
  const status = {};
  for (const s of skills) {
    const { verdict, count, fails } = direct[s];
    // הצליחו במה שנשען עליו? זו סתירה, ולכן נדרשת גם תשובה שלישית.
    const contradicted = verdict === 'missing' && inferred.has(s) && count < 3 && state.asked < LIMITS.hard;
    if (verdict !== 'open' && !contradicted) status[s] = verdict;
    else if (known.includes(s)) status[s] = 'solid';
    else if (fails) status[s] = 'cracked';
    else status[s] = inferred.has(s) ? 'solid' : count ? 'cracked' : 'unknown';
  }
  const onlyInferred = skills.filter((s) => status[s] === 'solid' && !direct[s].count && !known.includes(s));
  return { target, direct, confirmed, status, inferred: onlyInferred };
}

export const statusOf = (state) => picture(state).status;

// ---------- השאלה הבאה ----------

const below = (state, skill) => rootsOf(skill).filter((s) => state.skills.includes(s));
const middle = (list) => list[Math.floor(list.length / 2)];

export function nextQuestion(state) {
  const { skills, known, asked } = state;
  if (asked >= LIMITS.hard) return null;
  const { target, direct, confirmed, status } = picture(state);
  const ask = (skill, reason, level = 2) => ({ skill, level, reason });
  const inOrder = (list) => skills.filter((s) => list.includes(s));

  // קרש שכבר התחלנו לברר וחזר עם ראיה סותרת או חלקית.
  const settle = (skill) => ask(skill, 'verify');

  if (!direct[target].count && !known.includes(target)) return ask(target, 'target');

  // הקרש הנמוך ביותר שנכשלו בו. קרש שכבר נקבע כחסר, ומתחתיו הכול יציב, הוא השורש.
  const weak = skills.filter((s) => status[s] === 'missing' || (status[s] === 'cracked' && direct[s].fails));
  const lowest = weak.find((s) => !below(state, s).some((r) => weak.includes(r)));

  if (lowest) {
    // כל עוד יש מתחתיו קרשים שלא נבדקו, יורדים. חוצים את הטווח כדי לחסוך שאלות.
    const unseen = inOrder(below(state, lowest)).filter((s) => status[s] === 'unknown');
    if (unseen.length && asked < LIMITS.max) return ask(middle(unseen), direct[target].fails ? 'descend' : 'verify');
    const halfway = inOrder(below(state, lowest)).find((s) => status[s] === 'cracked');
    if (halfway) return settle(halfway);
    if (status[lowest] === 'cracked') return ask(lowest, direct[lowest].count > 1 || lowest === target ? 'verify' : 'climb');
  } else if (!confirmed) {
    if (status[target] === 'cracked' || direct[target].pass < 2) {
      if (direct[target].count < LIMITS.perSkill) return settle(target);
    }
  }

  // קרשים שהיעד לא נשען עליהם ישירות: אי אפשר להסיק עליהם, אז שואלים.
  const root = skills.find((s) => status[s] === 'missing');
  const separate = skills.find((s) => status[s] === 'unknown' && !(root && rootsOf(s).includes(root)));
  if (separate && asked < LIMITS.max) return ask(separate, 'climb');
  const open = skills.find((s) => status[s] === 'cracked' && !(root && rootsOf(s).includes(root)));
  if (open) return settle(open);

  // בדיקה קצרה בבסיס של מה שרק הסקנו. לפעמים שוכחים דבר ישן ועדיין מסתדרים למעלה,
  // ולפעמים הצלחה אחת במקרה הסתירה קרש חסר נמוך יותר.
  if (asked < LIMITS.min) {
    const unseen = (root ? inOrder(below(state, root)) : skills).filter((s) => !direct[s].count && !known.includes(s));
    if (unseen.length) return ask(unseen[0], 'verify');
  }
  return null;
}

// ---------- סיכום ----------

// סוג הקושי: concept בלבול חוזר, light נשכח אבל מסתדרים בנושא שמעליו, slip חישוב, unsure לא ברור.
function difficultyOf(state, status, skill) {
  const fails = answersOf(state, skill).filter(isFail);
  const mistake = topMistake(fails);
  if (mistake.count >= 2) return 'concept';
  if (state.skills.some((s) => status[s] === 'solid' && rootsOf(s).includes(skill))) return 'light';
  const kinds = (kind) => fails.filter((a) => a.kind === kind).length;
  if (kinds('slip') * 2 >= fails.length && kinds('slip') > kinds('concept')) return 'slip';
  return kinds('concept') ? 'concept' : 'unsure';
}

function topMistake(fails) {
  const counts = {};
  for (const { mistake } of fails) if (mistake) counts[mistake] = (counts[mistake] ?? 0) + 1;
  const [key = null, count = 0] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0] ?? [];
  return { key, count };
}

export function summarize(state) {
  const { status, inferred } = picture(state);
  const gaps = state.skills.filter((s) => status[s] === 'missing');
  // קרשים שנסדקו או לא נבדקו כי הם נשענים על קרש חסר: בודקים אותם שוב אחרי התיקון.
  const recheck = state.skills.filter((s) => status[s] === 'cracked' || status[s] === 'unknown');
  return {
    status,
    root: gaps[0] ?? null,
    gaps,
    difficulty: Object.fromEntries(gaps.map((s) => [s, difficultyOf(state, status, s)])),
    mistakes: Object.fromEntries(gaps.map((s) => [s, topMistake(answersOf(state, s).filter(isFail)).key])),
    asked: state.asked,
    inferred,
    recheck,
  };
}
