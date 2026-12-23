// ציור מסך, אירועים, והסצנה המשותפת לכל המסכים.
import { createScene } from '../scene/scene.js';
import { heroPortrait } from '../scene/hero.js';
import { skillName, t } from '../core/content.js';

export const view = document.getElementById('view');
const stage = document.getElementById('stage');
let scene = null;
let visit = 0;

// כל מעבר מסך פותח ביקור חדש. פעולה שהמתינה מהמסך הקודם פשוט לא ממשיכה.
export const enter = () => { visit += 1; };
export function still(promise) {
  const mine = visit;
  return new Promise((resolve, reject) => {
    Promise.resolve(promise).then((v) => mine === visit && resolve(v), (e) => mine === visit && reject(e));
  });
}

export function show(html, { focus = 'h1', layout = 'page' } = {}) {
  view.dataset.layout = layout;
  view.innerHTML = html;
  const target = focus && view.querySelector(focus);
  if (target) {
    if (!target.matches('input, button, a, select')) target.tabIndex = -1;
    // במסך מגע לא פותחים מקלדת לבד: היא מסתירה את השאלה
    if (!(target.matches('input') && matchMedia('(pointer: coarse)').matches)) target.focus({ preventScroll: true });
  }
}

export const $ = (selector) => view.querySelector(selector);
export const on = (selector, handler, event = 'click') => view.querySelectorAll(selector).forEach((el) => el.addEventListener(event, (e) => handler(e, el)));
// ממתין ללחיצה על אחד הכפתורים ומחזיר את הערך של data-go
export const choice = (selector = '[data-go]') => still(new Promise((resolve) => on(selector, (e, el) => { e.preventDefault(); resolve(el.dataset.go ?? true); })));

export const labelled = (skills) => skills.map((id) => ({ id, name: skillName(id), words: { solid: t('status.solid'), fixed: t('status.fixed'), missing: t('status.missing'), cracked: t('status.cracked'), unknown: t('status.unknown'), current: t('status.current') } }));

export function stageOn({ world, skills, status = {}, current = null, at = -1, mood = 'idle' }) {
  stage.hidden = false;
  if (!scene) scene = createScene(stage, { world, skills: labelled(skills) });
  scene.mood(mood);
  return scene.setBridge({ world, skills: labelled(skills), status, current, at });
}
export function stageOff() { stage.hidden = true; }
export const theScene = () => scene;

export const portrait = (world = 'islands') => `<span class="face" aria-hidden="true">${heroPortrait(world)}</span>`;
export const planksHtml = (skills, status) => `<span class="planks" aria-hidden="true">${skills.map((s) => `<i data-s="${status(s)}"></i>`).join('')}</span>`;

const paths = {
  hint: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.7.6 1 1.3 1 2.1h5c0-.8.3-1.5 1-2.1A6 6 0 0 0 12 3z"/>',
  simple: '<path d="M4 6h16M4 12h10M4 18h6"/>',
  other: '<path d="M20 7H9a5 5 0 0 0 0 10h3M16 3l4 4-4 4"/>',
  life: '<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
  how: '<path d="M4 6h.01M4 12h.01M4 18h.01M9 6h11M9 12h11M9 18h11"/>',
  similar: '<path d="M8 8h12v12H8zM4 16V4h12"/>',
  say: '<path d="M4 10v4h4l5 4V6L8 10zM17 9a4 4 0 0 1 0 6"/>',
  check: '<path d="m5 13 4 4L19 7"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14.5 4L20 15M20 20v-5h-5"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>',
  flag: '<path d="M6 21V4h11l-2 4 2 4H6"/>',
  lock: '<path d="M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3"/>',
  next: '<path class="flip" d="m9 6 6 6-6 6"/>',
};
export const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
