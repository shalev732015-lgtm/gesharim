// אזור המורים: ניתוב, טעינת כיתה, ציור מסכים והפעלת כפתורים.
import { loadTexts } from './texts.js';
import { t } from '../core/content.js';
import { html } from './html.js';
import { parseRoute, link, SCREENS } from './route.js';
import { T, icon, say, errorCode, clock, cleanLabel } from './ui.js';
import { sourceFor, openKey } from './source.js';
import * as start from './start.js';
import * as overview from './overview.js';
import * as students from './students.js';
import * as groups from './groups.js';
import * as assignments from './assignments.js';
import * as sheets from './sheets.js';
import * as join from './join.js';
import * as board from './board.js';
import * as report from './report.js';
import * as settings from './settings.js';
import * as offline from './offline.js';

const VIEWS = {
  start: start.view, created: start.created, overview: overview.view, students: students.view, groups: groups.view,
  assignments: assignments.view, sheets: sheets.view, join: join.view, show: board.joinBoard, bridge: board.bridgeBoard,
  opener: board.openerBoard, report: report.view, settings: settings.view, add: offline.view,
};
// לכיתה שהודבקה מהודעות אין קוד הצטרפות ואין משימות, וקישור פרטי יש רק לכיתה בשרת.
const HIDDEN = { local: ['assignments', 'join', 'show', 'created'], demo: ['created', 'add'], cloud: ['add'] };
const FRESH = 20000;

const $ = (id) => document.getElementById(id);
const cache = new Map();
const memory = new Map();
let route = { page: 'start' };
let view = null;
let turn = 0;
let timer = null;

const uiFor = (ref) => {
  const key = ref ?? '-';
  if (!memory.has(key)) memory.set(key, {});
  return memory.get(key);
};

const ctx = {
  get route() { return route; },
  get entry() { return cache.get(route.ref); },
  get cls() { return cache.get(route.ref)?.cls; },
  get src() { return cache.get(route.ref)?.src; },
  get ui() { return uiFor(route.ref); },
  to: (page, arg) => link(route.ref, page, arg),
  redraw: () => draw(true),
  forget: (ref) => { cache.delete(ref); memory.delete(ref); },
  // פעולה מול השרת: הכפתור נעול עד התשובה, ואז הנתונים נטענים מחדש.
  async change(run, done, button) {
    if (button?.getAttribute('aria-disabled') === 'true') return false;
    button?.setAttribute('aria-disabled', 'true');
    button?.setAttribute('aria-busy', 'true');
    const { ref } = route;
    try {
      await run();
      if (ref && cache.has(ref)) await reload();
      if (done) say(done);
      return true;
    } catch (error) {
      const code = errorCode(error);
      say(T(`errors.${code}`), true);
      if (code === 'not_found' && ref) reload();
      return false;
    } finally {
      button?.removeAttribute('aria-disabled');
      button?.removeAttribute('aria-busy');
    }
  },
};

async function refill(entry) {
  try {
    entry.cls = await entry.src.load();
    entry.at = Date.now();
    entry.error = null;
  } catch (error) {
    entry.error = errorCode(error);
  }
}

async function reload() {
  const { ref } = route;
  const entry = cache.get(ref);
  if (!entry) return;
  await refill(entry);
  if (route.ref === ref && cache.get(ref) === entry) draw(true);
}

