// גישה לטקסטים מ-locales/he.json, משותפת למסכי התלמיד והמורה.
import { lookup, fill, richText } from './text.js';

let dict;

export async function loadContent() {
  const response = await fetch('locales/he.json');
  if (!response.ok) throw new Error(`he.json: ${response.status}`);
  dict = await response.json();
}

const richRaw = (template, params) => richText(template, params, dict.app.fraction);
const variant = (value, q) => (q.v && !Array.isArray(value) && typeof value === 'object' ? value[q.v] : value);

export const t = (path, params) => fill(lookup(dict, path), params);
export const rich = (path, params) => richRaw(lookup(dict, path), params);
export const skillName = (id) => t(`skills.${id}.name`);
export const bridgeName = (id) => t(`bridges.${id}.name`);
export const questionHtml = (q) => richRaw(variant(dict.skills[q.skill].q, q), q.p);
export const mistakeHtml = (q, key) => richRaw(dict.skills[q.skill].wrong[key], q.p);
export const solveHtml = (q) =>
  `<ol class="steps">${variant(dict.skills[q.skill].solve, q).map((s) => `<li>${richRaw(s, q.p)}</li>`).join('')}</ol>`;
export const tableHtml = (table) =>
  table
    ? `<table class="xy" dir="ltr">${Object.entries(table)
        .map(([name, row]) => `<tr><th scope="row">${name}</th>${row.map((v) => `<td>${v}</td>`).join('')}</tr>`)
        .join('')}</table>`
    : '';

export const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

// מעתיק טקסט, ואם הדפדפן חוסם מציג אותו לבחירה ידנית.
export async function copyText(text, stateEl, okText, failText) {
  try {
    await navigator.clipboard.writeText(text);
    stateEl.textContent = okText;
  } catch {
    stateEl.textContent = `${failText}\n${text}`;
  }
}

export function readStore(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStore(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // מצב פרטי או אחסון חסום: ממשיכים בלי שמירה.
  }
}
