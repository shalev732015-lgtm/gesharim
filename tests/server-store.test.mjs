// בדיקות חוזה לאחסון: אותן בדיקות על הזיכרון, ועל Postgres אם מוגדר TEST_DATABASE_URL.
// אף פעם לא על מסד הפרודקשן: הבדיקות כותבות ומוחקות, וגם מריצות את ניקוי הכיתות הישנות.
// TEST_NEON_ENDPOINT (רשות): כתובת של מתווך HTTP מקומי שמדבר בפרוטוקול של Neon.
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { newCode } from '../server/keys.js';
import { createMemoryStore } from '../server/store-memory.js';

const DAY = 86_400_000;
const clock = { time: Date.now() };
const now = () => new Date(clock.time);
const stores = [['זיכרון', createMemoryStore({ now })]];

const url = process.env.TEST_DATABASE_URL;
if (url) {
  if (url === process.env.DATABASE_URL) throw new Error('TEST_DATABASE_URL must not be DATABASE_URL');
  const { neonConfig } = await import('@neondatabase/serverless');
  if (process.env.TEST_NEON_ENDPOINT) neonConfig.fetchEndpoint = process.env.TEST_NEON_ENDPOINT;
  const { createPostgresStore } = await import('../server/store-postgres.js');
  // שני מופעים על מסד ריק בבת אחת: יצירת הסכמה חייבת לעמוד בזה
  const pair = [createPostgresStore(url, { now }), createPostgresStore(url, { now })];
  await Promise.all(pair.map((store) => store.ping()));
  stores.push(['Postgres', pair[0]]);
}

const hash = () => randomBytes(32).toString('hex');
const names = (nickname) => ({ nickname, nicknameKey: nickname.toLowerCase() });
const saved = {
  skills: { mult: { s: 'solid', k: null, m: null, d: 1 } },
  stats: { points: 1, answers: 2, activeDays: 3, bridges: {} },
  save: JSON.stringify({ text: 'שלום \u0000 \ud800' }),
};
const task = (id = randomUUID()) => ({ id, kind: 'bridge', target: 'percent', title: 'אחוזים', due: null });

