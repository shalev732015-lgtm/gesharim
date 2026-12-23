// הנתב: מקבל Request ומחזיר Response. לא יודע אם הוא רץ ב-Vercel, בשרת הפיתוח או בבדיקה.
import * as run from './handlers.js';
import { ApiError, assertSameOrigin, clientIp, errorResponse, invalid, notFound, readJson } from './http.js';
import { bearerHash } from './keys.js';
import { createLimiter } from './limits.js';
import { isUuid } from './validate.js';

// פעולה, נתיב, הרשאה, טיפול. :id הוא תמיד UUID, וכל שאילתה מוגבלת לכיתה של המפתח.
const routes = [
  ['GET', '/health', null, run.health],
  ['POST', '/classes', null, run.createClass],
  ['GET', '/class', 'teacher', run.getClass],
  ['PATCH', '/class', 'teacher', run.updateClass],
  ['DELETE', '/class', 'teacher', run.deleteClass],
  ['PATCH', '/class/students/:id', 'teacher', run.renameStudent],
  ['DELETE', '/class/students/:id', 'teacher', run.removeStudent],
  ['POST', '/class/assignments', 'teacher', run.addAssignment],
  ['DELETE', '/class/assignments/:id', 'teacher', run.removeAssignment],
  ['GET', '/join/:code', null, run.peekClass],
  ['POST', '/join', null, run.joinClass],
  ['GET', '/me', 'student', run.getMe],
  ['PUT', '/me/state', 'student', run.saveState],
  ['POST', '/me/results', 'student', run.sendResult],
  ['DELETE', '/me', 'student', run.leaveClass],
].map(([method, path, role, handler]) => ({
  method, path, role, handler, pattern: new RegExp(`^/api${path.replace(/:(\w+)/g, '(?<$1>[^/]+)')}/?$`),
}));

// לפי התיעוד הפונקציה רואה ב-request.url את הנתיב המקורי, גם אחרי rewrite.
// הפרמטר path מ-vercel.json הוא גיבוי למקרה שמגיע נתיב היעד.
export function apiPath(url) {
  const { pathname, searchParams } = new URL(url);
  return /^\/api(\/index(\.js)?)?\/?$/.test(pathname) ? `/api/${searchParams.get('path') ?? ''}` : pathname;
}

function findRoute(method, path) {
  const matches = routes.filter((route) => route.pattern.test(path));
  if (!matches.length) throw notFound();
  const route = matches.find((item) => item.method === method);
  if (!route) throw invalid('method', 405);
  return { route, params: path.match(route.pattern).groups ?? {} };
}

export function createApp({ store, now = () => new Date(), log = console.error }) {
  // רושמים רק סוג שגיאה וקוד. ההודעה של Postgres עלולה להכיל כינוי.
  const report = (where) => (error) => log('[api]', where, error?.name, error?.code ?? '');
  const limiter = createLimiter({ store, now, onError: report('cleanup') });

  async function dispatch(request, seen) {
    const { route, params } = findRoute(request.method, apiPath(request.url));
    seen.route = `${route.method} ${route.path}`;
    const context = { store, limiter, params, ip: clientIp(request) };

    const writes = route.method !== 'GET';
    if (writes) assertSameOrigin(request);
    if (route.role) {
      const hash = bearerHash(request, route.role);
      const actor = hash && await (route.role === 'teacher' ? store.classByTeacher(hash) : store.studentByKey(hash));
      if (!actor) throw new ApiError(401, 'unauthorized');
      context[route.role] = actor;
      if (writes) await limiter.write(context.ip, actor.id);
    }
    if (params.id && !isUuid(params.id)) throw notFound();
    if (writes && route.method !== 'DELETE') context.body = await readJson(request);
    return route.handler(context);
  }

  return async function handle(request) {
    const seen = { route: 'unknown' };
    try {
      return await dispatch(request, seen);
    } catch (error) {
      if (error instanceof ApiError) return errorResponse(error);
      report(seen.route)(error);
      return errorResponse(new ApiError(500, 'server'));
    }
  };
}
