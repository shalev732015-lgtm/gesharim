// לוגיקת אזור המורים: מה חסר בכיתה, למי, ומה עושים מחר. בלי DOM ובלי טקסטים.
import { bridges, skillIds, makeQuestion } from '../core/skills.js';
import { skillMeta, rootsOf } from '../core/graph.js';
import { cleanLabel } from './html.js';

export const DAY = 86400000;
export const STATES = ['missing', 'fixed', 'solid', 'unknown'];
export const KINDS = ['concept', 'slip', 'light', 'unsure'];
const BIG_GAP = 3;
const QUIET_DAYS = 14;

export const toTime = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const time = typeof value === 'number' ? value : new Date(value).getTime();
  return Number.isFinite(time) ? time : null;
};

// תאריך יעד הוא יום בלוח השנה. הוא נגמר בסוף אותו יום, לפי השעון של המורה.
export function dueTime(due) {
  const parts = /^(\d{4})-(\d\d)-(\d\d)$/.exec(due ?? '');
  if (parts) return new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]), 23, 59, 59).getTime();
  return toTime(due);
}

// סדר לימוד אחד לכל המיומנויות: מה שנשען על פחות דברים בא קודם.
const depth = Object.fromEntries(skillIds.map((id) => [id, rootsOf(id).filter((s) => s !== id).length]));
export const studyOrder = [...skillIds].sort((a, b) => depth[a] - depth[b] || skillIds.indexOf(a) - skillIds.indexOf(b));
const place = (skill) => studyOrder.indexOf(skill);
export const byStudy = (a, b) => place(a) - place(b);
export const gradeOf = (skill) => skillMeta[skill]?.grade ?? null;
export const bridgeOf = (id) => bridges.find((b) => b.id === id);

// מה שמגיע מהשרת נכתב במקור בדפדפן של תלמידים, ולכן בודקים כל שדה.
export function readStudent(raw, index = 0) {
  const skills = {};
  for (const id of skillIds) {
    const entry = raw?.skills?.[id];
    if (!entry || !['solid', 'fixed', 'missing'].includes(entry.s)) continue;
    skills[id] = {
      s: entry.s,
      k: KINDS.includes(entry.k) ? entry.k : null,
      m: typeof entry.m === 'string' ? entry.m : null,
      d: Number.isInteger(entry.d) ? entry.d : null,
    };
  }
  const count = (n) => (Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);
  const crossed = raw?.stats?.bridges ?? {};
  return {
    id: String(raw?.id ?? index),
    name: cleanLabel(raw?.nickname),
    joinedAt: toTime(raw?.joinedAt),
    lastSeen: toTime(raw?.lastSeen),
    skills,
    stats: {
      points: count(raw?.stats?.points),
      answers: count(raw?.stats?.answers),
      activeDays: count(raw?.stats?.activeDays),
      bridges: Object.fromEntries(bridges.filter((b) => count(crossed[b.id])).map((b) => [b.id, count(crossed[b.id])])),
    },
  };
}

// במבחן, הפריט האחרון ברשימה הוא מספר השאלות: mult,fracOf,n12
export const testTarget = (skills, count) => [...skills, `n${count}`].join(',');

export function readAssignment(raw) {
  const targets = String(raw.target ?? '').split(',').map((s) => s.trim());
  const count = targets.map((s) => /^n(\d+)$/.exec(s)?.[1]).find(Boolean);
  return {
    questions: raw.kind === 'test' && count ? Number(count) : null,
    id: String(raw.id),
    kind: ['bridge', 'skill', 'test'].includes(raw.kind) ? raw.kind : 'skill',
    targets: raw.kind === 'bridge' ? targets.filter(bridgeOf) : targets.filter((s) => skillIds.includes(s)),
    title: cleanLabel(raw.title),
    due: raw.due ?? null,
    createdAt: toTime(raw.createdAt),
    results: (Array.isArray(raw.results) ? raw.results : []).map((r) => ({
      studentId: String(r.studentId), correct: Number(r.correct) || 0, total: Number(r.total) || 0, at: toTime(r.at),
    })),
  };
}

