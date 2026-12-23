import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { html, raw, cleanLabel } from '../public/js/teacher/html.js';
import { csvCell, toCsv } from '../public/js/teacher/csv.js';
import { parseRoute, link, keyFrom } from '../public/js/teacher/route.js';
import * as model from '../public/js/teacher/model.js';
import { DEMO_MISTAKES } from '../public/js/teacher/demo.js';
import { skillIds, bridges } from '../public/js/core/skills.js';

const EVIL = '<img src=x onerror=alert(1)>"\'&';
const student = (id, skills, extra = {}) => model.readStudent({ id, nickname: id, skills, ...extra });
const gap = (k = null, m = null, d = null) => ({ s: 'missing', k, m, d });
const ok = { s: 'solid' };

test('html: כל ערך עובר בריחה, גם במאפיין וגם ברשימה', () => {
  assert.equal(html`<p title="${EVIL}">${EVIL}</p>`.text, '<p title="&lt;img src=x onerror=alert(1)&gt;&quot;&#39;&amp;">&lt;img src=x onerror=alert(1)&gt;&quot;&#39;&amp;</p>');
  assert.equal(html`${[html`<b>${'<'}</b>`, '<']}`.text, '<b>&lt;</b>&lt;');
  assert.equal(html`${null}${undefined}${false}${0}${raw('<i>')}`.text, '0<i>');
  // אובייקט רגיל לא יכול להתחזות ל-html בטוח
  assert.doesNotMatch(html`${{ text: '<script>' }}`.text, /<script>/);
});

test('cleanLabel מסיר תווי בקרה וכיווניות', () => {
  assert.equal(cleanLabel(' דנה\u202e\n\u0000 כהן '), 'דנה כהן');
  assert.equal(cleanLabel(null), '');
});

