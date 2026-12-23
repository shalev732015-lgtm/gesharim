// סקירת הכיתה: קודם מה עושים מחר, אחר כך מפת הפערים וגרף הפערים.
import { html } from './html.js';
import { T, N, num, icon, mark, legend, bar, options, skillName, bridgeName, nameHtml, nameText, idea, questionOf, mistakeOf, solveOf, visualOf, answerOf, isolateName, quote, listText } from './ui.js';
import { bridges } from '../core/skills.js';
import { dayNumber } from '../core/progress.js';
import {
  attention, bridgeOf, busiestBridge, hasData, holdChecks, HOLD_QUESTIONS, missingOf, opener, rankGaps, rankStarts, skillStats, sortStudents, stateOf, testTarget,
} from './model.js';

const ATTENTION_ROWS = 5;

// אותה שאלה נשארת גם אחרי רענון, וגם במסך ההקרנה, עד שמבקשים מספרים אחרים.
export function currentOpener(ctx) {
  const best = rankStarts(ctx.cls.students)[0];
  if (!best) return null;
  const key = `${best.skill}:${best.mistake}`;
  if (ctx.ui.opener?.key !== key) ctx.ui.opener = { key, ...opener(best) };
  return { stat: best, ...ctx.ui.opener };
}

export const reasonText = (r) => {
  if (r.type === 'gaps') return N('attention.gaps', r.count);
  if (r.type === 'concept') return T('attention.concept', { skill: skillName(r.skill) });
  if (r.type === 'late') return N('attention.late', r.count);
  if (r.type === 'quiet') return T('attention.quiet', { days: num(r.days) });
  return T('attention.notStarted');
};

export const holdAction = (ctx) => async (el) => {
  const { skill } = el.dataset;
  await ctx.change(() => ctx.src.assign({ kind: 'test', target: testTarget([skill], HOLD_QUESTIONS), title: T('hold.title', { skill: skillName(skill) }), due: null }), T('hold.done'), el);
};
export function holdRows(ctx) {
  if (!ctx.src.assign) return '';
  const checks = holdChecks(ctx.cls, dayNumber());
  if (!checks.length) return '';
  return html`<section class="hold" aria-labelledby="hold-title"><h2 id="hold-title">${T('hold.heading')}</h2><p class="muted">${T('hold.text')}</p>
    <ul class="rows">${checks.slice(0, 3).map(({ skill, who }) => html`<li><span class="grow"><b>${skillName(skill)}</b> <span class="muted">${N('hold.who', who.length)}</span></span>
      <button class="btn small" id="hold-${skill}" data-act="hold" data-skill="${skill}">${icon('plus')}${T('hold.assign')}</button></li>`)}</ul></section>`;
}

const LADDER = ['first', 'second', 'third'];
export function openerSteps(current) {
  const { example, board, stat } = current;
  const { q, shown, mistake, matched } = example;
  const count = matched && stat.mistake ? stat.mistakes[stat.mistake] : 0;
  const ask = html`<p class="ask">${questionOf(q)}</p><p>${T('opener.someone')} <strong class="said">${answerOf(shown)}</strong></p><p>${T('opener.discuss')}</p>`;
  const why = html`<p>${mistakeOf(q, mistake)}</p>`;
  return [
    { ask, why, body: html`${ask}<div class="why"><p><strong>${T('opener.why')}</strong> ${count ? N('opener.seen', count) : T('opener.common')}</p>${why}</div>` },
    { body: html`<p>${idea(stat.skill)}</p>${q.visual ? html`<div class="visual-box">${visualOf(q)}</div>` : solveOf(q)}` },
    { body: html`<p class="ask">${questionOf(board)}</p><details id="opener-answer"><summary>${T('opener.showAnswer')}</summary><p>${T('opener.answer')} ${answerOf(board.answer)}</p></details>` },
  ].map((step, i) => ({ ...step, title: T(`opener.${LADDER[i]}`), time: T(`opener.${LADDER[i]}Time`) }));
}

