// כיתה לדוגמה: נתונים מומצאים, קבועים מראש, כדי שהמסכים יספרו סיפור אחד ברור.
import { T } from './ui.js';
import { DAY, testTarget } from './model.js';
import { dayNumber } from '../core/progress.js';

const ORDER = ['mult', 'fracEq', 'fracOf', 'percentOf', 'percentChange', 'negAdd', 'likeTerms', 'distribute', 'oneStep', 'eqBoth', 'simplify', 'lcd', 'fracAdd'];
export const DEMO_MISTAKES = {
  mult: 'offByOne', fracEq: 'addedSame', fracOf: 'onlyOne', percentOf: 'justPercent', percentChange: 'gaveDiscount',
  negAdd: 'sign', likeTerms: 'ignoredMinus', distribute: 'onlyFirst', oneStep: 'forgotDivide', eqBoth: 'onlyFirst',
  simplify: 'unchanged', lcd: 'product', fracAdd: 'addedTops',
};
// s במקום, f תוקן, חסר: c הבנה, l חישוב, g נשכח, u לא ברור. נקודה: עוד לא נבדק.
const PEOPLE = [
  ['ssccc sssss ssc', 0], ['sssss sssss sss', 0], ['ssclu ..... ...', 1], ['lscuu sscuu ...', 2], ['sfsss ssscc ...', 1],
  ['ssclc sscss ...', 0], ['sssgs sssss ssg', 3], ['ssccu ccsuu ...', 1], ['fssss sssls sss', 4], ['lccuu ..... ccu', 19],
  ['sssss ssscs ...', 1], ['sgscs ..... ...', 5], ['..... ..... ...', null], ['sscfc sssss sgs', 2],
];
const KIND = { c: 'concept', l: 'slip', g: 'light', u: 'unsure' };

function skillsOf(pattern, today) {
  const marks = pattern.replaceAll(' ', '');
  return Object.fromEntries([...marks].flatMap((ch, i) => {
    if (ch === '.') return [];
    const s = ch === 's' ? 'solid' : ch === 'f' ? 'fixed' : 'missing';
    const m = ch === 'c' || (ch === 'l' && ORDER[i] === 'mult') ? DEMO_MISTAKES[ORDER[i]] : null;
    // התיקונים ישנים, כדי שתופיע גם הצעה לבדוק אם הקרש עדיין מחזיק
    return [[ORDER[i], { s, k: KIND[ch] ?? null, m, d: today - (s === 'fixed' ? 23 : i % 5) }]];
  }));
}

const isoDay = (time) => {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function demoClass(now) {
  const names = T('demo.names').split(',').map((n) => n.trim());
  const today = dayNumber(new Date(now));
  const students = PEOPLE.map(([pattern, quiet], i) => {
    const skills = skillsOf(pattern, today);
    const n = Object.keys(skills).length;
    return {
      id: `demo-${i + 1}`,
      nickname: names[i],
      joinedAt: now - 30 * DAY,
      lastSeen: quiet === null ? now - 30 * DAY : now - quiet * DAY - i * 600000,
      skills,
      stats: { points: n * 40 + i * 15, answers: n * 4 + i, activeDays: quiet === null ? 0 : 2 + (i % 5), bridges: pattern.startsWith('sssss') ? { percent: 1 } : {} },
    };
  });
  const did = (ids, total) => ids.map((i, k) => ({ studentId: `demo-${i}`, correct: total - (k % 4), total, at: now - (k + 1) * 5400000 }));
  return {
    class: { id: 'demo', name: T('demo.className'), code: 'DEMO', open: true, createdAt: now - 31 * DAY },
    students,
    assignments: [
      { id: 'demo-a1', kind: 'bridge', target: 'percent', title: T('demo.task1'), due: isoDay(now - 3 * DAY), createdAt: now - 10 * DAY, results: did([1, 2, 3, 5, 6, 7, 8, 9, 11, 12, 14], 12) },
      { id: 'demo-a2', kind: 'skill', target: 'fracOf', title: T('demo.task2'), due: isoDay(now + 2 * DAY), createdAt: now - DAY, results: did([2, 5, 9, 11], 8) },
      { id: 'demo-a3', kind: 'test', target: testTarget(['fracEq', 'fracOf', 'percentOf'], 12), title: T('demo.task3'), due: isoDay(now + 6 * DAY), createdAt: now - DAY, results: [] },
    ],
  };
}
