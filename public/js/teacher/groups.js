// קבוצות למידה: לפי הפער הבסיסי המשותף, עם אפשרות להעביר תלמידים ידנית.
import { html } from './html.js';
import { T, N, icon, copy, options, skillName, nameHtml, nameText, empty, idea, say } from './ui.js';
import { autoGroups, hasData, READY, UNTESTED } from './model.js';
import { groupPrefs, saveGroupPrefs } from './source.js';

export const groupsOf = (ctx) => {
  const { max, moves } = groupPrefs(ctx.route.ref);
  return autoGroups(ctx.cls.students, max, moves);
};

export const groupName = (g) => {
  if (g.key === READY) return T('groups.ready');
  if (g.key === UNTESTED) return T('groups.untested');
  return g.of > 1 ? T('groups.numbered', { skill: skillName(g.skill), n: g.n }) : skillName(g.skill);
};

const asText = (ctx, groups) => [
  T('groups.copyTitle', { name: ctx.cls.name }),
  ...groups.filter((g) => g.members.length).map((g) => `${groupName(g)}: ${g.members.map((m) => m.name).join(', ')}`),
].join('\n');

export function view(ctx) {
  const { cls, ui } = ctx;
  const { ref } = ctx.route;
  const { max, moves } = groupPrefs(ref);
  if (!cls.students.some(hasData)) {
    return { title: T('nav.groups'), body: html`<header class="page-head"><h1 tabindex="-1">${T('nav.groups')}</h1></header>${empty(T('groups.emptyTitle'), T('groups.emptyText'), html`<a class="btn plank" href="${ctx.to()}">${T('groups.emptyDo')}</a>`)}` };
  }
  const groups = groupsOf(ctx);
  const shown = groups.filter((g) => g.members.length || (ui.moving && g.skill));
  const moved = Object.keys(moves).length;
  return {
    title: T('nav.groups'),
    actions: {
      max: (el) => { saveGroupPrefs(ref, { max: Number(el.value), moves: {} }); if (moved) say(T('groups.resetDone')); ctx.redraw(); },
      moving: () => { ui.moving = !ui.moving; ctx.redraw(); },
      move: (el) => {
        const student = cls.students.find((s) => s.id === el.dataset.id);
        const target = groups.find((g) => g.key === el.value);
        saveGroupPrefs(ref, { max, moves: { ...moves, [student.id]: target.key } });
        ctx.redraw();
        say(T('groups.moved', { name: nameText(student), group: groupName(target) }));
      },
      reset: () => { saveGroupPrefs(ref, { max, moves: {} }); ctx.redraw(); say(T('groups.resetDone')); document.querySelector('#main h1').focus(); },
      copy: () => copy(asText(ctx, groups), T('groups.copied')),
    },
    body: html`<header class="page-head"><h1 tabindex="-1">${T('nav.groups')}</h1><p>${T('groups.lead')}</p></header>
      <div class="filters no-print"><div><label for="max">${T('groups.max')}</label><select id="max" class="field" data-change="max">${options([2, 3, 4, 5, 6, 8, 12].map((n) => [n, N('common.students', n)]), max)}</select></div>
        <button class="btn" id="moving" data-act="moving" aria-pressed="${String(Boolean(ui.moving))}">${icon('edit')}${T(ui.moving ? 'groups.moveDone' : 'groups.move')}</button>
        ${moved ? html`<button class="btn" id="reset" data-act="reset">${icon('refresh')}${T('groups.reset')}</button>` : ''}
        <span class="push"></span><button class="btn" id="copy" data-act="copy">${icon('copy')}${T('groups.copy')}</button><button class="btn" data-act="print">${icon('print')}${T('common.print')}</button></div>
      <p class="print-only"><bdi>${cls.name}</bdi></p>
      <ul class="groups">${shown.map((g) => html`<li data-kind="${g.skill ? 'gap' : g.key}">
        <div class="g-head"><h2>${groupName(g)}</h2><p class="muted">${N('common.students', g.members.length)}</p>
          ${g.skill ? html`<p class="g-idea">${idea(g.skill)}</p><p class="no-print"><a href="${ctx.to('sheets', g.skill)}">${T('groups.sheet')}</a></p>`
            : html`<p class="g-idea">${T(g.key === READY ? 'groups.readyText' : 'groups.untestedText')}</p>`}</div>
        ${g.members.length ? html`<ul class="members">${g.members.map((m) => html`<li><a href="${ctx.to('students', m.id)}">${nameHtml(m)}</a>${moves[m.id] === g.key ? html` <span class="fine">${T('groups.manual')}</span>` : ''}
          ${ui.moving ? html`<label class="sr" for="move-${m.id}">${T('groups.moveTo', { name: nameText(m) })}</label><select id="move-${m.id}" class="field" data-change="move" data-id="${m.id}">${options(groups.map((x) => [x.key, groupName(x)]), g.key)}</select>` : ''}</li>`)}</ul>`
          : html`<p class="muted">${T('groups.nobody')}</p>`}
      </li>`)}</ul>
      <p class="fine no-print">${T('groups.note')}</p>`,
  };
}
