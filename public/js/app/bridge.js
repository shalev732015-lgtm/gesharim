// מסע אחד על גשר: בדיקה, ממצא, תיקון, חזרה לשאלה המקורית וחצייה.
import { bridges, makeQuestion } from '../core/skills.js';
import { createDiagnosis, nextQuestion, recordAnswer, statusOf as diagStatus, summarize } from '../core/diagnosis.js';
import { createPractice, practiceStep, recordPractice } from '../core/practice.js';
import { helpFor } from '../core/tutor.js';
import { skillMeta } from '../core/graph.js';
import { drawVisual } from '../core/visuals.js';
import { encodeResult } from '../core/share.js';
import { t, rich, richFor, skillName, bridgeName, questionHtml, tableHtml, copyText } from '../core/content.js';
import * as store from './store.js';
import * as sync from './sync.js';
import { $, choice, icon, on, portrait, show, stageOn, still, theScene } from './dom.js';
import { askQuestion, bindSay } from './question.js';

const kept = (skill) => { const s = store.statusOf(skill); return s === 'missing' ? 'unknown' : s; };
const crumbs = (bridge, extra = '') => `<a href="#/">${t('nav.home')}</a> <span aria-hidden="true">/</span> ${bridgeName(bridge.id)}${extra ? ` <span aria-hidden="true">/</span> ${extra}` : ''}`;

// ---------- בדיקה ----------

export async function bridgeFlow(id, { onCross = null } = {}) {
  const bridge = bridges.find((b) => b.id === id);
  const { skills, world } = bridge;
  const target = skills.at(-1);
  let run = store.me.runs[id];
  if (!run) {
    const due = new Set(store.due());
    run = { diag: createDiagnosis(bridge, skills.filter((s) => store.me.planks[s] && !due.has(s))), phase: 'check', fixed: [], before: null, pending: null, status: null };
  }
  const keep = () => { store.me.runs[id] = run; store.save(); };

  while (run.phase === 'check') {
    const step = nextQuestion(run.diag);
    if (!step) { run.phase = 'report'; run.pending = null; keep(); break; }
    const status = diagStatus(run.diag);
    stageOn({ world, skills, status, current: step.skill, at: skills.indexOf(step.skill), mood: 'think' });
    // השאלה הפתוחה נשמרת, כך שרענון הדף לא מחליף אותה
    const q = run.pending?.skill === step.skill ? run.pending : makeQuestion(step.skill, null, step.level);
    run.pending = q;
    keep();
    const result = await askQuestion(q, {
      mode: 'check', where: crumbs(bridge),
      title: t(`check.${step.reason}`, { name: skillName(step.skill) }),
      meter: `<p class="count">${t('check.count', { n: run.diag.asked + 1 })}</p>`,
      note: t('check.note'),
    });
    run.diag = recordAnswer(run.diag, { skill: step.skill, level: step.level, ...result });
    if (!result.correct && (!run.before || (run.before.q.skill !== target && step.skill === target))) run.before = { q, value: result.value };
    run.pending = null;
    store.answered(result.correct);
    keep();
  }

  if (run.phase === 'report') {
    const found = summarize(run.diag);
    for (const s of skills) if (found.status[s] === 'solid') store.placed(s, false);
    if (!run.status) for (const s of found.gaps) store.missing(s, found.difficulty[s], found.mistakes[s], id);
    run.status ??= { ...found.status };
    run.gaps ??= found.gaps;
    run.recheck ??= found.recheck.filter((s) => s !== target || !run.before);
    run.kinds ??= found.difficulty;
    keep();
    if (!run.gaps.length && !run.recheck.length && !run.before) return finish(bridge, run, onCross);
    if (run.gaps.length) await report(bridge, run, found, keep);
    run.phase = 'fix';
    keep();
  }

  while (run.phase === 'fix') {
    const skill = run.gaps.find((s) => run.status[s] === 'missing');
    if (skill) {
      await repair(bridge, run, skill);
      keep();
      continue;
    }
    // קרשים שלא היה אפשר לבדוק כל עוד מה שמתחתם חסר
    const again = run.recheck.find((s) => run.status[s] === 'cracked' || run.status[s] === 'unknown');
    if (!again) { run.phase = 'return'; keep(); break; }
    stageOn({ world, skills, status: run.status, current: again, at: skills.indexOf(again) - 1, mood: 'think' });
    const q = makeQuestion(again);
    const r = await askQuestion(q, { mode: 'plain', where: crumbs(bridge), title: t('check.recheck', { name: skillName(again) }), nextText: t('question.go') });
    store.answered(r.correct);
    if (r.correct) { run.status[again] = 'solid'; store.placed(again, false); } else {
      run.status[again] = 'missing';
      run.kinds[again] = r.kind === 'slip' ? 'slip' : 'unsure';
      if (!run.gaps.includes(again)) run.gaps.push(again);
      run.gaps.sort((a, b) => skills.indexOf(a) - skills.indexOf(b));
      store.missing(again, run.kinds[again], r.mistake, id);
    }
    keep();
  }

  // ---------- חזרה לשאלה המקורית ----------
  let fresh = false;
  while (run.phase === 'return') {
    const q = !fresh && run.before ? run.before.q : makeQuestion(target);
    const status = { ...run.status };
    stageOn({ world, skills, status, current: q.skill, at: skills.length - 1, mood: 'think' });
    const r = await askQuestion(q, {
      mode: 'practice', world, where: crumbs(bridge),
      above: fresh || !run.before ? '' : `<div class="again"><h2>${t('return.title')}</h2><p>${run.before.value === null ? t('return.leadSkip') : rich('return.lead', { value: run.before.value })}</p></div>`,
      nextText: t('return.next'),
    });
    store.answered(r.correct, r.hints);
    if (r.correct || r.solved) {
      if (run.before && !fresh && r.correct) { run.turned = true; store.me.turned += 1; }
      for (const s of skills) if (run.status[s] !== 'missing') { run.status[s] = run.fixed.includes(s) ? 'fixed' : 'solid'; store.placed(s, false); }
      return finish(bridge, run, onCross);
    }
    // גם אחרי התיקון זה לא הסתדר: מחזקים את קרש היעד עצמו וחוזרים
    fresh = true;
    run.kinds[q.skill] = 'unsure';
    await repair(bridge, run, q.skill, t('return.strengthen'));
    keep();
  }
  return undefined;
}

