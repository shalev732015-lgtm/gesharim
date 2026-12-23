// הרקע של כל עולם: שכבה רחוקה ושכבה קרובה, שיושבות על קו האופק.
import { mix } from './color.js';

// מספרים קבועים לפי זרע, כדי שהנוף לא ישתנה בכל שינוי גודל.
export function seeded(seed) {
  let s = seed;
  return (min = 0, max = 1) => {
    s = (s * 16807) % 2147483647;
    return min + (s / 2147483647) * (max - min);
  };
}
const n = (v) => Math.round(v * 10) / 10;
const rect = (x, y, w, h, fill, more = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(Math.max(0, w))}" height="${n(Math.max(0, h))}" fill="${fill}" ${more}/>`;
const path = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d, stroke, width, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;

function windows(x, y, w, h, rnd, color, lit) {
  let out = '';
  for (let cy = y + 9; cy < y + h - 9; cy += 13)
    for (let cx = x + 6; cx < x + w - 8; cx += 11) if (rnd() > (lit ? 0.35 : 0.5)) out += rect(cx, cy, 5, 6, color, `opacity="${lit ? 0.9 : 0.5}"`);
  return out;
}

function palm(x, y, s, c) {
  const leaf = (a, l) => `<path d="M0 0Q${l * 0.5} ${-l * 0.45} ${l} ${l * 0.12}Q${l * 0.5} ${-l * 0.12} 0 0" transform="rotate(${a})"/>`;
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${s})"><path d="M-3 0Q4-28-1-52l5-1Q11-26 4 0z" fill="${mix(c.rock, '#000000', 0.12)}"/><g transform="translate(2 -52)" fill="${c.detail}">${[-10, 24, 160, 196, 235, 305].map((a, i) => leaf(a, 27 - (i % 2) * 4)).join('')}</g></g>`;
}

