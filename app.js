import { bridges, skillIds, makeQuestion, parseAnswer, checkAnswer } from './skills.js';
import { drawVisual } from './visuals.js';
import { encodeResult } from './share.js';
import { dayNumber, parseProgress, placePlank, refreshPlank, duePlanks } from './progress.js';
import {
  loadContent, t, rich, skillName, bridgeName, questionHtml, solveHtml, mistakeHtml, tableHtml, copyText, readStore, writeStore,
} from './content.js';
import { showClass, showWorksheet } from './teacher.js';

const STORAGE_KEY = 'gesharim-v1';
const STREAK_GOAL = 3;
const REFRESH_SIZE = 5;
const OECD_URL =
  'https://www.oecd.org/en/publications/pisa-2025-results-volume-i-country-notes_2d4ff9ea-en/israel_761089f8-en.html';

const stage = document.getElementById('stage');
const panel = document.getElementById('panel');
const homeLink = document.getElementById('home-link');

const planks = parseProgress(readStore(STORAGE_KEY), skillIds, dayNumber());
const isSolid = (skill) => Object.hasOwn(planks, skill);
const save = () => writeStore(STORAGE_KEY, JSON.stringify(planks));
let run = null; // הבדיקה הנוכחית: גשר, מצב הקרשים, ומה ראינו בכל קרש
let studentName = ''; // נשאר בזיכרון בלבד, עד סגירת הדף

const percent = (n) => new Intl.NumberFormat('he-IL', { style: 'percent' }).format(n);

// ---------- הגשר ----------

function buildCables() {
  const hangers = Array.from({ length: 11 }, (_, i) => {
    const k = i / 10;
    const x = 130 + 740 * k;
    const y = 12 + 140 * 4 * k * (1 - k);
    return `<line x1="${x}" y1="${y}" x2="${x}" y2="200"/>`;
  }).join('');
  return `<svg class="cables" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">
    <g class="hangers">${hangers}</g>
    <path class="cable" d="M0 176 L130 12 Q500 292 870 12 L1000 176"/>
    <path class="tower" d="M130 4 V200 M870 4 V200"/>
  </svg>`;
}

function buildStage() {
  // דגלונים לאורך הכבל, מופיעים רק כשהגשר הושלם
  const flags = Array.from({ length: 15 }, (_, i) => {
    const k = (i + 1) / 16;
    const top = (12 + 140 * 4 * k * (1 - k)) * 0.88;
    return `<i style="inset-inline-start:${13 + 74 * k}%;inset-block-start:${top}px;--i:${i}"></i>`;
  }).join('');
  stage.innerHTML = `
    <div class="sun"></div>
    <svg class="hills" viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden="true">
      <path class="far" d="M0 70 Q120 10 260 58 T520 44 T780 60 T1000 30 V120 H0Z"/>
      <path class="near" d="M0 96 Q160 50 330 88 T640 84 T1000 74 V120 H0Z"/>
    </svg>
    <div class="bank bank-start"></div><div class="bank bank-end"></div>
    ${buildCables()}
    <div class="flags" aria-hidden="true">${flags}</div>
    <ol class="deck"></ol>
    <div class="walker" aria-hidden="true">
      <svg viewBox="0 0 40 64">
        <rect x="6" y="22" width="12" height="18" rx="4" class="bag"/>
        <circle cx="21" cy="10" r="8" class="skin"/>
        <path d="M21 20 V40" class="body"/>
        <path d="M21 40 L14 61" class="leg leg-a"/><path d="M21 40 L28 61" class="leg leg-b"/>
      </svg>
    </div>`;
}

