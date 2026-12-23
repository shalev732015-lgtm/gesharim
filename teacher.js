// מסכי המורה: תמונת מצב של הכיתה ודפי עבודה. הכול רץ בדפדפן, בלי שרת.
import { bridges, skillIds, makeQuestion } from './skills.js';
import { decodeResults, mergeResults, groupByFirstGap } from './share.js';
import { drawVisual } from './visuals.js';
import { t, rich, skillName, bridgeName, questionHtml, tableHtml, escapeHtml, copyText, readStore, writeStore } from './content.js';

const CLASS_KEY = 'gesharim-class-v1';
const SHEET_SIZE = 12;
const EXAMPLE = [
  ['נועה', '11111'], ['איתי', '10011'], ['מאיה', '10010'], ['עומר', '11000'], ['תמר', '12111'],
  ['ליאן', '10000'], ['יונתן', '11110'], ['אדם', '10110'], ['שירה', '11111'], ['כרים', '00011'],
];

let results = null;
let exampleOpen = false;
let topic = bridges[0].id;

function loadClass() {
  try {
    const saved = JSON.parse(readStore(CLASS_KEY));
    return saved.filter((r) => {
      const bridge = bridges.find((b) => b.id === r.bridge);
      return bridge && typeof r.name === 'string' && r.marks?.length === bridge.skills.length;
    });
  } catch {
    return [];
  }
}

const options = (ids, name, selected) =>
  ids.map((id) => `<option value="${id}"${id === selected ? ' selected' : ''}>${name(id)}</option>`).join('');

function classTable(bridge, rows) {
  let anonymous = 0;
  const named = rows.map((r) => ({ ...r, name: escapeHtml(r.name || t('teacher.anonymous', { n: ++anonymous })) }));
  const missing = bridge.skills.map((_, i) => named.filter((r) => r.marks[i] === 0).length);
  const most = Math.max(...missing);
  const worst = bridge.skills[missing.indexOf(most)];
  const total = rows.length === 1 ? t('teacher.studentsOne') : t('teacher.students', { count: rows.length });
  const groups = groupByFirstGap(bridge, named)
    .map(({ skill, members }) => `<li>
      <h4>${skillName(skill)}</h4>
      <p>${members.map((m) => `<bdi>${m.name}</bdi>`).join(', ')}</p>
      <button class="quiet small" data-sheet="${skill}">${t('teacher.sheet')}</button></li>`)
    .join('');
  return `<section class="class-block">
    <h2>${bridgeName(bridge.id)} <small>${total}</small></h2>
    <p class="verdict">${most ? t('teacher.biggest', { skill: skillName(worst), count: most, total: rows.length }) : t('teacher.ready')}</p>
    <div class="scroll" tabindex="0" role="region" aria-label="${bridgeName(bridge.id)}"><table class="class-table">
      <thead><tr><th scope="col">${t('teacher.student')}</th>${bridge.skills.map((s) => `<th scope="col">${skillName(s)}</th>`).join('')}</tr></thead>
      <tbody>${named
        .map((r) => `<tr><th scope="row"><bdi>${r.name}</bdi></th>${r.marks.map((m) => `<td><span class="mark mark-${m}">${t(`teacher.mark${m}`)}</span></td>`).join('')}</tr>`)
        .join('')}</tbody>
      <tfoot><tr><th scope="row">${t('teacher.missingCount')}</th>${missing.map((n) => `<td>${n}</td>`).join('')}</tr></tfoot>
    </table></div>
    ${groups ? `<h3>${t('teacher.groups')}</h3><p>${t('teacher.groupsText')}</p><ul class="groups">${groups}</ul>` : ''}
  </section>`;
}

