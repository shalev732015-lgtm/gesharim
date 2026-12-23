import test from 'node:test';
import assert from 'node:assert/strict';
import { apiPath } from '../server/app.js';
import { MAX_ASSIGNMENTS, MAX_STUDENTS } from '../server/handlers.js';
import { networkOf } from '../server/http.js';
import { CODE_ALPHABET, hashKey } from '../server/keys.js';
import { LIMITS } from '../server/limits.js';
import { ORIGIN, setup } from './server-helpers.mjs';

const state = {
  v: 2,
  skills: { mult: { s: 'solid', k: null, m: null, d: 20000 }, fracEq: { s: 'missing', k: 'concept', m: 'addedSame', d: 20001 } },
  stats: { points: 120, answers: 40, activeDays: 3, bridges: { percent: 2 } },
  save: { planks: { mult: 1 }, note: 'שלום' },
};
const task = { kind: 'bridge', target: 'percent', title: 'אחוזים', due: '2027-01-10' };
const expect = ({ status, body }, wantedStatus, error) => {
  assert.equal(status, wantedStatus, JSON.stringify(body));
  if (error) assert.equal(body.error, error);
};

test('מסלול מלא: מורה פותח כיתה, תלמיד מצטרף, שומר, מגיש ועוזב', async () => {
  const { api } = setup();
  const made = await api('POST', '/classes', { body: { name: '  ח׳2  ' } });
  expect(made, 201);
  const { class: room, teacherKey } = made.body;
  assert.deepEqual(Object.keys(room).sort(), ['code', 'createdAt', 'id', 'name', 'open']);
  assert.equal(room.name, 'ח׳2');
  assert.equal(room.open, true);
  assert.match(room.code, new RegExp(`^[${CODE_ALPHABET}]{6}$`));
  assert.ok(Buffer.from(teacherKey.slice(3), 'base64url').length >= 16);

  assert.deepEqual((await api('GET', `/join/${room.code.toLowerCase()}`)).body, { name: 'ח׳2', open: true });

  const joined = await api('POST', '/join', { body: { code: ` ${room.code.slice(0, 3)}-${room.code.slice(3)}`, nickname: 'דנה' } });
  expect(joined, 201);
  assert.equal(joined.body.nickname, 'דנה');
  assert.equal(joined.body.className, 'ח׳2');
  const { studentKey } = joined.body;

  const added = await api('POST', '/class/assignments', { key: teacherKey, body: task });
  expect(added, 201);
  const { assignment } = added.body;
  assert.deepEqual({ ...assignment, id: 0, createdAt: 0 }, { ...task, id: 0, createdAt: 0, results: [] });

  assert.deepEqual((await api('GET', '/me', { key: studentKey })).body, {
    nickname: 'דנה', className: 'ח׳2', state: null, assignments: [{ id: assignment.id, ...task, done: false }],
  });
  expect(await api('PUT', '/me/state', { key: studentKey, body: state }), 200);
  expect(await api('POST', '/me/results', { key: studentKey, body: { assignmentId: assignment.id, correct: 3, total: 10 } }), 200);
  expect(await api('POST', '/me/results', { key: studentKey, body: { assignmentId: assignment.id, correct: 8, total: 10 } }), 200);

  const me = (await api('GET', '/me', { key: studentKey })).body;
  assert.deepEqual(me.state, state);
  assert.equal(me.assignments[0].done, true);

  const seen = (await api('GET', '/class', { key: teacherKey })).body;
  assert.equal(seen.students.length, 1);
  const [student] = seen.students;
  assert.deepEqual(Object.keys(student).sort(), ['id', 'joinedAt', 'lastSeen', 'nickname', 'skills', 'stats']);
  assert.deepEqual(student.skills, state.skills);
  assert.deepEqual(student.stats, state.stats);
  assert.deepEqual(seen.assignments[0].results.map(({ at, ...rest }) => rest), [{ studentId: student.id, correct: 8, total: 10 }]);

  const renamed = await api('PATCH', `/class/students/${student.id}`, { key: teacherKey, body: { nickname: 'דנה כ' } });
  assert.equal(renamed.body.student.nickname, 'דנה כ');
  assert.equal((await api('GET', '/me', { key: studentKey })).body.nickname, 'דנה כ');

  expect(await api('DELETE', '/me', { key: studentKey }), 204);
  expect(await api('GET', '/me', { key: studentKey }), 401, 'unauthorized');
  const after = (await api('GET', '/class', { key: teacherKey })).body;
  assert.deepEqual(after.students, []);
  assert.deepEqual(after.assignments[0].results, []);
});

