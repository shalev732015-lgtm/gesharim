// דפי עבודה ומבחנים מודפסים, עם דף תשובות נפרד. עובד גם בלי כיתה.
import { html, raw } from './html.js';
import { T, N, num, icon, options, skillName, nameHtml, idea, questionOf, visualOf, answerOf } from './ui.js';
import { skillIds } from '../core/skills.js';
import { byStudy, gapOrder, hasData, paperQuestions, studyOrder } from './model.js';
import { groupsOf, groupName } from './groups.js';

const COUNTS = [6, 8, 10, 12, 16, 20];

function makePapers(ctx, o) {
  const paper = (title, skills, extra = {}) => ({ title, skills, questions: paperQuestions(skills, o.count, o.level), ...extra });
  if (o.mode === 'group') {
    return groupsOf(ctx).filter((g) => g.skill && g.members.length).map((g) => paper(skillName(g.skill), [g.skill], { group: g }));
  }
  if (o.mode === 'test') {
    const skills = [...o.skills].sort(byStudy);
    return skills.length ? [paper(T('sheets.testTitle'), skills, { test: true })] : [];
  }
  return [paper(skillName(o.skill), [o.skill])];
}

const exercise = (q, test) => html`<li><div class="ex-body">${questionOf(q)}${q.showVisual ? visualOf(q) : ''}</div><div class="work" data-test="${String(Boolean(test))}"></div><p class="answer-line">${T('sheets.answer')} <span></span></p></li>`;

const paperHtml = (p, name) => html`<article class="paper">
  <p class="fill-in"><span>${T('sheets.name')} <i></i></span><span>${T('sheets.date')} <i></i></span>${p.test ? html`<span class="grade">${T('sheets.grade')} <i></i></span>` : ''}</p>
  <h2>${p.title}</h2>
  ${p.group ? html`<p class="fine">${groupName(p.group)}: ${p.group.members.map((m, i) => html`${i ? ', ' : ''}${nameHtml(m)}`)}</p>` : name ? html`<p class="fine"><bdi>${name}</bdi></p>` : ''}
  ${p.test ? html`<p>${T('sheets.testLead', { n: num(p.questions.length) })}</p>` : html`<p class="idea">${idea(p.skills[0])}</p>`}
  <ol class="exercises">${p.questions.map((q) => exercise(q, p.test))}</ol></article>`;

const answersHtml = (papers) => html`<section class="paper answers"><h2>${T('sheets.answers')}</h2><p class="fine">${T('sheets.answersNote')}</p>
  ${papers.map((p) => html`<h3>${p.group ? groupName(p.group) : p.title}</h3><ol>${p.questions.map((q) => html`<li>${answerOf(q.answer)}${p.test ? html` <span class="fine">${skillName(q.skill)}</span>` : ''}</li>`)}</ol>`)}</section>`;

export function view(ctx) {
  const { ui, cls, route } = ctx;
  const canGroup = Boolean(cls?.students.some(hasData));
  const top = cls ? gapOrder(cls.students) : [];
  ui.sheet ??= { mode: 'skill', skill: top[0] ?? 'mult', skills: top.slice(0, 3), count: 12, level: 2 };
  const o = ui.sheet;
  if (route.arg && ui.sheetArg !== route.arg && skillIds.includes(route.arg)) {
    Object.assign(o, { mode: 'skill', skill: route.arg });
    ui.papers = null;
  }
  ui.sheetArg = route.arg;
  if (!canGroup && o.mode === 'group') { o.mode = 'skill'; ui.papers = null; }
  const papers = (ui.papers ??= makePapers(ctx, o));
  const set = (change) => { Object.assign(o, change); ui.papers = null; ctx.redraw(); };
  const modes = canGroup ? ['skill', 'group', 'test'] : ['skill', 'test'];
  const total = papers.reduce((sum, p) => sum + p.questions.length, 0);
  return {
    title: T('sheets.title'),
    actions: {
      mode: (el) => set({ mode: el.value }),
      skill: (el) => set({ skill: el.value }),
      level: (el) => set({ level: Number(el.value) }),
      count: (el) => set({ count: Number(el.value) }),
      skills: (el) => set({ skills: el.checked ? [...o.skills, el.value] : o.skills.filter((s) => s !== el.value) }),
      fresh: () => set({}),
    },
    body: html`<div class="no-print">${cls ? '' : html`<p class="crumb"><a href="#/">${icon('back')}${T('common.toStart')}</a></p>`}
      <header class="page-head"><h1 tabindex="-1">${T('sheets.title')}</h1><p>${T('sheets.lead')}</p></header>
      <div class="sheet-form">
        <fieldset class="seg"><legend>${T('sheets.for')}</legend>${modes.map((m) => html`<label><input type="radio" name="mode" value="${m}" id="mode-${m}" data-change="mode"${raw(m === o.mode ? ' checked' : '')}><span>${T(`sheets.mode_${m}`)}</span></label>`)}</fieldset>
        ${o.mode === 'skill' ? html`<div><label for="sheet-skill">${T('tasks.skill')}</label><select id="sheet-skill" class="field" data-change="skill">${options([...top, ...studyOrder.filter((s) => !top.includes(s))].map((s) => [s, skillName(s)]), o.skill)}</select></div>` : ''}
        <div><label for="sheet-level">${T('sheets.level')}</label><select id="sheet-level" class="field" data-change="level">${options([1, 2, 3].map((n) => [n, T(`sheets.level${n}`)]), o.level)}</select></div>
        <div><label for="sheet-count">${T('sheets.count')}</label><select id="sheet-count" class="field" data-change="count">${options(COUNTS.map((n) => [n, N('common.questions', n)]), o.count)}</select></div>
        ${o.mode === 'test' ? html`<fieldset class="checks"><legend>${T('tasks.skills')}</legend><div>${[...skillIds].sort(byStudy).map((s) => html`<label><input type="checkbox" value="${s}" id="sheet-${s}" data-change="skills"${raw(o.skills.includes(s) ? ' checked' : '')}><span>${skillName(s)}</span></label>`)}</div></fieldset>` : ''}
      </div>
      <div class="row sheet-actions"><button class="btn plank" data-act="print"${raw(papers.length ? '' : ' disabled')}>${icon('print')}${T('sheets.print')}</button>
        <button class="btn" id="fresh" data-act="fresh"${raw(papers.length ? '' : ' disabled')}>${icon('refresh')}${T('opener.numbers')}</button>
        <p class="fine" role="status">${papers.length ? T('sheets.summary', { papers: N('sheets.papers', papers.length), questions: N('common.questions', total) }) : ''}</p></div></div>
      ${papers.length ? html`<div class="papers" aria-label="${T('sheets.preview')}" role="region">${papers.map((p) => paperHtml(p, cls?.name))}${answersHtml(papers)}</div>`
        : html`<p class="muted no-print">${T(o.mode === 'group' ? 'sheets.noGroups' : 'tasks.noSkills')}</p>`}`,
  };
}
