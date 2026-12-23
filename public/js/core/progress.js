// ההתקדמות של התלמיד: אילו קרשים במקום, ומתי כדאי לרענן כל אחד.
export const INTERVALS = [2, 7, 21, 60]; // ימים עד הרענון הבא

export function dayNumber(date = new Date()) {
  return Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
}

export function parseProgress(text, known, day) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    return {};
  }
  // הגרסה הראשונה שמרה רק רשימת שמות.
  if (Array.isArray(raw)) raw = Object.fromEntries(raw.map((id) => [id, { fixed: false, stage: 0, due: day + INTERVALS[0] }]));
  if (!raw || typeof raw !== 'object') return {};
  return Object.fromEntries(
    Object.entries(raw).filter(([id, p]) => known.includes(id) && Number.isInteger(p?.stage) && Number.isInteger(p?.due)),
  );
}

export function placePlank(planks, id, fixed, day) {
  planks[id] = { fixed, stage: 0, due: day + INTERVALS[0] };
}

export function refreshPlank(planks, id, correct, day) {
  if (!planks[id]) return;
  if (!correct) {
    delete planks[id];
    return;
  }
  const stage = Math.min(planks[id].stage + 1, INTERVALS.length - 1);
  planks[id] = { ...planks[id], stage, due: day + INTERVALS[stage] };
}

// היום שבו הקרש אושר לאחרונה.
export const placedDay = ({ stage, due }) => due - INTERVALS[Math.min(stage, INTERVALS.length - 1)];

export const duePlanks = (planks, day) =>
  Object.keys(planks).filter((id) => planks[id].due <= day).sort((a, b) => planks[a].due - planks[b].due);
