// בדיקת קלט. כל פונקציה מחזירה ערך נקי או זורקת invalid. שדות לא מוכרים נזרקים.
import { invalid } from './http.js';

export const SAVE_LIMIT = 30 * 1024;

const ID = /^[A-Za-z][A-Za-z0-9_-]{0,39}$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const STATUS = ['solid', 'fixed', 'missing'];
const KIND = ['concept', 'slip', 'light', 'unsure'];
const MAX_SKILLS = 200;
const MAX_BRIDGES = 100;
const MAX_TEST_SKILLS = 30;

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isId = (value) => typeof value === 'string' && ID.test(value);

export const isUuid = (value) => typeof value === 'string' && UUID.test(value);

// מוריד תווי בקרה, תווי כיווניות ותווים בלתי נראים, מאחד רווחים ומגביל ערימות של סימני ניקוד.
function cleanText(value, min, max, reason) {
  if (typeof value !== 'string' || value.length > 400) throw invalid(reason);
  const text = value
    .normalize('NFC')
    .replace(/\s+/gu, ' ')
    .replace(/[\p{C}\p{Default_Ignorable_Code_Point}]/gu, '')
    .replace(/(\p{M}{3})\p{M}+/gu, '$1')
    .replace(/ +/g, ' ')
    .trim();
  const length = [...text].length;
  if (length < min || length > max || !/[\p{L}\p{N}]/u.test(text)) throw invalid(reason);
  return text;
}

export const className = (value) => cleanText(value, 1, 60, 'name');

// key משמש לבדיקת ייחודיות: "Dana" ו-"dana" הם אותו כינוי.
export function nickname(value) {
  const text = cleanText(value, 2, 20, 'nickname');
  return { nickname: text, nicknameKey: text.normalize('NFKC').toLowerCase() };
}

function dueDate(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value)) throw invalid('due');
  const date = new Date(`${value}T00:00:00Z`);
  // 2026-02-30 "מתגלגל" למרץ, ולכן משווים חזרה.
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw invalid('due');
  return value;
}

export function assignment(body) {
  const { kind } = body;
  if (!['bridge', 'skill', 'test'].includes(kind)) throw invalid('kind');
  if (typeof body.target !== 'string') throw invalid('target');
  const targets = kind === 'test' ? body.target.split(',').map((id) => id.trim()) : [body.target];
  if (targets.length > MAX_TEST_SKILLS || !targets.every(isId)) throw invalid('target');
  return {
    kind,
    target: [...new Set(targets)].join(','),
    title: cleanText(body.title, 1, 80, 'title'),
    due: dueDate(body.due),
  };
}

export function classPatch(body) {
  const patch = {};
  if (body.name !== undefined) patch.name = className(body.name);
  if (body.open !== undefined) {
    if (typeof body.open !== 'boolean') throw invalid('open');
    patch.open = body.open;
  }
  if (body.newCode !== undefined) {
    if (body.newCode !== true) throw invalid('newCode');
    patch.newCode = true;
  }
  if (!Object.keys(patch).length) throw invalid('empty');
  return patch;
}

export function result(body) {
  const { assignmentId, correct, total } = body;
  if (!isUuid(assignmentId)) throw invalid('assignmentId');
  if (!Number.isInteger(total) || total < 1 || total > 500) throw invalid('total');
  if (!Number.isInteger(correct) || correct < 0 || correct > total) throw invalid('correct');
  return { assignmentId, correct, total };
}

const clamp = (value, max) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0;

const section = (value, reason) => {
  if (value === undefined) return {};
  if (!isObject(value)) throw invalid(reason);
  return value;
};

export const emptyStats = () => ({ points: 0, answers: 0, activeDays: 0, bridges: {} });

function cleanSkills(value) {
  return Object.fromEntries(
    Object.entries(section(value, 'skills'))
      .filter(([id, item]) => isId(id) && isObject(item) && STATUS.includes(item.s))
      .slice(0, MAX_SKILLS)
      .map(([id, { s, k, m, d }]) => [
        id,
        { s, k: KIND.includes(k) ? k : null, m: isId(m) ? m : null, d: clamp(d, 99_999) },
      ]),
  );
}

function cleanStats(value) {
  const stats = section(value, 'stats');
  const bridges = Object.entries(section(stats.bridges, 'stats'))
    .filter(([id]) => isId(id))
    .slice(0, MAX_BRIDGES)
    .map(([id, times]) => [id, clamp(times, 99_999)]);
  return {
    points: clamp(stats.points, 9_999_999),
    answers: clamp(stats.answers, 9_999_999),
    activeDays: clamp(stats.activeDays, 99_999),
    bridges: Object.fromEntries(bridges),
  };
}

// save אטום לשרת ונשמר כטקסט, כדי שגם תו NUL בתוכו לא יפיל את Postgres. המורה לא מקבל אותו.
function cleanSave(value) {
  let text;
  try {
    text = JSON.stringify(section(value, 'save'));
  } catch (error) {
    throw error instanceof RangeError ? invalid('save') : error; // קינון עמוק מדי
  }
  if (Buffer.byteLength(text) > SAVE_LIMIT) throw invalid('too_large', 413);
  return text;
}

export function state(body) {
  if (body.v !== 2) throw invalid('version');
  return { skills: cleanSkills(body.skills), stats: cleanStats(body.stats), save: cleanSave(body.save) };
}
