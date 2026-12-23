// כלי עזר לכל המסכים: טקסטים, תאריכים, אייקונים, הודעות, העתקה והורדה.
import * as content from '../core/content.js';
import { html, raw, isolate, cleanLabel } from './html.js';
import { drawVisual } from '../core/visuals.js';

export const T = (key, params) => content.t(`teacher.${key}`, params);
export const { skillName, bridgeName } = content;

const plural = new Intl.PluralRules('he-IL');
const numbers = new Intl.NumberFormat('he-IL');
const percents = new Intl.NumberFormat('he-IL', { style: 'percent', maximumFractionDigits: 0 });
export const num = (n) => numbers.format(n);
export const pct = (share) => percents.format(share);

// בעברית יש צורה נפרדת לאחד, לשניים ולרבים.
export function N(key, n, params = {}) {
  const form = { one: 'one', two: 'two' }[plural.select(n)] ?? 'many';
  return T(`${key}.${form}`, { n: num(n), ...params });
}

const dayFormat = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric' });
const longFormat = new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('he-IL', { hour: '2-digit', minute: '2-digit' });
const relative = new Intl.RelativeTimeFormat('he-IL', { numeric: 'auto' });
export const day = (time) => dayFormat.format(time);
export const longDay = (time) => longFormat.format(time);
export const clock = (time) => timeFormat.format(time);
const midnight = (time) => new Date(time).setHours(0, 0, 0, 0);
export function ago(time, now = Date.now()) {
  const days = Math.round((midnight(time) - midnight(now)) / 86400000);
  return Math.abs(days) > 30 ? day(time) : relative.format(days, 'day');
}
export const listText = (items) => new Intl.ListFormat('he-IL', { type: 'conjunction' }).format(items);

export const quote = (text) => T('common.quoted', { text });
export const nameHtml = (student) => html`<bdi>${student.name || T('common.noName')}</bdi>`;
export const nameText = (student) => isolate(student.name || T('common.noName'));
export { cleanLabel, isolate as isolateName };

// טקסטים מתמטיים מגיעים מ-skills.json בלבד, ולכן אפשר לסמן אותם כבטוחים.
export const idea = (skill) => raw(content.rich(`skills.${skill}.idea`));
export const questionOf = (q) => html`${raw(content.questionHtml(q))}${raw(content.tableHtml(q.table))}`;
export const mistakeOf = (q, key) => raw(content.mistakeHtml(q, key));
export const solveOf = (q) => raw(content.solveHtml(q));
export const visualOf = (q) => (q?.visual ? raw(drawVisual(q.visual)) : '');
export const answerOf = (value) => {
  const shown = Number.isInteger(value) ? value : Math.round(value * 1000) / 1000;
  return html`<bdi class="math" dir="ltr">${String(shown).replace('-', '−')}</bdi>`;
};

const PATHS = {
  overview: '<path d="M4 19V5M4 19h16M8 15v-4M12 15V8M16 15v-2"/>',
  students: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.5 2.5-6 6-6s6 2.5 6 6M16 5a3.2 3.2 0 0 1 0 6M18 14.5c2 .8 3 2.800 3 5.500"/>',
  groups: '<rect x="3" y="4" width="7.500" height="7" rx="1.500"/><rect x="13.500" y="4" width="7.500" height="7" rx="1.500"/><rect x="8.250" y="14" width="7.500" height="6" rx="1.500"/>',
  assignments: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M9 2.500v3M15 2.500v3M8 13l2.500 2.500L16 10"/>',
  sheets: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',
  join: '<rect x="3" y="4" width="18" height="12" rx="1.500"/><path d="M12 16v4M8 21h8"/>',
  report: '<path d="M5 3h14v18H5zM9 8h6M9 12h6M9 16h3"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.500A1.500 1.500 0 0 0 14.500 4h-9A1.500 1.500 0 0 0 4 5.500v9A1.500 1.500 0 0 0 5.500 16H8"/>',
  download: '<path d="M12 4v11M7.500 11l4.500 4.500L16.500 11M4 20h16"/>',
  print: '<path d="M7 9V3h10v6M7 17H4v-8h16v8h-3M7 14h10v7H7z"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.500-3.500L4 9M4 4v5h5M4 13a8 8 0 0 0 14.500 3.500L20 15M20 20v-5h-5"/>',
  screen: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  next: '<path class="flip" d="M9 5l7 7-7 7"/>',
  back: '<path class="flip" d="M15 5l-7 7 7 7"/>',
  up: '<path d="M12 19V6M6.500 11L12 5.500 17.500 11"/>',
  down: '<path d="M12 5v13M6.500 13l5.500 5.500 5.500-5.500"/>',
  alert: '<path d="M12 4L2.500 20h19zM12 10v4.500M12 17.500v.1"/>',
  theme: '<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500v17M12 7l5 -.5M12 12h8.500M12 17l5 .5"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8.500-8.500M16 7l3 3"/>',
};
export const icon = (name) => raw(`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${PATHS[name]}</svg>`);

