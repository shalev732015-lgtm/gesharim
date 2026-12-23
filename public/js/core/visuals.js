// איורים קטנים ב-SVG שמלווים את ההסברים. הם קישוטיים: כל המידע נמצא גם בטקסט.
// יוצא מן הכלל: דיאגרמת עמודות. שם הנתונים נדרשים לתשובה, ולכן היא מקבלת תיאור מלא לקורא מסך.
import { t } from './content.js';

const num = (n) => String(n).replace('-', '−');
// direction: בדף מימין לשמאל, בלי זה המינוס נכתב בצד הלא נכון של המספר.
const svg = (w, h, body, label = '') =>
  `<svg class="visual" direction="ltr" viewBox="0 0 ${w} ${h}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'} focusable="false">${body}</svg>`;
const text = (x, y, value, cls = '') => `<text x="${x}" y="${y}" class="${cls}">${value}</text>`;

function cells(x, y, w, h, count, filled) {
  const cw = w / count;
  return Array.from({ length: count }, (_, i) =>
    `<rect x="${x + i * cw}" y="${y}" width="${cw}" height="${h}" class="${i < filled ? 'on' : 'off'}"/>`,
  ).join('');
}

const draw = {
  grid({ rows, cols }) {
    const s = Math.min(24, 260 / Math.max(rows, cols));
    const x = (360 - cols * s) / 2;
    let body = '';
    for (let r = 0; r < rows; r++) body += cells(x, 10 + r * s, cols * s, s, cols, cols);
    const h = rows * s;
    body += text(180, h + 34, cols) + text(x - 18, 16 + h / 2, rows);
    return svg(360, h + 44, body);
  },

  twoBars({ n, d, k }) {
    return svg(360, 170,
      cells(20, 14, 320, 44, d, n) + text(180, 78, `${n}/${d}`) +
      cells(20, 96, 320, 44, d * k, n * k) + text(180, 162, `${n * k}/${d * k}`));
  },

  bar({ n, d, m }) {
    const cw = 320 / d;
    const labels = Array.from({ length: d }, (_, i) => text(20 + cw * (i + 0.5), 47, m)).join('');
    return svg(360, 100, cells(20, 14, 320, 52, d, n) + labels + text(20 + (cw * n) / 2, 90, n * m, 'strong'));
  },

  percent({ pct, whole, part }) {
    const w = (320 * pct) / 100;
    return svg(360, 110,
      `<rect x="20" y="30" width="320" height="48" class="off"/><rect x="20" y="30" width="${w}" height="48" class="on"/>` +
      text(20, 20, '0%') + text(20 + w, 20, `${pct}%`) + (pct < 88 ? text(340, 20, '100%') : '') +
      text(20, 100, '0') + text(20 + w, 100, num(part), 'strong') + (pct < 88 ? text(340, 100, whole) : ''));
  },

  line({ from, to }) {
    const min = Math.min(from, to, 0) - 1;
    const max = Math.max(from, to, 0) + 1;
    const at = (v) => 20 + ((v - min) / (max - min)) * 320;
    const step = [1, 2, 5, 10].find((n) => (max - min) / n <= 14) ?? 20;
    let body = '<line x1="8" y1="82" x2="352" y2="82" class="axis"/>';
    // הנקודות החשובות קודמות, ושאר המספרים נכתבים רק אם יש להם מקום.
    const shown = [];
    const label = (v, cls) => {
      if (shown.some((k) => Math.abs(at(k) - at(v)) < 22)) return;
      shown.push(v);
      body += text(at(v), 108, num(v), cls);
    };
    [from, to].forEach((v) => label(v, 'strong'));
    label(0, '');
    for (let v = min; v <= max; v++) {
      const main = v % step === 0;
      if (!main && v !== from && v !== to) continue;
      body += `<line x1="${at(v)}" y1="76" x2="${at(v)}" y2="88" class="axis"/>`;
      if (main) label(v, '');
    }
    const a = at(from);
    const b = at(to);
    const dir = b > a ? 1 : -1;
    body += `<path d="M${a} 72 Q${(a + b) / 2} ${72 - Math.min(110, Math.abs(b - a) * 0.7 + 16)} ${b} 70" class="jump"/>`;
    body += `<path d="M${b - dir * 9} 62 L${b} 71 L${b + dir * 3} 58" class="jump"/>`;
    return svg(360, 118, body);
  },

  area({ a, b, k = 1 }) {
    const x = (n) => `${n === 1 ? '' : n}x`;
    return svg(360, 140,
      `<rect x="50" y="34" width="170" height="70" class="off"/><rect x="220" y="34" width="110" height="70" class="on"/>` +
      text(135, 24, x(k)) + text(275, 24, b) + text(32, 75, a) +
      text(135, 75, x(a * k), 'strong') + text(275, 75, a * b, 'strong'));
  },

  // find: הצלע שמחפשים. ברירת המחדל היא היתר.
  triangle({ a, b, c = '?', find = 'c' }) {
    const s = Math.min(220 / a, 140 / b);
    const w = a * s;
    const h = b * s;
    const x = (360 - w) / 2;
    const y = 16 + h;
    return svg(360, h + 52,
      `<path d="M${x} ${y} H${x + w} L${x} ${y - h} Z" class="shape"/>` +
      `<path d="M${x} ${y - 14} h14 v14" class="axis"/>` +
      text(x + w / 2, y + 26, a) + text(x - 20, y - h / 2 + 6, ...(find === 'b' ? ['?', 'strong'] : [b])) +
      text(x + w / 2 + 18, y - h / 2 - 6, ...(find === 'c' ? ['?', 'strong'] : [c])));
  },

  rect({ a, b, find }) {
    const s = Math.min(240 / a, 130 / b);
    const x = (360 - a * s) / 2;
    return svg(360, b * s + 44,
      `<rect x="${x}" y="10" width="${a * s}" height="${b * s}" class="shape"/>` +
      text(180, b * s + 36, a) + text(x - 20, 16 + (b * s) / 2, ...(find === 'b' ? ['?', 'strong'] : [b])));
  },

  triHeight({ a, h, find }) {
    const s = Math.min(260 / a, 140 / h);
    const x = (360 - a * s) / 2;
    const top = x + a * s * 0.36;
    const y = 12 + h * s;
    return svg(360, y + 34,
      `<path d="M${x} ${y} H${x + a * s} L${top} 12 Z" class="shape"/>` +
      `<path d="M${top} 12 V${y}" class="dash"/><path d="M${top} ${y - 12} h12 v12" class="axis"/>` +
      text(180, y + 26, a) + text(top + 16, 12 + h * s * 0.62, find === 'h' ? '?' : h, 'strong'));
  },

  // all: כשנתון הגובה הכולל במקום גובה המשולש.
  house({ w, h, roof, all }) {
    const s = Math.min(220 / w, 190 / (h + roof));
    const x = (360 - w * s) / 2;
    const eave = 12 + roof * s;
    const y = eave + h * s;
    return svg(360, y + 34,
      `<rect x="${x}" y="${eave}" width="${w * s}" height="${h * s}" class="shape"/>` +
      `<path d="M${x} ${eave} H${x + w * s} L180 12 Z" class="shape light"/>` +
      `<path d="M180 12 V${eave}" class="dash"/>` +
      text(180, y + 26, w) + text(x - 20, eave + (h * s) / 2 + 6, h) + (all
        ? `<path d="M${x + w * s + 14} 12 V${y}" class="dash"/>` + text(x + w * s + 32, (12 + y) / 2, all, 'strong')
        : text(194, eave - (roof * s) / 4, roof, 'strong')));
  },

  bars({ values, step }, say) {
    const top = Math.ceil(Math.max(...values) / step) * step;
    const y = (v) => 190 - (v / top) * 170;
    const slot = 300 / values.length;
    const w = Math.min(38, slot * 0.6);
    let body = '';
    for (let v = 0; v <= top; v += step) {
      body += `<line x1="44" y1="${y(v)}" x2="348" y2="${y(v)}" class="axis"${v ? ' opacity="0.25"' : ''}/>` + text(24, y(v) + 6, v);
    }
    values.forEach((v, i) => {
      const mid = 46 + slot * (i + 0.5);
      body += `<rect x="${mid - w / 2}" y="${y(v)}" width="${w}" height="${190 - y(v)}" class="on"/>` + text(mid, 212, i + 1);
    });
    body += text(196, 236, say('visuals.bars.axis'));
    return svg(360, 244, body, describeVisual({ type: 'bars', values }, say));
  },

  points({ x1, y1, x2, y2 }) {
    const loX = Math.min(0, x1) - 0.5;
    const hiX = x2 + 1;
    const loY = Math.min(0, y1, y2) - 1;
    const hiY = Math.max(0, y1, y2) + 1;
    const px = (v) => 30 + ((v - loX) / (hiX - loX)) * 300;
    const py = (v) => 210 - ((v - loY) / (hiY - loY)) * 200;
    const up = y2 > y1;
    return svg(360, 220,
      `<line x1="${px(loX)}" y1="${py(0)}" x2="${px(hiX)}" y2="${py(0)}" class="axis"/>` +
      `<line x1="${px(0)}" y1="${py(loY)}" x2="${px(0)}" y2="${py(hiY)}" class="axis"/>` +
      `<path d="M${px(x1)} ${py(y1)} H${px(x2)} V${py(y2)}" class="dash"/>` +
      `<line x1="${px(x1)}" y1="${py(y1)}" x2="${px(x2)}" y2="${py(y2)}" class="jump"/>` +
      `<circle cx="${px(x1)}" cy="${py(y1)}" r="6" class="dot"/><circle cx="${px(x2)}" cy="${py(y2)}" r="6" class="dot"/>` +
      text((px(x1) + px(x2)) / 2, py(y1) + (up ? 20 : -10), x2 - x1) +
      text(px(x2) + 20, (py(y1) + py(y2)) / 2 + 6, num(y2 - y1), 'strong'));
  },
};

// say(path, params) מחזיר טקסט מ-skills.json. ברירת המחדל היא t, ולכן בדפים מספיק drawVisual(q.visual).
export const drawVisual = (visual, say = t) => (visual ? draw[visual.type](visual, say) : '');

// אותו תיאור גם כטקסט, למי שרוצה להציג את הנתונים מתחת לתרשים.
export const describeVisual = (visual, say = t) =>
  visual?.type === 'bars'
    ? say('visuals.bars.label', { items: visual.values.map((value, i) => say('visuals.bars.item', { i: i + 1, value })).join(', ') })
    : '';