function tomorrow(ctx, current) {
  const { stat } = current;
  const kind = stat.kind ? T(`kind.${stat.kind}.lead`) : '';
  return html`<header class="page-head"><h1 tabindex="-1">${T('tomorrow.title', { skill: quote(skillName(stat.skill)) })}</h1>
      <p>${N('tomorrow.count', stat.base, { checked: num(stat.checked) })} ${stat.above.length ? T('tomorrow.above', { skills: listText(stat.above.slice(0, 3).map(skillName)) }) : ''} ${kind}</p></header>
    <div class="lead-grid">
      <section class="panel opener" aria-labelledby="opener-title"><h2 id="opener-title">${T('opener.title')}</h2>
        <ol class="opener-steps">${openerSteps(current).map((s) => html`<li><h3>${s.title} <span class="fine">${s.time}</span></h3>${s.body}</li>`)}</ol>
        <div class="row"><a class="btn plank" href="${ctx.to('opener')}">${icon('screen')}${T('opener.show')}</a>
          <button class="btn" id="new-numbers" data-act="numbers">${icon('refresh')}${T('opener.numbers')}</button>
          <a class="btn" href="${ctx.to('sheets', stat.skill)}">${icon('sheets')}${T('opener.sheet')}</a></div>
      </section>
      ${people(ctx)}
    </div>`;
}

function people(ctx) {
  const rows = attention(ctx.cls, Date.now());
  const all = ctx.ui.allPeople;
  const shown = all ? rows : rows.slice(0, ATTENTION_ROWS);
  return html`<section class="attention" aria-labelledby="attention-title"><h2 id="attention-title">${T('attention.title')}</h2>
    ${rows.length ? html`<ul class="rows">${shown.map(({ student, reasons }) => html`<li><a class="row-link" href="${ctx.to('students', student.id)}">
      <span><strong>${nameHtml(student)}</strong><span class="reason">${reasons.map(reasonText).join(' · ')}</span></span>${icon('next')}</a></li>`)}</ul>
      ${rows.length > ATTENTION_ROWS ? html`<button class="link" id="more-people" data-act="people" aria-expanded="${String(Boolean(all))}">${all ? T('attention.less') : T('attention.more', { n: num(rows.length) })}</button>` : ''}`
      : html`<p class="muted">${T('attention.none')}</p>`}
  </section>`;
}

function columns(ctx) {
  const id = ctx.ui.bridge ?? busiestBridge(ctx.cls.students).id;
  if (id !== 'all') return { id, skills: bridgeOf(id).skills };
  return { id, skills: skillStats(ctx.cls.students).filter((s) => s.checked).map((s) => s.skill) };
}

const cellState = (student, skill) => {
  const state = stateOf(student, skill);
  const kind = student.skills[skill]?.k;
  return state === 'missing' && kind ? T('map.stateKind', { state: T('state.missing'), kind: T(`kind.${kind}.name`) }) : T(`state.${state}`);
};

function gapMap(ctx, { id, skills }) {
  const sort = ctx.ui.sort ?? { by: 'gaps', down: true };
  const rows = sortStudents(ctx.cls.students, sort, skills);
  const direction = (by) => (sort.by === by ? (sort.down ? 'descending' : 'ascending') : 'none');
  const head = (by, label) => html`<th scope="col" role="columnheader" aria-sort="${direction(by)}"><button class="sort" data-act="sort" data-by="${by}" id="sort-${by}" tabindex="-1">${label}${sort.by === by ? icon(sort.down ? 'down' : 'up') : ''}</button></th>`;
  const sortValue = ['name', 'gaps', 'seen'].includes(sort.by) ? sort.by : 'skill';
  return html`<section class="map-section" aria-labelledby="map-title"><h2 id="map-title">${T('map.title')}</h2>
    <div class="filters"><div><label for="map-bridge">${T('map.bridge')}</label>
        <select id="map-bridge" class="field" data-change="bridge">${options([...bridges.map((b) => [b.id, bridgeName(b.id)]), ['all', T('map.all')]], id)}</select></div>
      <div><label for="map-sort">${T('map.sort')}</label>
        <select id="map-sort" class="field" data-change="sortBy">${options([['gaps', T('map.sortGaps')], ['name', T('map.sortName')], ['seen', T('map.sortSeen')], ...(sortValue === 'skill' ? [['skill', T('map.sortSkill', { skill: skillName(sort.by) })]] : [])], sortValue)}</select></div>
      ${legend()}</div>
    ${skills.length ? html`<div class="scroll" id="map-scroll" data-scroll>
      <table class="map" role="grid" aria-label="${T('map.title')}" aria-describedby="map-help" id="map" data-wide="${String(skills.length > 6)}">
        <thead><tr role="row">${head('name', T('map.student'))}${skills.map((s) => head(s, skillName(s)))}${head('gaps', T('map.gaps'))}</tr></thead>
        <tbody>${rows.map((student) => html`<tr role="row"><th scope="row" role="rowheader"><a href="${ctx.to('students', student.id)}" tabindex="-1" id="who-${student.id}">${nameHtml(student)}</a></th>
          ${skills.map((skill) => {
            const state = stateOf(student, skill);
            return html`<td role="gridcell"><button class="cell" data-s="${state}" data-act="cell" data-who="${student.id}" data-skill="${skill}" id="c-${student.id}-${skill}" tabindex="-1" aria-label="${T('map.cell', { name: nameText(student), skill: skillName(skill), state: cellState(student, skill) })}">${mark(state)}<span aria-hidden="true">${state === 'unknown' ? '' : T(`state.${state}`)}</span></button></td>`;
          })}<td role="gridcell" class="total" tabindex="-1">${num(missingOf(student, skills).length)}</td></tr>`)}</tbody>
      </table></div>
      <div class="cell-info" id="cell-info">${cellInfo(ctx)}</div>
      <p class="fine" id="map-help">${T('map.help')}</p>` : html`<p class="muted">${T('map.noSkills')}</p>`}
  </section>`;
}