// ---------- ממצא ----------

const chainTo = (skill, target) => {
  const walk = (id) => (id === skill ? [id] : skillMeta[id].needs.map(walk).find(Boolean)?.concat(id));
  return walk(target) ?? [skill, target];
};

async function report(bridge, run, found, keep) {
  const { skills, world } = bridge;
  for (;;) {
    const open = run.gaps.filter((s) => run.status[s] === 'missing');
    if (!open.length) return;
    const root = open[0];
    stageOn({ world, skills, status: run.status, at: skills.indexOf(root) - 1, mood: 'sad' });
    const answers = run.diag.answers[root] ?? [];
    const wrong = answers.filter((a) => a.kind !== 'correct').length;
    const chain = chainTo(root, skills.at(-1));
    const kind = found.difficulty[root] ?? 'unsure';
    const mistake = found.mistakes[root];
    show(`<div class="wrap work"><article class="ask report">
      <p class="where">${crumbs(bridge, t('report.crumb'))}</p>
      <h1>${t('report.title', { name: skillName(root) })}</h1>
      <p class="lead">${t(`report.kind.${kind}`)}</p>
      <dl class="facts">
        <div><dt>${t('report.why')}</dt><dd>${t(wrong === 1 ? 'report.whyOne' : 'report.whyText', { wrong, total: answers.length })}${mistake ? ` ${t('report.repeated')} ${spotText(root, mistake)}` : ''}</dd></div>
        <div><dt>${t('report.where')}</dt><dd>${chain.length > 1 ? `<ol class="chain">${chain.map((s, i) => `<li data-s="${i ? '' : 'missing'}">${skillName(s)}</li>`).join('')}</ol>${t('report.whereText', { name: skillName(root), target: skillName(chain.at(-1)) })}` : t('report.whereSelf')}</dd></div>
        <div><dt>${t('report.grade')}</dt><dd>${t(skillMeta[root].approx ? 'report.gradeAbout' : 'report.gradeText', { grade: skillMeta[root].grade })}</dd></div>
        ${open.length > 1 ? `<div><dt>${t('report.also')}</dt><dd>${open.slice(1).map(skillName).join(', ')}</dd></div>` : ''}
      </dl>
      <div class="row"><button class="btn plank" data-go="fix">${t('report.fix', { name: skillName(root) })}</button><button class="btn" data-go="appeal">${t('report.appeal')}</button></div>
      <p class="fine">${t('report.appealNote')}</p>
    </article></div>`, { layout: 'work' });
    if (await choice() === 'fix') return;
    if (await appeal(bridge, run, root)) { keep(); continue; }
    return;
  }
}

const spotText = (skill, mistake) => {
  try { return `„${richFor(`skills.${skill}.spot.${mistake}`, null, {})}”.`; } catch { return ''; }
};

