// הגשר: בונה סצנת SVG לפי גודל המקום בפיקסלים אמיתיים, ומנפיש קרשים, הליכה וחגיגה.
// ההליכה היא מימין לשמאל, ככיוון הקריאה בעברית.
import { palette, mix } from './color.js';
import { backdrop, seeded } from './worlds.js';
import { heroSvg } from './hero.js';

const n = (v) => Math.round(v * 10) / 10;
const still = () => window.look?.still() ?? false;
const wait = (ms) => new Promise((done) => setTimeout(done, still() ? 0 : ms));
let ids = 0;

function measure(W, H, count, roomy) {
  const bank = Math.max(roomy ? 64 : 38, Math.min(W * 0.13, 210));
  const deckY = H * (roomy ? 0.77 : 0.62);
  const depth = Math.max(16, Math.min(34, H * 0.065));
  const camber = Math.min(26, H * 0.045);
  const left = bank;
  const right = W - bank;
  return {
    W, H, bank, deckY, depth, camber, left, right, count,
    thick: Math.max(7, depth * 0.42),
    roomy,
    waterY: H * (roomy ? 0.9 : 0.8),
    horizon: H * (roomy ? 0.8 : 0.66),
    towerTop: H * (roomy ? 0.5 : 0.16),
    x: (k) => right - k * (right - left),
    y: (k) => deckY - camber * 4 * k * (1 - k),
    hero: roomy ? Math.max(84, Math.min(150, H * 0.17)) : Math.max(74, Math.min(150, H * 0.27)),
    unit: Math.min(H, W * 0.92) * (roomy ? 0.62 : 1),
  };
}

// לוח אחד: פאה עליונה בפרספקטיבה, חזית עם עובי, וקורות רוחב.
function plank(g, i) {
  const pad = 2.5 / (g.right - g.left);
  const [k0, k1] = [i / g.count + pad, (i + 1) / g.count - pad];
  const seg = (k1 - k0) * (g.right - g.left);
  const boards = Math.max(3, Math.round(seg / 24));
  const mid = g.W / 2;
  const front = (k) => [g.x(k), g.y(k) + g.depth / 2];
  const back = (k) => [mid + (g.x(k) - mid) * 0.975, g.y(k) - g.depth / 2];
  const p = (a) => a.map(n).join(' ');
  const rnd = seeded(i * 97 + 13);
  let body = '';
  for (let b = 0; b < boards; b++) {
    const a = k0 + ((k1 - k0) * b) / boards;
    const z = k0 + ((k1 - k0) * (b + 0.93)) / boards;
    const tone = ['#ffb629', '#ffc04a', '#f9aa14'][Math.floor(rnd() * 3)];
    const [fa, fz] = [front(a), front(z)];
    body += `<path d="M${p(fa)}L${p(back(a))}L${p(back(z))}L${p(fz)}z" fill="${tone}"/><path d="M${p(fa)}L${p(fz)}l0 ${n(g.thick)}L${n(fa[0])} ${n(fa[1] + g.thick)}z" fill="${mix(tone, '#7a4300', 0.42)}"/>`;
    const nail = [(fa[0] + fz[0]) / 2, (fa[1] + fz[1]) / 2 - 4];
    body += `<circle class="nail" cx="${n(nail[0])}" cy="${n(nail[1])}" r="1.6" fill="#8a5200"/>`;
  }
  const outline = `M${p(front(k0))}L${p(back(k0))}L${p(back(k1))}L${p(front(k1))}z`;
  const c = (k0 + k1) / 2;
  const [cx, cy] = [g.x(c), g.y(c)];
  return `<g class="slot-plank" data-i="${i}" style="--cx:${n(cx)}px;--cy:${n(cy)}px">
    <path class="ghost" d="${outline}"/>
    <g class="boards">${body}
      <path class="crack" d="M${n(cx + 7)} ${n(cy - g.depth / 2)}l-9 ${n(g.depth * 0.36)} 8 ${n(g.depth * 0.22)} -10 ${n(g.depth * 0.42)}"/>
      <g class="bolts">${[k0 + (k1 - k0) * 0.12, k1 - (k1 - k0) * 0.12].map((k) => `<circle cx="${n(g.x(k))}" cy="${n(g.y(k))}" r="${n(g.depth * 0.15)}"/>`).join('')}</g>
    </g></g>`;
}

