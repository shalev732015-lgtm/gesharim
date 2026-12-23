// דף הבית של התלמיד: פעולה אחת מומלצת להיום, ומתחתיה כל השאר.
import { bridges } from '../core/skills.js';
import { week } from '../core/activity.js';
import { t, rich, skillName, bridgeName, escapeHtml } from '../core/content.js';
import * as store from './store.js';
import * as sync from './sync.js';
import { icon, on, planksHtml, portrait, show, stageOff, stageOn } from './dom.js';

const dateText = (iso) => new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'long' }).format(new Date(`${iso}T12:00:00`));

export const openTasks = () => sync.assignments().filter((a) => !a.done).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9'));

// סדר העדיפויות: מה שהתחלתם, משימה מהמורה, קרשים לרענון, פער פתוח, ואז גשר חדש.
export function recommend() {
  const { me } = store;
  const task = openTasks()[0];
  const running = bridges.find((b) => me.runs[b.id] && Object.keys(me.runs[b.id].diag.answers).length);
  const due = store.due();
  const gap = Object.entries(me.miss).sort((a, b) => a[1].d - b[1].d)[0];
  if (running) return { kind: 'continue', href: `#/${running.id}`, world: running.world, skills: running.skills, params: { name: bridgeName(running.id) } };
  if (task) return { kind: 'task', href: `#/task/${task.id}`, params: { name: escapeHtml(task.title) } };
  if (due.length) return { kind: due.length === 1 ? 'refreshOne' : 'refresh', href: '#/refresh', params: { count: due.length } };
  if (gap) return { kind: 'gap', href: `#/skill/${gap[0]}`, world: bridges.find((b) => b.id === gap[1].b).world, skills: bridges.find((b) => b.id === gap[1].b).skills, params: { name: skillName(gap[0]) } };
  const next = bridges.find((b) => !me.done[b.id]);
  if (next) return { kind: 'next', href: `#/${next.id}`, world: next.world, skills: next.skills, params: { name: bridgeName(next.id) } };
  return { kind: 'detective', href: '#/detective', params: {} };
}

const bridgeCard = (b) => {
  const crossed = store.me.done[b.id];
  const running = store.me.runs[b.id];
  const on = b.skills.filter((s) => ['solid', 'fixed'].includes(store.statusOf(s))).length;
  const word = running ? t('home.running') : crossed ? t('home.crossed') : on ? t('home.planks', { on, total: b.skills.length }) : t('home.fresh');
  return `<li><a href="#/${b.id}" data-world="${b.world}"><span class="b-sample"><span>${rich(`bridges.${b.id}.sample`)}</span></span><span class="b-name">${bridgeName(b.id)}</span><span class="b-goal">${t(`bridges.${b.id}.goal`)}</span><span class="b-foot">${planksHtml(b.skills, store.statusOf)}<span>${word}</span></span></a></li>`;
};

export function weekHtml() {
  const days = week(store.me, store.today());
  const active = days.filter((d) => d.count).length;
  const names = t('home.days').split(' ');
  return `<div class="week"><ol>${days.map((d, i) => `<li ${d.today ? 'data-today' : ''} ${d.count ? 'data-on' : ''}><span aria-hidden="true">${names[i]}</span><i></i><span class="sr">${t(d.count ? 'home.dayOn' : 'home.dayOff', { day: names[i] })}</span></li>`).join('')}</ol><p>${t(active >= store.me.goal ? 'home.goalMet' : active === 0 ? 'home.goalNone' : active === 1 ? 'home.goalOne' : 'home.goal', { n: active, goal: store.me.goal })}</p></div>`;
}

export function home() {
  const best = bridges[1];
  const cards = `<ul class="bridge-list">${bridges.map(bridgeCard).join('')}</ul>`;
  if (store.isEmpty() && !openTasks().length) {
    stageOn({ world: best.world, skills: best.skills, status: Object.fromEntries(best.skills.map((s, i) => [s, i === 2 ? 'missing' : 'solid'])), at: 1, mood: 'think' });
    show(`<div class="wrap home first"><h1>${t('home.hello')}</h1><p class="lead">${t('home.lead')}</p>${cards}
      <p class="fine">${t('home.privacy')} <a href="#/me">${t('home.haveCode')}</a></p></div>`, { focus: null });
    return;
  }
  const r = recommend();
  if (r.skills) stageOn({ world: r.world, skills: r.skills, status: Object.fromEntries(r.skills.map((s) => [s, store.statusOf(s)])), at: Math.max(-1, r.skills.findIndex((s) => !['solid', 'fixed'].includes(store.statusOf(s))) - 1), mood: 'idle' });
  else stageOff();
  const lv = store.level();
  const tasks = openTasks();
  show(`<div class="wrap home">
    <section class="today"><div class="today-main">${r.skills ? '' : portrait('islands')}<div><h1>${t(`today.${r.kind}.title`, r.params)}</h1><p class="lead">${t(`today.${r.kind}.lead`, r.params)}</p><a class="btn plank big" href="${r.href}">${t(`today.${r.kind}.go`)}</a></div></div>
      <div class="today-side">${weekHtml()}<div class="level"><p><b>${t('home.level', { n: lv.n })}</b> <span>${t('home.points', { points: new Intl.NumberFormat('he-IL').format(store.me.points) })}</span></p><progress max="1" value="${lv.share}" aria-label="${t('home.levelBar', { left: lv.to - store.me.points })}"></progress></div></div></section>
    ${tasks.length ? `<section class="tasks"><h2>${t('home.tasks', { name: escapeHtml(sync.student().className) })}</h2><ul>${tasks.map((a) => `<li><a href="#/task/${a.id}"><b><bdi>${escapeHtml(a.title)}</bdi></b><span>${t(`home.task.${a.kind}`)}${a.due ? `, ${t('home.due', { date: dateText(a.due) })}` : ''}</span>${icon('next')}</a></li>`).join('')}</ul></section>` : ''}
    <section><h2>${t('home.bridges')}</h2>${cards}</section>
    <section class="extra"><a href="#/detective">${icon('search')}<span><b>${t('home.detective')}</b><span>${t('home.detectiveLead')}</span></span></a><a href="#/map">${icon('flag')}<span><b>${t('home.map')}</b><span>${t('home.mapLead')}</span></span></a></section>
  </div>`, { focus: null });
}

