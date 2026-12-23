// הצטרפות תלמידים והמסכים להקרנה.
import { html } from './html.js';
import { T, N, icon, copy, options, bridgeName, isolateName } from './ui.js';
import { raw } from './html.js';
import { bridges } from '../core/skills.js';
import { qrSvg } from '../core/qr.js';
import { busiestBridge } from './model.js';

export const joinUrl = (ctx) => (ctx.src.kind === 'demo' ? `${location.origin}/app` : `${location.origin}/app#/join/${ctx.cls.code}`);
export const joinQr = (ctx) => raw(qrSvg(joinUrl(ctx), T('join.qrLabel')));
export const appAddress = () => `${location.host}/app`;

export function view(ctx) {
  const { cls, src, ui } = ctx;
  const bridge = ui.showBridge ?? busiestBridge(cls.students).id;
  return {
    title: T('nav.join'),
    actions: {
      'copy-link': () => copy(joinUrl(ctx), T('join.linkCopied')),
      'copy-invite': () => copy(T('join.invite', { name: cls.name, code: cls.code, url: joinUrl(ctx) }), T('join.inviteCopied')),
      open: (el) => ctx.change(() => src.update({ open: true }), T('settings.opened'), el),
      bridge: (el) => { ui.showBridge = el.value; ctx.redraw(); },
    },
    body: html`<header class="page-head"><h1 tabindex="-1">${T('join.title')}</h1><p>${T('join.lead')}</p></header>
      ${cls.open ? '' : html`<div class="notice"><p>${T('join.closed')}</p><button class="btn" id="open" data-act="open">${T('settings.open')}</button></div>`}
      <section class="join-now" aria-label="${T('join.title')}">
        <div><p class="join-code"><span class="sr">${T('nav.code')}</span><bdi dir="ltr">${cls.code}</bdi></p>
          <p>${T('join.how', { address: isolateName(appAddress()) })}</p>
          <p class="muted">${N('waiting.joinedText', cls.students.length)}</p>
          ${src.kind === 'demo' ? html`<p class="fine">${T('demo.join')}</p>` : ''}
          <div class="row"><a class="btn plank" href="${ctx.to('show')}">${icon('screen')}${T('join.show')}</a>
            <button class="btn" data-act="copy-link">${icon('copy')}${T('join.copyLink')}</button>
            <button class="btn" data-act="copy-invite">${icon('copy')}${T('join.copyInvite')}</button></div></div>
        <div class="qr-box">${joinQr(ctx)}</div></section>
      <section class="class-bridge-entry"><h2>${T('bridge.title')}</h2><p>${T('bridge.text')}</p>
        <div class="inline-form"><div><label for="show-bridge">${T('map.bridge')}</label><select id="show-bridge" class="field" data-change="bridge">${options(bridges.map((b) => [b.id, bridgeName(b.id)]), bridge)}</select></div>
          <a class="btn" href="${ctx.to('bridge', bridge)}">${icon('screen')}${T('bridge.show')}</a></div></section>`,
  };
}