test('csv: תא שנראה כמו נוסחה לא מופעל', () => {
  for (const bad of ['=1+1', '+1', '-1', '@SUM(A1)', '\t=1', '\r=1']) assert.match(csvCell(bad), /^"?'/, JSON.stringify(bad));
  assert.equal(csvCell('א,"ב"'), '"א,""ב"""');
  assert.equal(csvCell(-3), '-3');
  const text = toCsv([['א', 'ב'], ['=x', 1]]);
  assert.ok(text.startsWith('\ufeff') && text.includes('\r\n'));
});

test('ניתוב: כל מסך חוזר לעצמו, וכתובת זרה לא נופלת', () => {
  for (const page of ['overview', 'students', 'groups', 'assignments', 'sheets', 'join', 'report', 'settings', 'show', 'opener']) {
    const r = parseRoute(link('abc', page));
    assert.deepEqual([r.ref, r.page], ['abc', page]);
  }
  assert.equal(parseRoute(link('abc', 'students', 'n:דנה/כהן')).arg, 'n:דנה/כהן');
  assert.equal(parseRoute('').page, 'start');
  assert.doesNotThrow(() => parseRoute('#/c/%E0%A4%A'));
  for (const bad of ['#/zzz', '#/c/abc/zzz']) assert.equal(parseRoute(bad).page, 'missing', bad);
});

test('מפתח נקרא מקישור מלא, ממפתח ומקובץ שחזור', () => {
  const key = `gt_${'aB3_-'.repeat(7).slice(0, 32)}`;
  for (const text of [key, ` ${key}\n`, `https://x.test/teacher#/key/${key}`, `כיתה: ח\r\n\r\nhttps://x.test/teacher#/key/${key}\r\nסוף`]) assert.equal(keyFrom(text), key);
  assert.equal(keyFrom('שלום'), null);
});

test('נתונים מהשרת: שדות זרים ומצבים לא מוכרים נזרקים', () => {
  const s = model.readStudent({ id: 1, nickname: 'א', skills: { mult: { s: 'evil' }, divide: { s: 'missing', k: '<x>', m: 7, d: 'x' }, zzz: ok }, stats: { points: -4, bridges: { percent: 1, x: 2 } } });
  assert.deepEqual(s.skills, { divide: { s: 'missing', k: null, m: null, d: null } });
  assert.deepEqual([s.stats.points, s.stats.bridges], [0, { percent: 1 }]);
});

test('סדר הפערים: הכי הרבה תלמידים, ובשוויון הבסיסי יותר', () => {
  const list = [student('a', { mult: gap('slip', 'offByOne'), percentOf: gap() }), student('b', { percentOf: gap(), fracOf: gap(), mult: ok })];
  const [first, second] = model.rankGaps(model.skillStats(list));
  assert.equal(first.skill, 'percentOf');
  assert.equal(second.skill, 'mult');
  assert.deepEqual([second.checked, second.missing, second.kind, second.mistake], [2, 1, 'slip', 'offByOne']);
});

test('במה לפתוח מחר: הפער הבסיסי הנפוץ, ולא הנושא שנשען עליו', () => {
  // אחוז ממספר חסר אצל שלושה, אבל אצל שניים מהם חסר גם חלק מכמות, שהוא נשען עליו
  const list = [student('a', { fracOf: gap(), percentOf: gap() }), student('b', { fracOf: gap(), percentOf: gap() }), student('c', { fracOf: ok, percentOf: gap() })];
  assert.equal(model.rankGaps(model.skillStats(list))[0].skill, 'percentOf');
  const [first, second] = model.rankStarts(list);
  assert.deepEqual([first.skill, first.base, first.missing, first.above], ['fracOf', 2, 2, ['percentOf']]);
  assert.deepEqual([second.skill, second.base], ['percentOf', 1]);
  assert.deepEqual(model.gapOrder(list), ['fracOf', 'percentOf']);
  assert.deepEqual(model.rankStarts([student('d', { mult: ok })]), []);
});

test('במה לפתוח מחר: בשוויון מנצח מה שיותר פערים בכיתה נשענים עליו', () => {
  const list = [student('a', { rectArea: gap() }), student('b', { fracOf: gap(), percentOf: gap(), percentChange: gap() })];
  assert.deepEqual(model.rankStarts(list).map((s) => [s.skill, s.base, s.above.length]), [['fracOf', 1, 2], ['rectArea', 1, 0]]);
});

test('קבוצות: לפי הפער הבסיסי, בגודל המרבי, בלי לאבד תלמידים', () => {
  const list = Array.from({ length: 7 }, (_, i) => student(`t${i}`, { mult: gap(), percentOf: gap() }));
  list.push(student('good', { mult: ok }), student('new', {}));
  const groups = model.autoGroups(list, 3);
  assert.deepEqual(groups.map((g) => [g.key, g.members.length]), [['mult-1', 3], ['mult-2', 2], ['mult-3', 2], ['ready', 1], ['untested', 1]]);
  const moved = model.autoGroups(list, 3, { good: 'mult-1', gone: 'mult-1', t0: 'nowhere' });
  assert.equal(moved[0].members.length, 4);
  assert.equal(moved.reduce((n, g) => n + g.members.length, 0), list.length);
});

test('קבוצות: שניים שנשארו לבד ויש להם פער משותף עובדים יחד', () => {
  const pair = [student('a', { fracEq: gap(), percentOf: gap() }), student('b', { fracAdd: gap(), percentOf: gap() }), student('c', { slope: gap() })];
  const groups = model.autoGroups(pair, 4).filter((g) => g.members.length);
  assert.deepEqual(groups.map((g) => [g.skill, g.members.map((m) => m.id).join('')]), [['percentOf', 'ab'], ['slope', 'c']]);
});

test('למי לשים לב: משימה שעבר זמנה לא נזקפת למי שהצטרפו אחריה', () => {
  const now = new Date(2026, 11, 20, 10).getTime();
  const cls = {
    students: [student('old', { mult: ok }, { joinedAt: now - 9 * model.DAY, lastSeen: now }), student('new', { mult: ok }, { joinedAt: now - 1000, lastSeen: now })],
    assignments: [model.readAssignment({ id: 'x', kind: 'skill', target: 'mult', title: 't', due: '2026-12-18' })],
  };
  assert.deepEqual(model.attention(cls, now).map((r) => [r.student.id, r.reasons[0].type]), [['old', 'late']]);
  assert.equal(new Date(model.dueTime('2026-12-18')).getHours(), 23);
});

test('מבחן: יעד עם מספר שאלות נכתב ונקרא', () => {
  const a = model.readAssignment({ id: 'x', kind: 'test', target: model.testTarget(['mult', 'fracOf'], 12), title: 't' });
  assert.deepEqual([a.targets, a.questions], [['mult', 'fracOf'], 12]);
});

test('הקרש מחזיק: רק אחרי שלושה שבועות, ורק אם עוד לא נבדק', () => {
  const today = 20000;
  const cls = (d, assignments = []) => ({ students: [student('a', { mult: { s: 'fixed', d } })], assignments });
  assert.equal(model.holdChecks(cls(today - 20), today).length, 0);
  assert.deepEqual(model.holdChecks(cls(today - 21), today).map((c) => c.skill), ['mult']);
  const done = { kind: 'test', questions: 4, targets: ['mult'], createdAt: today * model.DAY };
  assert.equal(model.holdChecks(cls(today - 21, [done]), today).length, 0);
});

test('פתיחת שיעור: הטעות שמוצגת היא זו שחזרה בכיתה, והתשובה באמת שגויה', () => {
  for (const [skill, mistake] of Object.entries(DEMO_MISTAKES)) {
    const e = model.wrongExample(skill, mistake);
    assert.equal(e.mistake, mistake, `${skill}.${mistake}`);
    assert.notEqual(e.shown, e.q.answer);
  }
  for (const skill of skillIds) assert.ok(model.wrongExample(skill), skill);
});

test('דף עבודה: בלי חזרות, ומחולק בין המיומנויות', () => {
  const qs = model.paperQuestions(['mult', 'fracOf', 'percentOf'], 10, 1);
  assert.equal(qs.length, 10);
  assert.deepEqual(['mult', 'fracOf', 'percentOf'].map((s) => qs.filter((q) => q.skill === s).length), [4, 3, 3]);
  assert.equal(new Set(qs.map((q) => q.key)).size, 10);
});

test('תוצאות שמורות פגומות לא מפילות את הדף', () => {
  assert.deepEqual(model.parseSaved('{'), []);
  assert.deepEqual(model.parseSaved('[{"bridge":"percent","name":"א","marks":[1]}]'), []);
  assert.equal(model.busiestBridge([]), bridges[0]);
});

test('אין מדיניות תוכן שבורה: בלי סקריפט, אירוע או משאב חיצוני ב-HTML', () => {
  const page = readFileSync(new URL('../public/teacher.html', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /<script(?![^>]*\bsrc=)|\son\w+=|https?:|style=/);
  assert.match(page, /<html lang="he" dir="rtl">/);
});
