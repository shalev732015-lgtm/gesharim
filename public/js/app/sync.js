// חיבור לכיתה: שמירה מושהית לשרת, וקריאת המשימות. בלי כיתה שום דבר לא נשלח.
import { getMe, saveState, sendResult, joinClass, leaveClass } from '../cloud.js';
import { readStore, writeStore } from '../core/content.js';
import { cloudState, onSave } from './store.js';

const KEY = 'gesharim-student-v1';
const QUEUE_KEY = 'gesharim-results-v1';
const DELAY = 2500;

const read = (key) => { try { return JSON.parse(readStore(key)); } catch { return null; } };

let link = read(KEY);
if (!link?.key) link = null;
let tasks = [];
let timer = 0;
let dirty = false;
let state = 'idle'; // idle | saved | offline

export const student = () => link;
export const assignments = () => tasks;
export const syncState = () => state;

function keep(next) {
  link = next;
  writeStore(KEY, next ? JSON.stringify(next) : null);
}

export async function push({ keepalive = false } = {}) {
  clearTimeout(timer);
  if (!link || !dirty) return;
  dirty = false;
  try {
    await saveState(link.key, cloudState(), { keepalive });
    state = 'saved';
  } catch (error) {
    if (error.code === 'unauthorized') { keep(null); tasks = []; } else { dirty = true; state = 'offline'; }
  }
}

onSave(() => {
  if (!link) return;
  dirty = true;
  clearTimeout(timer);
  timer = setTimeout(push, DELAY);
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') push({ keepalive: true }); });
window.addEventListener('online', () => { push(); flushResults(); });

// מחזיר true אם משהו השתנה במסך.
export async function pull() {
  if (!link) return false;
  try {
    const home = await getMe(link.key);
    keep({ ...link, nickname: home.nickname, className: home.className });
    tasks = home.assignments ?? [];
    state = 'saved';
    flushResults();
    return true;
  } catch (error) {
    if (error.code === 'unauthorized') { keep(null); tasks = []; return true; }
    state = 'offline';
    return false;
  }
}

export async function join(code, nickname) {
  const joined = await joinClass(code, nickname);
  keep({ key: joined.studentKey, nickname: joined.nickname, className: joined.className });
  dirty = true;
  await push();
  await pull();
}

// פתיחה ממכשיר אחר עם הקישור האישי
export async function resume(key) {
  const home = await getMe(key);
  keep({ key, nickname: home.nickname, className: home.className });
  tasks = home.assignments ?? [];
  return home.state?.save ?? null;
}

export async function leave() {
  await leaveClass(link.key);
  keep(null);
  tasks = [];
}

// תוצאה של משימה לא הולכת לאיבוד גם בלי אינטרנט: היא מחכה בתור.
export async function report(result) {
  writeStore(QUEUE_KEY, JSON.stringify([...(read(QUEUE_KEY) ?? []).filter((r) => r.assignmentId !== result.assignmentId), result]));
  tasks = tasks.map((a) => (a.id === result.assignmentId ? { ...a, done: true } : a));
  dirty = true;
  await Promise.all([push(), flushResults()]);
}

async function flushResults() {
  if (!link) return;
  for (const result of read(QUEUE_KEY) ?? []) {
    try {
      await sendResult(link.key, result);
    } catch (error) {
      if (['offline', 'server', 'rate'].includes(error.code)) return;
    }
    const rest = (read(QUEUE_KEY) ?? []).filter((r) => r.assignmentId !== result.assignmentId);
    writeStore(QUEUE_KEY, rest.length ? JSON.stringify(rest) : null);
  }
}
