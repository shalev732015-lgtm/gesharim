// אחסון בזיכרון לבדיקות ולפיתוח בלי מסד. אותו ממשק כמו store-postgres.js.
import { KEEP_DAYS, homeOf, studentOf } from './store-shared.js';

const DAY_MS = 86_400_000;
const classOf = ({ id, name, code, open, createdAt }) => ({ id, name, code, open, createdAt });
const assignmentOf = ({ id, kind, target, title, due }) => ({ id, kind, target, title, due });

export function createMemoryStore({ now = () => new Date() } = {}) {
  const classes = new Map();
  const students = new Map();
  const assignments = new Map();
  const results = new Map(); // `${studentId} ${assignmentId}`
  const limits = new Map();
  const salts = new Map();

  const time = () => now().toISOString();
  const find = (map, test) => [...map.values()].find(test);
  const inClass = (map, classId) => [...map.values()].filter((item) => item.classId === classId);
  const own = (map, classId, id) => (map.get(id)?.classId === classId ? map.get(id) : null);
  const codeTaken = (code) => Boolean(find(classes, (item) => item.code === code));
  const nicknameTaken = (classId, key, except) =>
    inClass(students, classId).some((item) => item.nicknameKey === key && item.id !== except);
  const dropResults = (test) => {
    for (const [key, item] of results) if (test(item)) results.delete(key);
  };

  function deleteClass(classId) {
    classes.delete(classId);
    for (const map of [students, assignments]) for (const item of inClass(map, classId)) map.delete(item.id);
    dropResults((item) => item.classId === classId);
  }

  return {
    // לבדיקות בלבד: כל מה שנשמר, כדי לוודא שאין בו מפתח או כתובת.
    dump: () => JSON.stringify([classes, students, assignments, results, limits, salts].map((map) => [...map])),

    async ping() {},

    async createClass({ id, name, code, keyHash }) {
      if (codeTaken(code)) return 'code_taken';
      const item = { id, name, code, open: true, keyHash, createdAt: time(), lastActive: time() };
      classes.set(id, item);
      return classOf(item);
    },

    async classByTeacher(keyHash) {
      const item = find(classes, (row) => row.keyHash === keyHash);
      if (!item) return null;
      item.lastActive = time();
      return classOf(item);
    },

    async classByCode(code) {
      const item = find(classes, (row) => row.code === code);
      return item ? { name: item.name, open: item.open } : null;
    },

    async classDetails(classId) {
      return {
        students: inClass(students, classId).map(studentOf),
        assignments: inClass(assignments, classId).map((item) => ({
          ...assignmentOf(item),
          createdAt: item.createdAt,
          results: [...results.values()]
            .filter((row) => row.assignmentId === item.id)
            .map(({ studentId, correct, total, at }) => ({ studentId, correct, total, at })),
        })),
      };
    },

    async updateClass(classId, patch) {
      const item = classes.get(classId);
      if (!item) return null;
      if (patch.code && codeTaken(patch.code)) return 'code_taken';
      Object.assign(item, patch);
      return classOf(item);
    },

    async deleteClass(classId) {
      deleteClass(classId);
    },

    async join({ code, id, nickname, nicknameKey, keyHash }, limit) {
      const item = find(classes, (row) => row.code === code);
      if (!item) return { status: 'not_found' };
      if (!item.open) return { status: 'closed' };
      if (inClass(students, item.id).length >= limit) return { status: 'full' };
      if (nicknameTaken(item.id, nicknameKey)) return { status: 'taken' };
      students.set(id, { id, classId: item.id, nickname, nicknameKey, keyHash, joinedAt: time(), lastSeen: time() });
      return { status: 'joined', className: item.name };
    },

    async studentByKey(keyHash) {
      const item = find(students, (row) => row.keyHash === keyHash);
      if (!item) return null;
      const parent = classes.get(item.classId);
      parent.lastActive = time();
      return { id: item.id, classId: item.classId, nickname: item.nickname, className: parent.name };
    },

    async studentHome({ id, classId }) {
      const item = students.get(id);
      if (item) item.lastSeen = time();
      return homeOf(item, inClass(assignments, classId).map((row) =>
        ({ ...assignmentOf(row), done: results.has(`${id} ${row.id}`) })));
    },

    async renameStudent(classId, id, { nickname, nicknameKey }) {
      const item = own(students, classId, id);
      if (!item) return null;
      if (nicknameTaken(classId, nicknameKey, id)) return 'taken';
      Object.assign(item, { nickname, nicknameKey });
      return studentOf(item);
    },

    async removeStudent(classId, id) {
      if (!own(students, classId, id)) return false;
      dropResults((item) => item.studentId === id);
      return students.delete(id);
    },

    async saveState(id, state) {
      const item = students.get(id);
      if (item) Object.assign(item, structuredClone(state), { lastSeen: time() });
    },

    async addAssignment(classId, data, limit) {
      if (!classes.has(classId) || inClass(assignments, classId).length >= limit) return null;
      const item = { ...data, classId, createdAt: time() };
      assignments.set(item.id, item);
      return { ...assignmentOf(item), createdAt: item.createdAt, results: [] };
    },

    async removeAssignment(classId, id) {
      if (!own(assignments, classId, id)) return false;
      dropResults((item) => item.assignmentId === id);
      return assignments.delete(id);
    },

    async addResult({ id, classId }, { assignmentId, correct, total }) {
      if (!own(assignments, classId, assignmentId) || !own(students, classId, id)) return false;
      results.set(`${id} ${assignmentId}`, { classId, studentId: id, assignmentId, correct, total, at: time() });
      return true;
    },

    async hit(buckets) {
      const at = now().getTime();
      return new Map(buckets.map(({ bucket, by, seconds }) => {
        const old = limits.get(bucket);
        const item = old && old.expires > at ? old : { count: 0, expires: at + seconds * 1000 };
        item.count += by;
        limits.set(bucket, item);
        return [bucket, item.count];
      }));
    },

    async daySalt(day, candidate) {
      const fresh = !salts.has(day);
      if (fresh) salts.set(day, candidate);
      return { salt: salts.get(day), fresh };
    },

    async cleanup(day) {
      const oldest = new Date(now().getTime() - KEEP_DAYS * DAY_MS).toISOString();
      for (const item of [...classes.values()]) if (item.lastActive < oldest) deleteClass(item.id);
      for (const [key, item] of limits) if (item.expires < now().getTime()) limits.delete(key);
      for (const key of salts.keys()) if (key < day) salts.delete(key);
    },
  };
}