function cables(g, side) {
  const dy = side === 'back' ? -g.depth * 0.55 : g.depth * 0.5;
  const inset = side === 'back' ? 0.975 : 1;
  const mid = g.W / 2;
  const X = (k) => mid + (g.x(k) - mid) * inset;
  const top = g.towerTop + (side === 'back' ? -g.depth * 0.35 : 0);
  const low = g.y(0.5) + dy - Math.max(16, g.H * 0.05);
  const cable = (k) => low + (top - low) * (2 * k - 1) ** 2;
  const steps = Math.max(8, Math.round((g.right - g.left) / 62));
  let hang = '';
  for (let i = 1; i < steps; i++) {
    const k = i / steps;
    hang += `M${n(X(k))} ${n(cable(k))}V${n(g.y(k) + dy)}`;
  }
  let d = `M${n(X(0))} ${n(top)}`;
  for (let i = 1; i <= 24; i++) d += `L${n(X(i / 24))} ${n(cable(i / 24))}`;
  const far = g.W * 0.4;
  const ends = `M${n(X(0))} ${n(top)}Q${n(X(0) + g.bank * 0.45)} ${n(top + (g.deckY - top) * 0.62)} ${n(X(0) + far)} ${n(g.deckY + dy + 20)}M${n(X(1))} ${n(top)}Q${n(X(1) - g.bank * 0.45)} ${n(top + (g.deckY - top) * 0.62)} ${n(X(1) - far)} ${n(g.deckY + dy + 20)}`;
  const w = Math.max(10, g.H * 0.024);
  const tower = [0, 1].map((k) => {
    const x = X(k);
    return `<path d="M${n(x - w / 2)} ${n(top - 8)}h${n(w)}L${n(x + w * 0.72)} ${n(g.H)}H${n(x - w * 0.72)}z" class="steel"/><path d="M${n(x + w * 0.12)} ${n(top - 8)}H${n(x + w / 2)}L${n(x + w * 0.72)} ${n(g.H)}H${n(x + w * 0.2)}z" class="steel-dark"/><rect x="${n(x - w * 0.8)}" y="${n(top - 14)}" width="${n(w * 1.6)}" height="8" rx="2" class="steel-dark"/>`;
  }).join('');
  return { svg: `<g class="cables ${side}"><path class="hang" d="${hang}"/><path class="cable" d="${ends}${d}"/></g>`, tower: `<g class="tower ${side}">${tower}</g>`, cable, X };
}

function wave(g, y, amp, len, fill, cls) {
  let d = `M${-len} ${n(y)}`;
  for (let x = -len; x < g.W + len; x += len) d += `q${n(len / 4)} ${-amp} ${n(len / 2)} 0t${n(len / 2)} 0`;
  return `<path class="wave ${cls}" style="--len:${len}px" d="${d}V${g.H + 10}H${-len}z" fill="${fill}"/>`;
}

function bank(g, side, c) {
  const s = side === 'start' ? 1 : -1;
  const edge = side === 'start' ? g.right : g.left;
  const out = side === 'start' ? g.W + 4 : -4;
  const y = g.deckY - g.depth / 2 - 2;
  const e = (v) => n(edge + v * s);
  return `<g class="bank"><path d="M${out} ${n(y)}H${e(-4)}L${e(-8)} ${n(y + g.depth)}L${e(6)} ${n(y + (g.H - y) * 0.34)}L${e(-6)} ${n(y + (g.H - y) * 0.62)}L${e(-16)} ${g.H + 4}H${out}z" fill="${c.rock}"/>
    <path d="M${out} ${n(y + g.depth)}L${e(g.bank * 0.5)} ${n(y + g.depth * 1.5)}L${e(g.bank * 0.28)} ${n(y + (g.H - y) * 0.45)}L${e(g.bank * 0.62)} ${n(y + (g.H - y) * 0.7)}L${e(g.bank * 0.4)} ${g.H + 4}H${out}z" fill="${c.rock2}"/>
    <path d="M${out} ${n(y - 7)}H${e(2)}q${-9 * s} 1 ${-8 * s} 8l${3 * s} ${n(g.depth * 0.9)}q${9 * s} 5 ${15 * s} -3 ${8 * s} 11 ${19 * s} 2 ${9 * s} 9 ${20 * s} 0T${out} ${n(y + g.depth * 0.8)}z" fill="${c.top}"/></g>`;
}

