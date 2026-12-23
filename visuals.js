// איורים קטנים ב-SVG שמלווים את ההסברים. הם קישוטיים: כל המידע נמצא גם בטקסט.

const num = (n) => String(n).replace('-', '−');
const svg = (w, h, body) =>
  `<svg class="visual" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${body}</svg>`;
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
    const step = max - min > 12 ? 2 : 1;
    let body = '<line x1="8" y1="82" x2="352" y2="82" class="axis"/>';
    for (let v = min; v <= max; v++) {
      body += `<line x1="${at(v)}" y1="76" x2="${at(v)}" y2="88" class="axis"/>`;
      const important = v === from || v === to || v === 0;
      const crowded = [from, to, 0].some((k) => Math.abs(k - v) === 1);
      if (important || (step === 1 ? true : v % 2 === 0 && !crowded)) {
        body += text(at(v), 108, num(v), v === from || v === to ? 'strong' : '');
      }
    }
    const a = at(from);
    const b = at(to);
    const dir = b > a ? 1 : -1;
    body += `<path d="M${a} 72 Q${(a + b) / 2} ${72 - Math.min(110, Math.abs(b - a) * 0.7 + 16)} ${b} 70" class="jump"/>`;
    body += `<path d="M${b - dir * 9} 62 L${b} 71 L${b + dir * 3} 58" class="jump"/>`;
    return svg(360, 118, body);
  },

  area({ a, b }) {
    return svg(360, 140,
      `<rect x="50" y="34" width="170" height="70" class="off"/><rect x="220" y="34" width="110" height="70" class="on"/>` +
      text(135, 24, 'x') + text(275, 24, b) + text(32, 75, a) +
      text(135, 75, `${a}x`, 'strong') + text(275, 75, a * b, 'strong'));
  },

  triangle({ a, b }) {
    const s = Math.min(220 / a, 140 / b);
    const w = a * s;
    const h = b * s;
    const x = (360 - w) / 2;
    const y = 16 + h;
    return svg(360, h + 52,
      `<path d="M${x} ${y} H${x + w} L${x} ${y - h} Z" class="shape"/>` +
      `<path d="M${x} ${y - 14} h14 v14" class="axis"/>` +
      text(x + w / 2, y + 26, a) + text(x - 20, y - h / 2 + 6, b) +
      text(x + w / 2 + 18, y - h / 2 - 6, '?', 'strong'));
  },

  rect({ a, b }) {
    const s = Math.min(240 / a, 130 / b);
    const x = (360 - a * s) / 2;
    return svg(360, b * s + 44,
      `<rect x="${x}" y="10" width="${a * s}" height="${b * s}" class="shape"/>` +
      text(180, b * s + 36, a) + text(x - 20, 16 + (b * s) / 2, b));
  },

  triHeight({ a, h }) {
    const s = Math.min(260 / a, 140 / h);
    const x = (360 - a * s) / 2;
    const top = x + a * s * 0.36;
    const y = 12 + h * s;
    return svg(360, y + 34,
      `<path d="M${x} ${y} H${x + a * s} L${top} 12 Z" class="shape"/>` +
      `<path d="M${top} 12 V${y}" class="dash"/><path d="M${top} ${y - 12} h12 v12" class="axis"/>` +
      text(180, y + 26, a) + text(top + 16, 12 + h * s * 0.62, h, 'strong'));
  },

  house({ w, h, roof }) {
    const s = Math.min(220 / w, 190 / (h + roof));
    const x = (360 - w * s) / 2;
    const eave = 12 + roof * s;
    const y = eave + h * s;
    return svg(360, y + 34,
      `<rect x="${x}" y="${eave}" width="${w * s}" height="${h * s}" class="shape"/>` +
      `<path d="M${x} ${eave} H${x + w * s} L180 12 Z" class="shape light"/>` +
      `<path d="M180 12 V${eave}" class="dash"/>` +
      text(180, y + 26, w) + text(x - 20, eave + (h * s) / 2 + 6, h) + text(194, eave - (roof * s) / 4, roof, 'strong'));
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

export const drawVisual = (visual) => (visual ? draw[visual.type](visual) : '');