// at: מיקום ההולך. ‎-1 היא הגדה הראשונה, ומספר הקרשים הוא הגדה השנייה.
function drawBridge(skills, status, at, { current = null, demo = false } = {}) {
  const deck = stage.querySelector('.deck');
  stage.toggleAttribute('aria-hidden', demo);
  if (demo) stage.setAttribute('aria-hidden', 'true');
  stage.toggleAttribute('data-complete', at >= skills.length);
  const signature = skills.join();
  if (deck.dataset.skills !== signature) {
    deck.dataset.skills = signature;
    deck.innerHTML = skills
      .map((id) => `<li><span class="board"></span><span class="name">${skillName(id)}</span><span class="sr state"></span></li>`)
      .join('');
  }
  [...deck.children].forEach((li, i) => {
    const s = status[skills[i]];
    li.dataset.status = s;
    li.toggleAttribute('data-current', skills[i] === current);
    li.querySelector('.state').textContent = t(`status.${skills[i] === current ? 'current' : s}`);
  });
  const n = skills.length;
  const pos = at < 0 ? 6 : at >= n ? 94 : 13 + ((at + 0.5) / n) * 74;
  const walker = stage.querySelector('.walker');
  if (walker.style.insetInlineStart !== `${pos}%`) {
    walker.classList.add('walking');
    walker.style.insetInlineStart = `${pos}%`;
    clearTimeout(walker.timer);
    walker.timer = setTimeout(() => walker.classList.remove('walking'), 1100);
  }
}

// ---------- מסכים ----------

function show(html, { focus = 'h1', view }) {
  document.body.dataset.view = view;
  homeLink.hidden = view === 'home';
  panel.innerHTML = html;
  const target = panel.querySelector(focus);
  if (target && view !== 'home') {
    if (!target.matches('input, button')) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }
}

const on = (selector, handler, event = 'click') =>
  panel.querySelectorAll(selector).forEach((el) => el.addEventListener(event, handler));

function home() {
  run = null;
  const demo = bridges[1].skills;
  const due = duePlanks(planks, dayNumber()).length;
  drawBridge(demo, Object.fromEntries(demo.map((s, i) => [s, i === 2 ? 'missing' : 'solid'])), 1, { demo: true });
  const cards = bridges
    .map((b) => {
      const done = b.skills.filter((s) => isSolid(s)).length;
      const boards = b.skills.map((s) => `<i class="${isSolid(s) ? 'on' : ''}"></i>`).join('');
      return `<li><a class="choice" href="#/${b.id}">
        <strong>${t(`bridges.${b.id}.name`)}</strong>
        <span class="goal">${t(`bridges.${b.id}.goal`)}</span>
        <span class="sample">${rich(`bridges.${b.id}.sample`)}</span>
        <span class="mini" aria-hidden="true">${boards}</span>
        <span class="count">${done ? t('home.planksDone', { done, total: b.skills.length }) : t('home.notStarted')}</span>
      </a></li>`;
    })
    .join('');
  document.getElementById('intro').innerHTML = `<h1>${t('home.title')}</h1><p>${t('home.lead')}</p>`;
  show(
    `<section class="wrap">
      ${due ? `<div class="refresh"><div><h2>${due === 1 ? t('home.refreshTitleOne') : t('home.refreshTitle', { count: due })}</h2><p>${t('home.refreshLead')}</p></div><a class="primary" href="#/refresh">${t('home.refreshStart')}</a></div>` : ''}
      <h2 class="choose">${t('home.choose')}</h2><ul class="choices">${cards}</ul>
      <p class="privacy">${t('home.privacy')}${Object.keys(planks).length ? ` <button class="link" data-reset>${t('home.reset')}</button>` : ''}</p>
    </section>
    <section class="why"><div class="wrap">
      <h2>${t('home.whyTitle')}</h2>
      <div><p>${t('home.why1', { israel: percent(0.54), oecd: percent(0.65) })} ${t('home.why2', { rise: 14 })}</p>
      <p>${t('home.why3')}</p>
      <p><a href="${OECD_URL}" target="_blank" rel="noopener">${t('home.source')}</a></p></div>
    </div></section>`,
    { view: 'home' },
  );
  on('[data-reset]', () => {
    if (!window.confirm(t('home.resetConfirm'))) return;
    Object.keys(planks).forEach((id) => delete planks[id]);
    save();
    home();
  });
}

function start(bridge) {
  run = {
    bridge,
    status: Object.fromEntries(bridge.skills.map((s) => [s, isSolid(s) ? 'solid' : 'unknown'])),
    seen: {},
    fixed: [],
  };
  nextCheck();
}

const sheet = (main, side = '') =>
  `<div class="wrap"><article class="sheet"><div class="main">${main}</div><aside class="side">${side}</aside></article></div>`;

