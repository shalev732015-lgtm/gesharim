// בלי אינטרנט: כל קובץ שהאפליקציה טוענת חייב להופיע ברשימה של sw.js, וכל קובץ ברשימה חייב להתקיים.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const root = new URL('../public', import.meta.url).pathname;
const sw = readFileSync(`${root}/sw.js`, 'utf8');
const files = new Function(`${sw.match(/const FILES = \[[\s\S]*?\n\];/)[0]} return FILES;`)();
const onDisk = (path) => root + (path === '/app' ? '/app.html' : path);

test('כל הקבצים ברשימה קיימים', () => {
  assert.deepEqual(files.filter((f) => !existsSync(onDisk(f))), []);
});

test('כל מודול שהאפליקציה מייבאת נשמר לעבודה בלי אינטרנט', () => {
  const seen = new Set();
  const visit = (path) => {
    if (seen.has(path)) return;
    seen.add(path);
    const code = readFileSync(root + path, 'utf8');
    for (const [, from] of code.matchAll(/(?:from|import)\s*\(?\s*'([^']+\.js)'/g)) visit(from.startsWith('/') ? from : resolve(dirname(path), from));
  };
  visit('/js/app/main.js');
  assert.deepEqual([...seen].filter((f) => !files.includes(f)), []);
});

test('כל קובצי הסגנון והסקריפטים של הדף נשמרים', () => {
  const html = readFileSync(`${root}/app.html`, 'utf8');
  const used = [...html.matchAll(/(?:href|src)="(\/(?:css|js)\/[^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(used.filter((f) => !files.includes(f)), []);
});
