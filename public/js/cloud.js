// לקוח ה-API. כל פונקציה מחזירה את גוף התשובה (null ב-204) או זורקת CloudError.
// אין כאן טקסט למשתמש: המסכים מתרגמים את code דרך locales.
const TIMEOUT_MS = 8000;
const CODES = ['not_found', 'closed', 'taken', 'rate', 'unauthorized', 'invalid', 'server'];
const BY_STATUS = { 401: 'unauthorized', 404: 'not_found', 409: 'taken', 429: 'rate' };

// code: offline | not_found | closed | taken | rate | unauthorized | invalid | server
// reason: פירוט רשות, למשל 'full' או 'too_large'
export class CloudError extends Error {
  constructor(code, { status = 0, reason = null } = {}) {
    super(code);
    this.name = 'CloudError';
    this.code = code;
    this.status = status;
    this.reason = reason;
  }
}

const codeFor = (status) => BY_STATUS[status] ?? (status >= 500 ? 'server' : 'invalid');

async function send(method, path, { key, body, keepalive = false }) {
  const headers = {};
  if (key) headers.Authorization = `Bearer ${key}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  // AbortController ולא AbortSignal.timeout, בשביל דפדפנים ישנים. המגבלה כוללת את קריאת הגוף.
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: abort.signal,
      cache: 'no-store',
      credentials: 'omit',
      keepalive,
    });
    if (response.status === 204) return null;
    const data = await response.json().catch((error) => {
      if (abort.signal.aborted) throw error;
      return null; // דף שגיאה שאינו JSON
    });
    if (response.ok && data) return data;
    const code = CODES.includes(data?.error) ? data.error : codeFor(response.ok ? 500 : response.status);
    throw new CloudError(code, { status: response.status, reason: data?.reason ?? null });
  } catch (error) {
    throw error instanceof CloudError ? error : new CloudError('offline');
  } finally {
    clearTimeout(timer);
  }
}

// רק קריאה חוזרת פעם אחת. כתיבה לא, כי ייתכן שהראשונה כבר נקלטה.
async function call(method, path, options = {}) {
  try {
    return await send(method, path, options);
  } catch (error) {
    if (method !== 'GET' || !['offline', 'server'].includes(error.code)) throw error;
    return send(method, path, options);
  }
}

const part = encodeURIComponent;

// ---- מורה ----
export const createClass = (name) => call('POST', '/classes', { body: { name } });
export const getClass = (key) => call('GET', '/class', { key });
export const updateClass = (key, patch) => call('PATCH', '/class', { key, body: patch });
export const deleteClass = (key) => call('DELETE', '/class', { key });
export const renameStudent = (key, id, nickname) => call('PATCH', `/class/students/${part(id)}`, { key, body: { nickname } });
export const removeStudent = (key, id) => call('DELETE', `/class/students/${part(id)}`, { key });
export const addAssignment = (key, assignment) => call('POST', '/class/assignments', { key, body: assignment });
export const removeAssignment = (key, id) => call('DELETE', `/class/assignments/${part(id)}`, { key });

// ---- הצטרפות ----
export const peekClass = (code) => call('GET', `/join/${part(code)}`);
export const joinClass = (code, nickname) => call('POST', '/join', { body: { code, nickname } });

// ---- תלמיד ----
export const getMe = (key) => call('GET', '/me', { key });
// keepalive: לשמירה אחרונה בזמן סגירת הדף
export const saveState = (key, state, { keepalive = false } = {}) => call('PUT', '/me/state', { key, body: state, keepalive });
export const sendResult = (key, { assignmentId, correct, total }) =>
  call('POST', '/me/results', { key, body: { assignmentId, correct, total } });
export const leaveClass = (key) => call('DELETE', '/me', { key });
