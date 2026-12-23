// כתובות: ‎#/ מסך פתיחה, ‎#/key/KEY קישור פרטי, ‎#/sheet/SKILL דף עבודה, ‎#/c/REF/SCREEN/ARG מסכי כיתה.
export const SCREENS = ['overview', 'students', 'groups', 'assignments', 'sheets', 'join', 'report', 'settings'];
const EXTRA = ['created', 'show', 'bridge', 'opener', 'add'];

const decode = (part) => {
  try { return decodeURIComponent(part); } catch { return part; }
};

export function parseRoute(hash) {
  const [head, ...rest] = String(hash).replace(/^#?\/?/, '').split('/').filter(Boolean).map(decode);
  if (!head || head === 'class') return { page: 'start' };
  if (head === 'key' && rest[0]) return { page: 'key', key: rest[0] };
  if (head === 'sheet' || head === 'sheets') return { page: 'sheets', arg: rest[0] ?? null };
  if (head === 'c' && rest[0]) {
    const page = rest[1] ?? 'overview';
    if (SCREENS.includes(page) || EXTRA.includes(page)) return { ref: rest[0], page, arg: rest[2] ?? null };
  }
  return { page: 'missing' };
}

export const link = (ref, page = 'overview', arg = null) =>
  `#/c/${encodeURIComponent(ref)}${page === 'overview' && !arg ? '' : `/${page}`}${arg ? `/${encodeURIComponent(arg)}` : ''}`;

// מורים מדביקים קישור מלא, קישור חלקי, מפתח בלבד, או את כל תוכן קובץ השחזור.
export function keyFrom(text) {
  const value = String(text).replace(/\p{Cf}/gu, '').trim();
  const inLink = /#\/key\/([^\s/?#]+)/.exec(value);
  if (inLink) return decode(inLink[1]);
  return /^[\w-]{16,200}$/.test(value) ? value : null;
}
