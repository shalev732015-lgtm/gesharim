// מצב התלמיד שנשלח לשרת: התאריך של קרש הוא היום שבו הונח, לא היום שבו נשמר.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)), removeItem: (k) => saved.delete(k) };
const { placed, cloudState } = await import('../public/js/app/store.js');
const { dayNumber } = await import('../public/js/core/progress.js');

test('יום ההנחה נשמר גם כששולחים שלושה שבועות אחר כך', () => {
  const day = dayNumber(new Date());
  placed('mult');
  assert.equal(cloudState().skills.mult.d, day);
  const later = Date.now() + 21 * 864e5;
  const real = Date.now;
  const RealDate = Date;
  globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [later])); } static now() { return later; } };
  try { assert.equal(cloudState().skills.mult.d, day); } finally { globalThis.Date = RealDate; Date.now = real; }
});