for (const [label, store] of stores) {
  describe(label, () => {
    async function room() {
      const keyHash = hash();
      const made = await store.createClass({ id: randomUUID(), name: 'ח׳2', code: newCode(), keyHash });
      return { ...made, keyHash };
    }
    async function student(code, nickname) {
      const keyHash = hash();
      clock.time += 1; // סדר ההצטרפות קובע את סדר הרשימה
      assert.equal((await store.join({ code, id: randomUUID(), keyHash, ...names(nickname) }, 60)).status, 'joined');
      return { ...(await store.studentByKey(keyHash)), keyHash };
    }

    test('כיתה: יצירה, קריאה, עדכון ומחיקה', async () => {
      const a = await room();
      const { keyHash, ...shown } = a;
      assert.deepEqual(await store.classByTeacher(keyHash), shown);
      assert.equal(new Date(shown.createdAt).toISOString(), shown.createdAt);
      assert.equal(await store.classByTeacher(hash()), null);
      assert.equal(await store.createClass({ id: randomUUID(), name: 'x', code: a.code, keyHash: hash() }), 'code_taken');
      const b = await room();
      assert.equal(await store.updateClass(b.id, { code: a.code }), 'code_taken');
      assert.deepEqual(await store.updateClass(a.id, { open: false }), { ...shown, open: false });
      assert.deepEqual(await store.classByCode(a.code), { name: 'ח׳2', open: false });
      assert.deepEqual(await store.join({ code: a.code, id: randomUUID(), keyHash: hash(), ...names('דנה') }, 60), { status: 'closed' });
      assert.equal(await store.updateClass(randomUUID(), { name: 'x' }), null);
      await store.deleteClass(a.id);
      assert.equal(await store.classByCode(a.code), null);
      assert.deepEqual(await store.join({ code: a.code, id: randomUUID(), keyHash: hash(), ...names('דנה') }, 60), { status: 'not_found' });
      await store.deleteClass(b.id);
    });

    test('הצטרפות בו זמנית לא עוברת את המכסה ולא מכפילה כינוי', async () => {
      const a = await room();
      const join = (nickname, limit) => store.join({ code: a.code, id: randomUUID(), keyHash: hash(), ...names(nickname) }, limit);
      const same = await Promise.all(Array.from({ length: 5 }, () => join('דנה', 60)));
      assert.deepEqual(same.map((r) => r.status).sort(), ['joined', 'taken', 'taken', 'taken', 'taken']);
      const many = await Promise.all(Array.from({ length: 12 }, (_, i) => join(`תלמיד ${i}`, 8)));
      assert.equal(many.filter((r) => r.status === 'joined').length, 7);
      assert.equal(many.filter((r) => r.status === 'full').length, 5);
      await store.deleteClass(a.id);
    });

    test('תלמיד: מצב, שינוי שם, הסרה', async () => {
      const a = await room();
      const b = await room();
      const dana = await student(a.code, 'דנה');
      await student(a.code, 'רון');
      assert.equal(dana.className, 'ח׳2');
      assert.deepEqual(await store.studentHome(dana), { assignments: [], state: null });
      await store.saveState(dana.id, saved);
      assert.deepEqual((await store.studentHome(dana)).state, { v: 2, ...saved, save: JSON.parse(saved.save) });
      const { students } = await store.classDetails(a.id);
      assert.deepEqual(students.map((s) => s.nickname), ['דנה', 'רון']);
      assert.deepEqual(students[0].skills, saved.skills);
      assert.deepEqual(students[1].skills, {});
      assert.equal('save' in students[0], false);

      assert.equal(await store.renameStudent(a.id, dana.id, names('רון')), 'taken');
      assert.equal(await store.renameStudent(b.id, dana.id, names('זר')), null);
      assert.equal((await store.renameStudent(a.id, dana.id, names('דנה ב'))).nickname, 'דנה ב');
      assert.equal(await store.removeStudent(b.id, dana.id), false);
      assert.equal(await store.removeStudent(a.id, dana.id), true);
      assert.equal(await store.studentByKey(dana.keyHash), null);
      await Promise.all([store.deleteClass(a.id), store.deleteClass(b.id)]);
    });

    test('משימות ותוצאות: מכסה, החלפה, בידוד ומחיקה גוררת', async () => {
      const a = await room();
      const b = await room();
      const dana = await student(a.code, 'דנה');
      const zar = await student(b.code, 'זר');
      const made = await Promise.all(Array.from({ length: 5 }, () => store.addAssignment(a.id, task(), 3)));
      assert.equal(made.filter(Boolean).length, 3);
      const [first, second] = made.filter(Boolean);
      assert.deepEqual(first.results, []);
      assert.equal(await store.addResult(dana, { assignmentId: first.id, correct: 1, total: 4 }), true);
      assert.equal(await store.addResult(dana, { assignmentId: first.id, correct: 3, total: 4 }), true);
      assert.equal(await store.addResult(dana, { assignmentId: second.id, correct: 1, total: 1 }), true);
      assert.equal(await store.addResult(zar, { assignmentId: first.id, correct: 4, total: 4 }), false);
      const home = await store.studentHome(dana);
      assert.equal(home.assignments.filter((item) => item.done).length, 2);

      const find = async (id) => (await store.classDetails(a.id)).assignments.find((item) => item.id === id);
      const [{ at, ...row }, ...rest] = (await find(first.id)).results;
      assert.deepEqual([row, rest], [{ studentId: dana.id, correct: 3, total: 4 }, []]);
      assert.equal(new Date(at).toISOString(), at);

      assert.equal(await store.removeAssignment(b.id, first.id), false);
      assert.equal(await store.removeAssignment(a.id, first.id), true);
      assert.equal(await find(first.id), undefined);
      await store.removeStudent(a.id, dana.id);
      assert.deepEqual((await find(second.id)).results, []);
      await store.deleteClass(a.id);
      assert.deepEqual(await store.classDetails(a.id), { students: [], assignments: [] });
      await store.deleteClass(b.id);
    });

    test('מונים: ספירה, בדיקה בלי תוספת ופקיעה', async () => {
      const bucket = `test:${hash()}`;
      const other = `test:${hash()}`;
      const hit = async (by) => (await store.hit([{ bucket, by, seconds: 60 }, { bucket: other, by: 0, seconds: 60 }])).get(bucket);
      assert.equal(await hit(1), 1);
      assert.equal(await hit(1), 2);
      assert.equal(await hit(0), 2);
      const parallel = await Promise.all(Array.from({ length: 10 }, () => hit(1)));
      assert.deepEqual(parallel.sort((x, y) => x - y), [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      clock.time += 61_000;
      assert.equal(await hit(1), 1);
    });

    test('ניקוי: כיתות ישנות, מונים שפקעו ומלחים של ימים קודמים', async () => {
      clock.time = Date.now() - 401 * DAY;
      const old = await room();
      const revived = await room();
      const pupil = await student(revived.code, 'דנה');
      clock.time = Date.now();
      await store.studentByKey(pupil.keyHash);
      const [day, before] = [now(), new Date(clock.time - DAY)].map((date) => date.toISOString().slice(0, 10));
      const salt = await store.daySalt(before, 'a'.repeat(32));
      assert.deepEqual(await store.daySalt(before, 'b'.repeat(32)), { salt: salt.salt, fresh: false });
      await store.cleanup(day);
      assert.equal(await store.classByTeacher(old.keyHash), null);
      assert.ok(await store.classByTeacher(revived.keyHash));
      assert.deepEqual(await store.daySalt(before, 'c'.repeat(32)), { salt: 'c'.repeat(32), fresh: true });
      await store.cleanup(day);
      await store.deleteClass(revived.id);
    });
  });
}