function frame() {
  const { ref, page } = route;
  const entry = cache.get(ref);
  const bare = Boolean(view?.bare);
  const inClass = Boolean(ref && entry?.cls);
  document.body.dataset.bare = bare;
  $('sample').hidden = entry?.src.kind !== 'demo' || !inClass;
  $('sample').textContent = T('demo.strip');
  $('side').hidden = !inClass || bare;
  $('shell').dataset.side = String(inClass && !bare);
  $('stale').hidden = !(inClass && entry.error);
  if (!inClass) return;
  if (entry.error) {
    $('stale').innerHTML = html`${icon('alert')}<span>${T(entry.error === 'offline' ? 'common.staleOffline' : 'common.staleError', { time: clock(entry.at) })}</span>
      <button class="link" data-act="refresh">${T('common.retry')}</button>`.text;
  }
  if (bare) return;
  const { cls, src } = entry;
  const current = page === 'created' ? 'settings' : page;
  const items = SCREENS.filter((s) => !HIDDEN[src.kind].includes(s));
  const item = (s, name, sign) => html`<li><a href="${link(ref, s)}" id="nav-${s}"${current === s ? html` aria-current="page"` : ''}>${icon(sign)}<span>${name}</span></a></li>`;
  $('side').innerHTML = html`<section class="class-head" aria-label="${T('nav.classLabel')}">
      <p class="class-name"><bdi>${cls.name}</bdi></p>
      ${cls.code ? html`<p class="fine">${T('nav.code')} <bdi class="code-small" dir="ltr">${cls.code}</bdi></p>` : ''}
      ${src.kind === 'cloud' ? html`<p class="fine refreshed">${T('nav.updated', { time: clock(entry.at) })}
        <button class="icon-btn" data-act="refresh" id="refresh" aria-label="${T('nav.refresh')}" title="${T('nav.refresh')}">${icon('refresh')}</button></p>` : ''}
    </section>
    <nav aria-label="${T('nav.label')}"><ul>
      ${src.kind === 'local' ? item('add', T('nav.add'), 'plus') : ''}
      ${items.map((s) => item(s, T(`nav.${s}`), s))}
    </ul></nav>`.text;
}

// בציור חוזר של אותו מסך שומרים על פוקוס, גלילה, אזורים פתוחים ומה שכבר הוקלד.
function draw(same = false) {
  // מסך הקרנה מתעדכן במקום, בלי לבנות את הציור מחדש.
  if (same && view?.update) { frame(); view.update(); return; }
  const main = $('main');
  const active = document.activeElement;
  const focusId = same && active?.id ? active.id : null;
  const collect = (selector, read) => (same ? [...main.querySelectorAll(selector)].map((el) => [el.id, read(el)]) : []);
  const kept = collect('[data-keep]', (el) => (['checkbox', 'radio'].includes(el.type) ? el.checked : el.value));
  const scrolls = collect('[data-scroll]', (el) => [el.scrollLeft, el.scrollTop]);
  const openers = collect('details[id]', (el) => el.open);
  clearInterval(timer);
  view?.leave?.();
  view = VIEWS[route.page](ctx);
  frame();
  main.innerHTML = view.body.text;
  for (const [id, value] of kept) {
    const el = $(id);
    if (!el) continue;
    if (typeof value === 'boolean') el.checked = value; else el.value = value;
  }
  for (const [id, open] of openers) if ($(id)) $(id).open = open;
  for (const [id, [x, y]] of scrolls) $(id)?.scrollTo(x, y);
  document.title = [view.title, cleanLabel(ctx.cls?.name), t('app.name')].filter(Boolean).join(' | ');
  view.after?.(main);
  if (view.every) {
    timer = setInterval(() => {
      if (document.visibilityState === 'visible' && !document.querySelector('dialog[open]')) reload();
    }, view.every);
  }
  if (focusId) $(focusId)?.focus({ preventScroll: true });
}

function enter(first) {
  draw();
  const here = document.querySelector('.side [aria-current]');
  if (here) here.closest('ul').scrollLeft = here.offsetLeft - 60;
  window.scrollTo(0, 0);
  if (!first) (document.querySelector('#main h1') ?? $('main')).focus({ preventScroll: true });
}

function message(title, body, action) {
  view?.leave?.();
  view = { title };
  frame();
  $('main').innerHTML = html`<div class="empty"><h1 tabindex="-1">${title}</h1><p>${body}</p><div class="row">${action}</div></div>`.text;
  document.title = `${title} | ${t('app.name')}`;
  $('main').querySelector('h1').focus({ preventScroll: true });
}

function skeleton() {
  view?.leave?.();
  view = { title: T('common.loading') };
  frame();
  $('main').innerHTML = html`<div class="skeleton" role="status"><span class="sr">${T('common.loading')}</span><i></i><i></i><i></i><i></i></div>`.text;
}

const home = () => html`<a class="btn" href="#/">${T('common.toStart')}</a>`;
const retry = () => html`<button class="btn plank" data-act="again">${icon('refresh')}${T('common.retry')}</button>`;
const isGone = (code) => code === 'unauthorized' || code === 'not_found';

