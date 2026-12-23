// רשימת התלמידים ועמוד של תלמיד אחד.
import { html } from './html.js';
import { T, N, num, icon, mark, options, skillName, bridgeName, nameHtml, nameText, ago, day, mistakeOf, questionOf, answerOf, dialog, empty, cleanLabel } from './ui.js';
import { bridges } from '../core/skills.js';
import { firstGaps, hasData, missingOf, sortStudents, stateOf, studyOrder, wrongExample } from './model.js';

const seen = (s) => (s.lastSeen ? ago(s.lastSeen) : T('students.noDate'));

function actions(ctx) {
  const { ui } = ctx;
  const find = (id) => ctx.cls.students.find((s) => s.id === id);
  return {
    edit: (el) => { ui.editing = el.dataset.id; ctx.redraw(); const field = document.getElementById('rename'); field.focus(); field.select(); },
    cancelEdit: () => { const id = ui.editing; ui.editing = null; ctx.redraw(); document.getElementById(`edit-${id}`)?.focus(); },
    async rename(form) {
      const id = form.dataset.id;
      const name = cleanLabel(form.elements.nickname.value);
      const note = document.getElementById('rename-error');
      if ([...name].length < 2) { note.textContent = T('students.nameShort'); form.elements.nickname.focus(); return; }
      if (ctx.cls.students.some((s) => s.id !== id && s.name === name)) { note.textContent = T('errors.taken'); form.elements.nickname.focus(); return; }
      const ok = await ctx.change(async () => { await ctx.src.rename(id, name); ui.editing = null; }, T('students.renamed'), form.querySelector('button'));
      // במקור מקומי השם הוא גם המזהה, ולכן העמוד הישן כבר לא קיים.
      if (ok && ctx.route.arg && !find(id)) location.replace(ctx.to('students'));
      else if (ok) document.getElementById(`edit-${id}`)?.focus();
    },
    async remove(el) {
      const student = find(el.dataset.id);
      const ok = await dialog({ title: T('students.removeTitle', { name: nameText(student) }), body: html`<p>${T(ctx.src.kind === 'cloud' ? 'students.removeText' : 'students.removeLocal')}</p>`, ok: T('students.removeOk'), danger: true });
      if (!ok) return;
      const page = ctx.route.arg;
      if (page) location.replace(ctx.to('students'));
      await ctx.change(() => ctx.src.remove(student.id), T('students.removed', { name: nameText(student) }), page ? null : el);
      if (!page) document.querySelector('#main h1')?.focus();
    },
    sortList: (el) => { ui.listSort = el.value; ctx.redraw(); },
  };
}

const renameForm = (student) => html`<form class="inline-form rename" data-act="rename" data-id="${student.id}" novalidate>
  <label class="sr" for="rename">${T('students.newName')}</label><input id="rename" name="nickname" class="field" maxlength="20" autocomplete="off" value="${student.name}" aria-describedby="rename-error" data-keep>
  <button class="btn plank small">${T('common.save')}</button><button type="button" class="btn small" data-act="cancelEdit">${T('common.cancel')}</button>
  <p class="error" id="rename-error" role="alert"></p></form>`;

