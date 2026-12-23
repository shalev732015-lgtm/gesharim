// גישה לטקסטים שב-locales. common.json נטען תמיד, והשאר לפי הדף.
import { lookup, fill, richText } from './text.js';

let dict = {};

export async function loadContent(...names) {
  const parts = await Promise.all(['common', ...names].map(async (name) => {
    const response = await fetch(`/locales/${name}.json`);
    if (!response.ok) throw new Error(`${name}.json: ${response.status}`);
    return response.json();
  }));
  dict = Object.assign({}, dict, ...parts);
}

const richRaw = (template, params) => richText(template, params, dict.app.fraction);
const variant = (value, q) => (q?.v && value && !Array.isArray(value) && typeof value === 'object' ? value[q.v] : value);

export const has = (path) => path.split('.').reduce((node, key) => node?.[key], dict) !== undefined;
export const t = (path, params) => fill(lookup(dict, path), params);
export const rich = (path, params) => richRaw(lookup(dict, path), params);
// טקסט של מיומנות שיכול להשתנות לפי סוג השאלה (q.v)
export const richFor = (path, q, params = q?.p) => {
  const value = variant(lookup(dict, path), q);
  return Array.isArray(value) ? value.map((line) => richRaw(line, params)) : richRaw(value, params);
};
export const skillName = (id) => t(`skills.${id}.name`);
export const bridgeName = (id) => t(`bridges.${id}.name`);
export const questionHtml = (q) => richFor(`skills.${q.skill}.q`, q);
export const mistakeHtml = (q, key) => richFor(`skills.${q.skill}.wrong.${key}`, q);
export const solveHtml = (q) => `<ol class="steps">${richFor(`skills.${q.skill}.solve`, q).map((s) => `<li>${s}</li>`).join('')}</ol>`;
export const tableHtml = (table) =>
  table
    ? `<table class="xy" dir="ltr">${Object.entries(table)
        .map(([name, row]) => `<tr><th scope="row">${name}</th>${row.map((v) => `<td>${v}</td>`).join('')}</tr>`)
        .join('')}</table>`
    : '';

export const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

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
