// מסלולים קצרים מחוץ לגשר: מיומנות אחת, רענון, בלשי טעויות, ומשימות מהמורה.
import { bridges, makeQuestion, skillIds } from '../core/skills.js';
import { classify } from '../core/diagnosis.js';
import { spotMistake, spotWork } from '../core/tutor.js';
import { t, rich, richFor, has, skillName, bridgeName, questionHtml, solveHtml, tableHtml, mistakeHtml, escapeHtml } from '../core/content.js';
import * as store from './store.js';
import * as sync from './sync.js';
import { $, choice, on, portrait, show, stageOff, stageOn, still, theScene } from './dom.js';
import { askQuestion } from './question.js';
import { learn, bridgeFlow } from './bridge.js';

const home = () => `<a href="#/">${t('nav.home')}</a>`;
const crumb = (text) => `${home()} <span aria-hidden="true">/</span> ${text}`;
const bridgeOf = (skill) => bridges.find((b) => b.id === store.me.miss[skill]?.b) ?? bridges.find((b) => b.skills.includes(skill));

export async function skillFlow(skill, { onDone = null } = {}) {
  const bridge = bridgeOf(skill);
  const status = () => Object.fromEntries(bridge.skills.map((s) => [s, store.statusOf(s)]));
  const at = bridge.skills.indexOf(skill);
  await learn(skill, { world: bridge.world, where: crumb(skillName(skill)), kind: store.me.miss[skill]?.k, stage: (mood) => stageOn({ world: bridge.world, skills: bridge.skills, status: status(), current: skill, at: at - 1, mood }) });
  store.placed(skill, true);
  onDone?.();
  show(`<div class="wrap work"><article class="ask won"><h1>${t('placed.title', { name: skillName(skill) })}</h1><p class="gain">${t('placed.points')}</p>
    <div class="row"><a class="btn plank" href="#/${bridge.id}">${t('placed.toBridge', { name: bridgeName(bridge.id) })}</a><a class="btn" href="#/map">${t('nav.map')}</a></div></article></div>`, { layout: 'work' });
  await still(theScene().place(skill, 'fixed'));
  theScene().mood('cheer');
  theScene().walkTo(at);
}

export async function refreshFlow() {
  const skills = store.due().slice(0, 5);
  if (!skills.length) { location.replace('#/'); return; }
  const status = Object.fromEntries(skills.map((s) => [s, 'unknown']));
  const loose = [];
  for (const [i, skill] of skills.entries()) {
    stageOn({ world: 'islands', skills, status, current: skill, at: i, mood: 'think' });
    let r = await askQuestion(makeQuestion(skill), { mode: 'plain', where: crumb(t('refresh.crumb')), title: skillName(skill), note: t('refresh.note'), meter: `<p class="count">${t('refresh.count', { i: i + 1, total: skills.length })}</p>` });
    store.answered(r.correct);
    // טעות אחת לא מפילה קרש: עוד שאלה אחת
    if (!r.correct) {
      r = await askQuestion(makeQuestion(skill), { mode: 'plain', where: crumb(t('refresh.crumb')), title: t('refresh.second', { name: skillName(skill) }) });
      store.answered(r.correct);
    }
    status[skill] = r.correct ? 'solid' : 'missing';
    if (!r.correct) loose.push(skill);
    store.refreshed(skill, r.correct);
  }
  await stageOn({ world: 'islands', skills, status, at: loose.length ? skills.indexOf(loose[0]) - 1 : skills.length, mood: loose.length ? 'sad' : 'cheer' });
  show(`<div class="wrap work"><article class="ask won"><h1>${t(loose.length ? 'refresh.loose' : 'refresh.good')}</h1>
    <p class="lead">${loose.length ? t('refresh.looseLead', { names: loose.map(skillName).join(', ') }) : t('refresh.goodLead')}</p>
    <div class="row">${loose.length ? `<a class="btn plank" href="#/skill/${loose[0]}">${t('report.fix', { name: skillName(loose[0]) })}</a>` : ''}<a class="btn${loose.length ? '' : ' plank'}" href="#/">${t('nav.home')}</a></div></article></div>`, { layout: 'work' });
  if (!loose.length) theScene().celebrate();
}

// ---------- בלשי טעויות ----------

