// דוח להדפסה או לשמירה כ-PDF מהדפדפן, וייצוא לגיליון.
import { html } from './html.js';
import { T, N, num, icon, options, skillName, bridgeName, nameHtml, longDay, day, download, say, legend, mark } from './ui.js';
import { bridges } from '../core/skills.js';
import { toCsv } from './csv.js';
import { byName, hasData, missingOf, rankGaps, skillStats, stateOf, studyOrder } from './model.js';
import { groupsOf, groupName } from './groups.js';
import { activity, gapList, results, stateList } from './students.js';

export function csvRows(cls) {
  const skills = studyOrder.filter((s) => cls.students.some((x) => stateOf(x, s) !== 'unknown'));
  const word = (s, skill) => {
    const kind = s.skills[skill]?.k;
    const state = T(`state.${stateOf(s, skill)}`);
    return kind && stateOf(s, skill) === 'missing' ? T('map.stateKind', { state, kind: T(`kind.${kind}.name`) }) : state;
  };
  return [
    [T('map.student'), T('students.gaps'), T('students.lastSeen'), ...skills.map(skillName), ...cls.assignments.map((a) => a.title)],
    ...[...cls.students].sort(byName).map((s) => [
      s.name, hasData(s) ? missingOf(s).length : '', s.lastSeen ? day(s.lastSeen) : '', ...skills.map((k) => word(s, k)),
      ...cls.assignments.map((a) => {
        const r = a.results.find((x) => x.studentId === s.id);
        return r ? T('student.score', { correct: r.correct, total: r.total }) : '';
      }),
    ]),
  ];
}

function classReport(ctx) {
  const { cls, src } = ctx;
  const tested = cls.students.filter(hasData).length;
  const ranked = rankGaps(skillStats(cls.students));
  const groups = groupsOf(ctx).filter((g) => g.members.length);
  // מיומנויות משותפות לכמה גשרים. מציגים רק גשר שמישהו נבדק על רוב הקרשים שלו.
  const known = (s, b) => b.skills.filter((k) => stateOf(s, k) !== 'unknown').length;
  const byBridge = bridges.filter((b) => cls.students.some((s) => known(s, b) > b.skills.length * 0.6));
  return html`<header><h2><bdi>${cls.name}</bdi></h2><p class="muted">${longDay(Date.now())}. ${N('common.students', cls.students.length)}, ${T('report.tested', { n: num(tested) })}</p></header>
    <section><h3>${T('report.gaps')}</h3>${ranked.length ? html`<table class="list"><thead><tr><th scope="col">${T('report.skill')}</th><th scope="col">${T('report.missing')}</th><th scope="col">${T('report.checked')}</th><th scope="col">${T('report.kind')}</th></tr></thead>
      <tbody>${ranked.map((s) => html`<tr><th scope="row">${skillName(s.skill)}</th><td data-label="${T('report.missing')}">${num(s.missing)}</td><td data-label="${T('report.checked')}">${num(s.checked)}</td><td data-label="${T('report.kind')}">${s.kind ? T(`kind.${s.kind}.name`) : T('report.noKind')}</td></tr>`)}</tbody></table>` : html`<p>${T('chart.none')}</p>`}</section>
    <section><h3>${T('nav.groups')}</h3><dl class="group-list">${groups.map((g) => html`<div><dt>${groupName(g)}</dt><dd>${g.members.map((m, i) => html`${i ? ', ' : ''}${nameHtml(m)}`)}</dd></div>`)}</dl></section>
    ${byBridge.map((b) => html`<section class="keep"><h3>${T('report.bridge', { name: bridgeName(b.id) })}</h3><div class="scroll" id="r-${b.id}" tabindex="0" role="region" aria-label="${bridgeName(b.id)}" data-scroll><table class="map static"><thead><tr><th scope="col">${T('map.student')}</th>${b.skills.map((s) => html`<th scope="col">${skillName(s)}</th>`)}</tr></thead>
      <tbody>${cls.students.filter((s) => b.skills.some((k) => stateOf(s, k) !== 'unknown')).sort(byName).map((s) => html`<tr><th scope="row">${nameHtml(s)}</th>${b.skills.map((k) => html`<td><span class="cell" data-s="${stateOf(s, k)}">${mark(stateOf(s, k))}<span class="${stateOf(s, k) === 'unknown' ? 'sr' : ''}">${T(`state.${stateOf(s, k)}`)}</span></span></td>`)}</tr>`)}</tbody></table></div></section>`)}
    ${legend()}
    ${src.kind !== 'local' && cls.assignments.length ? html`<section><h3>${T('nav.assignments')}</h3><table class="list"><thead><tr><th scope="col">${T('student.assignment')}</th><th scope="col">${T('report.finished')}</th></tr></thead><tbody>${cls.assignments.map((a) => html`<tr><th scope="row"><bdi>${a.title}</bdi></th><td data-label="${T('report.finished')}">${T('tasks.progress', { done: num(a.results.length), total: num(cls.students.length) })}</td></tr>`)}</tbody></table></section>` : ''}`;
}

function studentReport(ctx, s) {
  const gaps = missingOf(s);
  const good = stateList(s, ['fixed', 'solid']);
  return html`<header><h2>${nameHtml(s)}</h2><p class="muted"><bdi>${ctx.cls.name}</bdi>. ${longDay(Date.now())}</p></header>
    <p>${!hasData(s) ? T('student.noData') : gaps.length ? N('student.summary', gaps.length) : T('student.noGaps')}</p>
    ${gaps.length ? html`<section><h3>${T('student.gapsTitle')}</h3>${gapList(ctx, s, false)}</section>` : ''}
    ${good ? html`<section><h3>${T('student.goodTitle')}</h3>${good}</section>` : ''}
    ${ctx.src.kind === 'local' ? '' : html`<section class="keep"><h3>${T('student.activity')}</h3>${activity(ctx, s)}</section>
      ${ctx.cls.assignments.length ? html`<section class="keep"><h3>${T('nav.assignments')}</h3>${results(ctx, s)}</section>` : ''}`}`;
}

export function view(ctx) {
  const { cls, route } = ctx;
  const student = cls.students.find((s) => s.id === route.arg);
  return {
    title: T('nav.report'),
    actions: {
      who: (el) => { location.hash = ctx.to('report', el.value || null); },
      csv: () => { download(`${T('report.fileName', { name: cls.name })}.csv`, toCsv(csvRows(cls)), 'text/csv'); say(T('report.csvDone')); },
    },
    body: html`<div class="no-print"><header class="page-head"><h1 tabindex="-1">${T('report.title')}</h1><p>${T('report.lead')}</p></header>
      <div class="filters"><div><label for="report-who">${T('report.who')}</label><select id="report-who" class="field" data-change="who">${options([['', T('report.whole')], ...[...cls.students].sort(byName).map((s) => [s.id, s.name || T('common.noName')])], student?.id ?? '')}</select></div>
        <button class="btn plank" data-act="print">${icon('print')}${T('report.print')}</button><button class="btn" data-act="csv">${icon('download')}${T('report.csv')}</button></div></div>
      <article class="paper report">${cls.students.length ? (student ? studentReport(ctx, student) : classReport(ctx)) : html`<p>${T('report.empty')}</p>`}</article>`,
  };
}