function list(ctx) {
  const { cls, ui, src } = ctx;
  const by = ui.listSort ?? 'name';
  if (!cls.students.length) {
    const local = src.kind === 'local';
    return html`<header class="page-head"><h1 tabindex="-1">${T('nav.students')}</h1></header>
      ${empty(T(local ? 'offline.emptyTitle' : 'waiting.title'), T(local ? 'offline.emptyText' : 'waiting.text'), html`<a class="btn plank" href="${ctx.to(local ? 'add' : 'join')}">${T(local ? 'nav.add' : 'waiting.step1Do')}</a>`)}`;
  }
  return html`<header class="page-head"><h1 tabindex="-1">${T('nav.students')}</h1><p>${N('common.students', cls.students.length)}. ${T(src.kind === 'local' ? 'students.leadLocal' : 'students.lead')}</p></header>
    <div class="filters"><div><label for="list-sort">${T('map.sort')}</label><select id="list-sort" class="field" data-change="sortList">${options([['name', T('map.sortName')], ['gaps', T('map.sortGaps')], ['seen', T('map.sortSeen')]], by)}</select></div></div>
    <table class="list"><thead><tr><th scope="col">${T('map.student')}</th><th scope="col">${T('students.gaps')}</th><th scope="col">${T('students.start')}</th>${src.kind === 'local' ? '' : html`<th scope="col">${T('students.lastSeen')}</th>`}<th scope="col"><span class="sr">${T('students.actions')}</span></th></tr></thead>
    <tbody>${sortStudents(cls.students, { by, down: by !== 'name' }).map((s) => html`<tr>
      ${ui.editing === s.id ? html`<td colspan="5">${renameForm(s)}</td>` : html`
      <th scope="row"><a href="${ctx.to('students', s.id)}">${nameHtml(s)}</a></th>
      <td data-label="${T('students.gaps')}">${hasData(s) ? num(missingOf(s).length) : T('state.unknown')}</td>
      <td data-label="${T('students.start')}">${firstGaps(s)[0] ? skillName(firstGaps(s)[0]) : T(hasData(s) ? 'students.nothing' : 'students.testFirst')}</td>
      ${src.kind === 'local' ? '' : html`<td data-label="${T('students.lastSeen')}">${seen(s)}</td>`}
      <td class="row-actions"><button class="icon-btn" id="edit-${s.id}" data-act="edit" data-id="${s.id}" aria-label="${T('students.rename', { name: nameText(s) })}" title="${T('students.renameShort')}">${icon('edit')}</button>
        <button class="icon-btn" data-act="remove" data-id="${s.id}" aria-label="${T('students.remove', { name: nameText(s) })}" title="${T('students.removeShort')}">${icon('trash')}</button></td>`}</tr>`)}</tbody></table>`;
}

// הדוגמה נבחרת פעם אחת לכל ביקור, כדי שלא תתחלף בכל ציור.
export function exampleFor(ctx, student, skill) {
  const store = (ctx.ui.examples ??= {});
  const { m } = student.skills[skill];
  const key = `${skill}:${m}`;
  if (!(key in store)) store[key] = m ? wrongExample(skill, m) : null;
  return store[key]?.matched ? store[key] : null;
}

export function gapList(ctx, student, links = true) {
  const first = firstGaps(student);
  return html`<ul class="gaps">${missingOf(student).map((skill) => {
    const { k } = student.skills[skill];
    const example = exampleFor(ctx, student, skill);
    return html`<li><h3>${mark('missing')} ${skillName(skill)}${first.includes(skill) ? html` <span class="start-tag">${T('student.startHere')}</span>` : ''}</h3>
      ${k ? html`<p><strong>${T(`kind.${k}.name`)}.</strong> ${T(`kind.${k}.text`)}</p>` : html`<p class="muted">${T('student.noKind')}</p>`}
      ${example ? html`<p class="mistake">${T('student.mistake')} ${mistakeOf(example.q, example.mistake)}<span class="fine block">${T('student.example')} ${questionOf(example.q)} ${T('student.exampleAnswer')} ${answerOf(example.shown)}</span></p>` : ''}
      ${links ? html`<p><a href="${ctx.to('sheets', skill)}">${T('opener.sheet')}</a></p>` : ''}</li>`;
  })}</ul>`;
}

export function stateList(student, states) {
  const skills = studyOrder.filter((s) => states.includes(stateOf(student, s)));
  return skills.length ? html`<ul class="chips">${skills.map((s) => html`<li>${mark(stateOf(student, s))} ${skillName(s)}<span class="sr">, ${T(`state.${stateOf(student, s)}`)}</span></li>`)}</ul>` : '';
}