test('בריאות', async () => {
  assert.deepEqual((await setup().api('GET', '/health')).body, { ok: true, db: true });
  const broken = setup({ wrap: (store) => ({ ...store, ping: async () => { throw new Error('postgres://user:pass@host'); } }) });
  const response = await broken.api('GET', '/health');
  expect(response, 503);
  assert.deepEqual(response.body, { ok: false, db: false });
});

test('עדכון כיתה: שם, סגירה וקוד חדש', async () => {
  const { api, newClass, newStudent } = setup();
  const room = await newClass();
  await newStudent(room.code, 'דנה');
  expect(await api('PATCH', '/class', { key: room.key, body: { open: false, name: 'ט׳1' } }), 200);
  assert.deepEqual((await api('GET', `/join/${room.code}`)).body, { name: 'ט׳1', open: false });
  expect(await api('POST', '/join', { body: { code: room.code, nickname: 'רון' } }), 403, 'closed');

  const { body } = await api('PATCH', '/class', { key: room.key, body: { newCode: true, open: true } });
  assert.notEqual(body.class.code, room.code);
  assert.equal(body.class.name, 'ט׳1');
  expect(await api('GET', `/join/${room.code}`), 404, 'not_found');
  expect(await api('GET', `/join/${body.class.code}`), 200);
  for (const bad of [{}, { open: 'yes' }, { name: '' }, { newCode: false }, { other: 1 }]) {
    expect(await api('PATCH', '/class', { key: room.key, body: bad }), 400, 'invalid');
  }
});

test('מפתח חסר, שגוי או מהסוג הלא נכון נדחה בכל נתיב מוגן', async () => {
  const { api, newClass, newStudent } = setup();
  const room = await newClass();
  const studentKey = await newStudent(room.code, 'דנה');
  const id = crypto.randomUUID();
  const teacherRoutes = [
    ['GET', '/class'], ['PATCH', '/class', { name: 'x' }], ['DELETE', '/class'],
    ['PATCH', `/class/students/${id}`, { nickname: 'רון' }], ['DELETE', `/class/students/${id}`],
    ['POST', '/class/assignments', task], ['DELETE', `/class/assignments/${id}`],
  ];
  const studentRoutes = [
    ['GET', '/me'], ['PUT', '/me/state', state], ['POST', '/me/results', { assignmentId: id, correct: 1, total: 1 }], ['DELETE', '/me'],
  ];
  const wrong = (key) => key.slice(0, -4) + (key.endsWith('AAAA') ? 'BBBB' : 'AAAA');
  // גם החלפת קידומת לא הופכת מפתח תלמיד למפתח מורה
  const cases = [
    [teacherRoutes, [undefined, 'x', studentKey, studentKey.replace('gs_', 'gt_'), wrong(room.key), hashKey(room.key)]],
    [studentRoutes, [undefined, 'x', room.key, room.key.replace('gt_', 'gs_'), wrong(studentKey), hashKey(studentKey)]],
  ];
  for (const [routes, keys] of cases) {
    for (const [method, path, body] of routes) {
      for (const key of keys) expect(await api(method, path, { key, body }), 401, 'unauthorized');
    }
  }
  expect(await api('GET', '/class', { key: room.key }), 200);
  expect(await api('GET', '/me', { key: studentKey }), 200);
});

