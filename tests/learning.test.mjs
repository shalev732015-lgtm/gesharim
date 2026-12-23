import test from 'node:test';
import assert from 'node:assert/strict';
import { bridges, skillIds, makeQuestion } from '../skills.js';
import { classify, evaluate, difficulty, shaky } from '../diagnosis.js';
import { parseActivity, addAnswer, week, badges } from '../activity.js';
import { qrMatrix } from '../qr.js';

const { skills } = bridges.find((b) => b.id === 'percent');
const a = (...kinds) => kinds.map((kind) => ({ kind }));
const ok = a('correct');

test('"לא יודע" אחד בלוח הכפל לא קובע שהוא חסר', () => {
  const answers = { mult: a('skip') };
  assert.deepEqual(evaluate(skills, [], answers).next, { skill: 'mult', round: 2 });
  assert.equal(evaluate(skills, [], answers).status.mult, 'cracked');
  answers.mult = a('skip', 'correct');
  for (const s of skills.slice(1)) answers[s] = ok;
  const end = evaluate(skills, [], answers);
  assert.equal(end.next, null);
  assert.equal(end.status.mult, 'solid');
  assert.deepEqual(shaky(skills, end.status, answers), ['mult']);
});

test('כשהצליחו בקרשים שנשענים עליו, יש שאלת אימות שלישית', () => {
  const answers = { mult: a('skip', 'skip'), fracEq: ok, fracOf: ok, percentOf: ok, percentChange: ok };
  assert.deepEqual(evaluate(skills, [], answers).next, { skill: 'mult', round: 3 });
  answers.mult = a('skip', 'skip', 'correct');
  assert.equal(evaluate(skills, [], answers).status.mult, 'solid');
  answers.mult = a('skip', 'skip', 'skip');
  const end = evaluate(skills, [], answers);
  assert.equal(end.status.mult, 'missing');
  assert.equal(difficulty('mult', skills, end.status, answers), 'light');
});

test('בלבול שחוזר פעמיים בקרש האחרון קובע בלי שאלה שלישית, וטעות חישוב לא', () => {
  const answers = Object.fromEntries(skills.map((s) => [s, ok]));
  answers.percentChange = a('concept', 'concept');
  const end = evaluate(skills, [], answers);
  assert.equal(end.next, null);
  assert.equal(difficulty('percentChange', skills, end.status, answers), 'concept');
  answers.percentChange = a('slip', 'unclear');
  assert.equal(evaluate(skills, [], answers).next.round, 3);
});

test('כל רצף תשובות מסתיים, עם לכל היותר שלוש שאלות לקרש', () => {
  const kinds = ['correct', 'concept', 'slip', 'unclear', 'skip'];
  for (let i = 0; i < 5000; i++) {
    const answers = {};
    let steps = 0;
    let result;
    while ((result = evaluate(skills, i % 3 ? [] : ['fracOf'], answers)).next) {
      (answers[result.next.skill] ??= []).push({ kind: kinds[Math.floor(Math.random() * 5)] });
      assert.equal(answers[result.next.skill].length, result.next.round);
      assert.ok(++steps <= 15);
    }
    for (const s of skills) assert.ok(['solid', 'missing'].includes(result.status[s]));
  }
});

test('הבחנה בין טעות חישוב לבלבול', () => {
  const q = { answer: 56, wrongs: [[49, 'offByOne'], [15, 'added']] };
  assert.equal(classify(q, 56).kind, 'correct');
  assert.equal(classify(q, 49).kind, 'slip');
  assert.equal(classify(q, 54).kind, 'slip');
  assert.equal(classify(q, 46).kind, 'slip');
  assert.equal(classify(q, 15).kind, 'concept');
  assert.equal(classify(q, 200).kind, 'unclear');
  assert.equal(classify({ answer: 4, wrongs: [] }, 6).kind, 'unclear');
  assert.equal(classify({ answer: -3, wrongs: [] }, 3).kind, 'unclear');
  for (const id of skillIds) {
    const real = makeQuestion(id);
    assert.equal(classify(real, real.answer).kind, 'correct');
  }
});

test('פעילות: שבוע מתחיל ביום ראשון, ונתונים פגומים מסוננים', () => {
  const day = Math.floor(Date.UTC(2026, 11, 23) / 86400000); // יום רביעי
  const activity = parseActivity(null);
  addAnswer(activity, day, 10);
  addAnswer(activity, day, 10);
  const days = week(activity, day);
  assert.deepEqual(days.map((d) => d.count), [0, 0, 0, 2, 0, 0, 0]);
  assert.equal(days.findIndex((d) => d.today), 3);
  assert.equal(activity.points, 20);
  const bad = parseActivity('{"points":-4,"days":{"x":1,"5":"a"},"done":{"nope":3},"gaps":{"mult":"percent","z":"percent"},"run":{"bridge":"nope"}}');
  assert.deepEqual(bad, { points: 0, days: {}, done: {}, survey: {}, gaps: { mult: 'percent' }, run: null });
  assert.deepEqual(parseActivity(JSON.stringify(activity)), activity);
  assert.equal(badges(activity, { mult: { fixed: true } }, day).fixer, true);
  assert.equal(badges(activity, {}, day).first, false);
});

test('QR: גודל לפי אורך, וטקסט ארוך מדי נדחה', () => {
  assert.equal(qrMatrix('https://gesharim.vercel.app/#/pythagoras').length, 29);
  assert.ok(qrMatrix('x'.repeat(106)).flat().every((c) => typeof c === 'boolean'));
  assert.throws(() => qrMatrix('x'.repeat(107)));
});
