// קוד QR בלי ספרייה חיצונית: מצב בתים, רמת תיקון L, גרסאות 1 עד 5 (עד 106 תווים).
const VERSIONS = [[19, 7], [34, 10], [55, 15], [80, 20], [108, 26]]; // [בתי מידע, בתי תיקון]

const EXP = [];
const LOG = [];
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x;
  LOG[x] = i;
  x = (x << 1) ^ (x & 128 ? 0x11d : 0);
}
const mul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

function correction(data, count) {
  let gen = [1];
  for (let i = 0; i < count; i++) {
    gen = [...gen, 0].map((c, j) => c ^ (j ? mul(gen[j - 1], EXP[i]) : 0));
  }
  const rest = [...data, ...Array(count).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const lead = rest[i];
    gen.forEach((g, j) => { rest[i + j] ^= mul(g, lead); });
  }
  return rest.slice(data.length);
}

export function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const version = VERSIONS.findIndex(([size]) => bytes.length + 2 <= size) + 1;
  if (!version) throw new Error('Text is too long for this QR encoder');
  const [size, ecc] = VERSIONS[version - 1];
  let bits = '0100' + bytes.length.toString(2).padStart(8, '0') + bytes.map((b) => b.toString(2).padStart(8, '0')).join('') + '0000';
  const data = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  for (let pad = 0xec; data.length < size; pad ^= 0xec ^ 0x11) data.push(pad);
  bits = [...data, ...correction(data, ecc)].map((b) => b.toString(2).padStart(8, '0')).join('');

  const n = 17 + 4 * version;
  const grid = Array.from({ length: n }, () => Array(n).fill(null));
  const square = (cx, cy, r, dark) => {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      if (grid[cy + y]?.[cx + x] !== undefined) grid[cy + y][cx + x] = dark(Math.max(Math.abs(x), Math.abs(y)));
    }
  };
  for (const [x, y] of [[3, 3], [n - 4, 3], [3, n - 4]]) square(x, y, 4, (d) => d !== 2 && d !== 4);
  if (version > 1) square(n - 7, n - 7, 2, (d) => d !== 1);
  for (let i = 8; i < n - 8; i++) grid[6][i] = grid[i][6] = i % 2 === 0;

  // מידע על הפורמט: רמה L ומסכה 0
  let format = 0b01000 << 10;
  for (let i = 14; i >= 10; i--) if ((format >> i) & 1) format ^= 0b10100110111 << (i - 10);
  format = ((0b01000 << 10) | format) ^ 0b101010000010010;
  for (let i = 0; i < 15; i++) {
    const on = ((format >> i) & 1) === 1;
    if (i < 6) grid[i][8] = on;
    else if (i < 8) grid[i + 1][8] = on;
    else grid[n - 15 + i][8] = on;
    if (i < 8) grid[8][n - 1 - i] = on;
    else if (i === 8) grid[8][7] = on;
    else grid[8][14 - i] = on;
  }
  grid[n - 8][8] = true;

  let at = 0;
  for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right = 5;
    for (let i = 0; i < n; i++) {
      const y = up ? n - 1 - i : i;
      for (const x of [right, right - 1]) {
        if (grid[y][x] === null) grid[y][x] = (bits[at++] === '1') !== ((x + y) % 2 === 0);
      }
    }
  }
  return grid;
}

export function qrSvg(text, label) {
  const grid = qrMatrix(text);
  const n = grid.length;
  const path = grid.flatMap((row, y) => row.map((on, x) => (on ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('');
  return `<svg class="qr" viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${path}"/></svg>`;
}