// "אני כן יודע/ת את זה": שתי שאלות. שתי הצלחות מחזירות את הקרש למקום.
async function appeal(bridge, run, skill) {
  const { skills, world } = bridge;
  let previous = null;
  for (let i = 1; i <= 2; i++) {
    stageOn({ world, skills, status: run.status, current: skill, at: skills.indexOf(skill) - 1, mood: 'think' });
    const q = makeQuestion(skill, previous);
    previous = q;
    const r = await askQuestion(q, { mode: 'plain', where: crumbs(bridge), title: t('appeal.title', { n: i }), nextText: t('question.go') });
    store.answered(r.correct);
    if (!r.correct) return false;
  }
  run.status[skill] = 'solid';
  store.placed(skill, false);
  store.forget(skill);
  await theScene().place(skill, 'solid');
  return true;
}

// ---------- שיעור ותרגול ----------

async function repair(bridge, run, skill, lead = '') {
  const { skills, world } = bridge;
  const at = skills.indexOf(skill) - 1;
  await learn(skill, {
    world, lead, kind: run.kinds?.[skill], where: crumbs(bridge, skillName(skill)),
    stage: (mood) => stageOn({ world, skills, status: run.status, current: skill, at, mood }),
  });
  run.status[skill] = 'fixed';
  if (!run.fixed.includes(skill)) run.fixed.push(skill);
  store.placed(skill, true);
  await placedScreen(bridge, run, skill);
}

async function placedScreen(bridge, run, skill) {
  const { skills } = bridge;
  const left = run.gaps.filter((s) => run.status[s] === 'missing').length;
  show(`<div class="wrap work"><article class="ask won">
    <h1>${t('placed.title', { name: skillName(skill) })}</h1>
    <p class="lead">${left ? t(left === 1 ? 'placed.leftOne' : 'placed.left', { count: left }) : t('placed.back')}</p>
    <p class="gain">${t('placed.points')}</p>
    <button class="btn plank" data-go>${left ? t('placed.nextPlank') : t('placed.continue')}</button></article></div>`, { layout: 'work' });
  const pressed = choice();
  const scene = theScene();
  await still(scene.place(skill, 'fixed'));
  scene.mood('cheer');
  scene.walkTo(skills.indexOf(skill));
  await pressed;
}

// שיעור ואז תרגול, עד שלוש תשובות נכונות ברצף. משמש גם מחוץ לגשר (מפת הידע, משימות).
export async function learn(skill, { world, where, kind = null, lead = '', stage }) {
  let example = null;
  let practice = createPractice(skill, kind);
  let mode = 'lesson';
  let q = null;
  while (!practice.done) {
    if (mode === 'lesson') {
      stage('idle');
      example = makeQuestion(skill, example, 1);
      mode = await lessonScreen(skill, example, { where, lead, world });
      continue;
    }
    const { level, streak, goal } = practiceStep(practice);
    stage('think');
    q = makeQuestion(skill, q ?? example, level);
    const r = await askQuestion(q, {
      mode: 'practice', world, where,
      meter: `<p class="count"><span class="planks" aria-hidden="true">${Array.from({ length: goal }, (_, i) => `<i class="${i < streak ? 'on' : ''}"></i>`).join('')}</span> ${t('practice.streak', { n: streak, goal })}</p>`,
      note: `${t('practice.goal')} <button type="button" class="link" data-lesson>${t('practice.back')}</button>`,
    });
    if (r.lesson) { mode = 'lesson'; continue; }
    practice = recordPractice(practice, r);
    store.answered(r.correct, r.hints);
  }
}

