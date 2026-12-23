// האזור האישי: נקודות, פעילות לפי ימים, גשרים שהושלמו, ונקודת ההמשך.
import { bridges, skillIds } from './skills.js';

export const POINTS = { correct: 10, hinted: 5, plank: 30, bridge: 50 };
const bridgeIds = bridges.map((b) => b.id);
const isCount = (n) => Number.isInteger(n) && n >= 0;
const only = (object, valid) => Object.fromEntries(Object.entries(object ?? {}).filter(([k, v]) => valid(k, v)));

export function parseActivity(text) {
  let raw = null;
  try {
    raw = JSON.parse(text);
  } catch {
    // נתונים פגומים: מתחילים מחדש.
  }
  if (!raw || typeof raw !== 'object') raw = {};
  return {
    points: isCount(raw.points) ? raw.points : 0,
    days: only(raw.days, (k, v) => /^\d+$/.test(k) && isCount(v)),
    done: only(raw.done, (k, v) => bridgeIds.includes(k) && isCount(v)),
    survey: only(raw.survey, (k, v) => bridgeIds.includes(k) && ['ok', 'weak', 'new'].includes(v)),
    gaps: only(raw.gaps, (k, v) => skillIds.includes(k) && bridgeIds.includes(v)),
    run: bridgeIds.includes(raw.run?.bridge) && raw.run.answers && Array.isArray(raw.run.fixed) ? raw.run : null,
  };
}

export function addAnswer(activity, day, points) {
  activity.points += points;
  activity.days[day] = (activity.days[day] ?? 0) + 1;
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
