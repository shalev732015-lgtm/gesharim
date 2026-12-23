// האזור האישי: נקודות ורמות, פעילות לפי ימים, גשרים שהושלמו, נקודת ההמשך,
// ההמלצה היומית, וההמרה למצב שנשלח לשרת. נתונים בלבד, בלי טקסט.
import { bridges, skillIds } from './skills.js';
import { rootsOf } from './graph.js';
import { summarize } from './diagnosis.js';
import { duePlanks, parseProgress, placedDay } from './progress.js';

export const POINTS = { correct: 10, hinted: 5, plank: 30, bridge: 50 };
export const LEVELS = [0, 100, 250, 500, 900, 1500, 2300, 3300, 4500, 6000];

const bridgeIds = bridges.map((b) => b.id);
const KINDS = ['concept', 'slip', 'light', 'unsure'];
const isCount = (n) => Number.isInteger(n) && n >= 0;
const isMap = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const only = (object, valid) => Object.fromEntries(Object.entries(isMap(object) ? object : {}).filter(([k, v]) => valid(k, v)));

// בדיקה שנעצרה באמצע. diagnosis הוא ה-state של diagnosis.js.
function parseRun(run) {
  if (!isMap(run) || !bridgeIds.includes(run.bridge)) return null;
  const { skills } = bridges.find((b) => b.id === run.bridge);
  const state = run.diagnosis;
  const valid =
    isMap(state) && state.bridge === run.bridge && isCount(state.asked) && isMap(state.answers) && Array.isArray(state.known) &&
    Array.isArray(state.skills) && state.skills.join() === skills.join() &&
    Object.entries(state.answers).every(([s, list]) => skills.includes(s) && Array.isArray(list) && list.every(isMap));
  return valid ? { ...run, fixed: Array.isArray(run.fixed) ? run.fixed.filter((s) => skills.includes(s)) : [] } : null;
}

export function parseActivity(text) {
  let raw = null;
  try {
    raw = JSON.parse(text);
  } catch {
    // נתונים פגומים: מתחילים מחדש.
  }
  if (!isMap(raw)) raw = {};
  const isNote = (k, v) => skillIds.includes(k) && isMap(v) && KINDS.includes(v.k) && (v.m === null || typeof v.m === 'string') && isCount(v.d);
  return {
    points: isCount(raw.points) ? raw.points : 0,
    days: only(raw.days, (k, v) => /^\d+$/.test(k) && isCount(v)),
    done: only(raw.done, (k, v) => bridgeIds.includes(k) && isCount(v)),
    survey: only(raw.survey, (k, v) => bridgeIds.includes(k) && ['ok', 'weak', 'new'].includes(v)),
    gaps: only(raw.gaps, (k, v) => skillIds.includes(k) && bridgeIds.includes(v)),
    notes: only(raw.notes, isNote), // מה ידוע על כל קרש שהיה חסר: סוג הקושי, הטעות, והיום
    run: parseRun(raw.run),
  };
}

export function addAnswer(activity, day, points) {
  activity.points += points;
  activity.days[day] = (activity.days[day] ?? 0) + 1;
}

// שומר את מסקנות האבחון: אילו קרשים חסרים ומה סוג הקושי, ומה כבר לא חסר.
export function saveSummary(activity, diagnosis, day) {
  const { status, difficulty, mistakes } = summarize(diagnosis);
  for (const skill of diagnosis.skills) {
    if (status[skill] === 'missing') {
      activity.gaps[skill] = diagnosis.bridge;
      activity.notes[skill] = { k: difficulty[skill], m: mistakes[skill], d: day };
    } else if (status[skill] === 'solid') {
      delete activity.gaps[skill];
      delete activity.notes[skill];
    }
  }
}

// הקרש תוקן. ההערה נשארת, כדי שהמורה יראה מה היה הקושי.
export function closeGap(activity, skill) {
  delete activity.gaps[skill];
}

export function levelOf(points) {
  const level = LEVELS.filter((from) => points >= from).length;
  const from = LEVELS[level - 1];
  const next = LEVELS[level] ?? null;
  return { level, from, next, ratio: next === null ? 1 : (points - from) / (next - from) };
}