function lessonScreen(skill, q, { where, lead, world }) {
  const steps = richFor(`skills.${skill}.solve`, q);
  const ways = ['simple', 'other', 'life'];
  show(`<div class="wrap work"><article class="ask lesson">
    <p class="where">${where}</p>${lead ? `<p class="kicker">${lead}</p>` : ''}
    <div class="q-line"><h1>${skillName(skill)}</h1><button type="button" class="icon-btn say-btn" data-say="#idea" aria-label="${t('question.say')}">${icon('say')}</button></div>
    <p class="idea" id="idea">${rich(`skills.${skill}.idea`)}</p>
    <div class="ways" role="group" aria-label="${t('lesson.ways')}">${ways.map((w) => `<button type="button" class="btn small" data-way="${w}" aria-pressed="false">${icon(w)}${t(`tutor.${w}`)}</button>`).join('')}</div>
    <div class="way" aria-live="polite"></div>
    <section class="example"><h2>${t('lesson.example')}</h2>
      <div class="example-grid"><div><p class="example-q">${questionHtml(q)}</p>${tableHtml(q.table)}
        <ol class="steps">${steps.map((s, i) => `<li ${i ? 'hidden' : ''}>${s}</li>`).join('')}</ol>
        ${steps.length > 1 ? `<button type="button" class="btn small" data-step>${t('lesson.step')}</button>` : ''}</div>
        <div>${drawVisual(q.visual)}</div></div></section>
    <div class="row"><button class="btn plank" data-go="practice">${t('lesson.start')}</button><button class="btn" data-go="lesson">${t('lesson.another')}</button></div>
  </article></div>`, { layout: 'work' });
  bindSay();
  on('[data-step]', (e, el) => {
    const next = $('.steps li[hidden]');
    if (next) { next.hidden = false; next.animate?.([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: window.look.still() ? 0 : 240, easing: 'ease-out' }); }
    if (!$('.steps li[hidden]')) el.hidden = true;
  });
  on('[data-way]', (e, el) => {
    const h = helpFor(skill, el.dataset.way, q);
    document.querySelectorAll('[data-way]').forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
    $('.way').innerHTML = `<div class="tutor-top">${portrait(world)}<p class="bubble">${rich(h.key, h.params)}</p></div>`;
  });
  return choice();
}

// ---------- הסוף ----------

async function finish(bridge, run, onCross) {
  const { id, skills, world } = bridge;
  const status = { ...run.status, ...Object.fromEntries(skills.map((s) => [s, kept(s)])) };
  await stageOn({ world, skills, status, at: theScene() ? skills.length - 1 : -1 });
  const first = !store.me.done[id];
  store.crossed(id);
  onCross?.();
  const next = bridges.find((b) => !store.me.done[b.id]);
  const linked = sync.student();
  show(`<div class="wrap work"><article class="ask won">
    <h1>${t('done.title')}</h1>
    <p class="lead">${run.fixed.length ? t('done.fixed', { names: run.fixed.map(skillName).join(', '), bridge: bridgeName(id) }) : t('done.clean', { bridge: bridgeName(id) })}</p>
    ${run.turned ? `<div class="turn"><div><span class="label">${t('done.before')}</span><p class="turn-q">${questionHtml(run.before.q)}</p><p class="turn-a no">${run.before.value === null ? t('done.didntKnow') : `<bdi dir="ltr">${String(run.before.value).replace('-', '−')}</bdi>`}</p></div><div><span class="label">${t('done.after')}</span><p class="turn-q">${questionHtml(run.before.q)}</p><p class="turn-a yes">${icon('check')}<bdi dir="ltr">${String(run.before.q.answer).replace('-', '−')}</bdi></p></div></div>` : ''}
    <p class="gain">${t('done.points')}${first ? ` ${t('done.reminder')}` : ''}</p>
    <div class="row">${next ? `<a class="btn plank" href="#/${next.id}">${t('done.next', { name: bridgeName(next.id) })}</a>` : `<a class="btn plank" href="#/map">${t('done.map')}</a>`}<a class="btn" href="#/">${t('nav.home')}</a><button class="btn" data-again>${t('done.again')}</button></div>
    ${linked ? `<p class="fine">${t('done.sent', { name: linked.className })}</p>` : sendHtml()}
  </article></div>`, { layout: 'work' });
  if (!linked) bindSend(bridge);
  on('[data-again]', () => {
    skills.forEach((s) => delete store.me.planks[s]);
    store.save();
    window.dispatchEvent(new Event('hashchange'));
  });
  const scene = theScene();
  await still(scene.walkTo(skills.length));
  await scene.celebrate();
}

const sendHtml = () => `<details class="send"><summary>${t('send.title')}</summary><form>
  <label for="student">${t('send.name')}</label><input id="student" class="field" type="text" dir="auto" maxlength="30" autocomplete="off">
  <p class="fine">${t('send.note')}</p><button class="btn">${t('send.copy')}</button><p class="copy-state" role="status"></p></form></details>`;

function bindSend(bridge) {
  const mark = (s) => ({ fixed: 2, solid: 1 })[store.statusOf(s)] ?? 0;
  on('.send form', (e) => {
    e.preventDefault();
    const names = (value) => bridge.skills.filter((s) => mark(s) === value).map(skillName).join(', ') || t('send.none');
    copyText(t('send.message', { bridge: bridgeName(bridge.id), solid: names(1), fixed: names(2), missing: names(0), code: encodeResult(bridge, bridge.skills.map(mark), $('#student').value) }), $('.copy-state'), t('send.copied'), t('send.failed'));
  }, 'submit');
}