function cellInfo(ctx, who = ctx.ui.cell?.who, skill = ctx.ui.cell?.skill) {
  const student = ctx.cls.students.find((s) => s.id === who);
  if (!student || !skill) return html`<p class="muted">${T('map.pick')}</p>`;
  const state = stateOf(student, skill);
  const kind = student.skills[skill]?.k;
  return html`<p>${mark(state)} <strong>${nameHtml(student)}</strong>, ${skillName(skill)}: ${cellState(student, skill)}. ${state === 'missing' && kind ? T(`kind.${kind}.text`) : ''}</p>
    <p class="row"><a href="${ctx.to('students', student.id)}" id="cell-link">${T('map.toStudent', { name: nameText(student) })}</a>${state === 'missing' ? html`<a href="${ctx.to('sheets', skill)}">${T('opener.sheet')}</a>` : ''}</p>`;
}

export function gapChart(ctx, skills, { links = true } = {}) {
  const total = ctx.cls.students.length;
  const stats = skillStats(ctx.cls.students, skills);
  const ranked = [...rankGaps(stats), ...stats.filter((s) => !s.missing && s.checked)];
  if (!ranked.length) return html`<p class="muted">${T('chart.none')}</p>`;
  return html`<ul class="chart">${ranked.map((s) => {
    const line = html`<span class="c-name">${skillName(s.skill)}</span><span class="c-bar">${bar(s.missing / total)}</span><span class="c-num"><b>${num(s.missing)}</b><span class="sr"> ${T('chart.of', { checked: num(s.checked) })}</span></span>`;
    if (!links || !s.missing) return html`<li><div class="c-row">${line}</div></li>`;
    const kinds = Object.entries(s.kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${T(`kind.${k}.name`)} ${num(n)}`).join(', ');
    return html`<li><details id="chart-${s.skill}"><summary class="c-row">${line}</summary><div class="c-more">
      <p>${T('chart.checked', { missing: num(s.missing), checked: num(s.checked) })} ${kinds ? T('chart.kinds', { kinds }) : ''}</p>
      <p>${s.who.map((w, i) => html`${i ? ', ' : ''}<a href="${ctx.to('students', w.id)}">${nameHtml(w)}</a>`)}</p>
      <p><a href="${ctx.to('sheets', s.skill)}">${T('chart.sheet', { skill: isolateName(skillName(s.skill)) })}</a></p></div></details></li>`;
  })}</ul>`;
}

// מקלדת: עצירת Tab אחת למפה כולה, וחצים בתוכה. ב-RTL חץ שמאלה הוא קדימה.
function gridKeys(main, ctx) {
  const grid = main.querySelector('#map');
  if (!grid) return;
  const matrix = [...grid.rows].map((row) => [...row.cells].map((cell) => cell.querySelector('button, a') ?? cell));
  const all = matrix.flat();
  const info = main.querySelector('#cell-info');
  const enterable = document.getElementById(ctx.ui.gridAt) ?? matrix[1]?.[1] ?? all[0];
  enterable.tabIndex = 0;
  const spot = (el) => {
    const y = matrix.findIndex((row) => row.includes(el));
    return [y, matrix[y]?.indexOf(el) ?? -1];
  };
  const preview = (el) => {
    const cell = el?.closest?.('.cell');
    if (cell && info.dataset.at !== cell.id) { info.dataset.at = cell.id; info.innerHTML = cellInfo(ctx, cell.dataset.who, cell.dataset.skill).text; }
  };
  grid.addEventListener('focusin', (event) => {
    for (const el of all) el.tabIndex = el === event.target ? 0 : -1;
    ctx.ui.gridAt = event.target.id || null;
    preview(event.target);
  });
  grid.addEventListener('pointerover', (event) => { if (event.pointerType === 'mouse') preview(event.target); });
  grid.addEventListener('pointerleave', () => { if (ctx.ui.cell) { info.dataset.at = ''; info.innerHTML = cellInfo(ctx).text; } });
  grid.addEventListener('keydown', (event) => {
    const [y, x] = spot(document.activeElement);
    if (y < 0) return;
    const last = matrix[y].length - 1;
    const [ny, nx] = {
      ArrowLeft: [y, x + 1], ArrowRight: [y, x - 1], ArrowDown: [y + 1, x], ArrowUp: [y - 1, x],
      Home: [event.ctrlKey ? 0 : y, 0], End: [event.ctrlKey ? matrix.length - 1 : y, last],
      PageDown: [Math.min(matrix.length - 1, y + 5), x], PageUp: [Math.max(0, y - 5), x],
    }[event.key] ?? [];
    const next = matrix[ny]?.[nx];
    if (ny === undefined) return;
    event.preventDefault();
    next?.focus();
  });
}

function waiting(ctx) {
  const { cls, src } = ctx;
  if (src.kind === 'local') {
    return html`<header class="page-head"><h1 tabindex="-1">${T('offline.emptyTitle')}</h1><p>${T('offline.emptyText')}</p></header><a class="btn plank" href="${ctx.to('add')}">${icon('plus')}${T('nav.add')}</a>`;
  }
  const joined = cls.students.length;
  return html`<header class="page-head"><h1 tabindex="-1">${joined ? T('waiting.joinedTitle') : T('waiting.title')}</h1>
      <p>${joined ? N('waiting.joinedText', joined) : T('waiting.text')}</p></header>
    <ol class="setup-steps">
      <li data-done="${String(joined > 0)}"><h2>${T('waiting.step1')}</h2><p>${T('waiting.step1Text', { code: isolateName(cls.code) })}</p><a class="btn ${joined ? '' : 'plank'}" href="${ctx.to('join')}">${icon('join')}${T('waiting.step1Do')}</a></li>
      <li data-done="${String(cls.assignments.length > 0)}"><h2>${T('waiting.step2')}</h2><p>${T('waiting.step2Text')}</p><a class="btn ${joined && !cls.assignments.length ? 'plank' : ''}" href="${ctx.to('assignments')}">${icon('assignments')}${T('waiting.step2Do')}</a></li>
      <li><h2>${T('waiting.step3')}</h2><p>${T('waiting.step3Text')}</p></li></ol>`;
}

export function view(ctx) {
  const { cls, ui } = ctx;
  if (!cls.students.some(hasData)) return { title: T('nav.overview'), body: waiting(ctx) };
  const current = currentOpener(ctx);
  const cols = columns(ctx);
  return {
    title: T('nav.overview'),
    after: (main) => gridKeys(main, ctx),
    actions: {
      numbers: () => { ui.opener = null; ctx.redraw(); },
      people: () => { ui.allPeople = !ui.allPeople; ctx.redraw(); },
      hold: holdAction(ctx),
      bridge: (el) => {
        ui.bridge = el.value;
        const skill = ui.sort && !['name', 'gaps', 'seen'].includes(ui.sort.by);
        if (skill) ui.sort = null;
        ctx.redraw();
      },
      sortBy: (el) => { if (el.value !== 'skill') ui.sort = { by: el.value, down: el.value !== 'name' }; ctx.redraw(); },
      sort: (el) => {
        const { by } = el.dataset;
        ui.sort = ui.sort?.by === by ? { by, down: !ui.sort.down } : { by, down: by !== 'name' };
        ctx.redraw();
      },
      cell: (el, event) => {
        ui.cell = { who: el.dataset.who, skill: el.dataset.skill };
        document.getElementById('cell-info').innerHTML = cellInfo(ctx).text;
        if (event.detail === 0) document.getElementById('cell-link')?.focus();
      },
    },
    body: html`${current ? tomorrow(ctx, current)
      : html`<header class="page-head"><h1 tabindex="-1">${T('tomorrow.noneTitle')}</h1><p>${T('tomorrow.noneText')}</p></header>${people(ctx)}`}
      ${holdRows(ctx)}
      ${gapMap(ctx, cols)}
      <section aria-labelledby="chart-title"><h2 id="chart-title">${T('chart.title', { bridge: cols.id === 'all' ? T('map.all') : bridgeName(cols.id) })}</h2>
        <p class="muted">${N('chart.scale', cls.students.length)}</p>${gapChart(ctx, cols.skills)}</section>`,
  };
}