test('אין גישה בין כיתות', async () => {
  const { api, newClass, newStudent } = setup();
  const a = await newClass('א');
  const b = await newClass('ב');
  await newStudent(a.code, 'דנה');
  const studentB = await newStudent(b.code, 'רון');
  const { assignment } = (await api('POST', '/class/assignments', { key: a.key, body: task })).body;
  const [dana] = (await api('GET', '/class', { key: a.key })).body.students;

  expect(await api('PATCH', `/class/students/${dana.id}`, { key: b.key, body: { nickname: 'פרוץ' } }), 404, 'not_found');
  expect(await api('DELETE', `/class/students/${dana.id}`, { key: b.key }), 404, 'not_found');
  expect(await api('DELETE', `/class/assignments/${assignment.id}`, { key: b.key }), 404, 'not_found');
  expect(await api('POST', '/me/results', { key: studentB, body: { assignmentId: assignment.id, correct: 1, total: 1 } }), 404, 'not_found');
  assert.deepEqual((await api('GET', '/me', { key: studentB })).body.assignments, []);

  const seen = (await api('GET', '/class', { key: a.key })).body;
  assert.equal(seen.students[0].nickname, 'דנה');
  assert.equal(seen.assignments.length, 1);
  assert.deepEqual(seen.assignments[0].results, []);
});

test('מחיקה גוררת את כל מה שתלוי בה', async () => {
  const { api, newClass, newStudent, memory } = setup();
  const room = await newClass();
  const other = await newClass('אחרת');
  const keys = [await newStudent(room.code, 'דנה'), await newStudent(room.code, 'רון')];
  const { assignment } = (await api('POST', '/class/assignments', { key: room.key, body: task })).body;
  for (const key of keys) await api('POST', '/me/results', { key, body: { assignmentId: assignment.id, correct: 1, total: 2 } });

  const { students } = (await api('GET', '/class', { key: room.key })).body;
  expect(await api('DELETE', `/class/students/${students[0].id}`, { key: room.key }), 204);
  expect(await api('DELETE', `/class/students/${students[0].id}`, { key: room.key }), 404);
  assert.equal((await api('GET', '/class', { key: room.key })).body.assignments[0].results.length, 1);
  expect(await api('GET', '/me', { key: keys[0] }), 401);

  expect(await api('DELETE', '/class', { key: room.key }), 204);
  expect(await api('GET', '/class', { key: room.key }), 401);
  expect(await api('GET', '/me', { key: keys[1] }), 401);
  expect(await api('GET', `/join/${room.code}`), 404);
  expect(await api('GET', '/class', { key: other.key }), 200);
  assert.ok(!memory.dump().includes(room.id));
});

test('כינויים: ניקוי, אורך וייחודיות', async () => {
  const { api, newClass } = setup();
  const room = await newClass();
  const join = (nickname) => api('POST', '/join', { body: { code: room.code, nickname } });
  assert.equal((await join('  \u202Eדנה\u0000 \u200F\t כהן\u2066 ')).body.nickname, 'דנה כהן');
  expect(await join('דנה  כהן'), 409, 'taken');
  assert.equal((await join('Noa')).status, 201);
  expect(await join('noa'), 409, 'taken');
  for (const bad of ['א', 'א'.repeat(21), '\u202E\u200Fא', '..', '', null, 7, ['דנה'], 'a'.repeat(5000)]) {
    expect(await join(bad), 400, 'invalid');
  }
  assert.equal((await join('א'.repeat(20))).status, 201);

  const { students } = (await api('GET', '/class', { key: room.key })).body;
  const rename = (nickname) => api('PATCH', `/class/students/${students[0].id}`, { key: room.key, body: { nickname } });
  expect(await rename('NOA'), 409, 'taken');
  expect(await rename('דנה כהן'), 200); // אותו שם לעצמו
  expect(await rename('א'), 400, 'invalid');
});

test('מכסות: 60 תלמידים ו-100 משימות בכיתה', async () => {
  const { api, newClass } = setup();
  const room = await newClass();
  for (let i = 0; i < MAX_STUDENTS; i++) {
    expect(await api('POST', '/join', { body: { code: room.code, nickname: `תלמיד ${i}` } }), 201);
  }
  const full = await api('POST', '/join', { body: { code: room.code, nickname: 'עוד אחד' } });
  expect(full, 403, 'closed');
  assert.equal(full.body.reason, 'full');
  for (let i = 0; i < MAX_ASSIGNMENTS; i++) expect(await api('POST', '/class/assignments', { key: room.key, body: task }), 201);
  const extra = await api('POST', '/class/assignments', { key: room.key, body: task });
  expect(extra, 409, 'invalid');
  assert.equal(extra.body.reason, 'full');
});

