// מסכים להקרנה על הלוח: הצטרפות, גשר הכיתה, ופתיחת שיעור. בלי שמות של תלמידים.
import { html } from './html.js';
import { T, N, icon, options, pct, num, skillName, bridgeName, bar, isolateName, say, clock, quote } from './ui.js';
import { bridges } from '../core/skills.js';
import { createScene } from '../scene/scene.js';
import { bridgeOf, bridgeShare, busiestBridge } from './model.js';
import { currentOpener, openerSteps } from './overview.js';
import { appAddress, joinQr } from './join.js';

const EVERY = 15000;
const FIRM = 0.8;

const full = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    say(T('board.noFull'), true);
  }
};
const tools = (ctx, back, extra = '') => html`<div class="board-tools">${extra}
  <button class="btn" id="full" data-act="full">${icon('screen')}${T('board.full')}</button><a class="btn" href="${back}">${icon('close')}${T('board.close')}</a></div>`;
const leave = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };

export function joinBoard(ctx) {
  const count = () => N('waiting.joinedText', ctx.cls.students.length);
  return {
    title: T('join.title'), bare: true, every: EVERY, actions: { full }, leave,
    update: () => { const el = document.getElementById('joined'); if (el.textContent !== count()) el.textContent = count(); },
    body: html`<div class="board join-board"><h1 tabindex="-1">${T('board.join', { name: isolateName(ctx.cls.name) })}</h1>
      <div class="join-board-grid"><div><ol class="big-steps"><li>${T('board.step1')} <bdi class="address" dir="ltr">${appAddress()}</bdi></li><li>${T('board.step2')} <strong class="join-code"><bdi dir="ltr">${ctx.cls.code}</bdi></strong></li></ol>
        ${ctx.cls.open ? '' : html`<p class="notice">${T('join.closed')}</p>`}</div>
        <figure class="qr-box">${joinQr(ctx)}<figcaption>${T('board.scan')}</figcaption></figure></div>
      <p class="joined" id="joined" role="status">${count()}</p>${tools(ctx, ctx.to('join'))}</div>`,
  };
}

export function bridgeBoard(ctx) {
  const bridge = bridgeOf(ctx.route.arg) ?? busiestBridge(ctx.cls.students);
  const share = () => bridgeShare(ctx.cls.students, bridge);
  let scene = null;
  let watch = null;

  // כל קרש בנוי מכמה לוחות. מראים את חלק הלוחות ששווה לחלק מהכיתה.
  const lay = (host) => {
    const rows = share();
    host.querySelectorAll('.slot-plank').forEach((slot, i) => {
      const nails = [...slot.querySelectorAll('.nail')];
      const on = rows[i].held ? Math.max(1, Math.round(nails.length * rows[i].share)) : 0;
      nails.forEach((nail, k) => {
        for (const part of [nail, nail.previousElementSibling, nail.previousElementSibling?.previousElementSibling]) part?.toggleAttribute('data-off', k >= on);
      });
    });
  };
  const paint = () => {
    const host = document.getElementById('class-scene');
    const rows = share();
    const next = rows.findIndex((r) => r.share < FIRM);
    scene.setStatus(Object.fromEntries(rows.map((r) => [r.skill, r.held ? 'solid' : 'unknown'])));
    scene.walkTo(next < 0 ? rows.length : next - 1);
    lay(host);
    rows.forEach((r, i) => {
      const li = document.querySelectorAll('#shares li')[i];
      li.innerHTML = html`<span class="share-name">${skillName(r.skill)}</span><strong>${pct(r.share)}</strong>${bar(r.share)}<span class="sr">${T('bridge.of', { held: num(r.held), total: num(r.total) })}</span>`.text;
    });
    document.getElementById('bridge-note').textContent = rows.every((r) => r.total && r.share === 1) ? T('bridge.done') : T('bridge.note', { time: clock(ctx.entry.at) });
  };
  return {
    title: T('bridge.title'), bare: true, every: EVERY,
    actions: { full, bridge: (el) => { location.hash = ctx.to('bridge', el.value); } },
    leave: () => { watch?.disconnect(); scene?.destroy(); },
    update: paint,
    after() {
      const host = document.getElementById('class-scene');
      scene = createScene(host, { world: bridge.world, skills: bridge.skills.map((id) => ({ id, name: skillName(id) })), labels: false, roomy: true });
      // הסצנה נבנית מחדש כשהגודל או ערכת הצבעים משתנים.
      watch = new MutationObserver(() => lay(host));
      watch.observe(host.querySelector('.scene-art'), { childList: true });
      paint();
    },
    body: html`<div class="board bridge-board"><header><h1 tabindex="-1">${T('bridge.heading', { bridge: bridgeName(bridge.id) })}</h1><p id="bridge-note" class="muted"></p></header>
      <div id="class-scene" class="class-scene"></div>
      <ol id="shares" class="shares">${bridge.skills.map(() => html`<li></li>`)}</ol>
      ${tools(ctx, ctx.to('join'), html`<label class="sr" for="board-bridge">${T('map.bridge')}</label><select id="board-bridge" class="field" data-change="bridge">${options(bridges.map((b) => [b.id, bridgeName(b.id)]), bridge.id)}</select>`)}</div>`,
  };
}

export function openerBoard(ctx) {
  const current = currentOpener(ctx);
  if (!current) return { title: T('opener.title'), body: html`<div class="empty"><h1 tabindex="-1">${T('tomorrow.noneTitle')}</h1><p>${T('tomorrow.noneText')}</p><a class="btn plank" href="${ctx.to()}">${T('nav.overview')}</a></div>` };
  const step = Math.min(ctx.ui.boardStep ?? 0, 2);
  const steps = openerSteps(current);
  const go = (n) => { ctx.ui.boardStep = n; ctx.redraw(); document.querySelector('#main h1').focus(); };
  return {
    title: T('opener.title'), bare: true, actions: { full, next: () => go(step + 1), prev: () => go(step - 1) },
    body: html`<div class="board opener-board" data-step="${step}"><p class="board-topic">${quote(skillName(current.stat.skill))}</p><h1 tabindex="-1">${steps[step].title}</h1>
      <div class="board-body">${step === 0 ? html`${steps[0].ask}<details id="board-why"><summary>${T('opener.reveal')}</summary>${steps[0].why}</details>` : steps[step].body}</div>
      ${tools(ctx, ctx.to(), html`<button class="btn" id="prev" data-act="prev" ${step ? '' : 'disabled'}>${icon('back')}${T('board.prev')}</button><button class="btn plank" id="next-step" data-act="next" ${step < 2 ? '' : 'disabled'}>${T('board.next')}${icon('next')}</button>`)}</div>`,
  };
}
