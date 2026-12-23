// הקוד שתלמיד שולח למורה: ‎[G2-10211] שם. אין שרת, כל המידע נמצא בהודעה עצמה.
// 0 = חסר, 1 = במקום, 2 = היה חסר ותוקן
import { bridges } from './skills.js';

export const cleanName = (name) => name.replace(/[\[\]\p{C}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 30);

export const encodeResult = (bridge, marks, name) => `[G${bridge.code}-${marks.join('')}] ${cleanName(name)}`.trim();

// מוצא את כל הקודים בטקסט חופשי, גם בתוך שיחה שלמה שהודבקה.
export function decodeResults(text) {
  return [...text.matchAll(/\[G(\d+)-([012]+)\]([^\n\r\[]*)/g)].flatMap(([, code, digits, name]) => {
    const bridge = bridges.find((b) => b.code === Number(code));
    if (!bridge || digits.length !== bridge.skills.length) return [];
    return [{ bridge: bridge.id, marks: [...digits].map(Number), name: cleanName(name) }];
  });
}

// תלמיד ששלח שוב את אותו גשר מחליף את התוצאה הקודמת שלו.
export function mergeResults(current, added) {
  const result = [...current];
  for (const item of added) {
    const at = item.name ? result.findIndex((r) => r.name === item.name && r.bridge === item.bridge) : -1;
    if (at >= 0) result[at] = item;
    else result.push(item);
  }
  return result;
}

// מקבצים תלמידים לפי הקרש הבסיסי ביותר שחסר להם.
export function groupByFirstGap(bridge, results) {
  return bridge.skills
    .map((skill, i) => ({ skill, members: results.filter((r) => r.marks.indexOf(0) === i) }))
    .filter((g) => g.members.length);
}