test('בדיקת משימות ותוצאות', async () => {
  const { api, newClass, newStudent } = setup();
  const room = await newClass();
  const student = await newStudent(room.code, 'דנה');
  const add = (change) => api('POST', '/class/assignments', { key: room.key, body: { ...task, ...change } });
  for (const bad of [
    { kind: 'exam' }, { target: '' }, { target: 'a b' }, { target: '<script>' }, { target: 5 }, { target: 'mult,fracEq' },
    { title: '' }, { title: 'א'.repeat(81) }, { due: '2026-02-30' }, { due: 'מחר' }, { due: 5 },
    { kind: 'test', target: 'mult,,fracEq' }, { kind: 'test', target: Array(31).fill('mult').join() },
  ]) expect(await add(bad), 400, 'invalid');
  const made = await add({ kind: 'test', target: 'mult, fracEq,mult', due: undefined, evil: 1 });
  assert.equal(made.body.assignment.target, 'mult,fracEq');
  assert.equal(made.body.assignment.due, null);
  assert.equal('evil' in made.body.assignment, false);

  const { id: assignmentId } = made.body.assignment;
  for (const bad of [
    { assignmentId: 'x' }, { correct: -1 }, { correct: 11 }, { correct: 1.5 }, { correct: '5' }, { total: 0 }, { total: 501 },
  ]) expect(await api('POST', '/me/results', { key: student, body: { assignmentId, correct: 5, total: 10, ...bad } }), 400, 'invalid');
  expect(await api('DELETE', '/class/assignments/not-a-uuid', { key: room.key }), 404, 'not_found');
  expect(await api('DELETE', `/class/assignments/${assignmentId}`, { key: room.key }), 204);
  expect(await api('POST', '/me/results', { key: student, body: { assignmentId, correct: 5, total: 10 } }), 404, 'not_found');
});

test('מצב התלמיד: זורקים שדות זרים, חוסמים מספרים ומגבילים את save', async () => {
  const { api, newClass, newStudent } = setup();
  const room = await newClass();
  const key = await newStudent(room.code, 'דנה');
  const put = (body) => api('PUT', '/me/state', { key, body });
  expect(await put({
    v: 2, extra: 1,
    skills: {
      mult: { s: 'solid', k: 'nope', m: 'bad key!', d: -5, x: 1 }, 'bad id': { s: 'solid' },
      fracEq: { s: 'weird' }, percent: 'solid', area: { s: 'fixed', k: 'slip', m: 'added', d: 1e9 },
    },
    stats: { points: 1e12, answers: 'x', activeDays: 2.9, bridges: { percent: -1, area: 3, '<b>': 1 }, email: 'a@b.c' },
    save: { nul: 'a\u0000b', __proto__x: 1 },
  }), 200);
  assert.deepEqual((await api('GET', '/me', { key })).body.state, {
    v: 2,
    skills: { mult: { s: 'solid', k: null, m: null, d: 0 }, area: { s: 'fixed', k: 'slip', m: 'added', d: 99999 } },
    stats: { points: 9999999, answers: 0, activeDays: 2, bridges: { percent: 0, area: 3 } },
    save: { nul: 'a\u0000b', __proto__x: 1 },
  });

  for (const bad of [{}, { ...state, v: 1 }, { ...state, skills: [] }, { ...state, stats: 'x' }, { ...state, save: [1] }]) {
    expect(await put(bad), 400, 'invalid');
  }
  expect(await put({ ...state, save: { a: 'x'.repeat(30 * 1024 - 8) } }), 200);
  // הספירה בבתים ולא בתווים: אות עברית היא שני בתים
  expect(await put({ ...state, save: { a: 'א'.repeat(15 * 1024) } }), 413, 'invalid');
  expect(await put({ ...state, save: { a: 'x'.repeat(70 * 1024) } }), 413, 'invalid');
  const deep = `{"v":2,"save":{"a":${'['.repeat(20000)}${']'.repeat(20000)}}}`;
  assert.ok([200, 400, 413].includes((await api('PUT', '/me/state', { key, raw: deep })).status));
});

