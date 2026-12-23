// האזור האישי: הישגים, יעד, יומן, כיתה והגדרות.
import { badges } from '../core/activity.js';
import { bridges, skillIds } from '../core/skills.js';
import { t, skillName, bridgeName, escapeHtml, copyText } from '../core/content.js';
import * as store from './store.js';
import * as sync from './sync.js';
import { $, on, planksHtml, portrait, show, stageOff, still } from './dom.js';
import { weekHtml } from './home.js';

const number = (n) => new Intl.NumberFormat('he-IL').format(n);
const dateOf = (day) => new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'numeric', timeZone: 'UTC' }).format(new Date(day * 86400000));

// מדליות מצוירות כקרשים: כל אחת חושפת סימן אחר
const marks = {
  first: '<path d="M14 30h36v10H14z"/>', fixer: '<path d="m20 34 9 9 17-19"/>', bridge: '<path d="M10 42Q32 14 54 42M18 34v8M32 27v15M46 34v8"/>', explorer: '<path d="m32 14 5 13 13 5-13 5-5 13-5-13-13-5 13-5z"/>',
  steady: '<path d="M14 42V32M26 42V26M38 42V20M50 42V14"/>', points: '<path d="M13 44h38M17 34h30M22 24h20"/>', turned: '<path d="M18 26a15 15 0 0 1 27-4M45 13v10H35M46 38a15 15 0 0 1-27 4M19 51V41h10"/>', detective: '<circle cx="28" cy="28" r="12"/><path d="m37 37 13 13"/>',
};
const medal = (id, has) => `<li ${has ? 'data-on' : ''}><svg viewBox="0 0 64 64" aria-hidden="true"><rect x="3" y="3" width="58" height="58" rx="14"/>${marks[id]}</svg><b>${t(`badges.${id}.name`)}</b><span>${t(`badges.${id}.how`)}</span><span class="sr">${t(has ? 'me.got' : 'me.notYet')}</span></li>`;

const logLine = (e) => {
  const what = e.t === 'cross' ? t('log.cross', { name: bridgeName(e.id) }) : e.t === 'test' ? t('log.test', { name: `<bdi>${escapeHtml(e.id)}</bdi>`, correct: e.n[0], total: e.n[1] }) : t(`log.${e.t}`, { name: skillName(e.id) });
  return `<li><time>${dateOf(e.d)}</time><span>${what}</span></li>`;
};
const validLog = (e) => (e.t === 'cross' ? bridges.some((b) => b.id === e.id) : e.t === 'test' ? Array.isArray(e.n) : skillIds.includes(e.id));

