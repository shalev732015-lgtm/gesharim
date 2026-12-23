import test from 'node:test';
import assert from 'node:assert/strict';
import { bridges, skillIds } from '../public/js/core/skills.js';
import { encodeResult, decodeResults, mergeResults, groupByFirstGap } from '../public/js/core/share.js';
import { parseProgress, placePlank, refreshPlank, duePlanks } from '../public/js/core/progress.js';

const percent = bridges.find((b) => b.id === 'percent');

test('קודי הגשרים ייחודיים', () => {
  assert.equal(new Set(bridges.map((b) => b.code)).size, bridges.length);
});

test('קוד נשלח ונקרא בחזרה, גם מתוך שיחה שלמה', () => {
  const a = encodeResult(percent, [1, 0, 0, 1, 2], 'דנה [כהן]\n');
  assert.equal(a, '[G2-10012] דנה כהן');
  const chat = `23.12.2026, 10:04 - דנה: תוצאה\n${a}\r\n23.12.2026 - יואב: היי\n${encodeResult(percent, [1, 1, 1, 1, 1], '')}`;
  assert.deepEqual(decodeResults(chat), [
    { bridge: 'percent', marks: [1, 0, 0, 1, 2], name: 'דנה כהן' },
    { bridge: 'percent', marks: [1, 1, 1, 1, 1], name: '' },
  ]);
  assert.deepEqual(decodeResults('[G99-11111] א [G2-111] ב [G2-1113x]'), []);
});

test('שליחה חוזרת מעדכנת, ותלמידים ללא שם לא נדרסים', () => {
  const r = (name, marks) => ({ bridge: 'percent', name, marks });
  const merged = mergeResults([r('דנה', [0, 0, 0, 0, 0]), r('', [1, 1, 1, 1, 1])], [r('דנה', [2, 1, 1, 1, 1]), r('', [0, 1, 1, 1, 1])]);
  assert.equal(merged.length, 3);
  assert.equal(merged[0].marks[0], 2);
});

test('קבוצות לפי הקרש הבסיסי שחסר', () => {
  const results = [
    { name: 'א', marks: [1, 0, 0, 1, 1] },
    { name: 'ב', marks: [1, 0, 1, 1, 0] },
    { name: 'ג', marks: [1, 1, 1, 1, 0] },
    { name: 'ד', marks: [1, 2, 1, 1, 1] },
  ];
  assert.deepEqual(groupByFirstGap(percent, results).map((g) => [g.skill, g.members.map((m) => m.name).join('')]), [['fracEq', 'אב'], ['percentChange', 'ג']]);
});

test('רענון: המרווחים גדלים, וטעות מפילה את הקרש', () => {
  const planks = {};
  placePlank(planks, 'mult', true, 100);
  assert.deepEqual(duePlanks(planks, 101), []);
  assert.deepEqual(duePlanks(planks, 102), ['mult']);
  refreshPlank(planks, 'mult', true, 102);
  assert.deepEqual(planks.mult, { fixed: true, stage: 1, due: 109 });
  for (let i = 0; i < 9; i++) refreshPlank(planks, 'mult', true, 200);
  assert.equal(planks.mult.due, 260);
  refreshPlank(planks, 'mult', false, 260);
  assert.deepEqual(planks, {});
});

test('קריאת התקדמות: פורמט ישן, פגום וריק', () => {
  assert.deepEqual(parseProgress('["mult","nope"]', skillIds, 10), { mult: { fixed: false, stage: 0, due: 12 } });
  for (const bad of [null, '', '{', '5', '{"mult":1}']) assert.deepEqual(parseProgress(bad, skillIds, 10), {});
});
