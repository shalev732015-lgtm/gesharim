// משימות: גשר, מיומנות או מבחן קצר. רואים מי סיימו ומי עוד לא.
import { html, raw } from './html.js';
import { T, N, num, icon, options, skillName, bridgeName, nameHtml, day, ago, say, dialog, isolateName, cleanLabel } from './ui.js';
import { bridges, skillIds } from '../core/skills.js';
import { byName, byStudy, busiestBridge, dueTime, gapOrder, studyOrder, testTarget } from './model.js';
import { holdRows, holdAction } from './overview.js';

const KINDS = ['bridge', 'skill', 'test'];
const COUNTS = [4, 6, 8, 10, 12, 15, 20];

const what = (a) => {
  if (a.kind === 'bridge') return T('tasks.whatBridge', { name: a.targets.map(bridgeName).join(', ') });
  if (a.kind === 'skill') return T('tasks.whatSkill', { name: a.targets.map(skillName).join(', ') });
  return T('tasks.whatTest', { name: a.targets.map(skillName).join(', '), n: num(a.questions ?? 10) });
};

// הכותרת שהתלמידים רואים, אם לא כתבו אחרת.
const autoTitle = (kind, targets, count) => {
  if (kind === 'bridge') return T('tasks.titleBridge', { name: bridgeName(targets[0]) });
  if (kind === 'skill') return T('tasks.titleSkill', { name: skillName(targets[0]) });
  return targets.length === 1 ? T('tasks.titleTestOne', { name: skillName(targets[0]) }) : T('tasks.titleTest', { n: num(count) });
};

function dueText(a, now) {
  if (!a.due) return T('tasks.noDue');
  const time = dueTime(a.due);
  return T(time < now ? 'tasks.wasDue' : 'tasks.due', { date: day(time), when: ago(time, now) });
}

function item(ctx, a, now) {
  const done = a.results.map((r) => ({ r, s: ctx.cls.students.find((s) => s.id === r.studentId) })).filter((x) => x.s).sort((x, y) => byName(x.s, y.s));
  const rest = ctx.cls.students.filter((s) => !a.results.some((r) => r.studentId === s.id)).sort(byName);
  const names = (list) => html`${list.map((s, i) => html`${i ? ', ' : ''}<a href="${ctx.to('students', s.id)}">${nameHtml(s)}</a>`)}`;
  return html`<li class="task"><div class="task-head"><div><h3><bdi>${a.title}</bdi></h3><p class="muted">${what(a)}. ${dueText(a, now)}</p></div>
      <button class="icon-btn" data-act="drop" data-id="${a.id}" aria-label="${T('tasks.delete', { name: isolateName(a.title) })}" title="${T('tasks.deleteShort')}">${icon('trash')}</button></div>
    <details id="task-${a.id}"><summary>${T('tasks.progress', { done: num(done.length), total: num(ctx.cls.students.length) })}</summary>
      ${done.length ? html`<table class="list"><thead><tr><th scope="col">${T('map.student')}</th><th scope="col">${T('student.result')}</th><th scope="col">${T('student.when')}</th></tr></thead><tbody>${done.map(({ r, s }) => html`<tr><th scope="row"><a href="${ctx.to('students', s.id)}">${nameHtml(s)}</a></th><td data-label="${T('student.result')}">${T('student.score', { correct: num(r.correct), total: num(r.total) })}</td><td data-label="${T('student.when')}">${r.at ? ago(r.at) : ''}</td></tr>`)}</tbody></table>` : ''}
      ${rest.length ? html`<p>${T('tasks.waiting')} ${names(rest)}</p>` : html`<p>${T('tasks.allDone')}</p>`}</details></li>`;
}

