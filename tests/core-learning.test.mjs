import test from 'node:test';
import assert from 'node:assert/strict';
import { bridges, skillIds } from '../public/js/core/skills.js';
import { rootsOf } from '../public/js/core/graph.js';
import { createDiagnosis, recordAnswer } from '../public/js/core/diagnosis.js';
import { GOAL, createPractice, practiceStep, recordPractice } from '../public/js/core/practice.js';
import { placePlank, refreshPlank, placedDay, INTERVALS } from '../public/js/core/progress.js';
import { LEVELS, addAnswer, badges, closeGap, fromServerState, levelOf, parseActivity, recommend, saveSummary, toServerState, week } from '../public/js/core/activity.js';
import { state as serverState } from '../server/validate.js';
import { qrMatrix } from '../public/js/core/qr.js';

const DAY = Math.floor(Date.UTC(2026, 11, 23) / 86400000); // יום רביעי
const empty = () => parseActivity(null);

// ---------- תרגול ----------

const play = (state, ...answers) => answers.reduce((s, a) => recordPractice(s, typeof a === 'object' ? a : { correct: a, hints: 0 }), state);

test('תרגול: רמת הפתיחה לפי סוג הקושי', () => {
  const level = (kind) => practiceStep(createPractice('mult', kind)).level;
  assert.deepEqual([level('concept'), level('unsure'), level('slip'), level('light'), level(null)], [1, 1, 2, 2, 1]);
  assert.deepEqual(practiceStep(createPractice('mult')), { level: 1, streak: 0, goal: GOAL, done: false });
});

test('תרגול: שלוש נכונות ברצף, והאחרונה ברמה 2 לפחות', () => {
  const two = play(createPractice('mult', 'concept'), true, true);
  assert.deepEqual([two.done, two.streak], [false, 2]);
  const done = play(two, true);
  assert.equal(done.done, true);
  assert.ok(done.level >= 2);
  assert.equal(play(done, false), done, 'אחרי הסיום המצב לא משתנה');
});

test('תרגול: טעות מאפסת את הרצף, ושתיים מורידות רמה', () => {
  const start = createPractice('mult', 'slip');
  const one = play(start, true, false);
  assert.deepEqual([one.streak, one.level], [0, 2]);
  assert.equal(play(one, false).level, 1);
  assert.equal(play(createPractice('mult'), false, false, false).level, 1);
  assert.equal(play(one, true, false).level, 2, 'שתי טעויות שאינן ברצף לא מורידות');
});

test('תרגול: אחרי רמז שני הרצף לא מתקדם, וגם לא נשבר', () => {
  const two = play(createPractice('mult', 'slip'), true, true);
  const helped = play(two, { correct: true, hints: 2 });
  assert.deepEqual([helped.streak, helped.done], [2, false]);
  assert.equal(play(two, { correct: true, hints: 3 }).streak, 2);
  assert.equal(play(two, { correct: true, hints: 1 }).done, true);
});

test('תרגול: כל רצף תקין, ואי אפשר לסיים ברמה 1', () => {
  for (let i = 0; i < 5000; i++) {
    let s = createPractice('mult', ['concept', 'slip', 'light', 'unsure', null][i % 5]);
    for (let n = 0; n < 40 && !s.done; n++) {
      const before = JSON.stringify(s);
      const next = recordPractice(s, { correct: Math.random() < 0.7, hints: Math.floor(Math.random() * 4) });
      assert.equal(JSON.stringify(s), before);
      assert.ok(next.level >= 1 && next.level <= 3 && Math.abs(next.level - s.level) <= 1);
      assert.ok(next.streak <= GOAL);
      if (next.done) assert.ok(s.level >= 2 && next.streak === GOAL);
      s = next;
    }
  }
});

// ---------- התקדמות ופעילות ----------

test('היום שבו הקרש אושר נגזר ממועד הרענון', () => {
  const planks = {};
  placePlank(planks, 'mult', true, DAY);
  assert.equal(placedDay(planks.mult), DAY);
  INTERVALS.forEach((_, i) => { refreshPlank(planks, 'mult', true, DAY + i * 70); assert.equal(placedDay(planks.mult), DAY + i * 70); });
  refreshPlank(planks, 'nope', true, DAY);
  assert.deepEqual(Object.keys(planks), ['mult']);
});

test('פעילות: שבוע מתחיל ביום ראשון, ונתונים פגומים מסוננים', () => {
  const activity = empty();
  addAnswer(activity, DAY, 10);
  addAnswer(activity, DAY, 10);
  const days = week(activity, DAY);
  assert.deepEqual(days.map((d) => d.count), [0, 0, 0, 2, 0, 0, 0]);
  assert.equal(days.findIndex((d) => d.today), 3);
  assert.equal(activity.points, 20);
  const bad = parseActivity('{"points":-4,"days":{"x":1,"5":"a"},"done":{"nope":3},"gaps":{"mult":"percent","z":"percent"},"notes":{"mult":{"k":"nope"}},"run":{"bridge":"nope"}}');
  assert.deepEqual(bad, { points: 0, days: {}, done: {}, survey: {}, gaps: { mult: 'percent' }, notes: {}, run: null });
  for (const text of [null, '', '[]', '5', '{', 'null']) assert.deepEqual(parseActivity(text), empty());
  assert.deepEqual(parseActivity(JSON.stringify(activity)), activity);
  assert.equal(badges(activity, { mult: { fixed: true } }, DAY).fixer, true);
  assert.equal(badges(activity, {}, DAY).first, false);
});

