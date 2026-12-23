// כלי HTTP: שגיאות, תשובות, קריאת גוף מוגבלת, בדיקת מקור וכתובת הלקוח.
export const BODY_LIMIT = 64 * 1024;

// code הוא אחד הקודים שבחוזה; reason הוא פירוט רשות.
export class ApiError extends Error {
  constructor(status, code, { reason, retryAfter } = {}) {
    super(code);
    this.name = 'ApiError';
    Object.assign(this, { status, code, reason, retryAfter });
  }
}

export const invalid = (reason, status = 400) => new ApiError(status, 'invalid', { reason });
export const notFound = () => new ApiError(404, 'not_found');

const HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

export const noContent = () => new Response(null, { status: 204, headers: HEADERS });
export const json = (body, status = 200, extra = {}) =>
  Response.json(body, { status, headers: { ...HEADERS, ...extra } });

export function errorResponse(error) {
  const { status, code, reason, retryAfter } = error;
  return json({ error: code, ...(reason && { reason }) }, status, retryAfter ? { 'Retry-After': String(retryAfter) } : {});
}

// דפדפן שולח Sec-Fetch-Site ו-Origin בעצמו, ואתר זר לא יכול לזייף אותם.
// כשאין אף אחד מהם זה לא דפדפן, וההגנה היא המפתח עצמו.
export function assertSameOrigin(request) {
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') throw invalid('origin', 403);
  const origin = request.headers.get('origin');
  if (origin === null) return;
  const host = request.headers.get('host') ?? new URL(request.url).host;
  if (!URL.canParse(origin) || new URL(origin).host !== host) throw invalid('origin', 403);
}

export async function readJson(request) {
  const type = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') throw invalid('content_type', 415);
  if (Number(request.headers.get('content-length')) > BODY_LIMIT) throw invalid('too_large', 413);

  // Content-Length יכול לחסר, לכן סופרים גם בזמן הקריאה.
  const chunks = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > BODY_LIMIT) throw invalid('too_large', 413);
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    throw invalid('json');
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) throw invalid('json');
  return body;
}

// Vercel דורס את הכותרות האלה בעצמו, כך שלקוח לא יכול לזייף אותן.
export function clientIp(request) {
  const raw = request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for') ?? '';
  return networkOf(raw.split(',')[0].trim());
}

// ב-IPv6 לקוח אחד מקבל רשת /64 שלמה, לכן סופרים לפי הרשת ולא לפי הכתובת.
export function networkOf(ip) {
  const v4 = ip.match(/(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (v4) return v4[1];
  if (!ip.includes(':')) return ip || 'unknown';
  const [head, tail] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const zeros = tail === undefined ? [] : Array(Math.max(0, 8 - left.length - right.length)).fill('0');
  return [...left, ...zeros, ...right].slice(0, 4).map((part) => part.replace(/^0+(?=.)/, '')).join(':');
}
