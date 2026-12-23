import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../public/', import.meta.url);
const dir = new URL('js/teacher/', root);
const text = JSON.parse(readFileSync(new URL('locales/teacher.json', root), 'utf8')).teacher;
const files = readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => [f, readFileSync(new URL(f, dir), 'utf8')]);
const at = (path) => path.split('.').reduce((node, key) => node?.[key], text);
const leaves = (node, path = '') => (typeof node === 'string' ? [[path, node]] : Object.entries(node).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k)));
const code = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');

test('כל מפתח שהקוד מבקש קיים ב-teacher.json', () => {
  for (const [file, source] of files) {
    for (const [, fn, key] of source.matchAll(/\b([TN])\(\s*'([\w.]+)'/g)) {
      const value = at(key);
      if (fn === 'T') assert.equal(typeof value, 'string', `${file}: ${key}`);
      else assert.deepEqual(Object.keys(value ?? {}).sort(), ['many', 'one', 'two'], `${file}: ${key}`);
    }
    for (const [, prefix] of source.matchAll(/\bT\(\s*`([\w.]+)\.\$/g)) assert.equal(typeof at(prefix), 'object', `${file}: ${prefix}`);
  }
});

test('אין טקסט שלא בשימוש', () => {
  const all = files.map(([, s]) => s).join('\n');
  const unused = leaves(text).map(([path]) => path).filter((path) => {
    const parts = path.split('.');
    const base = ['one', 'two', 'many'].includes(parts.at(-1)) ? parts.slice(0, -1).join('.') : path;
    if (all.includes(`'${base}'`)) return false;
    // מפתחות שנבנים בקוד: בודקים לפי ההתחלה המשותפת
    const dynamic = ['errors.', 'state.', 'kind.', 'nav.', 'opener.first', 'opener.second', 'opener.third', 'tasks.kind_', 'tasks.help_', 'sheets.mode_', 'sheets.level', 'settings.privacy'];
    return !dynamic.some((d) => base.startsWith(d));
  });
  assert.deepEqual(unused, []);
});

test('אין עברית בקוד, חוץ מהערות', () => {
  for (const [file, source] of files) assert.doesNotMatch(code(source), /[א-ת]/, file);
});

test('הניסוח: בלי קו מפריד ארוך, בלי לוכסן מגדרי ובלי אימוג׳י', () => {
  for (const [path, value] of leaves(text)) {
    assert.doesNotMatch(value, /[\u2013\u2014]|\p{Extended_Pictographic}/u, path);
    assert.doesNotMatch(value, /[א-ת]\/[א-ת]/, path);
  }
});

test('העיצוב: בלי צבעים קבועים ובלי ימין ושמאל פיזיים', () => {
  const css = readFileSync(new URL('css/teacher.css', root), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const screen = css.split('@page')[0];
  // הברקוד חייב להישאר כהה על לבן, והצל מאחורי חלון האישור כהה תמיד
  const allowed = /\.qr-box \{[^}]*\}|dialog::backdrop \{[^}]*\}/g;
  assert.doesNotMatch(screen.replace(allowed, ''), /#[0-9a-f]{3,8}\b(?!.*\{)/i);
  assert.doesNotMatch(css, /(margin|padding|border)-(left|right|top|bottom)|[;{\s](left|right|top|bottom):/);
});