test('רמות: עולות עם הנקודות, והיחס תמיד בין 0 ל-1', () => {
  assert.deepEqual(levelOf(0), { level: 1, from: 0, next: LEVELS[1], ratio: 0 });
  assert.equal(levelOf(LEVELS[1]).level, 2);
  assert.deepEqual(levelOf(1e6), { level: LEVELS.length, from: LEVELS.at(-1), next: null, ratio: 1 });
  let last = 0;
  for (let p = 0; p < 7000; p += 7) {
    const { level, ratio } = levelOf(p);
    assert.ok(level >= last && ratio >= 0 && ratio <= 1);
    last = level;
  }
});

function broken(bridge, skill) {
  let state = createDiagnosis(bridge);
  for (let i = 0; i < 3; i++) state = recordAnswer(state, { skill, level: 2, kind: 'concept', mistake: 'swapped', sure: null });
  return state;
}

test('ההמלצה היומית: פעולה אחת, לפי סדר העדיפויות', () => {
  const activity = empty();
  assert.deepEqual(recommend({}, activity, DAY), { action: 'check', bridge: bridges[0].id, skill: null, reason: 'start' });
  activity.survey.slope = 'weak';
  assert.deepEqual([recommend({}, activity, DAY).bridge, recommend({}, activity, DAY).reason], ['slope', 'marked']);

  // רענון קטן מחכה לפער, ורענון גדול קודם לו
  const planks = {};
  placePlank(planks, 'mult', false, DAY - 5);
  assert.deepEqual([recommend(planks, activity, DAY).action, recommend(planks, activity, DAY).skill], ['refresh', 'mult']);
  saveSummary(activity, broken('percent', 'percentOf'), DAY);
  saveSummary(activity, broken('percent', 'fracOf'), DAY);
  assert.deepEqual(recommend(planks, activity, DAY), { action: 'fix', bridge: 'percent', skill: 'fracOf', reason: 'gap' });
  for (const s of ['square', 'root', 'orderOps']) placePlank(planks, s, false, DAY - 5);
  assert.equal(recommend(planks, activity, DAY).reason, 'due');

  activity.run = { bridge: 'words', diagnosis: createDiagnosis('words'), fixed: [] };
  assert.deepEqual([recommend(planks, activity, DAY).action, recommend(planks, activity, DAY).bridge], ['continue', 'words']);
  assert.deepEqual(parseActivity(JSON.stringify(activity)).run, activity.run);

  const all = { ...empty(), done: Object.fromEntries(bridges.map((b) => [b.id, 1])) };
  const seen = new Set(Array.from({ length: bridges.length }, (_, i) => recommend({}, all, DAY + i).bridge));
  assert.equal(seen.size, bridges.length, 'האתגרים מתחלפים מיום ליום');
});

test('ההמלצה לתיקון היא תמיד על הפער הנמוך ביותר', () => {
  for (let i = 0; i < 2000; i++) {
    const activity = empty();
    for (const b of bridges) for (const s of b.skills) if (Math.random() < 0.2) activity.gaps[s] = b.id;
    const r = recommend({}, activity, DAY);
    if (!Object.keys(activity.gaps).length) continue;
    assert.equal(r.action, 'fix');
    assert.ok(!rootsOf(r.skill).some((root) => activity.gaps[root]));
  }
});

test('המצב לשרת: לפי החוזה, קטן מספיק, וחוזר בשלמותו', () => {
  const activity = empty();
  const planks = {};
  placePlank(planks, 'mult', false, DAY);
  saveSummary(activity, broken('percent', 'fracOf'), DAY);
  saveSummary(activity, broken('fractions', 'lcd'), DAY);
  closeGap(activity, 'lcd');
  placePlank(planks, 'lcd', true, DAY);
  addAnswer(activity, DAY, 10);
  activity.done.fractions = 1;
  const state = toServerState(planks, activity);
  assert.deepEqual(state.skills, {
    mult: { s: 'solid', k: null, m: null, d: DAY },
    lcd: { s: 'fixed', k: 'concept', m: 'swapped', d: DAY },
    fracOf: { s: 'missing', k: 'concept', m: 'swapped', d: DAY },
  });
  assert.deepEqual(state.stats, { points: 10, answers: 1, activeDays: 1, bridges: { fractions: 1 } });
  const wire = JSON.parse(JSON.stringify(state));
  const kept = serverState(wire); // הבדיקה האמיתית של השרת לא זורקת שום שדה
  assert.deepEqual([kept.skills, kept.stats], [state.skills, state.stats]);
  assert.deepEqual(fromServerState(wire, DAY), { planks, activity });
  for (const bad of [null, {}, { save: 5 }, { save: { planks: 3, activity: 'x' } }]) assert.deepEqual(fromServerState(bad, DAY), { planks: {}, activity: empty() });

  for (const id of skillIds) placePlank(planks, id, true, DAY);
  for (let d = 0; d < 365; d++) activity.days[DAY - d] = 40;
  assert.ok(Buffer.byteLength(JSON.stringify(toServerState(planks, activity).save)) < 30 * 1024);
});

test('QR: גודל לפי אורך, וטקסט ארוך מדי נדחה', () => {
  assert.equal(qrMatrix('https://gesharim.vercel.app/#/pythagoras').length, 29);
  assert.ok(qrMatrix('x'.repeat(106)).flat().every((c) => typeof c === 'boolean'));
  assert.throws(() => qrMatrix('x'.repeat(107)));
});
