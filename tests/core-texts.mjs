// כלי עזר לבדיקות: הטקסטים האמיתיים, ומחשבון שבודק את הביטויים שמוצגים לתלמיד.
import { readFileSync } from 'node:fs';
import { fill, lookup } from '../public/js/core/text.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../public/locales/${name}.json`, import.meta.url)));
export const dict = { ...read('common'), ...read('skills') };
export const say = (path, params) => fill(lookup(dict, path), params);

// טקסט שיכול להיות לפי סוג השאלה (q.v), כמו ב-content.js.
export const forQuestion = (value, q) => (q.v && typeof value === 'object' && !Array.isArray(value) ? value[q.v] : value);

export const mathIn = (text) => [...text.matchAll(/\[\[(.+?)\]\]/g)].map((m) => m[1]);

// ערך של ביטוי כפי שהוא נכתב לתלמיד: × : − √ ² ושברים. x הוא הנעלם, אם יש.
export function evaluate(expression, x = NaN) {
  const code = expression
    .replace(/−/g, '-').replace(/×/g, '*').replace(/:/g, '/')
    .replace(/(\d+(?:\.\d+)?)²/g, '($1**2)').replace(/√(\d+)/g, 'Math.sqrt($1)')
    .replace(/(\d)\s*(x|\()/g, '$1*$2').replace(/\bx\b/g, '(X)');
  if (!/^[\d\s+*/().X-]*$/.test(code.replaceAll('Math.sqrt', ''))) return null;
  return Function('X', `return ${code}`)(x);
}

// כל האגפים של שוויון שווים. null כשזה לא שוויון שאפשר לחשב.
export function holds(expression, x) {
  if (!expression.includes('=') || expression.includes('?') || expression.includes(',')) return null;
  const values = expression.split('=').map((side) => evaluate(side, x));
  if (values.some((v) => v === null || Number.isNaN(v))) return null;
  return values.every((v) => Math.abs(v - values[0]) < 1e-9);
}
