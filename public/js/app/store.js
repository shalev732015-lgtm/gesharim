// כל מה שהאתר זוכר על התלמיד, במקום אחד. נשמר בדפדפן, ואם יש כיתה גם נשלח לשרת.
import { bridges, skillIds } from '../core/skills.js';
import { dayNumber, parseProgress, placePlank, refreshPlank, duePlanks, placedDay } from '../core/progress.js';
import { POINTS, addAnswer } from '../core/activity.js';
import { readStore, writeStore } from '../core/content.js';

const KEY = 'gesharim-v2';
const OLD_KEY = 'gesharim-v1'; // הגרסה הראשונה שמרה רק קרשים
const LOG_SIZE = 60;
const KINDS = ['concept', 'slip', 'light', 'unsure'];
const bridgeIds = bridges.map((b) => b.id);

export const today = () => dayNumber();
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const count = (v, max = 9_999_999) => (Number.isInteger(v) && v >= 0 ? Math.min(v, max) : 0);
const pick = (object, valid) => Object.fromEntries(Object.entries(isObject(object) ? object : {}).filter(([k, v]) => valid(k, v)));

// נתונים מהדפדפן או מהשרת עלולים להיות ישנים או פגומים, ולכן בודקים כל שדה.
export function clean(raw) {
  const r = isObject(raw) ? raw : {};
  return {
    v: 2,
    planks: parseProgress(JSON.stringify(r.planks ?? {}), skillIds, today()),
    miss: pick(r.miss, (id, m) => skillIds.includes(id) && isObject(m) && KINDS.includes(m.k) && bridgeIds.includes(m.b)),
    points: count(r.points),
    answers: count(r.answers),
    days: pick(r.days, (d, n) => /^\d{1,6}$/.test(d) && Number.isInteger(n) && n > 0),
    done: pick(r.done, (id, n) => bridgeIds.includes(id) && Number.isInteger(n) && n > 0),
    runs: pick(r.runs, (id, run) => bridgeIds.includes(id) && isObject(run?.diag) && isObject(run.diag.answers) && Array.isArray(run.diag.skills) && Array.isArray(run.fixed)),
    log: (Array.isArray(r.log) ? r.log : []).filter((e) => isObject(e) && Number.isInteger(e.d) && ['fix', 'cross', 'gap', 'lost', 'test'].includes(e.t)).slice(0, LOG_SIZE),
    goal: [2, 3, 4, 5].includes(r.goal) ? r.goal : 3,
    spots: count(r.spots),
    turned: count(r.turned), // כמה שאלות שנכשלו נפתרו אחרי התיקון
  };
}

function load() {
  try {
    const saved = JSON.parse(readStore(KEY));
    if (saved) return clean(saved);
  } catch {
    // נתונים פגומים: מנסים את הגרסה הישנה.
  }
  return { ...clean(null), planks: parseProgress(readStore(OLD_KEY), skillIds, today()) };
}

export let me = load();
const listeners = new Set();
export const onSave = (fn) => listeners.add(fn);

export function save() {
  writeStore(KEY, JSON.stringify(me));
  listeners.forEach((fn) => fn());
}

export function replaceAll(raw) {
  me = clean(raw);
  save();
}

export function reset() {
  writeStore(OLD_KEY, null);
  replaceAll(null);
}

export const isEmpty = () => !me.answers && !Object.keys(me.planks).length;

// ---------- אירועים ----------

const note = (t, id, n) => { me.log = [{ d: today(), t, id, ...(n === undefined ? {} : { n }) }, ...me.log].slice(0, LOG_SIZE); };

export function answered(correct, hints = 0) {
  addAnswer(me, today(), correct ? (hints ? POINTS.hinted : POINTS.correct) : 0);
  me.answers += 1;
  save();
}

export function placed(skill, fixed) {
  const before = me.planks[skill];
  if (!fixed && before) return; // קרש שכבר במקום שומר על מועד הרענון שלו
  placePlank(me.planks, skill, fixed, today());
  me.planks[skill].day = today();
  delete me.miss[skill];
  if (fixed) { me.points += POINTS.plank; note('fix', skill); }
  save();
}

export function missing(skill, kind, mistake, bridge) {
  const known = me.miss[skill];
  delete me.planks[skill];
  me.miss[skill] = { k: kind, m: mistake ?? null, d: today(), b: bridge };
  if (!known) note('gap', skill);
  save();
}

export function forget(skill) {
  delete me.miss[skill];
  save();
}

export function refreshed(skill, correct) {
  const bridge = bridges.find((b) => b.skills.includes(skill)).id;
  refreshPlank(me.planks, skill, correct, today());
  if (correct) me.planks[skill].day = today();
  if (!correct) { me.miss[skill] = { k: 'light', m: null, d: today(), b: bridge }; note('lost', skill); }
  save();
}

export function crossed(bridge) {
  me.done[bridge] = (me.done[bridge] ?? 0) + 1;
  delete me.runs[bridge];
  me.points += POINTS.bridge;
  note('cross', bridge);
  save();
}

export function tested(title, correct, total) {
  note('test', String(title).slice(0, 80), [correct, total]);
  save();
}

export const due = () => duePlanks(me.planks, today());

export const statusOf = (skill) => (me.planks[skill] ? (me.planks[skill].fixed ? 'fixed' : 'solid') : me.miss[skill] ? 'missing' : 'unknown');

// ---------- רמות ----------

// כל רמה דורשת קצת יותר מהקודמת: 100, 250, 450, 700...
const floorOf = (level) => 25 * (level - 1) * (level + 2);
export function level(points = me.points) {
  let n = 1;
  while (points >= floorOf(n + 1)) n += 1;
  return { n, from: floorOf(n), to: floorOf(n + 1), share: (points - floorOf(n)) / (floorOf(n + 1) - floorOf(n)) };
}

// ---------- מה שהמורה והשרת מקבלים ----------

export function cloudState() {
  const skills = {};
  for (const id of skillIds) {
    const p = me.planks[id];
    const m = me.miss[id];
    if (p) skills[id] = { s: p.fixed ? 'fixed' : 'solid', k: null, m: null, d: placedDay(p) };
    else if (m) skills[id] = { s: 'missing', k: m.k, m: m.m, d: m.d };
  }
  // ריצות באמצע כוללות שאלות שלמות. הן נשארות במכשיר, כדי שהשמירה תישאר קטנה.
  return { v: 2, skills, stats: { points: me.points, answers: me.answers, activeDays: Object.keys(me.days).length, bridges: { ...me.done } }, save: { ...me, runs: {} } };
}
