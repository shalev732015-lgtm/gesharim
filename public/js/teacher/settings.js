// הגדרות הכיתה: שם, קוד, הצטרפות, קישור פרטי, פרטיות ומחיקה.
import { html } from './html.js';
import { T, icon, dialog, say, cleanLabel, isolateName } from './ui.js';
import { keyPanel, keyActions } from './start.js';

export function view(ctx) {
  const { cls, src } = ctx;
  const local = src.kind === 'local';
  return {
    title: T('nav.settings'),
    actions: {
      ...(src.kind === 'cloud' ? keyActions(ctx) : {}),
      name: async (f) => {
        const name = cleanLabel(f.elements.name.value);
        document.getElementById('set-name-error').textContent = name ? '' : T('start.nameEmpty');
        if (!name) { f.elements.name.focus(); return; }
        await ctx.change(() => src.update({ name }), T('settings.nameSaved'), f.querySelector('button'));
      },
      toggle: (el) => ctx.change(() => src.update({ open: !cls.open }), T(cls.open ? 'settings.closed' : 'settings.opened'), el),
      code: async (el) => {
        const ok = await dialog({ title: T('settings.newCodeTitle'), body: html`<p>${T('settings.newCodeText')}</p>`, ok: T('settings.newCodeOk') });
        if (ok) await ctx.change(() => src.update({ newCode: true }), T('settings.newCodeDone'), el);
      },
      match: (f) => {
        const same = cleanLabel(f.elements.confirm.value) === (local ? T('settings.deleteWord') : cls.name);
        f.querySelector('button').disabled = !same;
      },
      async destroy(f) {
        const button = f.querySelector('button');
        if (button.disabled) return;
        button.setAttribute('aria-disabled', 'true');
        try {
          await src.destroy();
          ctx.forget(ctx.route.ref);
          location.replace('#/');
          say(T('settings.deleted'));
        } catch (error) {
          await ctx.change(() => { throw error; });
        } finally {
          button.removeAttribute('aria-disabled');
        }
      },
    },
    body: html`<div class="narrow"><header class="page-head"><h1 tabindex="-1">${T('nav.settings')}</h1></header>
      <div class="settings">
      ${local ? '' : html`<section><h2>${T('settings.name')}</h2>
        <form data-act="name" novalidate><label for="set-name">${T('start.nameLabel')}</label><div class="inline-form"><input id="set-name" name="name" class="field" maxlength="60" autocomplete="off" value="${cls.name}" aria-describedby="set-name-error"><button class="btn" id="save-name">${T('common.save')}</button></div><p class="error" id="set-name-error" role="alert"></p></form></section>
      <section><h2>${T('settings.joining')}</h2><p>${T(cls.open ? 'settings.isOpen' : 'settings.isClosed', { code: isolateName(cls.code) })}</p>
        <div class="row"><button class="btn" id="toggle" data-act="toggle">${T(cls.open ? 'settings.close' : 'settings.open')}</button>
          ${src.kind === 'cloud' ? html`<button class="btn" id="new-code" data-act="code">${icon('refresh')}${T('settings.newCode')}</button>` : ''}</div></section>`}
      ${src.kind === 'cloud' ? html`<section><h2>${T('settings.link')}</h2><p>${T('created.only')}</p>${keyPanel(ctx)}</section>` : ''}
      <section><h2>${T('settings.privacy')}</h2><ul class="facts">${(local ? ['privacyLocal1', 'privacyLocal2'] : ['privacy1', 'privacy2', 'privacy3', 'privacy4']).map((k) => html`<li>${T(`settings.${k}`)}</li>`)}</ul><p><a href="/privacy">${T('settings.privacyMore')}</a></p></section>
      <section class="danger-zone"><h2>${T(local ? 'settings.deleteLocal' : 'settings.delete')}</h2><p>${T(local ? 'settings.deleteLocalText' : 'settings.deleteText')}</p>
        <form data-act="destroy" data-input="match" novalidate><label for="confirm">${T('settings.typeName', { name: isolateName(local ? T('settings.deleteWord') : cls.name) })}</label>
          <div class="inline-form"><input id="confirm" name="confirm" class="field" autocomplete="off"><button class="btn danger" disabled>${icon('trash')}${T('settings.deleteOk')}</button></div></form></section>
      </div></div>`,
  };
}
