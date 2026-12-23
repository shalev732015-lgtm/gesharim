// צבעי העולמות, וגרסת הלילה של כל אחד מהם.
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, k) => {
  const [x, y] = [hex(a), hex(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
};

const PALETTES = {
  islands: { sky: ['#6cc4e8', '#bfe8f0', '#ffe8c2'], sun: '#fff3c4', cloud: '#ffffff', far: '#93cfd8', mid: '#4aa79a', detail: '#2f8478', rock: '#8a6a52', rock2: '#6d5040', top: '#74bf62', water: ['#3fb9c9', '#1d97ad', '#0f7089'] },
  city: { sky: ['#6fb1dc', '#fbdcb8', '#ffbd80'], sun: '#fff0c0', cloud: '#fff3e6', far: '#d9a9a0', mid: '#93698c', detail: '#5d4a78', rock: '#6a5a86', rock2: '#4c4169', top: '#a99ac9', water: ['#5b93b8', '#3e749c', '#29557a'] },
  construction: { sky: ['#7fc3ea', '#d3ecf0', '#fdeebf'], sun: '#fff6cf', cloud: '#ffffff', far: '#a8cad0', mid: '#e79a3c', detail: '#b8662a', rock: '#a87a50', rock2: '#83593a', top: '#dcb06c', water: ['#4fb0b8', '#32909c', '#1f6c7b'] },
  space: { sky: ['#0d0b2b', '#251b5c', '#5f3787'], sun: '#ffd9a8', cloud: '#6d4fa6', far: '#4a3787', mid: '#6b4bb0', detail: '#b79bff', rock: '#54428f', rock2: '#392c6b', top: '#8f74d9', water: ['#6a4db3', '#4d378e', '#33246a'], night: true },
  mountains: { sky: ['#8fbfe6', '#d6e8f2', '#fde6d6'], sun: '#fff1da', cloud: '#ffffff', far: '#b3cadd', mid: '#7698b8', detail: '#54748f', rock: '#5f7385', rock2: '#45586a', top: '#8fb79a', water: ['#74b7c9', '#4d95ab', '#33728a'] },
  datacity: { sky: ['#1d7f97', '#8ed0c6', '#ffe0a3'], sun: '#fff0bd', cloud: '#e6f5f0', far: '#5aa9ac', mid: '#25778a', detail: '#155468', rock: '#2b6a7c', rock2: '#1b4c5d', top: '#5cb8a4', water: ['#2c94a3', '#1b768a', '#10566c'] },
};
export const worlds = Object.keys(PALETTES);

export function palette(world, dark) {
  const base = PALETTES[world] ?? PALETTES.islands;
  if (!dark || base.night) return { ...base, night: Boolean(base.night) };
  const dim = (c, k = 0.55) => mix(c, '#071530', k);
  return {
    sky: [dim(base.sky[0], 0.86), dim(base.sky[1], 0.74), dim(base.sky[2], 0.62)],
    sun: '#f4f1dd', cloud: dim(base.cloud, 0.68), far: dim(base.far, 0.66), mid: dim(base.mid, 0.56), detail: dim(base.detail, 0.45),
    rock: dim(base.rock, 0.5), rock2: dim(base.rock2, 0.5), top: dim(base.top, 0.42), water: base.water.map((c) => dim(c, 0.6)), night: true,
  };
}
