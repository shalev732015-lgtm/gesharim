// הדפים מכריזים מראש על כל המודולים שלהם, כדי שהדפדפן יוריד אותם יחד ולא אחד אחרי השני.
// עדכון הרשימות: GESHARIM_WRITE=1 node --test tests/preload.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';

const file = (path) => new URL(`../public${path}`, import.meta.url);
const read = (path) => readFileSync(file(path), 'utf8');

function graph(entry, seen = new Set()) {
  if (seen.has(entry)) return seen;
  seen.add(entry);
  for (const [, path] of read(entry).matchAll(/^(?:import|export)[^;]*?from\s+'([^']+)'/gms)) graph(posix.resolve(posix.dirname(entry), path), seen);
  return seen;
}

for (const [page, entry] of [['/app.html', '/js/app/main.js'], ['/teacher.html', '/js/teacher/main.js'], ['/index.html', '/js/landing.js']]) {
  test(`${page} מכריז על כל המודולים שלו`, () => {
    const want = [...graph(entry)].filter((path) => path !== entry).sort();
    if (process.env.GESHARIM_WRITE) {
      const clean = read(page).replace(/ *<link rel="modulepreload"[^>]*>\n/g, '');
      const links = want.map((path) => `  <link rel="modulepreload" href="${path}">\n`).join('');
      writeFileSync(file(page), clean.replace(/( *<script type="module")/, (tag) => links + tag));
    }
    const have = [...read(page).matchAll(/rel="modulepreload" href="([^"]+)"/g)].map((m) => m[1]).sort();
    assert.deepEqual(have, want);
  });
}
