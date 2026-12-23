// לקוח ה-API מול השרת האמיתי (בזיכרון), ומול רשת תקולה.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import * as cloud from '../public/js/cloud.js';
import { ORIGIN, setup } from './server-helpers.mjs';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

function fake(...replies) {
  const calls = [];
  globalThis.fetch = async (path, init) => {
    calls.push(init.method);
    const reply = replies[Math.min(calls.length, replies.length) - 1];
    if (reply instanceof Error) throw reply;
    return reply.clone();
  };
  return calls;
}
const rejects = (promise, code) => assert.rejects(promise, (error) => {
  assert.ok(error instanceof cloud.CloudError);
  assert.equal(error.code, code);
  return true;
});

test('כל הפונקציות מול השרת', async () => {
  const { handle } = setup();
  globalThis.fetch = (path, init) => handle(new Request(ORIGIN + path, init));

  const { class: room, teacherKey } = await cloud.createClass('ח׳2');
  assert.deepEqual(await cloud.peekClass(room.code), { name: 'ח׳2', open: true });
  const { studentKey } = await cloud.joinClass(room.code, 'דנה');
  await rejects(cloud.joinClass(room.code, 'דנה'), 'taken');
  const { assignment } = await cloud.addAssignment(teacherKey, { kind: 'skill', target: 'mult', title: 'כפל' });
  const state = { v: 2, skills: {}, stats: { points: 5, answers: 1, activeDays: 1, bridges: {} }, save: { a: 1 } };
  assert.deepEqual(await cloud.saveState(studentKey, state), { ok: true });
  assert.deepEqual(await cloud.sendResult(studentKey, { assignmentId: assignment.id, correct: 1, total: 2 }), { ok: true });
  assert.deepEqual((await cloud.getMe(studentKey)).state, state);
  const [student] = (await cloud.getClass(teacherKey)).students;
  assert.equal((await cloud.renameStudent(teacherKey, student.id, 'דנה ב')).student.nickname, 'דנה ב');
  assert.equal((await cloud.updateClass(teacherKey, { open: false })).class.open, false);
  await rejects(cloud.joinClass(room.code, 'רון'), 'closed');
  assert.equal(await cloud.removeAssignment(teacherKey, assignment.id), null);
  assert.equal(await cloud.leaveClass(studentKey), null);
  await rejects(cloud.getMe(studentKey), 'unauthorized');
  await rejects(cloud.removeStudent(teacherKey, student.id), 'not_found');
  await rejects(cloud.createClass(''), 'invalid');
  assert.equal(await cloud.deleteClass(teacherKey), null);
});

test('GET חוזר פעם אחת, כתיבה לא', async () => {
  const offline = new TypeError('Failed to fetch');
  let calls = fake(offline, Response.json({ name: 'א', open: true }));
  assert.equal((await cloud.peekClass('BBBBBB')).name, 'א');
  assert.equal(calls.length, 2);
  calls = fake(offline);
  await rejects(cloud.getMe('k'), 'offline');
  assert.equal(calls.length, 2);
  calls = fake(offline);
  await rejects(cloud.saveState('k', {}), 'offline');
  assert.equal(calls.length, 1);
  calls = fake(Response.json({ error: 'not_found' }, { status: 404 }));
  await rejects(cloud.peekClass('BBBBBB'), 'not_found');
  assert.equal(calls.length, 1);
});

test('תשובה שאינה JSON או קוד לא מוכר מתורגמים לקוד מהחוזה', async () => {
  fake(new Response('<h1>502</h1>', { status: 502 }));
  await rejects(cloud.getMe('k'), 'server');
  fake(new Response('<html>', { status: 200 })); // למשל דף התחברות של רשת ציבורית
  await rejects(cloud.getMe('k'), 'server');
  fake(new Response('', { status: 429 }));
  await rejects(cloud.getMe('k'), 'rate');
  fake(Response.json({ error: 'weird' }, { status: 418 }));
  await rejects(cloud.getMe('k'), 'invalid');
});

test('בקשה תקועה נעצרת אחרי 8 שניות', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.fetch = (path, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  const waiting = rejects(cloud.createClass('א'), 'offline');
  t.mock.timers.tick(8000);
  await waiting;
});