async function openFromKey(mine) {
  skeleton();
  try {
    const cls = await openKey(route.key);
    // replace: המפתח לא נשאר בשורת הכתובת, וגם לא בכפתור "אחורה".
    if (mine === turn) location.replace(link(cls.id));
  } catch (error) {
    if (mine !== turn) return;
    const code = errorCode(error);
    if (isGone(code)) message(T('key.badTitle'), T('key.badText'), home());
    else message(T('common.cantLoad'), T(`errors.${code}`), html`${retry()}${home()}`);
  }
}

async function go(first = false) {
  const mine = ++turn;
  if ($('dialog').open) $('dialog').close();
  clearInterval(timer);
  route = parseRoute(location.hash);
  if (route.page === 'key') { await openFromKey(mine); return; }
  if (route.page === 'missing') { message(T('common.noPage'), T('common.noPageText'), home()); return; }
  if (!route.ref) { enter(first); return; }

  let entry = cache.get(route.ref);
  if (!entry) {
    const src = sourceFor(route.ref);
    if (!src) { message(T('key.unknownTitle'), T('key.unknownText'), home()); return; }
    entry = { src, cls: null, at: 0, error: null };
    cache.set(route.ref, entry);
  }
  if (HIDDEN[entry.src.kind].includes(route.page)) { message(T('common.noPage'), T('common.noPageText'), home()); return; }

  if (entry.cls && entry.src.kind === 'cloud') {
    enter(first);
    if (Date.now() - entry.at < FRESH) return;
    // נתונים ישנים מתעדכנים ברקע, אבל לא מתחת לידיים של מי שמקליד.
    await refill(entry);
    if (mine === turn && !$('main').querySelector('form :focus') && !document.querySelector('dialog[open]')) draw(true);
    return;
  }
  if (!entry.cls) skeleton();
  await refill(entry);
  if (!entry.cls) cache.delete(route.ref);
  if (mine !== turn) return;
  if (entry.cls) { enter(first); return; }
  if (isGone(entry.error)) message(T('key.goneTitle'), T('key.goneText'), home());
  else message(T('common.cantLoad'), T(`errors.${entry.error}`), html`${retry()}${home()}<a class="btn" href="${link('local', 'add')}">${T('common.toOffline')}</a>`);
}

const common = {
  refresh: async (el) => {
    await ctx.change(async () => {}, null, el);
    if (ctx.entry?.error) say(T(`errors.${ctx.entry.error}`), true); else say(T('nav.refreshed'));
  },
  again: () => go(),
  print: () => window.print(),
  // קישור הדילוג: ה-hash שייך לניתוב, ולכן מעבירים פוקוס בלי לשנות אותו.
  skip: (el, event) => { event.preventDefault(); $('main').focus(); },
};

function handle(type, attribute) {
  document.addEventListener(type, (event) => {
    const el = event.target.closest?.(`[${attribute}]`);
    if (!el || (type === 'click' && el.matches('form'))) return;
    const run = view?.actions?.[el.getAttribute(attribute)] ?? common[el.getAttribute(attribute)];
    if (!run) return;
    if (type === 'submit') event.preventDefault();
    if (el.getAttribute('aria-disabled') === 'true') { event.preventDefault(); return; }
    run(el, event);
  });
}

function theme() {
  const button = $('theme');
  button.innerHTML = icon('theme').text;
  button.setAttribute('aria-label', t('app.theme'));
  button.title = t('app.theme');
  button.hidden = false;
  button.addEventListener('click', () => window.look.set('theme', document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
}

// בהדפסה תמיד משתמשים בצבעים הבהירים, גם כשעובדים במצב כהה.
function printing() {
  let before = null;
  const root = document.documentElement;
  window.addEventListener('beforeprint', () => { before = root.dataset.theme; root.dataset.theme = 'light'; });
  window.addEventListener('afterprint', () => { if (before) root.dataset.theme = before; before = null; });
}

async function boot() {
  try {
    await loadTexts();
  } catch {
    $('load-error').hidden = false;
    return;
  }
  handle('click', 'data-act');
  handle('submit', 'data-act');
  handle('change', 'data-change');
  handle('input', 'data-input');
  theme();
  printing();
  window.addEventListener('hashchange', () => go());
  window.addEventListener('online', () => { if (ctx.entry?.error) reload(); });
  await go(true);
}

boot();