export async function detectiveFlow() {
  stageOff();
  const known = skillIds.filter((s) => ['solid', 'fixed'].includes(store.statusOf(s)));
  const pool = known.length >= 3 ? known : ['fracOf', 'percentOf', 'fracAdd', 'orderOps', 'negAdd', 'percentChange'];
  let last = null;
  for (;;) {
    let c = null;
    for (let i = 0; i < 40 && !c; i++) {
      const s = pool[Math.floor(Math.random() * pool.length)];
      if (s !== last || pool.length === 1) c = spotMistake(s);
    }
    c ??= spotMistake('percentOf');
    last = c.q.skill;
    const work = spotWork(c);
    show(`<div class="wrap work"><article class="ask detective">
      <p class="where">${crumb(t('home.detective'))}</p><h1>${t('detective.title')}</h1>
      <div class="notebook"><p class="nb-name">${skillName(c.q.skill)}</p><p class="nb-q">${questionHtml(c.q)}</p>${tableHtml(c.q.table)}<p class="nb-work">${has(work.key) ? rich(work.key, work.params) : `<bdi class="math" dir="ltr">${String(c.shownValue).replace('-', '−')}</bdi>`}</p></div>
      <h2>${t('detective.ask')}</h2>
      <div class="picks">${c.choices.map((k) => `<button type="button" class="btn" data-pick="${k}"><span>${richFor(`skills.${c.q.skill}.spot.${k}`, c.q)}</span></button>`).join('')}</div>
      <div class="after" role="status"></div></article></div>`, { layout: 'work' });
    let tried = 0;
    await still(new Promise((resolve) => on('[data-pick]', (e, el) => {
      const right = el.dataset.pick === c.mistake;
      el.dataset.state = right ? 'right' : 'wrong';
      el.disabled = true;
      if (!right) { tried += 1; $('.after').innerHTML = `<div class="feedback bad"><p>${t('detective.no')}</p></div>`; return; }
      document.querySelectorAll('[data-pick]').forEach((b) => { b.disabled = true; });
      if (!tried) store.me.spots += 1;
      store.answered(!tried);
      $('.after').innerHTML = `<div class="feedback good"><p><strong>${t('detective.yes')}</strong> ${mistakeHtml(c.q, c.mistake)}</p><details><summary>${t('detective.how')}</summary>${solveHtml(c.q)}</details></div><button class="btn plank" data-next>${t('detective.next')}</button>`;
      $('[data-next]').addEventListener('click', resolve);
      $('[data-next]').focus({ preventScroll: true });
    })));
  }
}

// ---------- משימות מהמורה ----------

export async function taskFlow(id) {
  if (!sync.assignments().length) await still(sync.pull());
  const task = sync.assignments().find((a) => a.id === id);
  stageOff();
  if (!task) {
    show(`<div class="wrap work"><article class="ask"><h1>${t('task.gone')}</h1><p class="lead">${t(sync.student() ? 'task.goneLead' : 'task.noClass')}</p><a class="btn plank" href="#/">${t('nav.home')}</a></article></div>`, { layout: 'work' });
    return undefined;
  }
  if (task.kind === 'bridge' && bridges.some((b) => b.id === task.target)) {
    const { skills } = bridges.find((b) => b.id === task.target);
    return bridgeFlow(task.target, { onCross: () => sync.report({ assignmentId: id, correct: skills.length, total: skills.length }) });
  }
  if (task.kind === 'skill' && skillIds.includes(task.target)) return skillFlow(task.target, { onDone: () => sync.report({ assignmentId: id, correct: 1, total: 1 }) });
  return testFlow(task);
}

async function testFlow(task) {
  const parts = task.target.split(',');
  const skills = parts.filter((s) => skillIds.includes(s));
  const total = Math.min(30, Math.max(1, Number(parts.map((s) => s.match(/^n(\d+)$/)?.[1]).find(Boolean) ?? 10)));
  if (!skills.length) { location.replace('#/'); return; }
  show(`<div class="wrap work"><article class="ask"><p class="where">${home()}</p><h1><bdi>${escapeHtml(task.title)}</bdi></h1><p class="lead">${t('test.lead', { total })}</p><button class="btn plank big" data-go>${t('test.start')}</button></article></div>`, { layout: 'work' });
  await choice();
  const answers = [];
  let q = null;
  for (let i = 0; i < total; i++) {
    const skill = skills[i % skills.length];
    q = makeQuestion(skill, q);
    const r = await askQuestion(q, { mode: 'test', where: `<bdi>${escapeHtml(task.title)}</bdi>`, meter: `<p class="count">${t('test.count', { i: i + 1, total })}</p>`, note: t('test.note') });
    store.answered(r.correct);
    answers.push({ q, ...r });
  }
  const correct = answers.filter((a) => a.correct).length;
  // קרש מסומן כחסר רק אחרי שתי טעויות באותה מיומנות, ובלי הצלחה
  for (const s of skills) {
    const mine = answers.filter((a) => a.q.skill === s);
    const bad = mine.filter((a) => !a.correct);
    if (bad.length >= 2 && bad.length === mine.length) store.missing(s, bad.some((a) => a.kind === 'concept') ? 'concept' : 'unsure', bad.find((a) => a.mistake)?.mistake, bridgeOf(s).id);
  }
  store.tested(task.title, correct, total);
  sync.report({ assignmentId: task.id, correct, total });
  const wrong = answers.filter((a) => !a.correct);
  show(`<div class="wrap work"><article class="ask won"><h1>${t('test.done', { correct, total })}</h1><p class="lead">${t(wrong.length ? 'test.review' : 'test.perfect')}</p>
    <ol class="review">${wrong.map((a) => `<li><details><summary>${questionHtml(a.q)} <span class="muted">${a.value === null ? t('done.didntKnow') : t('test.yours', { value: '' })}${a.value === null ? '' : `<bdi dir="ltr">${String(a.value).replace('-', '−')}</bdi>`}</span></summary>${a.mistake ? `<p>${mistakeHtml(a.q, a.mistake)}</p>` : ''}${solveHtml(a.q)}<a href="#/skill/${a.q.skill}">${t('test.train', { name: skillName(a.q.skill) })}</a></details></li>`).join('')}</ol>
    <a class="btn plank" href="#/">${t('nav.home')}</a></article></div>`, { layout: 'work' });
}

