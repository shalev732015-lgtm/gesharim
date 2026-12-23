// לוגיקת התרגילים: כל מיומנות יודעת לייצר שאלה, תשובה, וטעויות נפוצות שאפשר לזהות.
// כל הטקסטים נמצאים ב-locales/he.json; כאן יש רק מספרים.

const int = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const pick = (list) => list[int(0, list.length - 1)];
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

const lcm = (a, b) => (a * b) / gcd(a, b);
const DENOMINATORS = [[2, 3], [3, 4], [2, 5], [4, 5], [3, 6], [4, 6], [4, 8], [6, 8], [6, 9], [4, 10], [6, 10], [8, 12]];

// מלבן שבו השטח שונה מההיקף, כדי שבלבול ביניהם לא ייראה כתשובה נכונה.
function rectangle() {
  let a, b;
  do {
    a = int(4, 12);
    b = int(2, 9);
  } while (a === b || a * b === 2 * (a + b));
  return { a, b };
}

function coprimePair(minD, maxD, minN) {
  let n, d;
  do {
    d = int(minD, maxD);
    n = int(minN, d - 1);
  } while (n >= d || gcd(n, d) !== 1);
  return [n, d];
}

const generators = {
  mult() {
    const a = int(3, 9);
    const b = int(6, 9);
    const c = b - 5;
    return {
      p: { a, b, c, five: a * 5, rest: a * c },
      answer: a * b,
      wrongs: [
        [a * b - a, 'offByOne'],
        [a * b + a, 'offByOne'],
        [a + b, 'added'],
      ],
      visual: { type: 'grid', rows: a, cols: b },
    };
  },

  fracEq() {
    const [n, d] = coprimePair(2, 8, 1);
    const k = int(2, 9);
    return {
      p: { n, d, k, big: d * k },
      answer: n * k,
      wrongs: [
        [n + d * k - d, 'addedSame'],
        [n, 'unchanged'],
      ],
      visual: { type: 'twoBars', n, d, k },
    };
  },

  fracOf() {
    const [n, d] = coprimePair(3, 8, 2);
    const m = int(2, 9);
    return {
      p: { n, d, m, whole: d * m },
      answer: n * m,
      wrongs: [
        [m, 'onlyOne'],
        [(d * m) / n, 'swapped'],
        [d * m - n * m, 'remainder'],
      ],
      visual: { type: 'bar', n, d, m },
    };
  },

  percentOf() {
    const pct = pick([10, 20, 25, 30, 40, 60, 75]);
    const whole = pick([20, 40, 60, 80, 120, 160, 200, 240]);
    const answer = (pct * whole) / 100;
    return {
      p: { pct, whole, one: whole / 100 },
      answer,
      wrongs: [
        [whole - answer, 'remainder'],
        [whole / pct, 'divided'],
        [pct, 'justPercent'],
      ],
      visual: { type: 'percent', pct, whole, part: answer },
    };
  },

  percentChange() {
    const pct = pick([10, 20, 25, 30, 40]);
    const whole = pick([40, 60, 80, 120, 160, 200, 240]);
    const off = (pct * whole) / 100;
    return {
      p: { pct, whole, off },
      answer: whole - off,
      wrongs: [
        [off, 'gaveDiscount'],
        [whole - pct, 'subtractedPercent'],
        [whole + off, 'raised'],
      ],
      visual: { type: 'percent', pct: 100 - pct, whole, part: whole - off },
    };
  },

  orderOps() {
    const b = int(2, 9);
    const c = int(2, 6);
    const prod = b * c;
    if (Math.random() < 0.5) {
      const a = int(2, 12);
      return {
        v: 'plus',
        p: { a, b, c, prod },
        answer: a + prod,
        wrongs: [[(a + b) * c, 'leftToRight']],
      };
    }
    const a = prod + int(2, 15);
    return {
      v: 'minus',
      p: { a, b, c, prod },
      answer: a - prod,
      wrongs: [[(a - b) * c, 'leftToRight']],
    };
  },

  negAdd() {
    const v = pick(['negPlus', 'negMinus', 'posMinus', 'minusNeg']);
    let a = int(1, 9);
    let b = int(1, 9);
    while (a === b) b = int(1, 9);
    if (v === 'posMinus' && a > b) [a, b] = [b, a];
    const start = v === 'negPlus' || v === 'negMinus' ? -a : a;
    const right = v === 'negPlus' || v === 'minusNeg';
    const answer = right ? start + b : start - b;
    const wrongs = {
      negPlus: [[-(a + b), 'addedSizes']],
      negMinus: [[a + b, 'twoMinuses'], [b - a, 'wrongWay']],
      posMinus: [[b - a, 'sign']],
      minusNeg: [[a - b, 'minusMinus']],
    }[v];
    return {
      v,
      p: { a, b, start },
      answer,
      wrongs: [...wrongs, [-answer, 'sign']],
      visual: { type: 'line', from: start, to: answer },
    };
  },

  likeTerms() {
    const a = int(2, 9);
    const b = int(2, 9);
    if (Math.random() < 0.5) {
      const c = int(2, a + b - 2);
      return {
        v: 'three',
        p: { a, b, c },
        answer: a + b - c,
        wrongs: [[a + b + c, 'ignoredMinus']],
      };
    }
    const n = int(2, 9);
    return {
      v: 'constant',
      p: { a, b, n },
      answer: a + b,
      wrongs: [[a + b + n, 'mixedConstant']],
    };
  },

  distribute() {
    const a = int(3, 9);
    const b = int(2, 9);
    return {
      v: pick(['plus', 'minus']),
      p: { a, b },
      answer: a * b,
      wrongs: [
        [b, 'onlyFirst'],
        [a + b, 'added'],
      ],
      visual: { type: 'area', a, b },
    };
  },

  oneStep() {
    const x = int(2, 9);
    const a = int(2, 9);
    const b = int(1, 12);
    const c = a * x + b;
    return {
      p: { a, b, c, left: c - b },
      answer: x,
      wrongs: [
        [c - b, 'forgotDivide'],
        [(c + b) / a, 'wrongInverse'],
      ],
    };
  },

  eqBoth() {
    let a, b, c, x, d;
    do {
      a = int(4, 9);
      c = int(2, a - 2);
      b = int(1, 6);
      x = int(2, 9);
      d = a * (x - b) - c * x;
    } while (d <= 0);
    return {
      p: { a, b, c, d, ab: a * b, diff: a - c, sum: d + a * b },
      answer: x,
      wrongs: [
        [(d + b) / (a - c), 'onlyFirst'],
        [(d - a * b) / (a - c), 'wrongInverse'],
        [d + a * b, 'forgotDivide'],
      ],
    };
  },

  substitute() {
    const a = int(2, 9);
    const x = int(2, 9);
    const plus = Math.random() < 0.5;
    const b = plus ? int(1, 9) : int(1, a * x - 1 > 9 ? 9 : a * x - 1);
    const s = plus ? b : -b;
    return {
      v: plus ? 'plus' : 'minus',
      p: { a, b, x, prod: a * x },
      answer: a * x + s,
      wrongs: [
        [Number(`${a}${x}`) + s, 'glued'],
        [a + x + s, 'added'],
      ],
    };
  },

  rate() {
    const m = int(2, 6);
    const step = int(2, 4);
    const b = int(1, 9);
    const xs = [0, step, step * 2, step * 3];
    return {
      p: { step, jump: m * step },
      answer: m,
      wrongs: [[m * step, 'forgotStep']],
      table: { x: xs, y: xs.map((x) => m * x + b) },
    };
  },

  slope() {
    const m = pick([-3, -2, 2, 3, 4]);
    const dx = int(2, 3);
    const x1 = int(0, 3);
    const y1 = m > 0 ? int(0, 4) : int(0, 3) - m * dx;
    const x2 = x1 + dx;
    const y2 = y1 + m * dx;
    return {
      p: { x1, y1, x2, y2, dx, dy: m * dx },
      answer: m,
      wrongs: [
        [m * dx, 'onlyRise'],
        [-m, 'mixedOrder'],
        [1 / m, 'inverted'],
      ],
      visual: { type: 'points', x1, y1, x2, y2 },
    };
  },

  square() {
    const n = int(3, 12);
    return {
      p: { n },
      answer: n * n,
      wrongs: [[2 * n, 'doubled']],
      visual: { type: 'grid', rows: n, cols: n },
    };
  },

  root() {
    const n = int(3, 12);
    return {
      p: { sq: n * n, n },
      answer: n,
      wrongs: [[(n * n) / 2, 'halved']],
      visual: { type: 'grid', rows: n, cols: n },
    };
  },

  pythagoras() {
    let [a, b, c] = pick([[3, 4, 5], [6, 8, 10], [9, 12, 15], [5, 12, 13]]);
    if (Math.random() < 0.5) [a, b] = [b, a];
    return {
      p: { a, b, aa: a * a, bb: b * b, sum: c * c },
      answer: c,
      wrongs: [
        [a + b, 'addedLegs'],
        [c * c, 'forgotRoot'],
      ],
      visual: { type: 'triangle', a, b },
      showVisual: true,
    };
  },

  simplify() {
    const [n, d] = coprimePair(2, 8, 1);
    const k = int(2, 9);
    return {
      p: { n, d, k, top: n * k, big: d * k },
      answer: n,
      wrongs: [
        [n * k, 'unchanged'],
        [n * k - (d * k - d), 'subtracted'],
      ],
      visual: { type: 'twoBars', n, d, k },
    };
  },

  lcd() {
    const [small, big] = pick(DENOMINATORS);
    const answer = lcm(small, big);
    const list = Array.from({ length: answer / big }, (_, i) => big * (i + 1)).join(', ');
    return {
      p: { small, big, list },
      answer,
      wrongs: [
        [small * big, 'product'],
        [small + big, 'added'],
        [big, 'larger'],
      ],
    };
  },

  fracAdd() {
    const [b, d] = pick(DENOMINATORS);
    const numerator = (den) => pick(Array.from({ length: den - 1 }, (_, i) => i + 1).filter((n) => gcd(n, den) === 1));
    const a = numerator(b);
    const c = numerator(d);
    const common = lcm(b, d);
    const first = (a * common) / b;
    const second = (c * common) / d;
    return {
      p: { a, b, c, d, common, first, second },
      answer: first + second,
      wrongs: [[a + c, 'addedTops']],
    };
  },

  ratioScale() {
    const [a, b] = coprimePair(2, 9, 1);
    const k = int(2, 9);
    return {
      p: { a, b, k, big: a * k },
      answer: b * k,
      wrongs: [
        [b + a * k - a, 'addedSame'],
        [b, 'unchanged'],
      ],
    };
  },

  ratioSplit() {
    const [a, b] = coprimePair(2, 5, 1);
    const m = int(3, 12);
    return {
      p: { a, b, m, parts: a + b, total: (a + b) * m },
      answer: b * m,
      wrongs: [
        [a * m, 'otherPerson'],
        [m, 'onePart'],
        [((a + b) * m) / b, 'dividedByPart'],
      ],
      visual: { type: 'bar', n: b, d: a + b, m },
    };
  },

  words() {
    const a = int(2, 5);
    const b = int(2, 9);
    const x = int(3, 12);
    return {
      p: { a, b, x, prod: a * x },
      answer: a * x + b,
      wrongs: [
        [a * (x + b), 'extraFirst'],
        [a + x + b, 'added'],
      ],
    };
  },

  wordProblem() {
    const a = int(2, 4);
    const b = int(2, 9);
    const x = int(3, 15);
    const total = (a + 1) * x + b;
    return {
      p: { a, b, total, sum: a + 1, left: total - b },
      answer: x,
      wrongs: [
        [a * x + b, 'otherPerson'],
        [(total - b) / a, 'forgotDana'],
        [total / (a + 1), 'ignoredExtra'],
        [total - b, 'forgotDivide'],
      ],
    };
  },

  perimeter() {
    const { a, b } = rectangle();
    return {
      p: { a, b, sum: a + b },
      answer: 2 * (a + b),
      wrongs: [
        [a * b, 'area'],
        [a + b, 'half'],
      ],
      visual: { type: 'rect', a, b },
      showVisual: true,
    };
  },

  rectArea() {
    const { a, b } = rectangle();
    return {
      p: { a, b },
      answer: a * b,
      wrongs: [
        [2 * (a + b), 'perimeter'],
        [a + b, 'added'],
      ],
      visual: { type: 'rect', a, b },
      showVisual: true,
    };
  },

  triArea() {
    let a, h;
    do {
      a = int(3, 12);
      h = int(2, 10);
    } while ((a * h) % 2 || a * h === 2 * (a + h));
    return {
      p: { a, h, prod: a * h },
      answer: (a * h) / 2,
      wrongs: [
        [a * h, 'forgotHalf'],
        [a + h, 'added'],
      ],
      visual: { type: 'triHeight', a, h },
      showVisual: true,
    };
  },

  house() {
    const w = pick([4, 6, 8, 10]);
    const h = int(3, 8);
    const roof = int(2, 5);
    return {
      p: { w, h, roof, rect: w * h, tri: (w * roof) / 2 },
      answer: w * h + (w * roof) / 2,
      wrongs: [
        [w * h + w * roof, 'forgotHalf'],
        [w * h, 'onlyRect'],
      ],
      visual: { type: 'house', w, h, roof },
      showVisual: true,
    };
  },
};

