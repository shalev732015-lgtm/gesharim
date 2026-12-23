import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bridges, skillIds, makeQuestion, parseAnswer, checkAnswer } from '../skills.js';
import { richText } from '../text.js';
import { drawVisual } from '../visuals.js';

const dict = JSON.parse(readFileSync(new URL('../locales/he.json', import.meta.url)));
const asList = (value) => (typeof value === 'string' ? [value] : Array.isArray(value) ? value : Object.values(value).flat());
const pickVariant = (value, q) => (q.v && !Array.isArray(value) && typeof value === 'object' ? value[q.v] : value);

for (const id of skillIds) {
  test(`שאלות תקינות: ${id}`, () => {
    const texts = dict.skills[id];
    let previous = null;
    for (let i = 0; i < 1500; i++) {
      const q = makeQuestion(id, previous);
      assert.ok(Number.isInteger(q.answer), `${id} ${q.key}: ${q.answer}`);
      assert.ok(checkAnswer(q, q.answer).correct);
      for (const [value, key] of q.wrongs) {
        assert.notEqual(value, q.answer);
        assert.ok(texts.wrong[key], `אין טקסט לטעות ${id}.${key}`);
      }
      const all = [pickVariant(texts.q, q), ...pickVariant(texts.solve, q), texts.idea, ...q.wrongs.map(([, k]) => texts.wrong[k])];
      for (const template of all) {
        const html = richText(template, q.p, dict.app.fraction);
        assert.doesNotMatch(html, /[{}]|\[\[|\]\]|NaN|undefined|\d\.\d{4}/, `${id}: ${html}`);
      }
      assert.doesNotMatch(drawVisual(q.visual), /NaN|undefined|Infinity/);
      previous = q;
    }
  });
}

test('הפתרון המוצג מסתיים בתשובה הנכונה', () => {
  for (const id of skillIds) {
    for (const template of [dict.skills[id].solve].flatMap((s) => (Array.isArray(s) ? [s] : Object.values(s)))) {
      assert.ok(asList(template).join(' ').includes('{answer}'), id);
    }
  }
});

test('בדיקה עצמאית של המשוואות', () => {
  for (let i = 0; i < 2000; i++) {
    const { p, answer: x } = makeQuestion('eqBoth');
    assert.equal(p.a * (x - p.b), p.c * x + p.d);
    const one = makeQuestion('oneStep');
    assert.equal(one.p.a * one.answer + one.p.b, one.p.c);
    const s = makeQuestion('slope');
    assert.equal((s.p.y2 - s.p.y1) / (s.p.x2 - s.p.x1), s.answer);
    const n = makeQuestion('negAdd');
    const { a, b } = n.p;
    assert.equal(n.answer, { negPlus: -a + b, negMinus: -a - b, posMinus: a - b, minusNeg: a + b }[n.v]);
  }
});

test('כל גשר מצביע על מיומנויות קיימות', () => {
  for (const b of bridges) {
    assert.ok(dict.bridges[b.id]);
    b.skills.forEach((s) => assert.ok(skillIds.includes(s)));
  }
});

test('קריאת תשובות', () => {
  assert.equal(parseAnswer(' −5 '), -5);
  assert.equal(parseAnswer('x = 7'), 7);
  assert.equal(parseAnswer('3/4'), 0.75);
  assert.equal(parseAnswer('0,5'), 0.5);
  assert.equal(parseAnswer('24 ₪'), 24);
  for (const bad of ['', 'abc', '1/0', '--3', '5x']) assert.equal(parseAnswer(bad), null);
});

test('בדיקה עצמאית של הנושאים החדשים', () => {
  for (let i = 0; i < 2000; i++) {
    const w = makeQuestion('wordProblem');
    assert.equal(w.answer + (w.p.a * w.answer + w.p.b), w.p.total);
    const f = makeQuestion('fracAdd');
    assert.ok(Math.abs(f.p.a / f.p.b + f.p.c / f.p.d - f.answer / f.p.common) < 1e-9);
    const l = makeQuestion('lcd');
    const first = Array.from({ length: 200 }, (_, n) => n + 1).find((n) => n % l.p.small === 0 && n % l.p.big === 0);
    assert.equal(l.answer, first);
    const s = makeQuestion('simplify');
    assert.equal(s.p.top * s.p.d, s.answer * s.p.big);
    const r = makeQuestion('ratioSplit');
    assert.equal((r.p.total - r.answer) * r.p.b, r.answer * r.p.a);
    const h = makeQuestion('house');
    assert.equal(h.answer, h.p.w * h.p.h + (h.p.w * h.p.roof) / 2);
  }
});
