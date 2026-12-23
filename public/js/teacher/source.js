// שלושה מקורות לכיתה, עם אותן פעולות: שרת, כיתה לדוגמה בזיכרון, ותוצאות שהודבקו בדפדפן.
import * as cloud from '../cloud.js';
import { readStore, writeStore } from '../core/content.js';
import { readClass, parseSaved, studentsFromCodes } from './model.js';
import { mergeResults } from '../core/share.js';
import { demoClass } from './demo.js';
import { T } from './ui.js';

const KEYS = 'gesharim-teacher-v1';
const LOCAL = 'gesharim-class-v1';
const GROUPS = 'gesharim-teacher-groups-v1';

const readJson = (key, fallback) => {
  try { return JSON.parse(readStore(key)) ?? fallback; } catch { return fallback; }
};

// כשהאחסון בדפדפן חסום, המפתחות נשמרים בזיכרון עד סגירת הלשונית.
let session = [];
export const savedClasses = () => {
  const list = readJson(KEYS, session);
  return Array.isArray(list) ? list.filter((c) => typeof c?.key === 'string') : [];
};
const writeClasses = (list) => {
  session = list;
  writeStore(KEYS, list.length ? JSON.stringify(list) : null);
};

// id נוסף לרשומה כדי שהמפתח לא יופיע בשורת הכתובת, שמוקרנת לפעמים על הלוח.
export function rememberClass(key, cls) {
  const list = savedClasses();
  const entry = { key, name: cls.name, id: String(cls.id) };
  const at = list.findIndex((c) => c.key === key);
  if (at >= 0) list[at] = { ...list[at], ...entry };
  else list.push(entry);
  writeClasses(list);
}
export const forgetClass = (key) => writeClasses(savedClasses().filter((c) => c.key !== key));

export const localResults = () => parseSaved(readStore(LOCAL));
export function addLocal(added) {
  writeStore(LOCAL, JSON.stringify(mergeResults(localResults(), added)));
}
export const clearLocal = () => writeStore(LOCAL, null);

export const groupPrefs = (ref) => {
  const saved = readJson(GROUPS, {})?.[ref] ?? {};
  return { max: Number.isInteger(saved.max) && saved.max >= 2 && saved.max <= 12 ? saved.max : 4, moves: saved.moves && typeof saved.moves === 'object' ? saved.moves : {} };
};
export function saveGroupPrefs(ref, prefs) {
  const all = readJson(GROUPS, {}) ?? {};
  if (prefs) all[ref] = prefs; else delete all[ref];
  writeStore(GROUPS, JSON.stringify(all));
}

function cloudSource(entry) {
  const { key } = entry;
  return {
    kind: 'cloud', key,
    load: async () => {
      const cls = readClass(await cloud.getClass(key));
      rememberClass(key, cls);
      return cls;
    },
    update: (patch) => cloud.updateClass(key, patch),
    destroy: async () => { await cloud.deleteClass(key); forgetClass(key); saveGroupPrefs(entry.id, null); },
    rename: (id, nickname) => cloud.renameStudent(key, id, nickname),
    remove: (id) => cloud.removeStudent(key, id),
    assign: (data) => cloud.addAssignment(key, data),
    unassign: (id) => cloud.removeAssignment(key, id),
  };
}

let demo = null;
function demoSource() {
  demo ??= demoClass(Date.now());
  const edit = (change) => async () => { change(); };
  return {
    kind: 'demo',
    load: async () => readClass(demo),
    update: (patch) => edit(() => {
      if (patch.name) demo.class.name = patch.name;
      if (typeof patch.open === 'boolean') demo.class.open = patch.open;
    })(),
    destroy: edit(() => { demo = null; saveGroupPrefs('demo', null); }),
    rename: (id, nickname) => edit(() => { demo.students.find((s) => s.id === id).nickname = nickname; })(),
    remove: (id) => edit(() => { demo.students = demo.students.filter((s) => s.id !== id); })(),
    assign: (data) => edit(() => { demo.assignments.unshift({ ...data, id: `demo-${Date.now()}`, createdAt: Date.now(), results: [] }); })(),
    unassign: (id) => edit(() => { demo.assignments = demo.assignments.filter((a) => a.id !== id); })(),
  };
}

function localSource() {
  const of = (r, i) => (r.name ? `n:${r.name}` : `a:${i}`);
  const write = (list) => writeStore(LOCAL, list.length ? JSON.stringify(list) : null);
  return {
    kind: 'local',
    load: async () => ({
      id: 'local', name: T('offline.className'), code: null, open: false, createdAt: null, assignments: [],
      students: studentsFromCodes(localResults(), (n) => T('offline.anonymous', { n })),
    }),
    rename: async (id, nickname) => write(localResults().map((r, i) => (of(r, i) === id ? { ...r, name: nickname } : r))),
    remove: async (id) => write(localResults().filter((r, i) => of(r, i) !== id)),
    destroy: async () => { clearLocal(); saveGroupPrefs('local', null); },
  };
}

export function sourceFor(ref) {
  if (ref === 'demo') return demoSource();
  if (ref === 'local') return localSource();
  const entry = savedClasses().find((c) => c.id === ref);
  return entry ? cloudSource(entry) : null;
}

// פתיחה לפי מפתח: בודקים מול השרת לפני ששומרים, כדי לא לשמור מפתח שגוי.
export async function openKey(key) {
  const cls = readClass(await cloud.getClass(key));
  rememberClass(key, cls);
  return cls;
}

export async function newClass(name) {
  const made = await cloud.createClass(name);
  rememberClass(made.teacherKey, made.class);
  return String(made.class.id);
}