const scenes = {
  islands(W, y, u, c, rnd) {
    const isle = (cx, w, h, fill) => path(`M${n(cx - w)} ${y}Q${n(cx - w * 0.6)} ${n(y - h * 0.7)} ${n(cx - w * 0.18)} ${n(y - h)}T${n(cx + w * 0.55)} ${n(y - h * 0.45)}T${n(cx + w)} ${y}z`, fill);
    // מגדלור עם פסים, כמו שבר שחלקיו צבועים
    const lx = W * 0.27;
    const ly = y - u * 0.17;
    const stripes = [0, 1, 2, 3, 4].map((i) => {
      const [a, b] = [i / 5, (i + 1) / 5];
      const wide = (k) => u * (0.034 + 0.02 * k);
      const at = (k) => ly - u * 0.22 * (1 - k);
      return path(`M${n(lx - wide(a))} ${n(at(a))}H${n(lx + wide(a))}L${n(lx + wide(b))} ${n(at(b))}H${n(lx - wide(b))}z`, i % 2 ? '#ef5b3f' : c.night ? '#9fb3bd' : '#fffaf0');
    }).join('');
    return {
      far: isle(W * 0.16, W * 0.15, u * 0.17, c.far) + isle(W * 0.62, W * 0.2, u * 0.23, c.far) + isle(W * 0.9, W * 0.13, u * 0.14, c.far),
      mid: isle(W * 0.27, W * 0.14, u * 0.2, c.mid) + stripes + rect(lx - u * 0.03, ly - u * 0.265, u * 0.06, u * 0.045, '#ffd35c') + path(`M${n(lx - u * 0.042)} ${n(ly - u * 0.263)}L${n(lx)} ${n(ly - u * 0.31)}L${n(lx + u * 0.042)} ${n(ly - u * 0.263)}z`, '#c9402a') +
        isle(W * 0.74, W * 0.12, u * 0.13, c.mid) + palm(W * 0.71, y - u * 0.11, u / 420, c) + palm(W * 0.755, y - u * 0.115, u / 330, c) +
        `<g class="boat"><path d="M${n(W * 0.48)} ${n(y - 3)}h${n(u * 0.12)}l${n(-u * 0.022)} ${n(u * 0.03)}h${n(-u * 0.07)}z" fill="#ef5b3f"/><path d="M${n(W * 0.48 + u * 0.06)} ${n(y - 6)}v${n(-u * 0.12)}l${n(u * 0.05)} ${n(u * 0.11)}z" fill="#fff" opacity="${c.night ? 0.6 : 1}"/></g>`,
    };
  },
  city(W, y, u, c, rnd) {
    let far = '';
    for (let x = -10; x < W; ) {
      const w = u * rnd(0.09, 0.17);
      const h = u * rnd(0.18, 0.44);
      far += rect(x, y - h, w, h, c.far) + (rnd() > 0.6 ? rect(x + w / 2 - 1.5, y - h - u * 0.05, 3, u * 0.05, c.far) : '');
      x += w + 2;
    }
    let mid = '';
    const awn = ['#ef5b3f', '#ffb629', '#1b93a5', '#f4f0e6'];
    let i = 0;
    for (let x = W * 0.12; x < W * 0.88; i++) {
      const w = u * rnd(0.17, 0.24);
      const h = u * rnd(0.17, 0.3);
      mid += rect(x, y - h, w, h, i % 2 ? c.mid : c.detail) + windows(x, y - h, w, h - u * 0.1, rnd, c.night ? '#ffd35c' : '#ffe9c4', c.night);
      const ay = y - u * 0.095;
      const m = 6;
      for (let k = 0; k < m; k++) mid += path(`M${n(x + (k * w) / m)} ${n(ay)}h${n(w / m)}v${n(u * 0.026)}a${n(w / m / 2)} ${n(w / m / 2)} 0 0 1 ${n(-w / m)} 0z`, k % 2 ? '#fff8ea' : awn[i % 3]);
      mid += rect(x + w * 0.1, y - u * 0.055, w * 0.36, u * 0.05, '#ffe3a1') + rect(x + w * 0.62, y - u * 0.055, w * 0.22, u * 0.055, c.rock2);
      x += w + u * 0.015;
    }
    // שלט מבצע גדול
    const sx = W * 0.36;
    mid += rect(sx - 2, y - u * 0.4, 4, u * 0.14, c.rock2) + `<g transform="translate(${n(sx)} ${n(y - u * 0.43)})"><circle r="${n(u * 0.075)}" fill="#ffb629"/><text y="${n(u * 0.028)}" text-anchor="middle" font-weight="900" font-size="${n(u * 0.08)}" fill="#2b1a00">%</text></g>`;
    return { far, mid };
  },
  construction(W, y, u, c, rnd) {
    const crane = (x, h, dir, col) => {
      const s = u * 0.022;
      let zig = '';
      for (let k = 0; k < h; k += s * 2) zig += `M${n(x - s)} ${n(y - k)}l${n(s * 2)} ${n(-s * 2)}`;
      const top = y - h;
      const arm = u * 0.36 * dir;
      return line(`M${n(x - s)} ${y}V${n(top)}M${n(x + s)} ${y}V${n(top)}${zig}`, col, 2.5) + line(`M${n(x - arm * 0.35)} ${n(top)}H${n(x + arm)}M${n(x - arm * 0.35)} ${n(top + s)}H${n(x + arm)}M${n(x)} ${n(top - u * 0.07)}L${n(x + arm * 0.9)} ${n(top)}M${n(x)} ${n(top - u * 0.07)}L${n(x - arm * 0.33)} ${n(top)}M${n(x)} ${n(top - u * 0.07)}V${n(top)}`, col, 2.5) + rect(x - arm * 0.35 - s, top, s * 2, s * 2.4, c.detail) +
        `<g class="hook">${line(`M${n(x + arm * 0.75)} ${n(top)}v${n(u * 0.14)}`, c.rock2, 1.8)}${path(`M${n(x + arm * 0.75)} ${n(top + u * 0.13)}l${n(u * 0.05)} ${n(u * 0.075)}h${n(-u * 0.1)}z`, '#ef5b3f')}</g>`;
    };
    const far = path(`M0 ${y}V${n(y - u * 0.13)}L${n(W * 0.18)} ${n(y - u * 0.2)}L${n(W * 0.42)} ${n(y - u * 0.09)}L${n(W * 0.66)} ${n(y - u * 0.22)}L${n(W)} ${n(y - u * 0.1)}V${y}z`, c.far);
    const house = (x, w, h, r, a, b) => rect(x, y - h, w, h, a) + path(`M${n(x - 5)} ${n(y - h)}L${n(x + w / 2)} ${n(y - h - r)}L${n(x + w + 5)} ${n(y - h)}z`, b) + rect(x + w * 0.4, y - h * 0.5, w * 0.2, h * 0.5, c.rock2);
    let scaffold = '';
    const [sx, sw, sh] = [W * 0.6, u * 0.34, u * 0.32];
    for (let r = 0; r < 4; r++) scaffold += rect(sx, y - ((r + 1) * sh) / 4, sw, 4, c.rock2);
    for (let k = 0; k < 5; k++) scaffold += rect(sx + (k * sw) / 4 - 1.5, y - sh, 3, sh, c.rock);
    scaffold += rect(sx + sw * 0.04, y - sh * 0.48, sw * 0.44, sh * 0.48, '#ffe0a3', `opacity="${c.night ? 0.35 : 0.9}"`) + rect(sx + sw * 0.52, y - sh * 0.23, sw * 0.44, sh * 0.23, '#ffc46b', `opacity="${c.night ? 0.35 : 0.9}"`);
    return {
      far: far + crane(W * 0.78, u * 0.46, -1, c.mid),
      mid: house(W * 0.17, u * 0.2, u * 0.13, u * 0.09, c.night ? mix('#fff3dc', '#071530', 0.55) : '#fff3dc', '#ef5b3f') + house(W * 0.17 + u * 0.24, u * 0.15, u * 0.17, u * 0.075, c.mid, c.detail) + scaffold + crane(W * 0.44, u * 0.5, 1, c.detail),
    };
  },
  space(W, y, u, c, rnd) {
    const planet = (x, py, r, a, b, ring) => `<g transform="translate(${n(x)} ${n(py)})"><circle r="${n(r)}" fill="${a}"/><path d="M${n(-r * 0.98)} ${n(-r * 0.2)}Q0 ${n(r * 0.25)} ${n(r * 0.98)} ${n(-r * 0.2)}A${n(r)} ${n(r)} 0 0 1 ${n(r * 0.9)} ${n(r * 0.42)}Q0 ${n(r * 0.8)} ${n(-r * 0.9)} ${n(r * 0.42)}A${n(r)} ${n(r)} 0 0 1 ${n(-r * 0.98)} ${n(-r * 0.2)}" fill="${b}"/>${ring ? `<ellipse rx="${n(r * 1.75)}" ry="${n(r * 0.42)}" fill="none" stroke="#ffd9a8" stroke-width="${n(r * 0.13)}" transform="rotate(-16)" stroke-dasharray="${n(r * 4)} ${n(r * 2.6)}"/>` : ''}</g>`;
    let rocks = '';
    for (let i = 0; i < 9; i++) {
      const [x, r] = [W * (i / 8), u * rnd(0.05, 0.13)];
      rocks += path(`M${n(x - r * 1.9)} ${y}L${n(x - r * 0.7)} ${n(y - r)}L${n(x + r * 0.2)} ${n(y - r * 1.4)}L${n(x + r)} ${n(y - r * 0.7)}L${n(x + r * 2)} ${y}z`, i % 2 ? c.far : mix(c.far, c.mid, 0.4));
    }
    const rx = W * 0.72;
    return {
      far: planet(W * 0.2, y - u * 0.5, u * 0.11, '#ff8d6b', '#d9583f', true) + planet(W * 0.6, y - u * 0.56, u * 0.045, '#7fe0d8', '#3fb0b4') + rocks,
      mid: `<g class="rocket">${path(`M${n(rx)} ${n(y - u * 0.36)}q${n(u * 0.06)} ${n(u * 0.08)} ${n(u * 0.045)} ${n(u * 0.24)}h${n(-u * 0.09)}q${n(-u * 0.015)} ${n(-u * 0.16)} ${n(u * 0.045)} ${n(-u * 0.24)}`, '#f1ecff')}${path(`M${n(rx - u * 0.045)} ${n(y - u * 0.18)}l${n(-u * 0.035)} ${n(u * 0.08)}h${n(u * 0.04)}zM${n(rx + u * 0.045)} ${n(y - u * 0.18)}l${n(u * 0.035)} ${n(u * 0.08)}h${n(-u * 0.04)}z`, '#ef5b3f')}<circle cx="${n(rx)}" cy="${n(y - u * 0.24)}" r="${n(u * 0.019)}" fill="#1b93a5"/></g>` + rect(rx - u * 0.12, y - u * 0.1, u * 0.24, u * 0.02, c.detail) + line(`M${n(rx - u * 0.1)} ${y}V${n(y - u * 0.09)}M${n(rx + u * 0.1)} ${y}V${n(y - u * 0.09)}`, c.detail, 3) +
        `<g transform="translate(${n(W * 0.36)} ${n(y)})">${path(`M${n(-u * 0.1)} 0a${n(u * 0.1)} ${n(u * 0.1)} 0 0 1 ${n(u * 0.2)} 0z`, c.mid)}${path(`M${n(-u * 0.06)} 0a${n(u * 0.06)} ${n(u * 0.07)} 0 0 1 ${n(u * 0.12)} 0z`, '#ffd35c', 'opacity=".75"')}${line(`M${n(u * 0.05)} ${n(-u * 0.085)}l${n(u * 0.05)} ${n(-u * 0.08)}`, c.detail, 3)}</g>`,
    };
  },
  mountains(W, y, u, c, rnd) {
    const peak = (x, w, h, fill, shade) => {
      const top = y - h;
      const snow = 0.3;
      return path(`M${n(x - w)} ${y}L${n(x)} ${n(top)}L${n(x + w)} ${y}z`, fill) + path(`M${n(x)} ${n(top)}L${n(x + w)} ${y}H${n(x + w * 0.2)}L${n(x + w * 0.12)} ${n(top + h * 0.5)}z`, shade) +
        path(`M${n(x)} ${n(top)}L${n(x + w * snow)} ${n(top + h * snow)}L${n(x + w * 0.13)} ${n(top + h * 0.24)}L${n(x)} ${n(top + h * 0.36)}L${n(x - w * 0.12)} ${n(top + h * 0.25)}L${n(x - w * snow)} ${n(top + h * snow)}z`, c.night ? '#8fa6bd' : '#ffffff');
    };
    let trees = '';
    for (let i = 0; i < 16; i++) {
      const [x, s] = [W * 0.1 + W * 0.8 * (i / 15) + rnd(-8, 8), u * rnd(0.05, 0.1)];
      trees += path(`M${n(x)} ${n(y - s * 1.5)}l${n(s * 0.42)} ${n(s * 0.8)}h${n(-s * 0.18)}l${n(s * 0.3)} ${n(s * 0.7)}h${n(-s * 1.08)}l${n(s * 0.3)} ${n(-s * 0.7)}h${n(-s * 0.18)}z`, c.detail);
    }
    return {
      far: peak(W * 0.12, u * 0.36, u * 0.36, c.far, mix(c.far, c.mid, 0.35)) + peak(W * 0.88, u * 0.4, u * 0.42, c.far, mix(c.far, c.mid, 0.35)) + peak(W * 0.5, u * 0.46, u * 0.52, c.far, mix(c.far, c.mid, 0.35)),
      mid: peak(W * 0.31, u * 0.34, u * 0.36, c.mid, c.detail) + peak(W * 0.7, u * 0.38, u * 0.4, c.mid, c.detail) + trees,
    };
  },
  datacity(W, y, u, c, rnd) {
    let far = '';
    const count = Math.max(9, Math.round(W / (u * 0.12)));
    for (let i = 0; i < count; i++) {
      const k = i / (count - 1);
      const h = u * (0.14 + 0.36 * Math.exp(-(((k - 0.5) / 0.24) ** 2))); // עקומת פעמון
      far += rect((W * i) / count, y - h, W / count - 3, h, c.far);
    }
    const bars = [0.16, 0.26, 0.21, 0.34, 0.29, 0.42];
    const w = u * 0.105;
    const x0 = W * 0.5 - (bars.length * w * 1.25) / 2;
    let mid = '';
    const pts = [];
    bars.forEach((b, i) => {
      const x = x0 + (bars.length - 1 - i) * w * 1.25;
      mid += rect(x, y - b * u, w, b * u, i % 2 ? c.mid : c.detail) + windows(x, y - b * u, w, b * u, rnd, '#ffe9a8', c.night) + rect(x, y - b * u, w, 5, '#ffb629');
      pts.push([x + w / 2, y - b * u - u * 0.06]);
    });
    mid += line(`M${pts.map((p) => p.map(n).join(' ')).join('L')}`, '#ef5b3f', 3.5) + pts.map((p) => `<circle cx="${n(p[0])}" cy="${n(p[1])}" r="5.5" fill="#fff" stroke="#ef5b3f" stroke-width="3"/>`).join('');
    const pie = (x, r) => `<g transform="translate(${n(x)} ${n(y - r * 1.5)})">${rect(-3, 0, 6, r * 1.5, c.detail)}<circle r="${n(r)}" fill="${c.top}"/><path d="M0 0V${n(-r)}A${n(r)} ${n(r)} 0 0 1 ${n(r * 0.95)} ${n(r * 0.31)}z" fill="#ffb629"/></g>`;
    return { far, mid: mid + pie(W * 0.17, u * 0.085) + pie(W * 0.84, u * 0.07) };
  },
};

export function backdrop(world, W, horizon, unit, colors) {
  return (scenes[world] ?? scenes.islands)(W, horizon, unit, colors, seeded(world.length * 7919 + 11));
}
