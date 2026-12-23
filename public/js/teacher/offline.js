// בלי שרת: מדביקים הודעות מתלמידים, והתוצאות נשמרות רק בדפדפן הזה.
import { html } from './html.js';
import { T, N, icon, copy, options, bridgeName, say } from './ui.js';
import { bridges } from '../core/skills.js';
import { decodeResults } from '../core/share.js';
import { addLocal, localResults } from './source.js';

export function view(ctx) {
  const { ui } = ctx;
  const topic = ui.topic ?? bridges[0].id;
  const count = localResults().length;
  return {
    title: T('offline.title'),
    actions: {
      topic: (el) => { ui.topic = el.value; ctx.redraw(); },
      link: () => copy(T('offline.invite', { bridge: bridgeName(topic), url: `${location.origin}/app#/${topic}` }), T('offline.linkCopied')),
      async paste(f) {
        const added = decodeResults(f.elements.paste.value);
        const error = document.getElementById('paste-error');
        error.textContent = added.length ? '' : T('offline.nothing');
        if (!added.length) { f.elements.paste.focus(); return; }
        f.elements.paste.value = '';
        await ctx.change(async () => addLocal(added), null);
        say(N('offline.added', added.length));
        document.getElementById('to-overview')?.focus();
      },
    },
    body: html`<header class="page-head"><h1 tabindex="-1">${T('offline.title')}</h1><p>${T('offline.lead')}</p></header>
      <ol class="setup-steps">
        <li><h2>${T('offline.step1')}</h2><p>${T('offline.step1Text')}</p>
          <label for="topic">${T('map.bridge')}</label><div class="inline-form"><select id="topic" class="field" data-change="topic">${options(bridges.map((b) => [b.id, bridgeName(b.id)]), topic)}</select><button class="btn" data-act="link">${icon('copy')}${T('offline.copyLink')}</button></div></li>
        <li><h2>${T('offline.step2')}</h2><p>${T('offline.step2Text')}</p>
          <form data-act="paste" novalidate><label for="paste">${T('offline.paste')}</label><textarea id="paste" name="paste" class="field" rows="6" dir="auto" aria-describedby="paste-error" data-keep></textarea>
            <p class="error" id="paste-error" role="alert"></p><button class="btn plank" id="paste-add">${T('offline.add')}</button></form></li>
        <li><h2>${T('offline.step3')}</h2><p>${count ? N('offline.have', count) : T('offline.step3Text')}</p>${count ? html`<a class="btn" id="to-overview" href="${ctx.to()}">${icon('overview')}${T('offline.toOverview')}</a>` : ''}</li></ol>
      <p class="fine">${T('offline.privacy')}</p>`,
  };
}