// קרש קטן לכל מצב. הצורה לבדה מספיקה: מלא, מלא עם טלאי, מסגרת מקווקוות, נקודה.
const MARKS = {
  solid: '<rect x="1" y="3" width="26" height="10" rx="2" class="m-plank"/><path d="M2 11.500h24" class="m-edge"/>',
  fixed: '<rect x="1" y="3" width="26" height="10" rx="2" class="m-plank"/><path d="M2 11.500h24" class="m-edge"/><path d="M10 7.500l3 3 5.500-6.500" class="m-patch"/>',
  missing: '<rect x="1.500" y="3.500" width="25" height="9" rx="2" class="m-gap"/>',
  unknown: '<circle cx="14" cy="8" r="2" class="m-dot"/>',
};
export const mark = (state) => raw(`<svg class="mk" viewBox="0 0 28 16" aria-hidden="true" focusable="false">${MARKS[state]}</svg>`);

export const legend = () => html`<ul class="legend" aria-label="${T('common.legend')}">${['missing', 'fixed', 'solid', 'unknown']
  .map((s) => html`<li>${mark(s)} ${T(`state.${s}`)}</li>`)}</ul>`;

// עמודה אחת בגרף: מתחילה מצד ימין, כמו הקריאה. רוחב באחוזים כמאפיין SVG, בלי style.
export const bar = (share) => {
  const w = Math.max(0, Math.min(1, share)) * 100;
  return raw(`<svg class="bar-svg" aria-hidden="true" focusable="false"><rect class="b-track" x="0" y="0" width="100%" height="100%"/>${w ? `<rect class="b-fill" x="${100 - w}%" y="0" width="${w + 10}%" height="100%" rx="4"/>` : ''}</svg>`);
};

export const options = (list, selected) =>
  list.map(([value, label]) => html`<option value="${value}"${raw(String(value) === String(selected) ? ' selected' : '')}>${label}</option>`);

export const empty = (title, text, action = '') => html`<div class="empty"><h2>${title}</h2><p>${text}</p>${action}</div>`;

let toastTimer;
export function say(text, isError = false) {
  const box = document.getElementById(isError ? 'alert' : 'toast');
  const other = document.getElementById(isError ? 'toast' : 'alert');
  other.textContent = '';
  // ריקון לפני מילוי, כדי שקורא מסך יקריא גם הודעה שחוזרת על עצמה.
  box.textContent = '';
  requestAnimationFrame(() => { box.textContent = text; });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.textContent = ''; }, isError ? 9000 : 4500);
}

const KNOWN = ['offline', 'not_found', 'closed', 'taken', 'rate', 'unauthorized', 'invalid', 'server'];
export const errorCode = (error) => (KNOWN.includes(error?.code) ? error.code : 'server');

export async function copy(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    say(done);
    return true;
  } catch {
    await dialog({ title: T('common.copyBlocked'), body: html`<label for="manual-copy">${T('common.copyManual')}</label><textarea id="manual-copy" class="field" rows="6" readonly dir="auto">${text}</textarea>`, ok: T('common.close'), cancel: null, focus: '#manual-copy' });
    return false;
  }
}

export function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name.replace(/[\\/:*?"<>|\p{C}]/gu, ' ').trim() });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// חלון אישור. משתמש ב-dialog של הדפדפן: מלכודת פוקוס, Escape וחזרת פוקוס מגיעים איתו.
export function dialog({ title, body, ok, cancel = T('common.cancel'), danger = false, focus }) {
  const box = document.getElementById('dialog');
  box.innerHTML = html`<form method="dialog"><h2 id="dialog-title">${title}</h2><div class="stack">${body}</div>
    <div class="row dialog-actions"><button class="btn ${danger ? 'danger' : 'plank'}" value="ok">${ok}</button>
    ${cancel ? html`<button class="btn" value="cancel">${cancel}</button>` : ''}</div></form>`.text;
  return new Promise((resolve) => {
    box.returnValue = '';
    box.addEventListener('close', () => resolve(box.returnValue === 'ok'), { once: true });
    box.showModal();
    const target = focus ? box.querySelector(focus) : box.querySelector(danger ? '[value="cancel"]' : '[value="ok"]');
    target?.focus();
    target?.select?.();
  });
}