export function showClass(show, on, notice = '') {
  results ??= loadClass();
  const rows = exampleOpen ? EXAMPLE.map(([name, marks]) => ({ bridge: 'percent', name, marks: [...marks].map(Number) })) : results;
  const blocks = bridges
    .map((b) => [b, rows.filter((r) => r.bridge === b.id)])
    .filter(([, list]) => list.length)
    .map(([b, list]) => classTable(b, list))
    .join('');
  show(
    `<div class="wrap"><article class="sheet single teacher"><div class="main">
      <h1>${t('teacher.title')}</h1><p class="idea">${t('teacher.lead')}</p>
      <div class="setup">
        <section><h2>${t('teacher.step1')}</h2><p>${t('teacher.step1Text')}</p>
          <label for="topic">${t('teacher.topic')}</label>
          <div class="row"><select id="topic">${options(bridges.map((b) => b.id), bridgeName, topic)}</select>
          <button class="quiet" data-link>${t('teacher.copyLink')}</button></div>
          <p class="copy-state" data-link-state role="status"></p></section>
        <section><h2>${t('teacher.step2')}</h2><p>${t('teacher.step2Text')}</p>
          <label for="paste">${t('teacher.paste')}</label>
          <textarea id="paste" rows="4" dir="auto"></textarea>
          <div class="row"><button class="primary" data-add>${t('teacher.add')}</button>
          ${rows.length ? '' : `<button class="quiet" data-example>${t('teacher.example')}</button>`}</div>
          <p class="copy-state" data-add-state role="status">${notice}</p></section>
      </div>
      ${exampleOpen ? `<p class="example-note">${t('teacher.exampleNote')} <button class="link" data-example-end>${t('teacher.exampleEnd')}</button></p>` : ''}
      ${blocks}
      <section class="class-block"><h2>${t('teacher.sheetsTitle')}</h2><p>${t('teacher.sheetsText')}</p>
        <label for="sheet-skill">${t('teacher.skill')}</label>
        <div class="row"><select id="sheet-skill">${options(skillIds, skillName)}</select>
        <button class="quiet" data-make>${t('teacher.makeSheet')}</button></div></section>
      <p class="fine">${t('teacher.privacy')} ${results.length ? `<button class="link" data-clear>${t('teacher.clear')}</button>` : ''}</p>
    </div></article></div>`,
    { view: 'class' },
  );
  const $ = (selector) => document.querySelector(selector);
  const again = (message) => showClass(show, on, message);
  on('#topic', (event) => { topic = event.target.value; }, 'change');
  on('[data-link]', () => {
    const url = `${location.origin}${location.pathname}#/${topic}`;
    copyText(t('teacher.invite', { bridge: bridgeName(topic), url }), $('[data-link-state]'), t('teacher.linkCopied'), t('teacher.linkFailed'));
  });
  on('[data-add]', () => {
    const added = decodeResults($('#paste').value);
    if (!added.length) {
      $('[data-add-state]').textContent = t('teacher.nothing');
      return;
    }
    exampleOpen = false;
    results = mergeResults(results, added);
    writeStore(CLASS_KEY, JSON.stringify(results));
    again(added.length === 1 ? t('teacher.addedOne') : t('teacher.added', { count: added.length }));
  });
  on('[data-example]', () => { exampleOpen = true; again(); });
  on('[data-example-end]', () => { exampleOpen = false; again(); });
  on('[data-clear]', () => {
    if (!window.confirm(t('teacher.clearConfirm'))) return;
    results = [];
    writeStore(CLASS_KEY, null);
    again();
  });
  on('[data-sheet]', (event) => { location.hash = `#/sheet/${event.currentTarget.dataset.sheet}`; });
  on('[data-make]', () => { location.hash = `#/sheet/${$('#sheet-skill').value}`; });
}

export function showWorksheet(show, on, skill) {
  const questions = [];
  const keys = new Set();
  // יש מיומנויות עם מעט אפשרויות, למשל שורשים, ולכן מגבילים את מספר הניסיונות.
  for (let tries = 0; questions.length < SHEET_SIZE && tries < 400; tries++) {
    const q = makeQuestion(skill);
    if (keys.has(q.key)) continue;
    keys.add(q.key);
    questions.push(q);
  }
  show(
    `<div class="wrap"><div class="print-bar">
        <button class="primary" data-print>${t('worksheet.print')}</button>
        <button class="quiet" data-fresh>${t('worksheet.fresh')}</button>
        <a href="#/class">${t('worksheet.back')}</a></div>
      <article class="paper">
        <p class="fill-in"><span>${t('worksheet.name')}</span><span>${t('worksheet.date')}</span></p>
        <h1>${skillName(skill)}</h1><p class="idea">${rich(`skills.${skill}.idea`)}</p>
        <ol class="exercises">${questions
          .map((q) => `<li><div>${questionHtml(q)}${tableHtml(q.table)}${q.showVisual ? drawVisual(q.visual) : ''}</div></li>`)
          .join('')}</ol>
        <section class="answers"><h2>${t('worksheet.answers', { skill: skillName(skill) })}</h2>
          <ol>${questions.map((q) => `<li><bdi dir="ltr">${String(q.answer).replace('-', '−')}</bdi></li>`).join('')}</ol></section>
      </article></div>`,
    { view: 'paper' },
  );
  on('[data-print]', () => window.print());
  on('[data-fresh]', () => showWorksheet(show, on, skill));
}