export function mePage() {
  stageOff();
  const { me } = store;
  const got = { ...badges(me, me.planks, store.today()), turned: me.turned >= 1, detective: me.spots >= 5 };
  const lv = store.level();
  const linked = sync.student();
  const strong = skillIds.filter((s) => ['solid', 'fixed'].includes(store.statusOf(s)));
  const weak = Object.keys(me.miss);
  const look = window.look.get();
  const option = (name, value, current) => `<label class="opt"><input type="radio" name="${name}" value="${value}" ${value === current ? 'checked' : ''}><span>${t(`settings.${name}.${value}`)}</span></label>`;
  show(`<div class="wrap me">
    <header class="me-top">${portrait('islands')}<div><h1>${linked ? `<bdi>${escapeHtml(linked.nickname)}</bdi>` : t('me.title')}</h1><p class="lead">${t('me.level', { n: lv.n, points: number(me.points) })}</p><progress max="1" value="${lv.share}" aria-label="${t('home.levelBar', { left: number(lv.to - me.points) })}"></progress><p class="fine">${t('me.toNext', { left: number(lv.to - me.points) })}</p></div></header>

    <section><h2>${t('me.goalTitle')}</h2>${weekHtml()}<fieldset class="opts"><legend>${t('me.goalAsk')}</legend>${[2, 3, 4, 5].map((n) => `<label class="opt"><input type="radio" name="goal" value="${n}" ${n === me.goal ? 'checked' : ''}><span>${t('me.goalDays', { n })}</span></label>`).join('')}</fieldset></section>

    <section class="split-2"><div><h2>${t('me.strong', { n: strong.length })}</h2><p>${strong.length ? strong.map(skillName).join(', ') : t('me.noneStrong')}</p></div>
      <div><h2>${t('me.weak', { n: weak.length })}</h2>${weak.length ? `<ul class="weak">${weak.map((s) => `<li><span>${skillName(s)}</span><a href="#/skill/${s}">${t('me.train')}</a></li>`).join('')}</ul>` : `<p>${t('me.noneWeak')}</p>`}</div></section>

    <section><h2>${t('me.bridges')}</h2><ul class="mine">${bridges.map((b) => `<li><a href="#/${b.id}">${bridgeName(b.id)}</a>${planksHtml(b.skills, store.statusOf)}<span>${me.done[b.id] ? t(me.done[b.id] === 1 ? 'me.crossedOnce' : 'me.crossedTimes', { n: me.done[b.id] }) : t('me.notCrossed')}</span></li>`).join('')}</ul></section>

    <section><h2>${t('me.badges')}</h2><ul class="medals">${Object.keys(marks).map((id) => medal(id, got[id])).join('')}</ul></section>

    <section><h2>${t('me.log')}</h2>${me.log.filter(validLog).length ? `<ol class="log">${me.log.filter(validLog).slice(0, 12).map(logLine).join('')}</ol>` : `<p class="muted">${t('me.noLog')}</p>`}</section>

    <section class="class-box" id="class"><h2>${t('class.title')}</h2>${linked ? `
      <p>${t('class.in', { name: `<bdi>${escapeHtml(linked.className)}</bdi>` })} ${t(`class.sync.${sync.syncState()}`)}</p>
      <h3>${t('class.other')}</h3><p class="muted">${t('class.otherText')}</p>
      <div class="row"><button class="btn" data-copy>${t('class.copy')}</button><button class="btn danger" data-leave>${t('class.leave')}</button></div><p class="copy-state" role="status"></p>` : `
      <p>${t('class.none')}</p>
      <form class="code-form" novalidate><label for="code">${t('class.code')}</label><div class="row"><input id="code" class="field code" dir="ltr" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12"><button class="btn plank">${t('class.join')}</button></div><p class="error" role="alert"></p></form>
      <details><summary>${t('class.haveLink')}</summary><form class="key-form"><label for="key">${t('class.key')}</label><div class="row"><input id="key" class="field" dir="ltr" type="text" autocomplete="off" spellcheck="false" maxlength="300"><button class="btn">${t('class.open')}</button></div></form></details>`}</section>

    <section><h2>${t('settings.title')}</h2>
      <fieldset class="opts"><legend>${t('settings.theme.label')}</legend>${['auto', 'light', 'dark'].map((v) => option('theme', v, look.theme)).join('')}</fieldset>
      <fieldset class="opts"><legend>${t('settings.motion.label')}</legend>${['on', 'off'].map((v) => option('motion', v, look.motion)).join('')}</fieldset>
      <button class="btn danger" data-reset>${t('settings.reset')}</button><p class="fine">${t(linked ? 'settings.resetLinked' : 'settings.resetNote')}</p></section>
  </div>`);

  on('input[name="goal"]', (e, el) => { me.goal = Number(el.value); store.save(); $('.week').outerHTML = weekHtml(); }, 'change');
  on('input[name="theme"], input[name="motion"]', (e, el) => window.look.set(el.name, el.value), 'change');
  on('[data-reset]', () => { if (window.confirm(t('settings.confirm'))) { store.reset(); location.hash = '#/'; } });
  on('[data-copy]', () => copyText(`${location.origin}/app#/resume/${linked.key}`, $('.copy-state'), t('class.copied'), t('send.failed')));
  on('[data-leave]', async (e, el) => {
    if (!window.confirm(t('class.confirmLeave', { name: linked.className }))) return;
    el.disabled = true;
    try { await still(sync.leave()); mePage(); } catch (error) { el.disabled = false; $('.copy-state').textContent = t(`errors.${error.code}`); }
  });
  on('.code-form', (e) => {
    e.preventDefault();
    const code = $('#code').value.trim();
    if (!code) { $('.code-form .error').textContent = t('class.noCode'); $('#code').focus(); return; }
    location.hash = `#/join/${encodeURIComponent(code)}`;
  }, 'submit');
  on('.key-form', (e) => {
    e.preventDefault();
    const key = $('#key').value.trim().split('/').at(-1);
    if (key) location.hash = `#/resume/${encodeURIComponent(key)}`;
  }, 'submit');
}