// ---------- הצטרפות לכיתה ----------

export async function joinFlow(rawCode) {
  stageOff();
  const { peekClass } = await import('../cloud.js');
  const code = decodeURIComponent(rawCode).slice(0, 20);
  const fail = (key) => show(`<div class="wrap work"><article class="ask"><h1>${t('join.failed')}</h1><p class="lead">${t(`errors.${key}`)}</p><a class="btn plank" href="#/me">${t('join.tryAgain')}</a></article></div>`, { layout: 'work' });
  show(`<div class="wrap work"><article class="ask"><h1>${t('join.looking')}</h1></article></div>`, { layout: 'work' });
  let found;
  try { found = await still(peekClass(code)); } catch (error) { fail(error.code === 'not_found' ? 'code' : error.code); return; }
  if (!found.open) { fail('closed'); return; }
  const now = sync.student();
  show(`<div class="wrap work"><article class="ask join"><div class="tutor-top">${portrait('islands')}<div><h1>${t('join.title', { name: `<bdi>${escapeHtml(found.name)}</bdi>` })}</h1></div></div>
    ${now ? `<p class="lead">${t('join.already', { name: `<bdi>${escapeHtml(now.className)}</bdi>` })}</p>` : ''}
    <form class="join-form" novalidate><label for="nick">${t('join.nick')}</label><input id="nick" class="field" type="text" dir="auto" maxlength="20" autocomplete="off" aria-describedby="nick-help nick-error"><p class="fine" id="nick-help">${t('join.nickHelp')}</p><p class="error" id="nick-error" role="alert"></p>
    <button class="btn plank">${t('join.go')}</button></form>
    <details><summary>${t('join.what')}</summary><p>${t('join.whatText')}</p><p><a href="/privacy">${t('join.privacy')}</a></p></details></article></div>`, { focus: '#nick', layout: 'work' });
  on('.join-form', async (e) => {
    e.preventDefault();
    const button = $('.join-form .btn');
    if (button.disabled) return;
    button.disabled = true;
    try {
      await still(sync.join(code, $('#nick').value));
      location.replace('#/');
    } catch (error) {
      $('#nick-error').textContent = t(`errors.${error.reason === 'nickname' ? 'nickname' : error.reason === 'full' ? 'full' : error.code}`);
      button.disabled = false;
      $('#nick').focus();
    }
  }, 'submit');
}

export async function resumeFlow(key) {
  // המפתח לא נשאר בשורת הכתובת ובהיסטוריה
  history.replaceState(null, '', '#/me');
  show(`<div class="wrap work"><article class="ask"><h1>${t('resume.loading')}</h1></article></div>`, { layout: 'work' });
  try {
    const saved = await still(sync.resume(decodeURIComponent(key).trim()));
    if (saved && (store.isEmpty() || (saved.points ?? 0) >= store.me.points)) store.replaceAll(saved);
    location.replace('#/');
  } catch (error) {
    show(`<div class="wrap work"><article class="ask"><h1>${t('resume.failed')}</h1><p class="lead">${t(error.code === 'unauthorized' ? 'errors.key' : `errors.${error.code}`)}</p><a class="btn plank" href="#/me">${t('join.tryAgain')}</a></article></div>`, { layout: 'work' });
  }
}