export function activity(ctx, student) {
  const { stats } = student;
  const crossed = bridges.filter((b) => stats.bridges[b.id]).map((b) => bridgeName(b.id));
  const facts = [
    [T('students.lastSeen'), seen(student)], [T('student.joined'), student.joinedAt ? day(student.joinedAt) : T('students.noDate')],
    [T('student.answers'), num(stats.answers)], [T('student.activeDays'), num(stats.activeDays)], [T('student.points'), num(stats.points)],
    [T('student.crossed'), crossed.length ? crossed.join(', ') : T('student.noneCrossed')],
  ];
  return html`<dl class="facts-list">${facts.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`;
}

export function results(ctx, student) {
  if (!ctx.cls.assignments.length) return '';
  return html`<table class="list"><thead><tr><th scope="col">${T('student.assignment')}</th><th scope="col">${T('student.result')}</th><th scope="col">${T('student.when')}</th></tr></thead><tbody>${ctx.cls.assignments.map((a) => {
    const r = a.results.find((x) => x.studentId === student.id);
    return html`<tr><th scope="row"><bdi>${a.title}</bdi></th><td data-label="${T('student.result')}">${r ? T('student.score', { correct: num(r.correct), total: num(r.total) }) : T('student.notDone')}</td><td data-label="${T('student.when')}">${r?.at ? ago(r.at) : ''}</td></tr>`;
  })}</tbody></table>`;
}

function one(ctx, student) {
  const { src, ui } = ctx;
  const gaps = missingOf(student);
  const unknown = stateList(student, ['unknown']);
  const good = stateList(student, ['fixed', 'solid']);
  return html`<p class="crumb"><a href="${ctx.to('students')}">${icon('back')}${T('students.all')}</a></p>
    <header class="page-head"><h1 tabindex="-1">${nameHtml(student)}</h1>
      <p>${!hasData(student) ? T('student.noData') : gaps.length ? N('student.summary', gaps.length) : T('student.noGaps')}</p>
      ${ui.editing === student.id ? renameForm(student) : html`<div class="row">
        <a class="btn small" href="${ctx.to('report', student.id)}">${icon('report')}${T('student.report')}</a>
        <button class="btn small" id="edit-${student.id}" data-act="edit" data-id="${student.id}">${icon('edit')}${T('students.renameShort')}</button>
        <button class="btn small" data-act="remove" data-id="${student.id}">${icon('trash')}${T('students.removeShort')}</button></div>`}</header>
    <div class="student-grid"><div class="stack-lg">
      ${gaps.length ? html`<section><h2>${T('student.gapsTitle')}</h2>${gapList(ctx, student)}</section>` : ''}
      ${good ? html`<section><h2>${T('student.goodTitle')}</h2>${good}</section>` : ''}
      ${unknown ? html`<details class="more" id="unknown"><summary>${T('student.unknownTitle')}</summary>${unknown}</details>` : ''}</div>
      ${src.kind === 'local' ? '' : html`<div class="stack-lg"><section><h2>${T('student.activity')}</h2>${activity(ctx, student)}</section>
        ${ctx.cls.assignments.length ? html`<section><h2>${T('nav.assignments')}</h2>${results(ctx, student)}</section>` : ''}</div>`}
    </div>`;
}

export function view(ctx) {
  const { arg } = ctx.route;
  const student = arg && ctx.cls.students.find((s) => s.id === arg);
  if (arg && !student) {
    return { title: T('student.gone'), body: html`<div class="empty"><h1 tabindex="-1">${T('student.gone')}</h1><p>${T('student.goneText')}</p><a class="btn plank" href="${ctx.to('students')}">${T('students.all')}</a></div>` };
  }
  return student
    ? { title: student.name, actions: actions(ctx), body: one(ctx, student) }
    : { title: T('nav.students'), actions: actions(ctx), body: list(ctx) };
}