test('גוף הבקשה: JSON בלבד ועד 64KB, גם בלי Content-Length', async () => {
  const { api, handle } = setup();
  expect(await api('POST', '/classes', { raw: '{"name":' }), 400, 'invalid');
  for (const raw of ['[]', 'null', '"x"', '']) expect(await api('POST', '/classes', { raw }), 400, 'invalid');
  expect(await api('POST', '/classes', { body: { name: 'א' }, headers: { 'content-type': 'text/plain' } }), 415, 'invalid');
  expect(await api('POST', '/classes'), 415, 'invalid');
  let sent = 0;
  const body = new ReadableStream({
    pull(controller) {
      sent += 16 * 1024;
      controller.enqueue(new Uint8Array(16 * 1024).fill(32));
      if (sent > 10 * 1024 * 1024) controller.close();
    },
  });
  const response = await handle(new Request(`${ORIGIN}/api/classes`, {
    method: 'POST', body, duplex: 'half', headers: { 'content-type': 'application/json' },
  }));
  assert.equal(response.status, 413);
  assert.ok(sent < 200 * 1024, 'הקריאה נעצרת מוקדם');
});

test('כתיבה מאתר זר נדחית, ואין כותרות CORS', async () => {
  const { api, newClass } = setup();
  const room = await newClass();
  const create = (headers) => api('POST', '/classes', { body: { name: 'א' }, headers });
  for (const headers of [
    { origin: 'https://evil.example' }, { origin: 'null' }, { origin: `${ORIGIN}.evil.example` },
    { 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' },
    { 'sec-fetch-site': 'same-origin', origin: 'https://evil.example' },
  ]) expect(await create(headers), 403, 'invalid');
  expect(await api('DELETE', '/class', { key: room.key, headers: { origin: 'https://evil.example' } }), 403);
  const good = await create({ origin: ORIGIN, 'sec-fetch-site': 'same-origin' });
  expect(good, 201);
  assert.equal(good.headers.get('cache-control'), 'no-store');
  assert.equal([...good.headers.keys()].some((name) => name.startsWith('access-control')), false);
  expect(await api('OPTIONS', '/classes'), 405);
});

test('נתיבים ופעולות לא מוכרים', async () => {
  const { api } = setup();
  for (const path of ['', '/', '/nope', '/class/students', '/me/state/x', '/join/a/b']) expect(await api('GET', path), 404, 'not_found');
  expect(await api('POST', '/health', { body: {} }), 405, 'invalid');
  expect(await api('GET', '/join/%E0%A4%A'), 404, 'not_found');
  assert.equal(apiPath(`${ORIGIN}/api/class/students/1?path=me`), '/api/class/students/1');
  assert.equal(apiPath(`${ORIGIN}/api?path=class%2Fstudents%2F1`), '/api/class/students/1');
  assert.equal(apiPath(`${ORIGIN}/api/index?path=me/state`), '/api/me/state');
});

test('הגבלת קצב: פתיחת כיתות', async () => {
  const { api, clock } = setup();
  const create = (ip) => api('POST', '/classes', { body: { name: 'א' }, ip });
  for (let i = 0; i < LIMITS.createHour.max; i++) expect(await create('198.51.100.1'), 201);
  const blocked = await create('198.51.100.1');
  expect(blocked, 429, 'rate');
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  expect(await create('198.51.100.2'), 201);
  clock.time += 3_601_000;
  expect(await create('198.51.100.1'), 201);
});

test('הגבלת קצב: ניחוש קודים נחסם, וכיתה שלמה מאותה כתובת לא', async () => {
  const { api, newClass } = setup();
  const room = await newClass();
  for (let i = 0; i < 100; i++) expect(await api('GET', `/join/${room.code}`), 200);
  for (let i = 0; i < LIMITS.guess.max; i++) {
    expect(await (i % 2 ? api('GET', '/join/zzz') : api('POST', '/join', { body: { code: 'BBBBBB', nickname: 'דנה' } })), 404);
  }
  expect(await api('GET', `/join/${room.code}`), 429, 'rate');
  expect(await api('POST', '/join', { body: { code: room.code, nickname: 'דנה' } }), 429, 'rate');
  expect(await api('GET', `/join/${room.code}`, { ip: '198.51.100.9' }), 200);
});

test('הגבלת קצב: כתיבות של משתמש אחד לא חוסמות אחרים באותה כתובת', async () => {
  const { api, clock, newClass, newStudent } = setup();
  const room = await newClass();
  const [a, b] = [await newStudent(room.code, 'דנה'), await newStudent(room.code, 'רון')];
  for (let i = 0; i < LIMITS.actor.max; i++) expect(await api('PUT', '/me/state', { key: a, body: state }), 200);
  expect(await api('PUT', '/me/state', { key: a, body: state }), 429, 'rate');
  expect(await api('PUT', '/me/state', { key: b, body: state }), 200);
  clock.time += 61_000;
  expect(await api('PUT', '/me/state', { key: a, body: state }), 200);
});

test('לא נשמרים מפתח גלוי או כתובת IP, והמלח מתחלף כל יום', async () => {
  const { api, clock, memory, newClass, newStudent } = setup();
  const room = await newClass();
  const student = await newStudent(room.code, 'דנה');
  await api('PUT', '/me/state', { key: student, body: state });
  const first = memory.dump();
  for (const secret of [room.key, room.key.slice(3), student, student.slice(3), '203.0.113.7']) assert.ok(!first.includes(secret));
  assert.ok(first.includes(hashKey(room.key)) && first.includes(hashKey(student)));

  const salt = first.match(/\["2026-12-23","([0-9a-f]{32})"\]/)[1];
  clock.time += 2 * 86_400_000;
  await newClass('מחר');
  const later = memory.dump();
  assert.ok(!later.includes(salt), 'המלח הישן נמחק');
  assert.match(later, /\["2026-12-25","[0-9a-f]{32}"\]/);
});

test('כיתה לא פעילה נמחקת אחרי 400 יום, ופעילה נשארת', async () => {
  const { api, clock, newClass, newStudent } = setup();
  const quiet = await newClass('שקטה');
  const active = await newClass('פעילה');
  const student = await newStudent(active.code, 'דנה');
  clock.time += 200 * 86_400_000;
  expect(await api('GET', '/me', { key: student }), 200); // גם פעילות של תלמיד נחשבת
  clock.time += 201 * 86_400_000;
  await newClass('מפעילה ניקוי');
  expect(await api('GET', '/class', { key: quiet.key }), 401);
  expect(await api('GET', '/class', { key: active.key }), 200);
});

test('שגיאה פנימית לא מדליפה פרטים, לא ללקוח ולא ליומן', async () => {
  const secret = 'postgres://user:hunter2@host דנה';
  const { api, logs } = setup({ wrap: (store) => ({ ...store, createClass: async () => { throw Object.assign(new Error(secret), { code: '08006' }); } }) });
  const response = await api('POST', '/classes', { body: { name: 'א' } });
  expect(response, 500);
  assert.deepEqual(response.body, { error: 'server' });
  assert.deepEqual(logs, [['[api]', 'POST /classes', 'Error', '08006']]);
});

test('כתובות IPv6 נספרות לפי רשת /64', () => {
  assert.equal(networkOf('2001:db8:1:2:aaaa::1'), networkOf('2001:0db8:0001:0002:bbbb:0:0:9'));
  assert.notEqual(networkOf('2001:db8:1:2::1'), networkOf('2001:db8:1:3::1'));
  assert.equal(networkOf('2001:db8::1'), '2001:db8:0:0');
  assert.equal(networkOf('::ffff:203.0.113.7'), '203.0.113.7');
});
