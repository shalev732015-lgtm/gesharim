// הטיפול בכל פעולה של ה-API. ההרשאה, המקור והגוף כבר נבדקו ב-app.js.
import { randomUUID } from 'node:crypto';
import { ApiError, invalid, json, noContent, notFound } from './http.js';
import { hashKey, newCode, newKey, normalizeCode } from './keys.js';
import * as check from './validate.js';

export const MAX_STUDENTS = 60;
export const MAX_ASSIGNMENTS = 100;

export async function health({ store }) {
  const db = await store.ping().then(() => true, () => false);
  return json({ ok: db, db }, db ? 200 : 503);
}

// התנגשות של קוד כיתה נדירה מאוד; פשוט מגרילים שוב.
async function withNewCode(attempt) {
  for (let i = 0; i < 5; i++) {
    const done = await attempt(newCode());
    if (done !== 'code_taken') return done;
  }
  throw new Error('no free class code');
}

// ---- מורה ----

export async function createClass({ store, limiter, ip, body }) {
  const name = check.className(body.name);
  await limiter.create(ip);
  const teacherKey = newKey('teacher');
  const created = await withNewCode((code) =>
    store.createClass({ id: randomUUID(), name, code, keyHash: hashKey(teacherKey) }));
  return json({ class: created, teacherKey }, 201);
}

export const getClass = async ({ store, teacher }) =>
  json({ class: teacher, ...(await store.classDetails(teacher.id)) });

export async function updateClass({ store, teacher, body }) {
  const { newCode: wantsCode, ...patch } = check.classPatch(body);
  const updated = wantsCode
    ? await withNewCode((code) => store.updateClass(teacher.id, { ...patch, code }))
    : await store.updateClass(teacher.id, patch);
  if (!updated) throw notFound();
  return json({ class: updated });
}

export async function deleteClass({ store, teacher }) {
  await store.deleteClass(teacher.id);
  return noContent();
}

export async function renameStudent({ store, teacher, params, body }) {
  const student = await store.renameStudent(teacher.id, params.id, check.nickname(body.nickname));
  if (student === 'taken') throw new ApiError(409, 'taken');
  if (!student) throw notFound();
  return json({ student });
}

export async function removeStudent({ store, teacher, params }) {
  if (!await store.removeStudent(teacher.id, params.id)) throw notFound();
  return noContent();
}

export async function addAssignment({ store, teacher, body }) {
  const assignment = await store.addAssignment(teacher.id, { id: randomUUID(), ...check.assignment(body) }, MAX_ASSIGNMENTS);
  if (!assignment) throw invalid('full', 409);
  return json({ assignment }, 201);
}

export async function removeAssignment({ store, teacher, params }) {
  if (!await store.removeAssignment(teacher.id, params.id)) throw notFound();
  return noContent();
}

// ---- הצטרפות ----

async function codeNotFound({ limiter, ip }) {
  await limiter.missedCode(ip);
  return notFound();
}

export async function peekClass(context) {
  const { store, limiter, params, ip } = context;
  await limiter.join(ip);
  const code = normalizeCode(params.code);
  const found = code && await store.classByCode(code);
  if (!found) throw await codeNotFound(context);
  return json(found);
}

export async function joinClass(context) {
  const { store, limiter, ip, body } = context;
  const names = check.nickname(body.nickname);
  await limiter.join(ip);
  const code = normalizeCode(body.code);
  const studentKey = newKey('student');
  const joined = code
    ? await store.join({ code, id: randomUUID(), keyHash: hashKey(studentKey), ...names }, MAX_STUDENTS)
    : { status: 'not_found' };
  if (joined.status === 'not_found') throw await codeNotFound(context);
  if (joined.status === 'closed') throw new ApiError(403, 'closed');
  if (joined.status === 'full') throw new ApiError(403, 'closed', { reason: 'full' });
  if (joined.status === 'taken') throw new ApiError(409, 'taken');
  return json({ studentKey, nickname: names.nickname, className: joined.className }, 201);
}

// ---- תלמיד ----

export async function getMe({ store, student }) {
  const { nickname, className } = student;
  return json({ nickname, className, ...(await store.studentHome(student)) });
}

export async function saveState({ store, student, body }) {
  await store.saveState(student.id, check.state(body));
  return json({ ok: true });
}

export async function sendResult({ store, student, body }) {
  if (!await store.addResult(student, check.result(body))) throw notFound();
  return json({ ok: true });
}

export async function leaveClass({ store, student }) {
  await store.removeStudent(student.classId, student.id);
  return noContent();
}