export function readClass(raw) {
  return {
    id: String(raw.class.id),
    name: cleanLabel(raw.class.name),
    code: raw.class.code ? String(raw.class.code) : null,
    open: raw.class.open !== false,
    createdAt: toTime(raw.class.createdAt),
    students: (raw.students ?? []).map(readStudent),
    assignments: (raw.assignments ?? []).map(readAssignment),
  };
}

export const stateOf = (student, skill) => student.skills[skill]?.s ?? 'unknown';
export const missingOf = (student, skills = studyOrder) => skills.filter((s) => stateOf(student, s) === 'missing').sort(byStudy);
export const hasData = (student) => Object.keys(student.skills).length > 0;

// הפערים שאין מתחתם פער אחר: מהם מתחילים.
export function firstGaps(student) {
  const missing = missingOf(student);
  return missing.filter((s) => !rootsOf(s).some((root) => root !== s && missing.includes(root)));
}

const top = (counts) => Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

export function skillStats(students, skills = studyOrder) {
  return skills.map((skill) => {
    const stat = { skill, checked: 0, held: 0, missing: 0, kinds: {}, mistakes: {}, who: [] };
    for (const student of students) {
      const state = stateOf(student, skill);
      if (state === 'unknown') continue;
      stat.checked++;
      if (state !== 'missing') { stat.held++; continue; }
      stat.missing++;
      stat.who.push(student);
      const { k, m } = student.skills[skill];
      if (k) stat.kinds[k] = (stat.kinds[k] ?? 0) + 1;
      if (m) stat.mistakes[m] = (stat.mistakes[m] ?? 0) + 1;
    }
    return { ...stat, kind: top(stat.kinds), mistake: top(stat.mistakes) };
  });
}

// הכי הרבה תלמידים; בשוויון, הבסיסי יותר.
export const rankGaps = (stats) =>
  stats.filter((s) => s.missing).sort((a, b) => b.missing - a.missing || byStudy(a.skill, b.skill));

// במה לפתוח מחר: הפער הבסיסי של הכי הרבה תלמידים, ולא הנושא שהכי הרבה נכשלים בו.
// בשוויון: זה שיותר מיומנויות חסרות בכיתה נשענות עליו. above: המיומנויות האלה, מהנפוצה.
export function rankStarts(students) {
  const gaps = rankGaps(skillStats(students));
  const base = {};
  for (const student of students) for (const skill of firstGaps(student)) base[skill] = (base[skill] ?? 0) + 1;
  return gaps.filter((stat) => base[stat.skill])
    .map((stat) => ({
      ...stat, base: base[stat.skill],
      above: gaps.filter((g) => g.skill !== stat.skill && rootsOf(g.skill).includes(stat.skill)).map((g) => g.skill),
    }))
    .sort((a, b) => b.base - a.base || b.above.length - a.above.length || byStudy(a.skill, b.skill));
}
// כל הפערים, כשאלה שכדאי להתחיל בהם ראשונים: לבחירות ברירת מחדל.
export const gapOrder = (students) => [...new Set([...rankStarts(students), ...rankGaps(skillStats(students))].map((s) => s.skill))];

// שאלה שהתשובה השגויה בה היא בדיוק הטעות שחזרה בכיתה. לא כל הגרלה מתאימה, ולכן מנסים שוב.
export function wrongExample(skill, mistake = null) {
  let spare = null;
  for (let i = 0; i < 300; i++) {
    const q = makeQuestion(skill, null, 2);
    // על לוח כותבים מספר שלם או עשרוני קצר, לא 3.3333.
    const usable = q.wrongs.filter(([value]) => Number.isFinite(value) && Number.isInteger(value * 10));
    const hit = usable.find(([, key]) => key === mistake);
    if (hit) return { q, shown: hit[0], mistake: hit[1], matched: true };
    if (!spare && usable.length) spare = { q, shown: usable[0][0], mistake: usable[0][1], matched: false };
    if (spare && !mistake) return spare;
  }
  return spare;
}

export function opener(stat) {
  const example = wrongExample(stat.skill, stat.mistake);
  return { skill: stat.skill, example, board: makeQuestion(stat.skill, example?.q ?? null, 2) };
}

