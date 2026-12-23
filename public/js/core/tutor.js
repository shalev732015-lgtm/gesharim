// המורה האישי: מנוע כללים, לא AI. בוחר איזה טקסט להראות; הטקסטים עצמם ב-skills.json.
// כל פונקציה מחזירה { key, params }: נתיב לתבנית בתוך skills.json, והמספרים שממלאים אותה.
import { makeQuestion } from './skills.js';

export const HINTS = 3;
export const MODES = ['simple', 'other', 'life'];

// מיומנויות שהניסוח שלהן משתנה לפי סוג השאלה (q.v). בשאר יש רמז אחד לכל הסוגים.
const BY_VARIANT = new Set([
  'fracEq', 'ratioScale', 'ratioSplit', 'percentChange', 'orderOps', 'negAdd', 'likeTerms', 'distribute', 'oneStep', 'eqBoth', 'substitute',
  'rate', 'pythagoras', 'words', 'wordProblem', 'perimeter', 'rectArea', 'triArea', 'house', 'barChart', 'median', 'meanMissing',
]);

// בלי התשובה, כדי שתבנית של רמז לא תוכל לחשוף אותה גם בטעות.
function paramsWithoutAnswer({ p }) {
  const { answer, ...rest } = p;
  return rest;
}

export const hintCount = () => HINTS;

// n=1 שאלה מנחה, n=2 צעד ראשון עם המספרים, n=3 הכול חוץ מהחישוב האחרון.
export function hint(q, n) {
  if (!Number.isInteger(n) || n < 1 || n > HINTS) return null;
  const variant = BY_VARIANT.has(q.skill) ? `.${q.v}` : '';
  return { key: `skills.${q.skill}.hint${variant}.${n - 1}`, params: paramsWithoutAnswer(q) };
}

// simple: מילים פשוטות יותר. other: דרך אחרת לפתור. life: דוגמה מהחיים.
export function helpFor(skill, mode, q = null) {
  if (!MODES.includes(mode)) return null;
  return { key: `skills.${skill}.${mode}`, params: q ? paramsWithoutAnswer(q) : {} };
}

export const similar = (q) => makeQuestion(q.skill, q, q.level);

// ---------- מצאו את הטעות ----------

const shuffle = (list) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

// ערך שנראה כמו תשובה אמיתית: שלם, או עד שתי ספרות אחרי הנקודה.
const isTidy = (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-9;

// הסחות דעת לשאלות שיש בהן פחות משלוש טעויות אפשריות. בשאלות האלה הן בוודאות לא נכונות.
const FILL = {
  lcd: ['larger'],
  likeTerms: ['mixedConstant', 'ignoredMinus', 'multiplied'],
  mean: ['skippedZero', 'tookMiddle'],
  barChart: ['addedBoth', 'missedLast'],
  slope: ['inverted', 'onlyRise', 'mixedOrder'],
};

// תשובה שגויה של תלמיד דמיוני, מבלבול מוכר. בוחרים אחת משלוש אבחנות.
// work: הדרך השגויה כביטוי מתמטי, או null כשהמספר פשוט הועתק.
// choices הם מפתחות; הניסוח הקצר שלהם ב-skills.<id>.spot.<key>.
export function spotMistake(skill, level = 2) {
  for (let tries = 0; tries < 60; tries++) {
    const q = makeQuestion(skill, null, level);
    const options = q.wrongs.filter(([value]) => isTidy(value));
    if (!options.length) continue;
    const [shownValue, mistake, work] = options[Math.floor(Math.random() * options.length)];
    const own = shuffle([...new Set(q.wrongs.map(([, key]) => key))].filter((key) => key !== mistake));
    const spare = (FILL[skill] ?? []).filter((key) => key !== mistake && !own.includes(key));
    const others = [...own, ...spare].slice(0, 2);
    if (others.length < 2) continue;
    return { q, shownValue, mistake, work, choices: shuffle([mistake, ...others]) };
  }
  return null;
}

// השורה שהתלמיד הדמיוני כתב במחברת: הדרך השגויה עם התוצאה, או רק המספר.
export const spotWork = ({ shownValue, work }) =>
  work ? { key: 'visuals.work', params: { work, value: shownValue } } : { key: 'visuals.answer', params: { value: shownValue } };
