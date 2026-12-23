// שרת פיתוח בלי תלויות: public/ עם כתובות נקיות, הכותרות מ-vercel.json, ו-/api דרך אותו קוד של הפרודקשן.
// npm run dev  (PORT לשינוי הפורט, HOST=0.0.0.0 כדי לפתוח מטלפון ברשת הביתית)
import { createServer } from 'node:http';
import { createReadStream, readFileSync } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { createApp } from './server/app.js';
import { createMemoryStore } from './server/store-memory.js';

const PUBLIC = fileURLToPath(new URL('./public', import.meta.url));
const config = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'));
const headerRules = config.headers.map(({ source, headers }) => ({ pattern: new RegExp(`^${source}$`), headers }));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function headersFor(pathname) {
  const result = {};
  for (const { pattern, headers } of headerRules) {
    if (pattern.test(pathname)) for (const { key, value } of headers) result[key] = value;
  }
  return result;
}

async function serveApi(handle, req, res, common) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) headers.set(name, String(value));
  headers.set('x-real-ip', req.socket.remoteAddress ?? ''); // כמו Vercel: ערך שהלקוח שלח נדרס
  const hasBody = !['GET', 'HEAD'].includes(req.method);
  const response = await handle(new Request(new URL(req.url, 'http://localhost'), {
    method: req.method,
    headers,
    ...(hasBody && { body: Readable.toWeb(req), duplex: 'half' }),
  }));
  res.writeHead(response.status, { ...common, ...Object.fromEntries(response.headers) });
  res.end(Buffer.from(await response.arrayBuffer()));
}

// מחזיר נתיב לקובץ אמיתי בתוך public, או null.
async function findFile(pathname) {
  if (pathname.includes('\0') || pathname.split(/[\\/]/).some((part) => part.startsWith('.'))) return null;
  const base = join(PUBLIC, pathname);
  for (const candidate of pathname === '/' ? [join(PUBLIC, 'index.html')] : [base, `${base}.html`]) {
    const file = await realpath(candidate).catch(() => null);
    if (file?.startsWith(PUBLIC + sep) && (await stat(file)).isFile()) return file;
  }
  return null;
}

async function serveStatic(req, res, url, common) {
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405, common).end();
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return res.writeHead(400, common).end();
  }
  const clean = pathname.replace(/\.html$/, '').replace(/\/index$/, '/');
  let status = 200;
  let file = await findFile(pathname);
  if (file && clean !== pathname) return res.writeHead(308, { ...common, Location: encodeURI(clean) + url.search }).end();
  if (!file) {
    status = 404;
    file = await findFile('/404');
    if (!file) return res.writeHead(404, { ...common, 'Content-Type': 'text/plain; charset=utf-8' }).end('404');
  }
  res.writeHead(status, {
    'Cache-Control': 'no-cache', ...common, 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
  });
  if (req.method === 'HEAD') return res.end();
  await pipeline(createReadStream(file), res);
}

export function createDevServer({ store }) {
  const handle = createApp({ store });
  return createServer(async (req, res) => {
    try {
      // "//evil" היה מתפרש כשם שרת, לכן מאחדים לוכסנים בהתחלה.
      const url = new URL(req.url.replace(/^\/+/, '/'), 'http://localhost');
      const common = headersFor(url.pathname);
      if (/^\/api(\/|$)/.test(url.pathname)) await serveApi(handle, req, res, common);
      else await serveStatic(req, res, url, common);
    } catch (error) {
      console.error(error);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL;
  const store = url ? (await import('./server/store-postgres.js')).createPostgresStore(url) : createMemoryStore();
  const port = Number(process.env.PORT) || 4173;
  createDevServer({ store }).listen(port, process.env.HOST ?? '127.0.0.1', () => {
    console.log(`גשרים: http://localhost:${port}  (אחסון: ${url ? 'Postgres' : 'זיכרון, נמחק בסגירה'})`);
  });
}
