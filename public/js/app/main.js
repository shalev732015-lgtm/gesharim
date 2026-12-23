// אפליקציית התלמיד: ניתוב לפי ה-hash, וסרגל עליון.
import { bridges, skillIds } from '../core/skills.js';
import { loadContent, t } from '../core/content.js';
import { enter, show, stageOff, view } from './dom.js';
import { home, map } from './home.js';
import { mePage } from './me.js';
import { bridgeFlow } from './bridge.js';
import { skillFlow, refreshFlow, detectiveFlow, taskFlow, joinFlow, resumeFlow } from './tasks.js';
import * as sync from './sync.js';
import { hush } from './speak.js';

function route() {
  enter();
  hush();
  const [page = '', arg = ''] = location.hash.replace(/^#\/?/, '').split('/');
  const tab = page === 'map' ? 'map' : page === 'me' ? 'me' : 'home';
  document.querySelectorAll('[data-tab]').forEach((a) => (a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (page === 'map') return map(arg || null);
  if (page === 'me') return mePage();
  if (page === 'refresh') return refreshFlow();
  if (page === 'detective') return detectiveFlow();
  if (page === 'skill' && skillIds.includes(arg)) return skillFlow(arg);
  if (page === 'task' && arg) return taskFlow(arg);
  if (page === 'join' && arg) return joinFlow(arg);
  if (page === 'resume' && arg) return resumeFlow(arg);
  if (bridges.some((b) => b.id === page)) return bridgeFlow(page);
  return home();
}

function broken(error) {
  console.error(error);
  stageOff();
  view.innerHTML = `<div class="wrap work"><article class="ask"><h1>${t('errors.title')}</h1><p class="lead">${t('errors.text')}</p><a class="btn plank" href="#/">${t('nav.home')}</a></article></div>`;
}
const go = () => { Promise.resolve().then(route).catch(broken); };

document.querySelector('[data-theme-toggle]').addEventListener('click', () => window.look.set('theme', document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
// קישור הדילוג משתמש ב-hash, ולכן מעבירים את המיקוד בלי לשנות כתובת
document.querySelector('[data-skip-link]').addEventListener('click', (e) => { e.preventDefault(); view.focus(); });
try {
  await loadContent('skills', 'app');
  window.addEventListener('hashchange', go);
  go();
  // המשימות מהשרת מגיעות אחרי המסך הראשון, ומעדכנות רק את דף הבית
  if (await sync.pull() && ['', '#/', '#'].includes(location.hash)) go();
} catch (error) {
  console.error(error);
  show(`<div class="wrap work"><article class="ask"><h1>${document.body.dataset.error}</h1></article></div>`);
}
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js');