// למי לשים לב, ולמה. סדר החומרה: פערים, הבנה, משימה שעבר זמנה, שקט ממושך, עוד לא התחילו.
export function attention(cls, now) {
  const late = cls.assignments.filter((a) => a.due && dueTime(a.due) < now);
  return cls.students
    .map((student) => {
      const gaps = missingOf(student);
      const reasons = [];
      let weight = 0;
      if (gaps.length >= BIG_GAP) { reasons.push({ type: 'gaps', count: gaps.length }); weight += 10 + gaps.length; }
      const concept = gaps.filter((s) => student.skills[s].k === 'concept');
      if (gaps.length < BIG_GAP && concept.length) { reasons.push({ type: 'concept', skill: concept[0] }); weight += 4; }
      const undone = late.filter((a) => !a.results.some((r) => r.studentId === student.id)
        && (!student.joinedAt || student.joinedAt <= dueTime(a.due)));
      if (undone.length) { reasons.push({ type: 'late', count: undone.length }); weight += 3 + undone.length; }
      const quiet = student.lastSeen ? Math.floor((now - student.lastSeen) / DAY) : 0;
      if (hasData(student) && quiet >= QUIET_DAYS) { reasons.push({ type: 'quiet', days: quiet }); weight += 3; }
      if (!hasData(student)) { reasons.push({ type: 'notStarted' }); weight += 2; }
      return { student, reasons, weight };
    })
    .filter((row) => row.reasons.length)
    .sort((a, b) => b.weight - a.weight || a.student.name.localeCompare(b.student.name, 'he'));
}

export const byName = (a, b) => a.name.localeCompare(b.name, 'he', { numeric: true });
const RANK = { missing: 0, fixed: 1, solid: 2, unknown: 3 };

export function sortStudents(students, { by = 'gaps', down = true } = {}, skills = studyOrder) {
  const sorted = [...students].sort((a, b) => {
    if (by === 'name') return byName(a, b);
    if (by === 'seen') return (a.lastSeen ?? 0) - (b.lastSeen ?? 0) || byName(a, b);
    if (by === 'gaps') return missingOf(a, skills).length - missingOf(b, skills).length || byName(b, a);
    return RANK[stateOf(b, by)] - RANK[stateOf(a, by)] || byName(b, a);
  });
  return down ? sorted.reverse() : sorted;
}

// מחלק ל-n קבוצות בגודל כמעט שווה, כדי שלא יישאר תלמיד אחד לבד.
function split(list, max) {
  const n = Math.ceil(list.length / max);
  const groups = Array.from({ length: n }, () => []);
  list.forEach((item, i) => groups[i % n].push(item));
  return groups;
}

export const READY = 'ready';
export const UNTESTED = 'untested';

// קבוצה לכל פער בסיסי משותף. לתלמידים עם כמה פערים בסיסיים בוחרים את זה שמשותף להכי הרבה.
export function autoGroups(students, max = 4, moves = {}) {
  const shared = {};
  for (const s of students) for (const gap of firstGaps(s)) shared[gap] = (shared[gap] ?? 0) + 1;
  const buckets = new Map();
  const put = (key, student) => buckets.set(key, [...(buckets.get(key) ?? []), student]);
  for (const student of [...students].sort(byName)) {
    const gap = firstGaps(student).sort((a, b) => shared[b] - shared[a] || byStudy(a, b))[0];
    put(gap ?? (hasData(student) ? READY : UNTESTED), student);
  }
  // מי שנשארו לבד מצטרפים לקבוצה שעובדת על פער אחר שלהם, אם יש כזאת: עדיף ללמוד יחד.
  for (const gap of studyOrder) {
    const [student, ...more] = buckets.get(gap) ?? [];
    if (!student || more.length) continue;
    const alone = [...buckets].filter(([key, list]) => key !== gap && list.length === 1 && skillIds.includes(key));
    for (const other of missingOf(student)) {
      if (other === gap) continue;
      const partner = buckets.has(other) ? null : alone.find(([, [mate]]) => stateOf(mate, other) === 'missing');
      if (!buckets.has(other) && !partner) continue;
      buckets.delete(gap);
      if (partner) buckets.delete(partner[0]);
      buckets.set(other, [...(buckets.get(other) ?? partner[1]), student].sort(byName));
      break;
    }
  }
  const keys = [...studyOrder.filter((s) => buckets.has(s)), READY, UNTESTED];
  const groups = keys.flatMap((key) => {
    const list = buckets.get(key) ?? [];
    if (key === READY || key === UNTESTED) return [{ key, skill: null, n: 1, of: 1, members: list }];
    const parts = split(list, max);
    return parts.map((members, i) => ({ key: `${key}-${i + 1}`, skill: key, n: i + 1, of: parts.length, members }));
  });
  for (const [id, key] of Object.entries(moves)) {
    const from = groups.find((g) => g.members.some((m) => m.id === id));
    const to = groups.find((g) => g.key === key);
    if (!from || !to || from === to) continue;
    to.members = [...to.members, from.members.find((m) => m.id === id)].sort(byName);
    from.members = from.members.filter((m) => m.id !== id);
  }
  return groups;
}