const cloud = (x, y, s, fill, i) => `<g class="cloud" style="--i:${i}"><g transform="translate(${n(x)} ${n(y)}) scale(${n(s)})" fill="${fill}"><path d="M-46 12a15 15 0 0 1 4-29 24 24 0 0 1 44-7 19 19 0 0 1 30 14 11.5 11.5 0 0 1 4 22z"/></g></g>`;

function draw(id, g, world, c) {
  const u = g.unit;
  const bg = backdrop(world, g.W, g.horizon + 4, u, c);
  const rnd = seeded(41);
  const stars = c.night ? Array.from({ length: Math.round(g.W / 14) }, () => `<circle cx="${n(rnd(0, g.W))}" cy="${n(rnd(0, g.H * 0.55))}" r="${n(rnd(0.6, 1.9))}" opacity="${n(rnd(0.4, 1))}"/>`).join('') : '';
  const [back, front] = [cables(g, 'back'), cables(g, 'front')];
  const flags = Array.from({ length: 15 }, (_, i) => {
    const k = (i + 1) / 16;
    return `<path class="flag" style="--i:${i}" d="M${n(front.X(k) - 7)} ${n(front.cable(k))}h14l-7 15z" fill="${['#ffb629', '#1b93a5', '#ffffff'][i % 3]}"/>`;
  }).join('');
  const r = Math.max(22, g.H * 0.075);
  return `<svg class="scene-svg" viewBox="0 0 ${g.W} ${g.H}" width="${g.W}" height="${g.H}" aria-hidden="true" focusable="false">
    <defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.sky[0]}"/><stop offset=".48" stop-color="${c.sky[1]}"/><stop offset=".78" stop-color="${c.sky[2]}"/></linearGradient>
      <radialGradient id="${id}g"><stop offset="0" stop-color="${c.sun}" stop-opacity=".85"/><stop offset="1" stop-color="${c.sun}" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.water[0]}"/><stop offset="1" stop-color="${c.water[2]}"/></linearGradient></defs>
    <rect width="${g.W}" height="${g.H}" fill="url(#${id}s)"/><g class="stars" fill="#fff">${stars}</g>
    <g class="sun"><circle r="${n(r * 3.2)}" fill="url(#${id}g)"/><circle r="${n(r)}" fill="${c.sun}"/>${c.night && world !== 'space' ? `<circle cx="${n(r * 0.4)}" cy="${n(-r * 0.2)}" r="${n(r * 0.86)}" fill="${c.sky[0]}"/>` : ''}</g>
    <g class="lay" style="--p:.25">${cloud(g.W * 0.2, g.H * 0.17, g.H / 460, c.cloud, 0)}${cloud(g.W * 0.56, g.H * 0.1, g.H / 640, c.cloud, 1)}${g.roomy ? '' : cloud(g.W * 0.86, g.H * 0.24, g.H / 520, c.cloud, 2)}</g>
    <g class="lay" style="--p:.45">${bg.far}</g><g class="lay" style="--p:.8">${bg.mid}</g>
    <rect y="${n(g.horizon)}" width="${g.W}" height="${n(g.H - g.horizon)}" fill="url(#${id}w)"/>
    <g class="glints" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".45">${Array.from({ length: 9 }, (_, i) => `<path style="--i:${i}" d="M${n(rnd(g.left, g.right))} ${n(g.horizon + rnd(8, (g.waterY - g.horizon) * 0.9))}h${n(rnd(14, 44))}"/>`).join('')}</g>
    ${back.tower}${back.svg}
    <g class="deck">${Array.from({ length: g.count }, (_, i) => plank(g, i)).join('')}</g>
    ${bank(g, 'start', c)}${bank(g, 'end', c)}
    <g class="hero" data-mood="idle"><g class="hero-scale" transform="scale(${n((g.hero / 160) * 100) / 100}) translate(-60 -155)">${heroSvg(world)}</g></g>
    ${front.tower}${front.svg}<g class="flags">${flags}</g>
    ${wave(g, g.waterY, 5, 130, mix(c.water[0], '#ffffff', 0.12), 'w1')}<g class="debris"></g>${wave(g, g.waterY + (g.H - g.waterY) * 0.3, 6, 170, c.water[1], 'w2')}${wave(g, g.waterY + (g.H - g.waterY) * 0.62, 6, 210, c.water[2], 'w3')}
    <g class="fx"></g></svg>`;
}