export const skillIds = Object.keys(generators);

// כל גשר הוא שרשרת: מהקרש הבסיסי ביותר ועד נושא היעד.
// code הוא חלק מהקוד שנשלח למורה, ולכן לא משנים אותו.
export const bridges = [
  { id: 'fractions', code: 5, skills: ['mult', 'fracEq', 'simplify', 'lcd', 'fracAdd'] },
  { id: 'percent', code: 2, skills: ['mult', 'fracEq', 'fracOf', 'percentOf', 'percentChange'] },
  { id: 'ratio', code: 6, skills: ['mult', 'simplify', 'ratioScale', 'fracOf', 'ratioSplit'] },
  { id: 'area', code: 8, skills: ['mult', 'perimeter', 'rectArea', 'triArea', 'house'] },
  { id: 'equations', code: 1, skills: ['negAdd', 'likeTerms', 'distribute', 'oneStep', 'eqBoth'] },
  { id: 'words', code: 7, skills: ['orderOps', 'likeTerms', 'oneStep', 'words', 'wordProblem'] },
  { id: 'slope', code: 3, skills: ['orderOps', 'negAdd', 'substitute', 'rate', 'slope'] },
  { id: 'pythagoras', code: 4, skills: ['mult', 'orderOps', 'square', 'root', 'pythagoras'] },
];

