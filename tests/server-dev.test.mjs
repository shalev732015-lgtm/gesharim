import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { createDevServer } from '../dev-server.mjs';
import { createMemoryStore } from '../server/store-memory.js';

const store = createMemoryStore();
const server = createDevServer({ store });
let base;
before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

// fetch מנרמל נתיבים, ולכן ניסיונות פריצה נשלחים כמו שהם.
const rawGet = (path) => new Promise((resolve, reject) => {
  request({ host: '127.0.0.1', port: server.address().port, path }, (res) => {
    let body = '';
    res.on('data', (chunk) => { body += chunk; }).on('end', () => resolve({ status: res.statusCode, body, headers: res.headers }));
  }).on('error', reject).end();
});

test('דף הבית והכותרות', async () => {
  const response = await fetch(base);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^text\/html/);
  const csp = response.headers.get('content-security-policy');
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /script-src 'self';/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('cross-origin-opener-policy'), 'same-origin');
});

test('כתובות נקיות ומטמון', async () => {
  const redirect = await fetch(`${base}/index.html?a=1`, { redirect: 'manual' });
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.get('location'), '/?a=1');
  const font = await fetch(`${base}/fonts/heebo-hebrew.woff2`, { method: 'HEAD' });
  assert.equal(font.headers.get('content-type'), 'font/woff2');
  assert.match(font.headers.get('cache-control'), /immutable/);
  const script = await fetch(`${base}/js/cloud.js`);
  assert.match(script.headers.get('content-type'), /^text\/javascript/);
  assert.match(script.headers.get('cache-control'), /must-revalidate/);
  assert.equal((await fetch(`${base}/no-such-page`)).status, 404);
});

test('אי אפשר לצאת מ-public', async () => {
  for (const path of [
    '/../package.json', '/..%2fpackage.json', '/%2e%2e/package.json', '/js/../../package.json', '/js/..%2f..%2fpackage.json',
    '//package.json', '/..%5cpackage.json', '/%00', '/.env', '/%2e%2e%2fserver%2fapp.js', '/%E0%A4%A',
  ]) {
    const { status, body } = await rawGet(path);
    assert.ok([400, 404].includes(status), `${path}: ${status}`);
    assert.doesNotMatch(body, /neondatabase|createApp/);
  }
});

test('ה-API עובד דרך השרת, וכתובת שהלקוח המציא נדרסת', async () => {
  const response = await fetch(`${base}/api/classes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: base, 'x-real-ip': '9.9.9.9' },
    body: JSON.stringify({ name: 'ח׳2' }),
  });
  assert.equal(response.status, 201);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const { teacherKey } = await response.json();
  const headers = { authorization: `Bearer ${teacherKey}` };
  assert.equal((await fetch(`${base}/api/class`, { headers })).status, 200);
  assert.equal((await fetch(`${base}/api/class`, { method: 'DELETE', headers: { ...headers, origin: 'http://evil.example' } })).status, 403);
  assert.equal((await fetch(`${base}/api/class`, { method: 'DELETE', headers })).status, 204);
});
