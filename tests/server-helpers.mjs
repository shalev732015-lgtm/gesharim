// עזרים לבדיקות השרת.
import { createApp } from '../server/app.js';
import { createMemoryStore } from '../server/store-memory.js';

export const ORIGIN = 'https://gesharim.test';

// שעון שאפשר להזיז, אחסון בזיכרון, וקריאה ל-API כמו מהדפדפן.
export function setup({ wrap = (store) => store } = {}) {
  const clock = { time: Date.parse('2026-12-23T09:00:00Z') };
  const now = () => new Date(clock.time);
  const memory = createMemoryStore({ now });
  const logs = [];
  const handle = createApp({ store: wrap(memory), now, log: (...args) => logs.push(args) });

  async function api(method, path, { key, body, ip = '203.0.113.7', headers = {}, raw } = {}) {
    const response = await handle(new Request(`${ORIGIN}/api${path}`, {
      method,
      headers: {
        'x-real-ip': ip,
        ...(key && { authorization: `Bearer ${key}` }),
        ...((body !== undefined || raw !== undefined) && { 'content-type': 'application/json' }),
        ...headers,
      },
      body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
    }));
    const text = await response.text();
    return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
  }

  async function newClass(name = 'ח׳2') {
    const { body } = await api('POST', '/classes', { body: { name } });
    return { ...body.class, key: body.teacherKey };
  }
  async function newStudent(code, nickname) {
    const { body } = await api('POST', '/join', { body: { code, nickname } });
    return body.studentKey;
  }

  return { api, handle, clock, memory, logs, newClass, newStudent };
}