export function makeQuestion(skill, previous) {
  let q;
  let tries = 0;
  do {
    q = generators[skill]();
    q.key = `${q.v ?? ''}${JSON.stringify(q.p)}`;
  } while (previous && q.key === previous.key && ++tries < 20);
  q.skill = skill;
  q.p.answer = q.answer;
  q.wrongs = q.wrongs.filter(([value]) => value !== q.answer);
  return q;
}

// מקבל גם 3/4, 0.5, 0,5, מינוס טיפוגרפי וסימנים כמו ₪ או x=.
export function parseAnswer(raw) {
  const text = raw
    .replace(/[\u200e\u200f\u2066-\u2069\s₪%]/g, '')
    .replace(/[−–]/g, '-')
    .replace(/^[xy]=/i, '')
    .replace(',', '.');
  const match = text.match(/^([+-]?\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?$/);
  if (!match) return null;
  const value = match[2] === undefined ? Number(match[1]) : Number(match[1]) / Number(match[2]);
  return Number.isFinite(value) ? value : null;
}

const same = (a, b) => Math.abs(a - b) < 1e-9;

export function checkAnswer(question, value) {
  if (same(value, question.answer)) return { correct: true };
  const hit = question.wrongs.find(([wrong]) => same(wrong, value));
  return { correct: false, mistake: hit ? hit[1] : null };
}