// שבוע שמתחיל ביום ראשון. יום 0 בספירה (1.1.1970) היה יום חמישי.
export function week(activity, day) {
  const today = (day + 4) % 7;
  return Array.from({ length: 7 }, (_, i) => ({ day: day - today + i, count: activity.days[day - today + i] ?? 0, today: i === today }));
}

export function badges(activity, planks, day) {
  const bridgesDone = Object.keys(activity.done).length;
  return {
    first: Object.keys(planks).length > 0,
    fixer: Object.values(planks).some((p) => p.fixed),
    bridge: bridgesDone >= 1,
    explorer: bridgesDone >= 3,
    steady: week(activity, day).filter((d) => d.count).length >= 3,
    points: activity.points >= 500,
  };
}

// ---------- ההמלצה היומית ----------

// פעולה אחת, עם מפתח של סיבה. לפי הסדר: לסיים מה שהתחיל, לתקן את החסר הנמוך ביותר,
// לרענן מה שעומד להישכח, ואז גשר חדש.
export function recommend(planks, { run = null, gaps: broken = {}, done = {}, survey = {} }, day) {
  if (run) return { action: 'continue', bridge: run.bridge, skill: null, reason: 'unfinished' };

  const due = duePlanks(planks, day);
  const refresh = { action: 'refresh', bridge: null, skill: due[0] ?? null, skills: due, reason: 'due' };
  if (due.length >= 4) return refresh;

  const gaps = Object.keys(broken).filter((s) => !planks[s]);
  const gap = gaps
    .filter((s) => !rootsOf(s).some((root) => gaps.includes(root)))
    .sort((a, b) => rootsOf(a).length - rootsOf(b).length || skillIds.indexOf(a) - skillIds.indexOf(b))[0];
  if (gap) return { action: 'fix', bridge: broken[gap], skill: gap, reason: 'gap' };
  if (due.length) return refresh;

  // גשר שעוד לא נחצה: קודם מה שסימנו כקשה, ואז זה שהכי הרבה קרשים שלו כבר במקום.
  const placed = (b) => b.skills.filter((s) => planks[s]).length;
  const open = bridges.filter((b) => !done[b.id]);
  const check = (bridge, reason) => ({ action: 'check', bridge: bridge.id, skill: null, reason });
  const marked = open.find((b) => survey[b.id] === 'weak');
  if (marked) return check(marked, 'marked');
  const [closest] = [...open].sort((a, b) => placed(b) / b.skills.length - placed(a) / a.skills.length);
  if (closest) return check(closest, placed(closest) ? 'almost' : 'start');

  // הכול נחצה: חוזרים לגשר שנחצה הכי מעט, ומתחלפים מיום ליום.
  const least = Math.min(...bridges.map((b) => done[b.id]));
  const quiet = bridges.filter((b) => done[b.id] === least);
  return { action: 'challenge', bridge: quiet[day % quiet.length].id, skill: null, reason: 'allDone' };
}

// ---------- המצב שנשלח לשרת ----------

export function toServerState(planks, activity) {
  const skills = {};
  for (const [id, note] of Object.entries(activity.notes)) if (activity.gaps[id]) skills[id] = { s: 'missing', ...note };
  for (const id of Object.keys(activity.gaps)) skills[id] ??= { s: 'missing', k: null, m: null, d: 0 };
  for (const [id, plank] of Object.entries(planks)) {
    const { k = null, m = null } = (plank.fixed && activity.notes[id]) || {};
    skills[id] = { s: plank.fixed ? 'fixed' : 'solid', k, m, d: placedDay(plank) };
  }
  return {
    v: 2,
    skills,
    stats: {
      points: activity.points,
      answers: Object.values(activity.days).reduce((a, b) => a + b, 0),
      activeDays: Object.keys(activity.days).length,
      bridges: { ...activity.done },
    },
    save: { planks, activity },
  };
}

// מחזיר { planks, activity } להמשך ממכשיר אחר. עובר באותו סינון כמו הנתונים בדפדפן.
export function fromServerState(state, day) {
  const save = isMap(state?.save) ? state.save : {};
  return {
    planks: parseProgress(JSON.stringify(save.planks ?? {}), skillIds, day),
    activity: parseActivity(JSON.stringify(save.activity ?? {})),
  };
}