const answerForm = (withSkip) => `
  <form class="answer" novalidate>
    <label for="answer">${t('check.answer')}</label>
    <div class="row">
      <input id="answer" dir="ltr" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="12" aria-describedby="answer-error">
      <button class="primary">${t('check.submit')}</button>
      ${withSkip ? `<button type="button" class="quiet" data-skip>${t('check.dontKnow')}</button>` : ''}
    </div>
    <p id="answer-error" class="error" role="alert"></p>
  </form>`;

function onAnswer(handler) {
  on('.answer', (event) => {
    event.preventDefault();
    const input = panel.querySelector('#answer');
    const value = parseAnswer(input.value);
    if (value === null) {
      panel.querySelector('#answer-error').textContent = t('check.invalid');
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    handler(value);
  }, 'submit');
}

// ---------- בדיקה ----------

function nextCheck() {
  const skill = run.bridge.skills.find((s) => run.status[s] === 'unknown');
  if (skill) return ask(skill);
  return run.bridge.skills.some((s) => run.status[s] === 'missing') ? report() : done();
}

function ask(skill, previous = null) {
  const { skills } = run.bridge;
  const i = skills.indexOf(skill);
  const q = makeQuestion(skill, previous);
  drawBridge(skills, run.status, i, { current: skill });
  show(
    sheet(
      `<p class="where">${t('check.progress', { i: i + 1, total: skills.length })} · ${skillName(skill)}</p>
       <h1 class="question">${questionHtml(q)}</h1>${tableHtml(q.table)}
       ${previous ? `<p class="hint">${t('check.second')}</p>` : ''}
       ${answerForm(true)}`,
      `${q.showVisual ? drawVisual(q.visual) : ''}<p>${t('check.note')}</p>`,
    ),
    { focus: '#answer', view: 'work' },
  );
  const settle = (state) => {
    run.status[skill] = state;
    if (state === 'solid') {
      placePlank(planks, skill, false, dayNumber());
      save();
    }
    nextCheck();
  };
  onAnswer((value) => {
    const result = checkAnswer(q, value);
    if (result.correct) return settle('solid');
    // טעות אחת יכולה להיות פליטת קולמוס, ולכן שואלים פעם נוספת.
    if (result.mistake || !run.seen[skill]) run.seen[skill] = { q, mistake: result.mistake };
    return previous ? settle('missing') : ask(skill, q);
  });
  on('[data-skip]', () => {
    run.seen[skill] ??= { skipped: true };
    settle('missing');
  });
}

function sawHtml(skill) {
  const seen = run.seen[skill];
  if (seen.skipped) return t('report.skipped');
  return seen.mistake ? mistakeHtml(seen.q, seen.mistake) : t('report.noPattern');
}

function report() {
  const { skills } = run.bridge;
  const missing = skills.filter((s) => run.status[s] === 'missing');
  const first = missing[0];
  drawBridge(skills, run.status, skills.indexOf(first) - 1);
  const items = missing
    .map((s) => `<li><h2>${skillName(s)}</h2><p><b>${t('report.saw')}</b> ${sawHtml(s)}</p></li>`)
    .join('');
  show(
    sheet(
      `<h1>${missing.length === 1 ? t('report.titleOne') : t('report.titleMany', { count: missing.length })}</h1>
       <ol class="findings">${items}</ol>`,
      `<p>${missing.length > 1 ? t('report.lead') : ''}</p>
       <button class="primary" data-fix>${t('report.fix', { name: skillName(first) })}</button>
       ${sendHtml()}`,
    ),
    { view: 'work' },
  );
  on('[data-fix]', () => lesson(first));
  bindSend();
}

// ---------- הודעה למורה ----------

const sendHtml = () => `
  <form class="send"><h2>${t('send.title')}</h2>
    <label for="student">${t('send.name')}</label>
    <input id="student" type="text" dir="auto" maxlength="30" autocomplete="off">
    <p class="fine">${t('send.note')}</p>
    <button class="quiet">${t('send.copy')}</button>
    <p class="copy-state" role="status"></p>
  </form>`;

function bindSend() {
  const input = panel.querySelector('#student');
  input.value = studentName;
  on('.send', (event) => {
    event.preventDefault();
    studentName = input.value;
    const { bridge, status } = run;
    const mark = (s) => (status[s] !== 'solid' ? 0 : planks[s]?.fixed ? 2 : 1);
    const names = (value) => bridge.skills.filter((s) => mark(s) === value).map(skillName).join(', ') || t('send.none');
    const message = t('send.message', {
      bridge: bridgeName(bridge.id),
      solid: names(1),
      fixed: names(2),
      missing: names(0),
      code: encodeResult(bridge, bridge.skills.map(mark), studentName),
    });
    copyText(message, panel.querySelector('.copy-state'), t('send.copied'), t('send.failed'));
  }, 'submit');
}

// ---------- תיקון ----------

function lesson(skill, previous = null) {
  const { skills } = run.bridge;
  const q = makeQuestion(skill, previous);
  drawBridge(skills, run.status, skills.indexOf(skill) - 1, { current: skill });
  show(
    sheet(
      `<h1>${skillName(skill)}</h1>
       <p class="idea">${rich(`skills.${skill}.idea`)}</p>
       <h2>${t('lesson.example')}</h2>
       <p class="example">${questionHtml(q)}</p>${tableHtml(q.table)}${solveHtml(q)}`,
      `${drawVisual(q.visual)}
       <button class="primary" data-go>${t('lesson.start')}</button>
       <button class="quiet" data-more>${t('lesson.another')}</button>`,
    ),
    { view: 'work' },
  );
  on('[data-go]', () => practice(skill, 0, q));
  on('[data-more]', () => lesson(skill, q));
}

const streakHtml = (n) =>
  `<p class="streak"><span class="mini" aria-hidden="true">${[0, 1, 2]
    .map((i) => `<i class="${i < n ? 'on' : ''}"></i>`)
    .join('')}</span> ${t('practice.streak', { n })}</p>`;

function showFeedback(q, result, next) {
  panel.querySelector('.slot').innerHTML = `
    <div class="feedback ${result.correct ? 'good' : 'bad'}" role="status">
      <p><strong>${result.correct ? t('practice.right') : rich('practice.wrong', { answer: q.answer })}</strong>
      ${result.mistake ? mistakeHtml(q, result.mistake) : ''}</p>
      ${result.correct ? '' : `<p>${t('practice.how')}</p>${solveHtml(q)}`}
    </div>
    <button class="primary" data-next>${t('check.next')}</button>`;
  on('[data-next]', next);
  panel.querySelector('[data-next]').focus();
}

function practice(skill, streak, previous) {
  const { skills } = run.bridge;
  const q = makeQuestion(skill, previous);
  drawBridge(skills, run.status, skills.indexOf(skill) - 1, { current: skill });
  show(
    sheet(
      `<p class="where">${skillName(skill)}</p>
       <h1 class="question">${questionHtml(q)}</h1>${tableHtml(q.table)}
       <div class="slot">${answerForm(false)}</div>`,
      `${streakHtml(streak)}
       ${q.showVisual ? drawVisual(q.visual) : ''}
       <p>${t('practice.goal')}</p>
       <button class="link" data-back>${t('practice.back')}</button>`,
    ),
    { focus: '#answer', view: 'work' },
  );
  on('[data-back]', () => lesson(skill, q));
  onAnswer((value) => {
    const result = checkAnswer(q, value);
    const now = result.correct ? streak + 1 : 0;
    if (now === STREAK_GOAL) return plankFixed(skill);
    panel.querySelector('.streak').outerHTML = streakHtml(now);
    showFeedback(q, result, () => practice(skill, now, q));
  });
}

function plankFixed(skill) {
  const { skills } = run.bridge;
  run.status[skill] = 'solid';
  run.fixed.push(skill);
  placePlank(planks, skill, true, dayNumber());
  save();
  const next = skills.find((s) => run.status[s] === 'missing');
  drawBridge(skills, run.status, skills.indexOf(skill));
  show(
    `<div class="wrap"><article class="sheet single"><div class="main">
      <h1>${t('practice.placed', { name: skillName(skill) })}</h1>
      <button class="primary" data-next>${next ? t('practice.nextPlank', { name: skillName(next) }) : t('practice.finish')}</button>
    </div></article></div>`,
    { focus: '[data-next]', view: 'work' },
  );
  on('[data-next]', () => (next ? lesson(next) : done()));
}

function done() {
  const { skills, id } = run.bridge;
  const bridge = bridgeName(id);
  drawBridge(skills, run.status, skills.length);
  show(
    sheet(`<div class="stack">
      <h1>${t('done.title')}</h1>
      <p>${run.fixed.length ? t('done.leadFixed', { names: run.fixed.map(skillName).join(', '), bridge }) : t('done.leadClean', { bridge })}</p>
      <a class="primary" href="#/">${t('done.other')}</a>
      <button class="quiet" data-again>${t('done.again')}</button></div>`, sendHtml()),
    { view: 'work' },
  );
  bindSend();
  on('[data-again]', () => {
    skills.forEach((s) => delete planks[s]);
    save();
    start(run.bridge);
  });
}

// ---------- רענון ----------

function refresh() {
  run = null;
  const skills = duePlanks(planks, dayNumber()).slice(0, REFRESH_SIZE);
  if (!skills.length) {
    location.replace('#/');
    return;
  }
  const status = Object.fromEntries(skills.map((s) => [s, 'unknown']));
  const step = (i) => {
    if (i === skills.length) return finish();
    const skill = skills[i];
    const q = makeQuestion(skill);
    drawBridge(skills, status, i, { current: skill });
    show(
      sheet(
        `<p class="where">${t('refresh.progress', { i: i + 1, total: skills.length })} · ${skillName(skill)}</p>
         <h1 class="question">${questionHtml(q)}</h1>${tableHtml(q.table)}<div class="slot">${answerForm(true)}</div>`,
        `${q.showVisual ? drawVisual(q.visual) : ''}<p>${t('refresh.note')}</p>`,
      ),
      { focus: '#answer', view: 'work' },
    );
    const settle = (result) => {
      refreshPlank(planks, skill, result.correct, dayNumber());
      save();
      status[skill] = result.correct ? 'solid' : 'missing';
      drawBridge(skills, status, i);
      showFeedback(q, result, () => step(i + 1));
    };
    onAnswer((value) => settle(checkAnswer(q, value)));
    on('[data-skip]', () => settle({ correct: false }));
  };
  const finish = () => {
    const loose = skills.filter((s) => status[s] === 'missing');
    drawBridge(skills, status, loose.length ? skills.indexOf(loose[0]) - 1 : skills.length);
    const items = loose
      .map((s) => {
        const bridge = bridges.find((b) => b.skills.includes(s));
        return `<li><h2>${skillName(s)}</h2><p><a href="#/${bridge.id}">${t('refresh.fix', { bridge: bridgeName(bridge.id) })}</a></p></li>`;
      })
      .join('');
    show(
      `<div class="wrap"><article class="sheet single"><div class="main"><h1>${t('refresh.doneTitle')}</h1>
        ${loose.length ? `<p>${t('refresh.loose')}</p><ul class="findings">${items}</ul>` : `<p>${t('refresh.allGood')}</p>`}
        <a class="${loose.length ? 'quiet' : 'primary'}" href="#/">${t('app.home')}</a></div></article></div>`,
      { view: 'work' },
    );
  };
  step(0);
}

// ---------- ניווט ----------

function route() {
  const path = location.hash.slice(2);
  const bridge = bridges.find((b) => b.id === path);
  const sheetSkill = path.startsWith('sheet/') ? path.slice(6) : null;
  if (bridge) start(bridge);
  else if (path === 'refresh') refresh();
  else if (path === 'class') showClass(show, on);
  else if (skillIds.includes(sheetSkill)) showWorksheet(show, on, sheetSkill);
  else home();
}

try {
  await loadContent();
  document.getElementById('skip').textContent = t('app.skip');
  document.getElementById('brand').textContent = t('app.name');
  document.getElementById('class-link').textContent = t('app.forTeachers');
  homeLink.textContent = t('app.home');
  buildStage();
  window.addEventListener('hashchange', route);
  route();
} catch (error) {
  console.error(error);
  document.getElementById('load-error').hidden = false;
}