export function createScene(host, { world = 'islands', skills = [], labels = true, roomy = false, onPick = null } = {}) {
  const id = `sc${++ids}`;
  let state = { world, skills, status: {}, current: null, at: -1, mood: 'idle' };
  let g = null;
  let walkFrame = 0;
  host.classList.add('scene');
  host.innerHTML = `<div class="scene-art"></div>${labels ? '<ol class="scene-labels"></ol>' : ''}`;
  const art = host.querySelector('.scene-art');
  const list = host.querySelector('.scene-labels');
  const el = (s) => art.querySelector(s);
  const all = (s) => [...art.querySelectorAll(s)];

  // at: מקום הדמות. ‎-1 היא הגדה הראשונה, count היא הגדה השנייה.
  const spot = (at) => {
    if (at < 0) return -(g.bank * 0.42) / (g.right - g.left);
    if (at >= g.count) return 1 + (g.bank * 0.42) / (g.right - g.left);
    return (at + 0.5) / g.count;
  };
  const setHero = (k) => {
    state.k = k;
    const inside = Math.min(1, Math.max(0, k));
    el('.hero').style.transform = `translate(${n(g.x(k))}px, ${n(g.y(inside) + (k === inside ? 2 : 0))}px)`;
    // השמש עולה ככל שמתקדמים
    const t = Math.min(1, Math.max(0, k));
    const tall = roomy && g.W < 760; // במסך צר הטקסט תופס את השמיים, ולכן השמש נשארת מעל האופק
    el('.sun').style.transform = `translate(${n(g.W * (roomy ? 0.36 - 0.24 * t : 0.86 - 0.62 * t))}px, ${n(g.H * (tall ? 0.6 : 0.5 - 0.3 * Math.sin((0.25 + t * 0.5) * Math.PI)))}px)${tall ? ' scale(.6)' : ''}`;
  };

  function paint() {
    all('.slot-plank').forEach((p, i) => { p.dataset.s = state.status[state.skills[i]?.id] ?? 'unknown'; p.toggleAttribute('data-current', state.skills[i]?.id === state.current); });
    list?.querySelectorAll('li').forEach((li, i) => {
      const s = state.skills[i];
      li.dataset.s = state.status[s.id] ?? 'unknown';
      li.toggleAttribute('data-current', s.id === state.current);
      const word = li.querySelector('.sr');
      if (word) word.textContent = s.words?.[s.id === state.current ? 'current' : li.dataset.s] ?? '';
    });
    const fallen = state.skills.map((s, i) => [state.status[s.id], i]).filter(([s]) => s === 'missing');
    el('.debris').innerHTML = fallen.map(([, i]) => {
      const x = g.x((i + 0.5) / g.count);
      const w = Math.max(0, Math.min(70, (g.right - g.left) / g.count * 0.5)); // 0 כשהסצנה עוד מוסתרת
      return `<g class="drift" style="--i:${i}"><g transform="translate(${n(x)} ${n(g.waterY + 1)}) rotate(${i % 2 ? 7 : -9})"><rect x="${n(-w / 2)}" y="-5" width="${n(w)}" height="8" rx="2" fill="#e09a1a"/><rect x="${n(-w / 2)}" y="1" width="${n(w)}" height="4" rx="2" fill="#a86200"/></g></g>`;
    }).join('');
    el('.hero').dataset.mood = state.mood;
    host.toggleAttribute('data-crossed', state.at >= g.count);
  }

  function build() {
    const box = art.getBoundingClientRect();
    const [W, H] = [Math.round(box.width), Math.round(box.height)];
    if (!W || !H) return;
    g = measure(W, H, Math.max(1, state.skills.length), roomy);
    const c = palette(state.world, document.documentElement.dataset.theme === 'dark');
    cancelAnimationFrame(walkFrame);
    art.innerHTML = draw(id, g, state.world, c);
    host.style.setProperty('--water', c.water[2]);
    host.style.setProperty('--deck', `${n(g.deckY + g.depth / 2 + g.thick + 6)}px`);
    host.style.setProperty('--bank', `${n(g.bank)}px`);
    setHero(spot(state.at));
    paint();
  }

  function buildLabels() {
    if (!list) return;
    list.innerHTML = '';
    for (const s of state.skills) {
      const li = document.createElement('li');
      const node = document.createElement(onPick ? 'button' : 'span');
      node.className = 'tag';
      if (onPick) { node.type = 'button'; node.addEventListener('click', () => onPick(s.id)); }
      const name = document.createElement('span');
      name.textContent = s.name;
      const word = document.createElement('span');
      word.className = 'sr';
      node.append(name, word);
      li.append(node);
      list.append(li);
    }
  }

  const splash = (x, y, color, count = 10) => {
    if (still()) return;
    const fx = el('.fx');
    for (let i = 0; i < count; i++) {
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('r', String(2 + Math.random() * 3));
      dot.setAttribute('fill', color);
      fx.append(dot);
      const a = Math.PI * (0.1 + 0.8 * Math.random());
      const d = 24 + Math.random() * 40;
      dot.animate([{ transform: `translate(${x}px, ${y}px)`, opacity: 0.9 }, { transform: `translate(${x + Math.cos(a) * d}px, ${y - Math.sin(a) * d * 0.7}px)`, opacity: 0 }], { duration: 520 + Math.random() * 260, easing: 'cubic-bezier(.1,.7,.3,1)' }).finished.finally(() => dot.remove());
    }
  };

  const api = {
    setBridge({ world: w = state.world, skills: s, status = {}, current = null, at = -1 }) {
      const same = w === state.world && s.map((x) => x.id).join() === state.skills.map((x) => x.id).join();
      state = { ...state, world: w, skills: s, status: { ...status }, current };
      if (!same || !g) { state.at = at; buildLabels(); build(); return Promise.resolve(); }
      paint();
      return api.walkTo(at);
    },
    setStatus(status, current = null) { state.status = { ...state.status, ...status }; state.current = current; if (g) paint(); },
    mood(m) { state.mood = m; if (g) el('.hero').dataset.mood = m; },
    walkTo(at) {
      state.at = at;
      if (!g) return Promise.resolve();
      const [from, to] = [state.k ?? spot(-1), spot(at)];
      const hero = el('.hero');
      cancelAnimationFrame(walkFrame);
      host.toggleAttribute('data-crossed', false);
      if (still() || Math.abs(from - to) < 0.004) { setHero(to); hero.dataset.mood = state.mood; host.toggleAttribute('data-crossed', at >= g.count); return Promise.resolve(); }
      const time = Math.min(2400, 420 + Math.abs(to - from) * 2600);
      hero.dataset.mood = 'walk';
      hero.toggleAttribute('data-back', to < from);
      return new Promise((done) => {
        const t0 = performance.now();
        const step = (now) => {
          if (!g || !hero.isConnected) return done();
          const t = Math.min(1, (now - t0) / time);
          setHero(from + (to - from) * (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2));
          if (t < 1) { walkFrame = requestAnimationFrame(step); return undefined; }
          hero.removeAttribute('data-back');
          hero.dataset.mood = state.mood;
          host.toggleAttribute('data-crossed', at >= g.count);
          return done();
        };
        walkFrame = requestAnimationFrame(step);
      });
    },
    async place(skill, status = 'fixed') {
      const i = state.skills.findIndex((s) => s.id === skill);
      state.status[skill] = status;
      if (!g || i < 0) return;
      paint();
      if (still()) return;
      const boards = all('.slot-plank')[i].querySelector('.boards');
      await boards.animate([
        { transform: `translateY(${-g.H * 0.62}px) rotate(-11deg)`, opacity: 0, offset: 0 }, { opacity: 1, offset: 0.2 },
        { transform: 'translateY(0) rotate(0)', offset: 0.62, easing: 'ease-out' }, { transform: 'translateY(-9px) rotate(1.2deg)', offset: 0.76, easing: 'ease-in' }, { transform: 'none', opacity: 1, offset: 1 },
      ], { duration: 820, easing: 'cubic-bezier(.5,0,.9,.6)' }).finished.catch(() => {});
      const k = (i + 0.5) / g.count;
      splash(g.x(k), g.y(k) + g.depth / 2, '#ffd98a', 14);
      el('.deck')?.animate([{ transform: 'none' }, { transform: 'translateY(4px)' }, { transform: 'translateY(-2px)' }, { transform: 'none' }], { duration: 340, easing: 'ease-out' });
    },
    async celebrate() {
      if (!g) return;
      state.mood = 'cheer';
      el('.hero').dataset.mood = 'cheer';
      host.toggleAttribute('data-crossed', true);
      if (still()) return;
      const fx = el('.fx');
      const colors = ['#ffb629', '#ef5b3f', '#1b93a5', '#ffffff', '#67dba6'];
      for (let i = 0; i < 70; i++) {
        const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        r.setAttribute('width', '12'); r.setAttribute('height', '5'); r.setAttribute('rx', '1.5'); r.setAttribute('fill', colors[i % 5]);
        fx.append(r);
        const x = Math.random() * g.W;
        const spin = (Math.random() - 0.5) * 900;
        r.animate([{ transform: `translate(${x}px, -20px) rotate(0)` }, { transform: `translate(${x + (Math.random() - 0.5) * 160}px, ${g.H + 20}px) rotate(${spin}deg)` }], { duration: 1700 + Math.random() * 1500, delay: Math.random() * 700, easing: 'cubic-bezier(.3,.2,.7,1)', fill: 'backwards' }).finished.finally(() => r.remove());
      }
      await wait(1500);
    },
    // שליטה רציפה, לאנימציית הגלילה בדף הנחיתה
    scrub(k, drops) {
      if (!g) return;
      const hero = el('.hero');
      const moving = Math.abs((state.k ?? 0) - k) > 0.0004;
      setHero(k);
      hero.dataset.mood = moving ? 'walk' : state.mood;
      clearTimeout(api.rest);
      api.rest = setTimeout(() => { if (g) el('.hero').dataset.mood = state.mood; }, 140);
      all('.slot-plank').forEach((p, i) => {
        if (drops[i] === undefined) return;
        const t = Math.min(1, Math.max(0, drops[i]));
        const boards = p.querySelector('.boards');
        boards.style.transform = t >= 1 ? '' : `translateY(${n(-(1 - t) * (1 - t) * g.H * 0.75)}px) rotate(${n((1 - t) * (i % 2 ? 14 : -14))}deg)`;
        boards.style.opacity = t <= 0 ? '0' : String(Math.min(1, t * 3));
      });
    },
    bankK: () => (g ? (g.bank * 0.42) / (g.right - g.left) : 0.05),
    get size() { return g; },
    destroy() { watch.disconnect(); window.removeEventListener('look', build); cancelAnimationFrame(walkFrame); g = null; },
  };

  // תזוזת עומק עדינה לפי העכבר
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    host.addEventListener('pointermove', (e) => {
      if (still()) return;
      const box = host.getBoundingClientRect();
      host.style.setProperty('--mx', `${n(((e.clientX - box.left) / box.width - 0.5) * -22)}px`);
    });
    host.addEventListener('pointerleave', () => host.style.setProperty('--mx', '0px'));
  }
  let last = '';
  const watch = new ResizeObserver(() => {
    const box = art.getBoundingClientRect();
    const key = `${Math.round(box.width)}x${Math.round(box.height)}`;
    if (key !== last) { last = key; build(); }
  });
  buildLabels();
  build();
  watch.observe(art);
  window.addEventListener('look', build);
  return api;
}
