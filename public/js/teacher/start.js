// מסך הפתיחה: כיתות שמורות, כיתה חדשה, קישור פרטי, כיתה לדוגמה, ועבודה בלי שרת.
import { html } from './html.js';
import { T, icon, copy, download, say, errorCode, cleanLabel, dialog, isolateName } from './ui.js';
import { savedClasses, forgetClass, newClass, openKey, localResults } from './source.js';
import { link, keyFrom } from './route.js';

export const privateLink = (key) => `${location.origin}/teacher#/key/${encodeURIComponent(key)}`;

export function keyPanel(ctx) {
  return html`<label for="private-link">${T('created.linkLabel')}</label>
    <input id="private-link" class="field code" dir="ltr" readonly value="${privateLink(ctx.src.key)}">
    <div class="row"><button class="btn plank" id="copy-key" data-act="copy-key">${icon('copy')}${T('created.copy')}</button>
      <button class="btn" id="save-key" data-act="save-key">${icon('download')}${T('created.download')}</button></div>`;
}

export const keyActions = (ctx) => ({
  'copy-key': async () => {
    if (await copy(privateLink(ctx.src.key), T('created.copied'))) { ctx.ui.saved = true; ctx.redraw(); }
  },
  'save-key': () => {
    const { name, code } = ctx.cls;
    const text = T('created.file', { name, code: code ?? '', link: privateLink(ctx.src.key) });
    download(`${T('created.fileName', { name })}.txt`, text.replaceAll('\n', '\r\n'), 'text/plain');
    ctx.ui.saved = true;
    say(T('created.downloaded'));
    ctx.redraw();
  },
});

export function created(ctx) {
  const { saved } = ctx.ui;
  return {
    title: T('created.title'),
    actions: keyActions(ctx),
    body: html`<div class="narrow stack-lg">
      <header class="page-head"><h1 tabindex="-1">${T('created.title')}</h1>
        <p>${T('created.lead', { name: isolateName(ctx.cls.name) })}</p></header>
      <section class="panel">${keyPanel(ctx)}
        <ul class="facts"><li>${T('created.only')}</li><li>${T('created.noEmail')}</li><li>${T('created.careful')}</li></ul></section>
      <div class="row"><a class="btn${saved ? ' plank' : ''}" id="next" href="${ctx.to('join')}">${T('created.next')}${icon('next')}</a>
        <p class="fine">${T(saved ? 'created.savedNote' : 'created.notSaved')}</p></div>
    </div>`,
  };
}

export function view(ctx) {
  const saved = savedClasses();
  const local = localResults().length;
  const fail = (id, field, text) => {
    document.getElementById(id).textContent = text;
    const el = document.getElementById(field);
    el.setAttribute('aria-invalid', 'true');
    el.focus();
  };
  const useKey = async (text, button) => {
    const key = keyFrom(text);
    if (!key) { fail('key-error', 'key', T('key.notKey')); return; }
    button?.setAttribute('aria-disabled', 'true');
    try {
      const cls = await openKey(key);
      location.hash = link(cls.id);
    } catch (error) {
      const code = errorCode(error);
      fail('key-error', 'key', code === 'unauthorized' || code === 'not_found' ? T('key.badText') : T(`errors.${code}`));
    } finally {
      button?.removeAttribute('aria-disabled');
    }
  };

  return {
    title: T('start.title'),
    actions: {
      async create(form) {
        const button = form.querySelector('button');
        const name = cleanLabel(form.elements.name.value);
        if (!name) { fail('name-error', 'class-name', T('start.nameEmpty')); return; }
        button.setAttribute('aria-disabled', 'true');
        try {
          location.hash = link(await newClass(name), 'created');
        } catch (error) {
          const code = errorCode(error);
          fail('name-error', 'class-name', T(code === 'invalid' ? 'start.nameInvalid' : `errors.${code}`));
        } finally {
          button.removeAttribute('aria-disabled');
        }
      },
      key: (form) => useKey(form.elements.key.value, form.querySelector('button')),
      async file(input) {
        const file = input.files[0];
        if (!file) return;
        const text = file.size < 100000 ? await file.text() : '';
        input.value = '';
        useKey(text);
      },
      async forget(el) {
        const entry = savedClasses().find((c) => c.key === el.dataset.key);
        const ok = await dialog({
          title: T('start.forgetTitle', { name: isolateName(entry.name) }), body: html`<p>${T('start.forgetText')}</p>`,
          ok: T('start.forgetOk'), danger: true,
        });
        if (!ok) return;
        forgetClass(entry.key);
        if (entry.id) ctx.forget(entry.id);
        ctx.redraw();
        say(T('start.forgotten'));
      },
    },
    body: html`<div class="start">
      <header class="page-head"><h1 tabindex="-1">${T('start.title')}</h1><p>${T('start.lead')}</p></header>
      <div class="start-main">
        ${saved.length ? html`<section aria-labelledby="saved-title"><h2 id="saved-title">${T('start.saved')}</h2>
          <ul class="rows">${saved.map((c) => html`<li>
            <a class="row-link" href="${c.id ? link(c.id) : `#/key/${encodeURIComponent(c.key)}`}"><bdi>${c.name || T('common.noName')}</bdi>${icon('next')}</a>
            <button class="icon-btn" data-act="forget" data-key="${c.key}" aria-label="${T('start.forget', { name: isolateName(c.name) })}" title="${T('start.forgetShort')}">${icon('close')}</button></li>`)}</ul></section>` : ''}
        <section class="panel" aria-labelledby="new-title"><h2 id="new-title">${T('start.newTitle')}</h2>
          <form data-act="create" novalidate>
            <label for="class-name">${T('start.nameLabel')}</label>
            <div class="inline-form"><input id="class-name" name="name" class="field" maxlength="60" autocomplete="off" placeholder="${T('start.namePlaceholder')}" aria-describedby="name-error name-note" data-keep>
              <button class="btn plank">${T('start.create')}</button></div>
            <p class="error" id="name-error" role="alert"></p>
            <p class="fine" id="name-note">${T('start.note')}</p>
          </form></section>
        <section aria-labelledby="key-title"><h2 id="key-title">${T('key.title')}</h2><p class="muted">${T('key.text')}</p>
          <form data-act="key" novalidate>
            <label for="key">${T('key.label')}</label>
            <div class="inline-form"><input id="key" name="key" class="field code" dir="ltr" autocomplete="off" spellcheck="false" aria-describedby="key-error" data-keep>
              <button class="btn">${T('key.open')}</button></div>
            <p class="error" id="key-error" role="alert"></p>
            <label class="btn small file-btn">${icon('key')}${T('key.file')}<input type="file" class="sr" accept=".txt,text/plain" data-change="file"></label>
          </form></section>
      </div>
      <aside class="start-side" aria-label="${T('start.sideLabel')}">
        <section><h2>${T('demo.title')}</h2><p>${T('demo.text')}</p><a class="btn" href="${link('demo')}">${T('demo.open')}</a></section>
        <section><h2>${T('offline.title')}</h2><p>${T('offline.text')}</p>
          <a class="btn" href="${local ? link('local') : link('local', 'add')}">${T(local ? 'offline.openSaved' : 'offline.open')}</a></section>
        <section><h2>${T('sheets.title')}</h2><p>${T('sheets.startText')}</p><a class="btn" href="#/sheets">${T('sheets.openStart')}</a></section>
      </aside></div>`,
  };
}