export const bridgeShare = (students, bridge) =>
  bridge.skills.map((skill) => {
    const held = students.filter((s) => ['solid', 'fixed'].includes(stateOf(s, skill))).length;
    return { skill, held, total: students.length, share: students.length ? held / students.length : 0 };
  });

// הגשר שיש בו הכי הרבה מה לראות: קודם הכי הרבה פערים, אחר כך הכי הרבה תלמידים שנבדקו.
export function busiestBridge(students) {
  const score = (b) => skillStats(students, b.skills).reduce((sum, s) => sum + s.missing * 100 + s.checked, 0);
  return bridges.map((b) => [b, score(b)]).sort((a, b) => b[1] - a[1])[0][0];
}

// תרגילים לדף: בלי חזרות, ומחולקים שווה בין המיומנויות.
export function paperQuestions(skills, count, level) {
  const lists = skills.map((skill, i) => {
    const want = Math.floor(count / skills.length) + (i < count % skills.length ? 1 : 0);
    const seen = new Set();
    const list = [];
    // יש מיומנויות עם מעט אפשרויות, למשל שורשים, ולכן מגבילים את מספר הניסיונות.
    for (let tries = 0; list.length < want && tries < 400; tries++) {
      const q = makeQuestion(skill, null, level);
      if (seen.has(q.key)) continue;
      seen.add(q.key);
      list.push(q);
    }
    return list;
  });
  return lists.flat();
}

// בלי שרת: כל התוצאות מאותו שם מתאחדות לתלמיד אחד. בלי שם, כל הודעה היא תלמיד נפרד.
const MARK = ['missing', 'solid', 'fixed'];
export function studentsFromCodes(results, anonymous) {
  const people = new Map();
  let nameless = 0;
  results.forEach((r, index) => {
    const id = r.name ? `n:${r.name}` : `a:${index}`;
    const student = people.get(id) ?? { id, nickname: r.name || anonymous(++nameless), skills: {}, stats: { bridges: {} } };
    bridgeOf(r.bridge).skills.forEach((skill, i) => { student.skills[skill] = { s: MARK[r.marks[i]], k: null, m: null, d: null }; });
    people.set(id, student);
  });
  return [...people.values()].map(readStudent);
}

export const parseSaved = (text) => {
  try {
    return JSON.parse(text).filter((r) => {
      const bridge = bridgeOf(r?.bridge);
      return bridge && typeof r.name === 'string' && Array.isArray(r.marks)
        && r.marks.length === bridge.skills.length && r.marks.every((m) => m === 0 || m === 1 || m === 2);
    });
  } catch {
    return [];
  }
};

// שלושה שבועות אחרי תיקון בודקים אם הקרש עדיין מחזיק: משימה של ארבע שאלות.
export const HOLD_DAYS = 21;
export const HOLD_QUESTIONS = 4;
export function holdChecks(cls, today) {
  const since = cls.assignments.filter((a) => a.kind === 'test' && a.questions === HOLD_QUESTIONS);
  return studyOrder.flatMap((skill) => {
    const last = Math.max(0, ...since.filter((a) => a.targets.length === 1 && a.targets[0] === skill)
      .map((a) => (a.createdAt ? Math.floor(a.createdAt / DAY) : today)));
    const who = cls.students.filter((s) => {
      const { s: state, d } = s.skills[skill] ?? {};
      return state === 'fixed' && d !== null && d > 0 && today - d >= HOLD_DAYS && last < d + HOLD_DAYS;
    });
    return who.length ? [{ skill, who }] : [];
  }).sort((a, b) => b.who.length - a.who.length);
}