// מפת הידע: כל המיומנויות לפי כיתה, ומה נשען על מה.
export async function map(selected = null) {
  stageOff();
  const { skillMeta, rootsOf } = await import('../core/graph.js');
  const { skillIds } = await import('../core/skills.js');
  const grades = ['ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'].map((g) => [g, skillIds.filter((s) => skillMeta[s].grade === g)]).filter(([, list]) => list.length);
  const counts = { solid: 0, missing: 0 };
  skillIds.forEach((s) => { const st = store.statusOf(s); if (st === 'solid' || st === 'fixed') counts.solid += 1; if (st === 'missing') counts.missing += 1; });
  show(`<div class="wrap map-page"><h1>${t('map.title')}</h1><p class="lead">${t('map.lead', { on: counts.solid, total: skillIds.length })}</p>
    <ul class="legend">${['solid', 'fixed', 'missing', 'unknown'].map((s) => `<li data-s="${s}"><i></i>${t(`status.${s}`)}</li>`).join('')}</ul>
    <div class="map-grid"><div class="graph"><svg class="edges" aria-hidden="true"></svg>
      ${grades.map(([g, list]) => `<section class="grade"><h2>${t('map.grade', { grade: g })}</h2><ul>${list.map((s) => `<li><button type="button" data-skill="${s}" data-s="${store.statusOf(s)}">${skillName(s)}<span class="sr">, ${t(`status.${store.statusOf(s)}`)}</span></button></li>`).join('')}</ul></section>`).join('')}</div>
      <aside class="about" aria-live="polite"><p class="muted">${t('map.pick')}</p></aside></div></div>`);
  const graph = document.querySelector('.graph');
  const node = (s) => graph.querySelector(`[data-skill="${s}"]`);
  const relate = () => {
    const s = graph.dataset.picked;
    if (!s) return;
    const roots = rootsOf(s);
    graph.querySelectorAll('path').forEach((p) => { p.dataset.rel = [s, ...roots].includes(p.dataset.to) ? 'root' : p.dataset.from === s ? 'above' : 'none'; });
  };
  const edges = () => {
    const svg = graph.querySelector('.edges');
    if (!svg) return;
    const box = graph.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    svg.innerHTML = skillIds.flatMap((s) => skillMeta[s].needs.map((n) => {
      const [a, b] = [node(n).getBoundingClientRect(), node(s).getBoundingClientRect()];
      const [x1, y1, x2, y2] = [a.x + a.width / 2 - box.x, a.bottom - box.y, b.x + b.width / 2 - box.x, b.top - box.y];
      const bend = Math.max(18, (y2 - y1) / 2);
      return `<path data-from="${n}" data-to="${s}" d="${y2 > y1 ? `M${x1} ${y1}C${x1} ${y1 + bend} ${x2} ${y2 - bend} ${x2} ${y2}` : `M${x1} ${y1}C${x1} ${y1 + 26} ${x2} ${b.bottom - box.y + 26} ${x2} ${b.bottom - box.y}`}"/>`;
    })).join('');
    relate();
  };
  const pick = (s) => {
    const roots = rootsOf(s);
    const above = skillIds.filter((x) => rootsOf(x).includes(s));
    graph.dataset.picked = s;
    graph.querySelectorAll('[data-skill]').forEach((b) => { const id = b.dataset.skill; b.dataset.rel = id === s ? 'self' : roots.includes(id) ? 'root' : above.includes(id) ? 'above' : 'none'; b.setAttribute('aria-pressed', String(id === s)); });
    relate();
    const st = store.statusOf(s);
    const inBridges = bridges.filter((b) => b.skills.includes(s));
    document.querySelector('.about').innerHTML = `<h2>${skillName(s)}</h2><p class="state" data-s="${st}">${t(`status.${st}`)}</p>
      <p>${rich(`skills.${s}.idea`)}</p>
      ${skillMeta[s].needs.length ? `<p><b>${t('map.needs')}</b> ${skillMeta[s].needs.map(skillName).join(', ')}</p>` : `<p>${t('map.base')}</p>`}
      ${above.length ? `<p><b>${t('map.holds')}</b> ${above.map(skillName).join(', ')}</p>` : ''}
      <div class="row"><a class="btn plank" href="#/skill/${s}">${t(st === 'missing' ? 'map.fix' : 'map.train')}</a><a class="btn" href="#/${inBridges[0].id}">${t('map.bridge', { name: bridgeName(inBridges[0].id) })}</a></div>`;
  };
  on('[data-skill]', (e, el) => { pick(el.dataset.skill); if (matchMedia('(max-width: 900px)').matches) document.querySelector('.about').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
  edges();
  new ResizeObserver(edges).observe(graph);
  document.fonts?.ready.then(edges);
  const start = selected ?? Object.keys(store.me.miss)[0] ?? 'percentChange';
  if (start && skillIds.includes(start)) pick(start);
}