function form(ctx) {
  const kind = ctx.ui.taskKind ?? 'bridge';
  const top = gapOrder(ctx.cls.students);
  const chosen = ctx.ui.testSkills ?? top.slice(0, 3);
  const skillList = [...top, ...studyOrder.filter((s) => !top.includes(s))];
  return html`<form class="panel task-form" data-act="add" data-input="touch" novalidate>
    <h2 id="new-task">${T('tasks.new')}</h2>
    <fieldset class="seg"><legend>${T('tasks.kind')}</legend>${KINDS.map((k) => html`<label><input type="radio" name="kind" value="${k}" id="kind-${k}" data-change="kind"${raw(k === kind ? ' checked' : '')}><span>${T(`tasks.kind_${k}`)}</span></label>`)}</fieldset>
    <p class="muted">${T(`tasks.help_${kind}`)}</p>
    ${kind === 'bridge' ? html`<div><label for="task-bridge">${T('tasks.bridge')}</label><select class="field" id="task-bridge" name="bridge" data-keep>${options(bridges.map((b) => [b.id, bridgeName(b.id)]), busiestBridge(ctx.cls.students).id)}</select></div>` : ''}
    ${kind === 'skill' ? html`<div><label for="task-skill">${T('tasks.skill')}</label><select class="field" id="task-skill" name="skill" data-keep>${options(skillList.map((s) => [s, skillName(s)]), skillList[0])}</select></div>` : ''}
    ${kind === 'test' ? html`<fieldset class="checks"><legend>${T('tasks.skills')}</legend><div>${[...skillIds].sort(byStudy).map((s) => html`<label><input type="checkbox" name="skills" value="${s}" id="test-${s}" data-keep${raw(chosen.includes(s) ? ' checked' : '')}><span>${skillName(s)}</span></label>`)}</div></fieldset>
      <div><label for="task-count">${T('tasks.count')}</label><select class="field" id="task-count" name="count" data-keep>${options(COUNTS.map((n) => [n, N('common.questions', n)]), 10)}</select></div>` : ''}
    <div class="two"><div><label for="task-title">${T('tasks.titleLabel')}</label><input class="field" id="task-title" name="title" maxlength="80" autocomplete="off" placeholder="${T('tasks.titlePlaceholder')}" data-keep></div>
      <div><label for="task-due">${T('tasks.dueLabel')}</label><input class="field" id="task-due" name="due" type="date" data-keep></div></div>
    <p class="error" id="task-error" role="alert"></p>
    <button class="btn plank" id="task-add">${T('tasks.add')}</button></form>`;
}

export function view(ctx) {
  const { cls, ui } = ctx;
  const now = Date.now();
  return {
    title: T('nav.assignments'),
    actions: {
      kind: (el) => { ui.taskKind = el.value; ctx.redraw(); },
      touch: () => { document.getElementById('task-error').textContent = ''; },
      hold: holdAction(ctx),
      async add(f) {
        const kind = f.elements.kind.value;
        const error = (text) => { document.getElementById('task-error').textContent = text; };
        const count = Number(f.elements.count?.value);
        const targets = kind === 'test' ? [...f.querySelectorAll('[name="skills"]:checked')].map((el) => el.value) : [f.elements[kind].value];
        if (!targets.length) { error(T('tasks.noSkills')); f.querySelector('[name="skills"]').focus(); return; }
        if (kind === 'test' && targets.length > count) { error(T('tasks.fewQuestions', { skills: num(targets.length) })); f.elements.count.focus(); return; }
        const title = cleanLabel(f.elements.title.value) || autoTitle(kind, targets, count);
        const due = f.elements.due.value || null;
        const ok = await ctx.change(async () => {
          await ctx.src.assign({ kind, target: kind === 'test' ? testTarget(targets, count) : targets[0], title, due });
          f.elements.title.value = '';
          f.elements.due.value = '';
        }, null, f.querySelector('#task-add'));
        if (ok) say(T('tasks.added', { name: isolateName(title) }));
      },
      async drop(el) {
        const a = cls.assignments.find((x) => x.id === el.dataset.id);
        const ok = await dialog({ title: T('tasks.deleteTitle', { name: isolateName(a.title) }), body: html`<p>${T('tasks.deleteText')}</p>`, ok: T('tasks.deleteOk'), danger: true });
        if (ok && await ctx.change(() => ctx.src.unassign(a.id), T('tasks.deleted'), el)) document.querySelector('#main h1').focus();
      },
    },
    body: html`<header class="page-head"><h1 tabindex="-1">${T('nav.assignments')}</h1><p>${T('tasks.lead')}</p></header>
      <div class="task-grid"><div class="stack-lg">
        <section aria-labelledby="open-tasks"><h2 id="open-tasks">${T('tasks.current')}</h2>
          ${cls.assignments.length ? html`<ul class="tasks">${[...cls.assignments].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)).map((a) => item(ctx, a, now))}</ul>` : html`<p class="muted">${T('tasks.none')}</p>`}</section>
        ${holdRows(ctx)}</div>
        ${form(ctx)}</div>`,
  };
}
