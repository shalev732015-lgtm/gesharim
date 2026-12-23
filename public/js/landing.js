// דף הנחיתה: סיפור הגשר בגלילה, הדגמת הטעויות, והעולמות.
import { createScene } from './scene/scene.js';
import { loadContent, skillName, t, mistakeHtml } from './core/content.js';
import { bridges } from './core/skills.js';
import { classify } from './core/diagnosis.js';

const $ = (s) => document.querySelector(s);
const ease = (k) => 1 - (1 - k) ** 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// קישורים מהגרסה הראשונה של האתר ממשיכים לעבוד
const old = location.hash.match(/^#\/(.+)/);
if (old) location.replace(old[1] === 'class' || old[1].startsWith('sheet/') ? `/teacher${old[1] === 'class' ? '' : location.hash}` : `/app${location.hash}`);

$('[data-theme-toggle]').addEventListener('click', () => window.look.set('theme', document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));

await loadContent('skills');
const percent = bridges.find((b) => b.id === 'percent');
const named = (ids) => ids.map((id) => ({ id, name: skillName(id) }));

// ---------- הסיפור ----------
const story = $('.story');
const chapters = [...document.querySelectorAll('.chapter')];
const scene = createScene($('#stage'), { world: 'city', skills: named(percent.skills), roomy: true });
const GAP = 2; // הקרש שחסר בסיפור

function tell() {
  const box = story.getBoundingClientRect();
  const p = clamp(-box.top / (box.height - window.innerHeight));
  const at = p * chapters.length;
  const now = Math.min(chapters.length - 1, Math.floor(at));
  chapters.forEach((c, i) => { c.toggleAttribute('data-on', i === now); c.toggleAttribute('data-past', i < now); });
  // בפרק 1 נבנים הקרשים שלפני הפער ואחריו; בפרק 2 הקרש השלישי נופל; בפרק 4 הוא חוזר
  const build = (from, len = 0.55) => ease(clamp((at - from) / len));
  const fallen = at >= 2 && at < 4;
  const drops = [1, build(0.35), at < 2 ? build(0.7) : at < 4 ? 0 : build(4.05, 0.6), build(1.05), build(1.35)];
  const status = {};
  percent.skills.forEach((s, i) => { status[s] = drops[i] > 0.02 ? 'solid' : 'unknown'; });
  if (fallen) status[percent.skills[GAP]] = 'missing';
  if (at >= 4.65) status[percent.skills[GAP]] = 'fixed';
  scene.setStatus(status, at >= 3 && at < 4 ? percent.skills[GAP] : null);
  const b = scene.bankK();
  const stand = 0.3; // על הקרש השני, לפני הפער
  const k = at < 0.9 ? -b : at < 2 ? -b + (stand + b) * ease(clamp((at - 0.9) / 0.9)) : at < 4.75 ? stand : stand + (1 + b - stand) * clamp((at - 4.75) / 1.05);
  scene.mood(at >= 5.8 ? 'cheer' : fallen ? (at < 3 ? 'sad' : 'think') : 'idle');
  scene.scrub(k, drops);
  $('#stage').toggleAttribute('data-crossed', at >= 5.8);
}
let queued = false;
const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; tell(); }); } };
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', onScroll);
window.addEventListener('look', () => requestAnimationFrame(tell));
new ResizeObserver(() => requestAnimationFrame(tell)).observe($('#stage'));
tell();

// ---------- ההדגמה ----------
const question = { skill: 'percentChange', level: 2, p: { pct: 25, whole: 120, off: 30, answer: 90 }, answer: 90, wrongs: [[30, 'gaveDiscount'], [95, 'subtractedPercent'], [150, 'raised']] };
const reading = {
  90: ['נכון. הקרש הזה כנראה מחזיק.', 'שאלה נוספת ברמה גבוהה יותר תאשר את זה, ואז אפשר לדלג על כל מה שמתחתיו.', null],
  30: ['כמעט. החישוב נכון, אבל זה לא מה ששאלו.', null, 'percentChange'],
  95: ['כאן נראה בלבול בין אחוזים לשקלים.', null, 'percentOf'],
  150: ['כיוון הפוך.', null, 'percentChange'],
};
const box = $('.answers');
for (const value of [95, 90, 150, 30]) {
  const b = document.createElement('button');
  b.className = 'btn';
  b.type = 'button';
  b.textContent = value;
  b.setAttribute('aria-pressed', 'false');
  b.addEventListener('click', () => {
    box.querySelectorAll('.btn').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const { mistake } = classify(question, value);
    const [title, more, next] = reading[value];
    $('.read').innerHTML = `<p class="verdict">${title}</p><p>${mistake ? mistakeHtml(question, mistake) : more}</p>
      <ol class="mini-bridge">${percent.skills.map((s) => `<li data-s="${s === next ? 'ask' : next && percent.skills.indexOf(s) > percent.skills.indexOf(next) ? 'dim' : 'ok'}">${skillName(s)}</li>`).join('')}</ol>
      <p class="fine">${next ? `טעות אחת לא קובעת פער. השאלה הבאה תבדוק את „${skillName(next)}”.` : 'כך חוסכים שאלות על מה שכבר יודעים.'}</p>`;
  });
  box.append(b);
}

// ---------- מפת הכיתה לדוגמה ----------
$('[data-map]').innerHTML = [['נועה', '11111'], ['איתי', '11011'], ['מאיה', '11000'], ['עומר', '10000'], ['תמר', '11011'], ['כרים', '11111']]
  .map(([name, marks]) => `<tr><th scope="row">${name}</th>${[...marks].map((m) => (m === '1' ? '<td><span class="sr">במקום</span></td>' : '<td class="no">חסר</td>')).join('')}</tr>`).join('');

// ---------- העולמות ----------
const list = $('#worlds');
const lazy = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    lazy.unobserve(target);
    const bridge = bridges.find((b) => b.id === target.dataset.id);
    const s = createScene(target, { world: bridge.world, skills: named(bridge.skills), labels: false });
    s.setStatus(Object.fromEntries(bridge.skills.map((x) => [x, 'solid'])));
    s.walkTo(Math.floor(bridge.skills.length / 2));
  }
}, { rootMargin: '300px' });
list.innerHTML = bridges.map((b) => `<li><a href="/app#/${b.id}"><div data-id="${b.id}"></div><div class="cap"><b>${t(`bridges.${b.id}.name`)}</b><span>${t(`bridges.${b.id}.goal`)}</span></div></a></li>`).join('');
list.querySelectorAll('[data-id]').forEach((el) => lazy.observe(el));

const holder = document.createElement('div');
$('#finish').prepend(holder);
new IntersectionObserver(([e], me) => {
  if (!e.isIntersecting) return;
  me.disconnect();
  const f = createScene(holder, { world: 'islands', skills: named(bridges[0].skills), labels: false, roomy: true });
  f.setStatus(Object.fromEntries(bridges[0].skills.map((x, i) => [x, i === 2 ? 'missing' : 'solid'])));
  f.mood('think');
  f.walkTo(1);
}, { rootMargin: '-120px' }).observe($('#finish'));
