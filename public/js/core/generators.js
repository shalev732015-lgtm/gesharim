// המחוללים: כל מיומנות יודעת לייצר שאלה, תשובה, וטעויות נפוצות שאפשר לזהות.
// כאן יש רק מספרים. מי שמשתמש בהם הוא skills.js, והטקסטים ב-locales/skills.json.
//
// כל מחולל מקבל רמה (1 קל, 2 רגיל, 3 מאתגר) ומחזיר:
//   p       הפרמטרים לתבניות הטקסט
//   answer  התשובה
//   wrongs  טעויות נפוצות: [ערך, מפתח, הדרך השגויה כביטוי (אם יש)]
//   mid     תוצאות ביניים שמופיעות ברמזים. אם אחת מהן שווה לתשובה, מגרילים שוב.

const int = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const pick = (list) => list[int(0, list.length - 1)];
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const lcm = (a, b) => (a * b) / gcd(a, b);
const sum = (list) => list.reduce((a, b) => a + b, 0);

// הדרך השגויה כביטוי: x`${a} + ${b}`. מספר שלילי שאינו בתחילת הביטוי מקבל סוגריים.
const x = (parts, ...values) =>
  parts.reduce((text, part, i) => {
    const value = values[i - 1];
    const shown = value < 0 ? (/(^|\()$/.test(text) ? `−${-value}` : `(−${-value})`) : value;
    return text + shown + part;
  });

function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = int(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// חלק נוח שמפרקים ממנו: 7 = 5 + 2, ‏14 = 10 + 4.
const baseOf = (n) => (n > 10 ? 10 : n > 5 ? 5 : n > 2 ? 2 : 1);

// a × b בשני שלבים: הפרמטרים שהפתרון והרמזים צריכים.
function split(a, b) {
  const base = baseOf(b);
  return { base, c: b - base, five: a * base, rest: a * (b - base) };
}

const DENOMINATORS = {
  1: [[2, 4], [3, 6], [2, 6], [2, 8], [4, 8], [5, 10], [2, 3], [2, 5]],
  2: [[2, 3], [3, 4], [2, 5], [4, 5], [3, 6], [4, 6], [4, 8], [6, 8], [6, 9], [4, 10], [6, 10], [8, 12]],
  3: [[6, 9], [8, 12], [9, 12], [10, 15], [6, 15], [4, 14], [6, 14], [8, 20], [12, 18], [5, 7], [10, 12]],
};

// מלבן שבו השטח שונה מההיקף, כדי שבלבול ביניהם לא ייראה כתשובה נכונה.
function rectangle(level) {
  const [minA, maxA, minB, maxB] = [[3, 6, 2, 5], [4, 12, 2, 9], [11, 19, 3, 9]][level - 1];
  let a, b;
  do {
    a = int(minA, maxA);
    b = int(minB, maxB);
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

// רשימת מספרים שהממוצע שלה שלם, ולא כולם שווים.
function withMean(count, mean, spread, min = 1) {
  let list;
  do {
    list = Array.from({ length: count - 1 }, () => int(Math.max(min, mean - spread), mean + spread));
    list.push(mean * count - sum(list));
  } while (list.at(-1) < min || list.at(-1) > mean + 2 * spread || new Set(list).size < Math.min(3, count));
  return list;
}

const ascending = (list) => [...list].sort((a, b) => a - b);
const join = (list, sign = ', ') => list.join(sign);

const TRIPLES = [[3, 4, 5], [6, 8, 10], [9, 12, 15], [5, 12, 13], [8, 15, 17], [12, 16, 20], [7, 24, 25], [20, 21, 29]];

export const generators = {
  mult(level) {
    const a = level === 1 ? int(2, 5) : int(3, 9);
    const b = level === 3 ? int(12, 19) : int(6, 9);
    const parts = split(a, b);
    return {
      p: { a, b, ...parts },
      answer: a * b,
      wrongs: [
        [a * b - a, 'offByOne', x`${a} × ${b - 1}`],
        [a * b + a, 'offByOne', x`${a} × ${b + 1}`],
        [a + b, 'added', x`${a} + ${b}`],
        // כשנשארה קבוצה אחת בלבד, אי אפשר להבדיל בין זה לבין ספירה חסרה.
        ...(parts.c > 1 ? [[parts.five, 'onlyPart', x`${a} × ${parts.base}`]] : []),
      ],
      visual: { type: 'grid', rows: a, cols: b },
    };
  },

  divide(level) {
    const d = level === 1 ? int(2, 5) : int(3, 9);
    const q = level === 1 ? int(3, 9) : level === 2 ? int(4, 12) : int(13, 25);
    const parts = split(d, q);
    return {
      p: { d, whole: d * q, ...parts },
      answer: q,
      wrongs: [
        [q - 1, 'offByOne'],
        [q + 1, 'offByOne'],
        [d * q - d, 'subtracted', x`${d * q} − ${d}`],
        [d * d * q, 'multiplied', x`${d * q} × ${d}`],
        [parts.base, 'onlyPart'],
      ],
      mid: [parts.five, parts.rest],
      visual: { type: 'grid', rows: d, cols: q },
    };
  },

  barChart(level) {
    const step = [1, 2, 10][level - 1];
    const count = level === 1 ? 4 : 5;
    const half = level === 1 ? 1 : step / 2;
    const max = level === 1 ? 9 : 14;
    let values;
    do values = Array.from({ length: count }, () => int(2, max) * half);
    while (new Set(values).size < count);
    const v = pick([['value', 'diff'], ['value', 'diff', 'total'], ['diff', 'total', 'value']][level - 1]);
    const visual = { type: 'bars', values, step };
    const common = { visual, showVisual: true, v };
    // ספירת קווים במקום קריאת הסולם אפשרית רק כשכל קו שווה יותר מ-1.
    const lines = (n) => (step > 1 ? [[n / step, 'countedLines']] : []);

    if (v === 'value') {
      const i = int(1, count);
      const value = values[i - 1];
      const below = (Math.ceil(value / step) - 1) * step;
      return {
        ...common,
        p: { i, step, below },
        answer: value,
        wrongs: [
          ...lines(value),
          ...values.filter((_, k) => Math.abs(k - i + 1) === 1).map((n) => [n, 'otherBar']),
          [i, 'gaveLabel'],
        ],
        mid: [step, i],
      };
    }
    if (v === 'diff') {
      const [i, j] = shuffle(values.map((_, k) => k + 1)).slice(0, 2).sort((x, y) => values[y - 1] - values[x - 1]);
      const big = values[i - 1];
      const small = values[j - 1];
      return {
        ...common,
        p: { i, j, big, small, step },
        answer: big - small,
        wrongs: [[big, 'gaveOne'], [small, 'gaveOne'], [big + small, 'addedBoth', x`${big} + ${small}`], ...lines(big - small)],
        mid: [big, small, step],
      };
    }
    const total = sum(values);
    return {
      ...common,
      p: { count, last: values.at(-1), firstTwo: values[0] + values[1], before: total - values.at(-1), sumText: join(values, ' + '), step },
      answer: total,
      wrongs: [[total - values.at(-1), 'missedLast', join(values.slice(0, -1), ' + ')], [Math.max(...values), 'gaveMax'], ...lines(total)],
    };
  },

  mean(level) {
    const count = level === 1 ? 3 : level === 2 ? pick([4, 5]) : pick([5, 6]);
    const v = level === 1 ? 'list' : level === 2 ? pick(['list', 'chart']) : pick(['list', 'zero']);
    let list;
    if (v === 'zero') {
      const mean = int(4, 10);
      const rest = withMean(count - 1, mean, 3);
      // מוסיפים אפס, ושומרים על ממוצע שלם: מעלים את שאר הסכום לכפולה של מספר הנתונים.
      const extra = (count - (sum(rest) % count)) % count;
      rest[0] += extra;
      list = shuffle([...rest, 0]);
    } else if (v === 'chart') {
      do list = withMean(count, int(5, 9), 4);
      while (Math.max(...list) > 16);
    } else {
      list = shuffle(withMean(count, [int(4, 9), int(6, 15), int(20, 60)][level - 1], [3, 5, 15][level - 1]));
    }
    const total = sum(list);
    const middle = ascending(list)[Math.floor(count / 2)];
    return {
      v,
      p: { count, sum: total, list: join(list), sumText: join(list, ' + ') },
      answer: total / count,
      wrongs: [
        [total, 'forgotDivide', join(list, ' + ')],
        [total / 2, 'dividedByTwo', x`${total} : 2`],
        ...(count % 2 ? [[middle, 'tookMiddle']] : []),
        ...(v === 'zero' ? [[total / (count - 1), 'skippedZero', x`${total} : ${count - 1}`]] : []),
      ],
      mid: [count, total],
      ...(v === 'chart' ? { visual: { type: 'bars', values: list, step: 2 }, showVisual: true } : {}),
    };
  },

  median(level) {
    const even = level === 3;
    const count = level === 1 ? pick([3, 5]) : level === 2 ? pick([5, 7]) : pick([4, 6]);
    const max = [12, 30, 40][level - 1];
    const at = count / 2;
    const middle = (list) => (even ? (list[at - 1] + list[at]) / 2 : list[Math.floor(at)]);
    let list, sorted;
    do {
      list = shuffle(Array.from({ length: max }, (_, i) => i + 1)).slice(0, count);
      sorted = ascending(list);
      // האמצע לפני הסידור שונה מהחציון, ובמספר זוגי של נתונים החציון שלם.
    } while (middle(list) === middle(sorted) || !Number.isInteger(middle(sorted)));
    const [lo, hi] = [sorted[Math.ceil(at) - 1], sorted[Math.floor(at)]];
    return {
      v: even ? 'even' : 'odd',
      p: { count, side: Math.floor((count - 1) / 2), list: join(list), sorted: join(sorted), lo, hi, both: lo + hi },
      answer: middle(sorted),
      wrongs: [
        [middle(list), 'notSorted'],
        [sum(list) / count, 'gaveMean', x`${sum(list)} : ${count}`],
        [sorted.at(-1) - sorted[0], 'gaveRange', x`${sorted.at(-1)} − ${sorted[0]}`],
        ...(even ? [[lo, 'oneMiddle'], [hi, 'oneMiddle']] : []),
      ],
      mid: [count, Math.floor((count - 1) / 2), ...(even ? [lo + hi] : [])],
    };
  },

  meanMissing(level) {
    if (level === 3) {
      const count = pick([3, 4, 5]);
      const old = 5 * int(13, 17);
      const now = old + int(1, old > 80 ? 2 : 3); // הציון הנדרש נשאר עד 100
      const next = now * (count + 1) - old * count;
      return {
        v: 'next',
        p: { count, more: count + 1, old, now, before: old * count, after: now * (count + 1) },
        answer: next,
        wrongs: [
          [now, 'gaveMean'],
          [now + (now - old), 'addedGap', x`${now} + ${now - old}`],
          [now * (count + 1), 'forgotOthers', x`${now} × ${count + 1}`],
        ],
        mid: [old * count, now * (count + 1), count, count + 1],
      };
    }
    const count = level === 1 ? 3 : 4;
    const mean = level === 1 ? int(4, 9) : int(6, 20);
    const all = withMean(count, mean, level === 1 ? 3 : 5);
    const known = all.slice(0, -1);
    return {
      v: 'one',
      p: { count, less: count - 1, mean, known: join(known), partText: join(known, ' + '), part: sum(known), total: mean * count },
      answer: all.at(-1),
      wrongs: [
        [mean, 'gaveMean'],
        [mean * count, 'forgotOthers', x`${mean} × ${count}`],
        [sum(known) / (count - 1), 'averagedKnown', x`${sum(known)} : ${count - 1}`],
        [mean * (count - 1) - sum(known), 'wrongCount', x`${mean} × ${count - 1} − ${sum(known)}`],
      ],
      mid: [count, count - 1, sum(known), mean * count, mean],
    };
  },

  fracEq(level) {
    const [n, d] = coprimePair(3, level === 1 ? 5 : level === 2 ? 8 : 9, 2);
    const k = level === 1 ? int(2, 4) : level === 2 ? int(2, 9) : int(3, 9);
    const bottom = level === 3;
    const [from, to] = bottom ? [d, n] : [n, d]; // from: המספר שכופלים, to: הצד שכבר ידוע
    return {
      v: bottom ? 'bottom' : 'top',
      p: { n, d, k, top: n * k, big: d * k },
      answer: from * k,
      wrongs: [
        [from + to * k - to, 'addedSame', x`${from} + ${to * k - to}`],
        [from, 'unchanged'],
        [k, 'gaveFactor'],
      ],
      mid: [k],
      visual: { type: 'twoBars', n, d, k },
    };
  },

  simplify(level) {
    const [n, d] = coprimePair(level === 1 ? 2 : 3, [5, 8, 9][level - 1], 1);
    const k = level === 1 ? int(2, 5) : level === 2 ? int(2, 9) : int(6, 12);
    return {
      p: { n, d, k, top: n * k, big: d * k },
      answer: n,
      wrongs: [
        [n * k, 'unchanged'],
        [n * k - (d * k - d), 'subtracted', x`${n * k} − ${d * k - d}`],
        [k, 'gaveFactor'],
      ],
      mid: [k],
      visual: { type: 'twoBars', n, d, k },
    };
  },

  lcd(level) {
    const [small, big] = pick(DENOMINATORS[level]);
    const answer = lcm(small, big);
    const list = Array.from({ length: answer / big }, (_, i) => big * (i + 1)).join(', ');
    return {
      p: { small, big, list },
      answer,
      wrongs: [
        [small * big, 'product', x`${small} × ${big}`],
        [small + big, 'added', x`${small} + ${big}`],
        [big, 'larger'],
      ],
    };
  },

  fracAdd(level) {
    const [b, d] = pick(DENOMINATORS[level]);
    const numerator = (den) => pick(Array.from({ length: den - 1 }, (_, i) => i + 1).filter((n) => gcd(n, den) === 1));
    const a = numerator(b);
    const c = numerator(d);
    const common = lcm(b, d);
    const first = (a * common) / b;
    const second = (c * common) / d;
    return {
      p: { a, b, c, d, common, first, second },
      answer: first + second,
      wrongs: [
        [a + c, 'addedTops', x`${a} + ${c}`],
        [first + c, 'onlyFirst', x`${first} + ${c}`],
        [a * c, 'multipliedTops', x`${a} × ${c}`],
      ],
      mid: [common],
    };
  },

  ratioScale(level) {
    const [a, b] = coprimePair(2, level === 1 ? 5 : 9, 1);
    const k = level === 1 ? int(2, 4) : int(2, 9);
    if (level < 3) {
      return {
        v: 'up',
        p: { a, b, k, big: a * k },
        answer: b * k,
        wrongs: [
          [b + a * k - a, 'addedSame', x`${b} + ${a * k - a}`],
          [b, 'unchanged'],
          [k, 'gaveFactor'],
        ],
        mid: [k],
      };
    }
    return {
      v: 'down',
      p: { a, b, k, big: a * k, bigB: b * k },
      answer: b,
      wrongs: [
        [b * k - (a * k - a), 'subtractedSame', x`${b * k} − ${a * k - a}`],
        [b * k, 'unchanged'],
        [k, 'gaveFactor'],
      ],
      mid: [k],
    };
  },

  fracOf(level) {
    const [n, d] = coprimePair(3, [5, 8, 9][level - 1], 2);
    const m = level === 1 ? int(2, 5) : level === 2 ? int(2, 9) : int(11, 25);
    return {
      p: { n, d, m, whole: d * m },
      answer: n * m,
      wrongs: [
        [m, 'onlyOne', x`${d * m} : ${d}`],
        [(d * m) / n, 'swapped', x`${d * m} : ${n}`],
        [d * m - n * m, 'remainder', x`${d * m} − ${n * m}`],
      ],
      mid: [m],
      visual: { type: 'bar', n, d, m },
    };
  },

  ratioSplit(level) {
    if (level === 3) {
      let a, b, c;
      do [a, b, c] = [int(1, 5), int(1, 5), int(2, 7)];
      while (new Set([a, b, c]).size < 3 || gcd(gcd(a, b), c) !== 1);
      const m = int(3, 12);
      const parts = a + b + c;
      return {
        v: 'three',
        p: { a, b, c, share: c, m, parts, total: parts * m },
        answer: c * m,
        wrongs: [
          [a * m, 'otherPerson', x`${m} × ${a}`],
          [b * m, 'otherPerson', x`${m} × ${b}`],
          [m, 'onePart', x`${parts * m} : ${parts}`],
          [(parts * m) / c, 'dividedByPart', x`${parts * m} : ${c}`],
        ],
        mid: [m, parts, c],
        visual: { type: 'bar', n: c, d: parts, m },
      };
    }
    const [a, b] = coprimePair(2, level === 1 ? 4 : 5, 1);
    const m = level === 1 ? int(2, 6) : int(3, 12);
    return {
      v: 'two',
      p: { a, b, share: b, m, parts: a + b, total: (a + b) * m },
      answer: b * m,
      wrongs: [
        [a * m, 'otherPerson', x`${m} × ${a}`],
        [m, 'onePart', x`${(a + b) * m} : ${a + b}`],
        [((a + b) * m) / b, 'dividedByPart', x`${(a + b) * m} : ${b}`],
      ],
      mid: [m, a + b],
      visual: { type: 'bar', n: b, d: a + b, m },
    };
  },

  percentOf(level) {
    const pct = pick([[10, 20, 30, 50, 25], [10, 20, 25, 30, 40, 60, 75], [5, 15, 35, 45, 65, 85]][level - 1]);
    // בלי 100, כי שם מי שכותב את מספר האחוזים צודק במקרה.
    const whole = pick([[200, 300, 400, 500], [20, 40, 60, 80, 120, 160, 200, 240], [40, 60, 80, 120, 140, 180, 220, 260, 340]][level - 1]);
    const answer = (pct * whole) / 100;
    return {
      p: { pct, whole, one: whole / 100 },
      answer,
      wrongs: [
        [whole - answer, 'remainder', x`${whole} − ${answer}`],
        [whole / pct, 'divided', x`${whole} : ${pct}`],
        [pct, 'justPercent'],
      ],
      mid: [whole / 100, 100],
      visual: { type: 'percent', pct, whole, part: answer },
    };
  },

  percentChange(level) {
    const raise = level === 3 && Math.random() < 0.5;
    const pct = pick([[10, 20, 25], [10, 20, 25, 30, 40], [5, 15, 30, 35, 45, 60]][level - 1]);
    const whole = pick([[200, 300, 400], [40, 60, 80, 120, 160, 200, 240], [60, 80, 120, 140, 180, 260, 340]][level - 1]);
    const off = (pct * whole) / 100;
    if (raise) {
      return {
        v: 'raise',
        p: { pct, whole, off },
        answer: whole + off,
        wrongs: [
          [off, 'gaveRaise', x`${pct}/100 × ${whole}`],
          [whole + pct, 'addedPercent', x`${whole} + ${pct}`],
          [whole - off, 'lowered', x`${whole} − ${off}`],
        ],
        mid: [off],
        visual: { type: 'percent', pct, whole, part: off },
      };
    }
    return {
      v: 'sale',
      p: { pct, whole, off },
      answer: whole - off,
      wrongs: [
        [off, 'gaveDiscount', x`${pct}/100 × ${whole}`],
        [whole - pct, 'subtractedPercent', x`${whole} − ${pct}`],
        [whole + off, 'raised', x`${whole} + ${off}`],
      ],
      mid: [off],
      visual: { type: 'percent', pct: 100 - pct, whole, part: whole - off },
    };
  },

  orderOps(level) {
    if (level === 3) {
      const [b, c] = [int(3, 9), int(3, 9)];
      if (Math.random() < 0.5) {
        const [a, d] = [int(3, 9), int(2, 9)];
        return {
          v: 'two',
          p: { a, b, c, d, prod: a * b, prod2: c * d },
          answer: a * b + c * d,
          wrongs: [
            [(a * b + c) * d, 'leftToRight', x`(${a * b} + ${c}) × ${d}`],
            [a + b + c + d, 'noMultiply', x`${a} + ${b} + ${c} + ${d}`],
            [a * b, 'onlyProduct', x`${a} × ${b}`],
            [c * d, 'onlyProduct', x`${c} × ${d}`],
          ],
        };
      }
      const a = c * (b + int(1, 6));
      return {
        v: 'divide',
        p: { a, b: b * c, c, prod: b },
        answer: a - b,
        wrongs: [
          [(a - b * c) / c, 'leftToRight', x`(${a} − ${b * c}) : ${c}`],
          [a - b * c - c, 'noMultiply', x`${a} − ${b * c} − ${c}`],
          [b, 'onlyProduct', x`${b * c} : ${c}`],
        ],
        mid: [b],
      };
    }
    const small = level === 1;
    const b = int(2, small ? 5 : 9);
    const c = int(2, small ? 5 : 6);
    const prod = b * c;
    if (Math.random() < 0.5) {
      const a = int(2, small ? 9 : 12);
      return {
        v: 'plus',
        p: { a, b, c, prod },
        answer: a + prod,
        wrongs: [
          [(a + b) * c, 'leftToRight', x`(${a} + ${b}) × ${c}`],
          [a + b + c, 'noMultiply', x`${a} + ${b} + ${c}`],
          [prod, 'onlyProduct', x`${b} × ${c}`],
        ],
      };
    }
    const a = prod + int(2, small ? 9 : 15);
    return {
      v: 'minus',
      p: { a, b, c, prod },
      answer: a - prod,
      wrongs: [
        [(a - b) * c, 'leftToRight', x`(${a} − ${b}) × ${c}`],
        [a - b - c, 'noMultiply', x`${a} − ${b} − ${c}`],
        [prod, 'onlyProduct', x`${b} × ${c}`],
      ],
      mid: [prod],
    };
  },

  negAdd(level) {
    const v = pick([['negPlus', 'posMinus'], ['negPlus', 'negMinus', 'posMinus', 'minusNeg'], ['negPlus', 'negMinus', 'posMinus', 'negMinusNeg']][level - 1]);
    const [min, max] = [[1, 6], [1, 9], [8, 25]][level - 1];
    let a = int(min, max);
    let b = int(min, max);
    while (a === b) b = int(min, max);
    if (v === 'posMinus' && a > b) [a, b] = [b, a];
    const start = v.startsWith('neg') ? -a : a;
    const right = v === 'negPlus' || v === 'minusNeg' || v === 'negMinusNeg';
    const answer = right ? start + b : start - b;
    const wrongs = {
      negPlus: [[-(a + b), 'addedSizes', x`−(${a} + ${b})`]],
      negMinus: [[a + b, 'twoMinuses', x`${a} + ${b}`], [b - a, 'wrongWay', x`${start} + ${b}`]],
      posMinus: [[a + b, 'wrongWay', x`${a} + ${b}`]],
      minusNeg: [[a - b, 'minusMinus', x`${a} − ${b}`]],
      negMinusNeg: [[-(a + b), 'minusMinus', x`${start} − ${b}`], [a + b, 'twoMinuses', x`${a} + ${b}`]],
    }[v];
    // ב-‎−a − b היפוך הסימן הוא בדיוק "מינוס ומינוס הם פלוס", ולכן לא רושמים אותו פעמיים.
    const flipped = v === 'negMinus' ? [] : [[-answer, 'sign']];
    return {
      v,
      p: { a, b, start },
      answer,
      wrongs: [...wrongs, ...flipped, [start, 'stayed']],
      visual: { type: 'line', from: start, to: answer },
    };
  },

  likeTerms(level) {
    if (level === 3) {
      const n = int(2, 9);
      const a = int(5, 12);
      if (Math.random() < 0.5) {
        return {
          v: 'one',
          p: { a, n },
          answer: a + 1,
          wrongs: [[a, 'missedOne'], [a + n + 1, 'mixedConstant', x`${a} + ${n} + 1`]],
        };
      }
      const b = int(2, a - 2);
      return {
        v: 'mixed',
        p: { a, b, n },
        answer: a - b,
        wrongs: [
          [a + b, 'ignoredMinus', x`${a} + ${b}`],
          [a - b + n, 'mixedConstant', x`${a} + ${n} − ${b}`],
          [a * b, 'multiplied', x`${a} × ${b}`],
        ],
      };
    }
    const max = level === 1 ? 5 : 9;
    const a = int(2, max);
    const b = int(2, max);
    if (level === 2 && Math.random() < 0.5) {
      const c = int(2, a + b - 2);
      return {
        v: 'three',
        p: { a, b, c },
        answer: a + b - c,
        wrongs: [[a + b + c, 'ignoredMinus', x`${a} + ${b} + ${c}`], [a + b, 'missedLast', x`${a} + ${b}`]],
      };
    }
    const n = int(2, 9);
    return {
      v: 'constant',
      p: { a, b, n },
      answer: a + b,
      wrongs: [[a + b + n, 'mixedConstant', x`${a} + ${n} + ${b}`], [a * b, 'multiplied', x`${a} × ${b}`], [a, 'missedLast']],
    };
  },

  distribute(level) {
    if (level === 3) {
      const [a, k, b] = [int(2, 9), int(2, 9), int(2, 9)];
      return {
        v: 'coef',
        p: { a, k, b, ab: a * b },
        answer: a * k,
        wrongs: [
          [k, 'coefKept'],
          [a + k, 'added', x`${a} + ${k}`],
          [a, 'copiedOuter'],
        ],
        visual: { type: 'area', a, b, k },
      };
    }
    const [a, b] = level === 1 ? [int(2, 5), int(2, 5)] : [int(3, 9), int(2, 9)];
    return {
      v: level === 1 ? 'plus' : pick(['plus', 'minus']),
      p: { a, b },
      answer: a * b,
      wrongs: [
        [b, 'onlyFirst'],
        [a + b, 'added', x`${a} + ${b}`],
        [a, 'copiedOuter'],
      ],
      visual: { type: 'area', a, b },
    };
  },

  oneStep(level) {
    const v = [int(2, 6), int(2, 9), int(4, 12)][level - 1];
    const a = level === 1 ? int(2, 5) : int(2, 9);
    const minus = level === 3;
    const b = minus ? int(1, Math.min(15, a * v - 1)) : int(1, level === 1 ? 9 : 12);
    const c = minus ? a * v - b : a * v + b;
    return {
      v: minus ? 'minus' : 'plus',
      p: { a, b, c, left: a * v },
      answer: v,
      wrongs: [
        [a * v, 'forgotDivide', minus ? x`${c} + ${b}` : x`${c} − ${b}`],
        [(minus ? c - b : c + b) / a, 'wrongInverse', minus ? x`(${c} − ${b}) : ${a}` : x`(${c} + ${b}) : ${a}`],
        [a * v - a, 'subtractedCoef', x`${a * v} − ${a}`],
      ],
      mid: [a],
    };
  },

  eqBoth(level) {
    let a, b, c, u, d;
    if (level === 1) {
      do {
        a = int(4, 9);
        c = int(2, a - 2);
        b = int(1, 9);
        u = int(2, 6);
        d = (a - c) * u + b;
      } while (d === b);
      const diff = a - c;
      return {
        v: 'flat',
        p: { a, b, c, d, diff, sum: d - b },
        answer: u,
        wrongs: [
          [(d + b) / diff, 'wrongInverse', x`(${d} + ${b}) : ${diff}`],
          [d - b, 'forgotDivide', x`${d} − ${b}`],
          [(d - b) / (a + c), 'keptSign', x`(${d} − ${b}) : ${a + c}`],
        ],
        mid: [diff],
      };
    }
    if (level === 2) {
      do {
        a = int(4, 9);
        c = int(2, a - 2);
        b = int(1, 6);
        u = int(2, 9);
        d = a * (u - b) - c * u;
      } while (d <= 0);
      const total = d + a * b;
      return {
        v: 'brackets',
        p: { a, b, c, d, ab: a * b, diff: a - c, sum: total },
        answer: u,
        wrongs: [
          [(d + b) / (a - c), 'onlyFirst', x`(${d} + ${b}) : ${a - c}`],
          [(d - a * b) / (a - c), 'wrongInverse', x`(${d} − ${a * b}) : ${a - c}`],
          [total, 'forgotDivide', x`${d} + ${a * b}`],
          [total / (a + c), 'keptSign', x`${total} : ${a + c}`],
        ],
        mid: [a * b, a - c],
      };
    }
    do {
      a = int(4, 9);
      c = int(2, a - 2);
      b = int(1, 6);
      u = int(3, 14);
      d = (a * (u - b)) / c - u;
    } while (d <= 0 || d > 12 || !Number.isInteger(d));
    const total = a * b + c * d;
    return {
      v: 'double',
      p: { a, b, c, d, ab: a * b, cd: c * d, diff: a - c, sum: total },
      answer: u,
      wrongs: [
        [(d + b) / (a - c), 'onlyFirst', x`(${d} + ${b}) : ${a - c}`],
        [(c * d - a * b) / (a - c), 'wrongInverse', x`(${c * d} − ${a * b}) : ${a - c}`],
        [total, 'forgotDivide', x`${c * d} + ${a * b}`],
        [total / (a + c), 'keptSign', x`${total} : ${a + c}`],
      ],
      mid: [a * b, c * d, a - c],
    };
  },

  substitute(level) {
    const a = level === 1 ? int(2, 5) : int(2, 9);
    const v = level === 3 ? -int(2, 7) : int(2, level === 1 ? 5 : 9);
    const plus = Math.random() < 0.5;
    const b = plus || level === 3 ? int(1, 9) : int(1, Math.min(9, a * v - 1));
    const s = plus ? b : -b;
    return {
      v: plus ? 'plus' : 'minus',
      p: { a, b, x: v, prod: a * v },
      answer: a * v + s,
      wrongs: [
        level === 3
          ? [-a * v + s, 'lostSign', plus ? x`${a} × ${-v} + ${b}` : x`${a} × ${-v} − ${b}`]
          : [a * 10 + v + s, 'glued', plus ? x`${a * 10 + v} + ${b}` : x`${a * 10 + v} − ${b}`],
        [a + v + s, 'added', plus ? x`${a} + ${v} + ${b}` : x`${a} + ${v} − ${b}`],
        [a * v, 'onlyProduct', x`${a} × ${v}`],
      ],
    };
  },

  rate(level) {
    const m = level === 1 ? int(2, 5) : level === 2 ? int(2, 6) : int(3, 9);
    const steps = level === 3 ? shuffle([2, 3, 4, 5]).slice(0, 3) : Array(3).fill(level === 1 ? 2 : int(2, 4));
    const b = int(1, level === 3 ? 15 : 9);
    const xs = steps.reduce((list, s) => [...list, list.at(-1) + s], [0]);
    const [step] = steps;
    return {
      v: level === 3 ? 'uneven' : 'even',
      p: { step, jump: m * step },
      answer: m,
      wrongs: [
        ...[...new Set(steps)].map((s) => [m * s, 'forgotStep']),
        [b, 'tookStart'],
        [step, 'tookStep'],
      ],
      mid: [step],
      table: { x: xs, y: xs.map((x) => m * x + b) },
    };
  },

  slope(level) {
    const m = pick([[2, 3, 4], [-3, -2, 2, 3, 4], [-5, -4, -3, -2, 2, 3, 4, 5]][level - 1]);
    const dx = level === 3 ? int(3, 5) : int(2, 3);
    const x1 = level === 3 ? int(-4, 1) : int(0, 3);
    const y1 = level === 3 ? int(-6, 6) : m > 0 ? int(0, 4) : int(0, 3) - m * dx;
    const x2 = x1 + dx;
    const y2 = y1 + m * dx;
    return {
      p: { x1, y1, x2, y2, dx, dy: m * dx },
      answer: m,
      wrongs: [
        [m * dx, 'onlyRise', x`${y2} − ${y1}`],
        [-m, 'mixedOrder', x`(${y1} − ${y2}) : (${x2} − ${x1})`],
        [1 / m, 'inverted', x`(${x2} − ${x1}) : (${y2} − ${y1})`],
      ],
      mid: [dx],
      visual: { type: 'points', x1, y1, x2, y2 },
    };
  },

  square(level) {
    const n = [int(3, 6), int(3, 12), int(11, 19)][level - 1];
    return {
      p: { n, ...split(n, n) },
      answer: n * n,
      wrongs: [
        [2 * n, 'doubled', x`${n} × 2`],
        [n + 2, 'plusTwo', x`${n} + 2`],
        [n * 10 + 2, 'glued'],
      ],
      visual: { type: 'grid', rows: n, cols: n },
    };
  },

  root(level) {
    const n = [int(3, 6), int(3, 12), int(11, 19)][level - 1];
    const low = n - 2;
    const high = n + 2;
    return {
      p: { sq: n * n, n, low, high, lowSq: low * low, highSq: high * high },
      answer: n,
      wrongs: [
        [(n * n) / 2, 'halved', x`${n * n} : 2`],
        [n * n, 'unchanged'],
        [(n * n) / 4, 'quartered', x`${n * n} : 4`],
      ],
      mid: [low * low],
      visual: { type: 'grid', rows: n, cols: n },
    };
  },

  pythagoras(level) {
    let [a, b, c] = pick(level === 1 ? TRIPLES.slice(0, 2) : level === 2 ? TRIPLES.slice(0, 4) : TRIPLES.slice(1));
    if (Math.random() < 0.5) [a, b] = [b, a];
    if (level === 3) {
      return {
        v: 'leg',
        p: { a, c, aa: a * a, cc: c * c, diff: b * b },
        answer: b,
        wrongs: [
          [c - a, 'subtractedSides', x`${c} − ${a}`],
          [b * b, 'forgotRoot', x`${c}² − ${a}²`],
          [c + a, 'addedSides', x`${c} + ${a}`],
        ],
        visual: { type: 'triangle', a, b, c, find: 'b' },
        showVisual: true,
      };
    }
    return {
      v: 'hyp',
      p: { a, b, aa: a * a, bb: b * b, sum: c * c },
      answer: c,
      wrongs: [
        [a + b, 'addedLegs', x`${a} + ${b}`],
        [c * c, 'forgotRoot', x`${a}² + ${b}²`],
        [2 * (a + b), 'doubledLegs', x`${a} × 2 + ${b} × 2`],
      ],
      visual: { type: 'triangle', a, b },
      showVisual: true,
    };
  },

  words(level) {
    const [a, b, v] = level === 1 ? [int(2, 3), int(2, 6), int(2, 6)] : level === 2 ? [int(2, 5), int(2, 9), int(3, 12)] : [int(3, 6), int(2, 9), int(6, 15)];
    const s = level === 3 ? -b : b;
    return {
      v: level === 3 ? 'less' : 'more',
      p: { a, b, x: v, prod: a * v },
      answer: a * v + s,
      wrongs: [
        [a * (v + s), 'extraFirst', s > 0 ? x`${a} × (${v} + ${b})` : x`${a} × (${v} − ${b})`],
        [a + v + s, 'added', s > 0 ? x`${a} + ${v} + ${b}` : x`${a} + ${v} − ${b}`],
        [a * v, 'forgotExtra', x`${a} × ${v}`],
      ],
    };
  },

  wordProblem(level) {
    const [a, b, v] = level === 1 ? [int(2, 3), int(2, 6), int(2, 8)] : level === 2 ? [int(2, 4), int(2, 9), int(3, 15)] : [int(3, 5), int(2, 9), int(6, 20)];
    const s = level === 3 ? -b : b;
    const total = (a + 1) * v + s;
    return {
      v: level === 3 ? 'less' : 'more',
      p: { a, b, total, sum: a + 1, left: total - s },
      answer: v,
      wrongs: [
        [a * v + s, 'otherPerson', s > 0 ? x`${a} × ${v} + ${b}` : x`${a} × ${v} − ${b}`],
        [(total - s) / a, 'forgotDana', x`${total - s} : ${a}`],
        [total / (a + 1), 'ignoredExtra', x`${total} : ${a + 1}`],
        [total - s, 'forgotDivide', s > 0 ? x`${total} − ${b}` : x`${total} + ${b}`],
      ],
      mid: [a + 1],
    };
  },

  perimeter(level) {
    const { a, b } = rectangle(level);
    if (level === 3) {
      return {
        v: 'side',
        p: { a, around: 2 * (a + b), half: a + b },
        answer: b,
        wrongs: [
          [2 * b, 'forgotHalf', x`${2 * (a + b)} − ${a} − ${a}`],
          [a + 2 * b, 'oneSide', x`${2 * (a + b)} − ${a}`],
          [a + b, 'pair', x`${2 * (a + b)} : 2`],
        ],
        visual: { type: 'rect', a, b, find: 'b' },
        showVisual: true,
      };
    }
    return {
      v: 'around',
      p: { a, b, sum: a + b },
      answer: 2 * (a + b),
      wrongs: [
        [a * b, 'area', x`${a} × ${b}`],
        [a + b, 'half', x`${a} + ${b}`],
        [2 * a + b, 'threeSides', x`${a} + ${b} + ${a}`],
        [a + 2 * b, 'threeSides', x`${a} + ${b} + ${b}`],
      ],
      visual: { type: 'rect', a, b },
      showVisual: true,
    };
  },

  rectArea(level) {
    const { a, b } = rectangle(level);
    const parts = split(a, b);
    if (level === 3) {
      return {
        v: 'side',
        p: { a, area: a * b, ...parts },
        answer: b,
        wrongs: [
          [a * b - a, 'subtracted', x`${a * b} − ${a}`],
          [a * a * b, 'multiplied', x`${a * b} × ${a}`],
          [(a * b) / 2 - a, 'asPerimeter', x`${a * b} : 2 − ${a}`],
        ],
        mid: [parts.five, parts.rest],
        visual: { type: 'rect', a, b, find: 'b' },
        showVisual: true,
      };
    }
    return {
      v: 'area',
      p: { a, b, ...parts },
      answer: a * b,
      wrongs: [
        [2 * (a + b), 'perimeter', x`2 × (${a} + ${b})`],
        [a + b, 'added', x`${a} + ${b}`],
        [2 * a * b, 'doubled', x`${a} × ${b} × 2`],
      ],
      visual: { type: 'rect', a, b },
      showVisual: true,
    };
  },

  triArea(level) {
    const [maxA, maxH] = [[8, 6], [12, 10], [16, 12]][level - 1];
    let a, h;
    do {
      a = int(level === 3 ? 5 : 3, maxA);
      h = int(level === 3 ? 4 : 2, maxH);
    } while ((a * h) % 2 || a * h === 2 * (a + h) || a === h);
    const area = (a * h) / 2;
    if (level === 3) {
      return {
        v: 'height',
        p: { a, area, twice: 2 * area },
        answer: h,
        wrongs: [
          [area / a, 'forgotDouble', x`${area} : ${a}`],
          [area - a, 'subtracted', x`${area} − ${a}`],
          [area * a, 'multiplied', x`${area} × ${a}`],
        ],
        mid: [2 * area],
        visual: { type: 'triHeight', a, h, find: 'h' },
        showVisual: true,
      };
    }
    return {
      v: 'area',
      p: { a, h, prod: a * h },
      answer: area,
      wrongs: [
        [a * h, 'forgotHalf', x`${a} × ${h}`],
        [a + h, 'added', x`${a} + ${h}`],
        [(a + h) / 2, 'halfSum', x`(${a} + ${h}) : 2`],
      ],
      visual: { type: 'triHeight', a, h },
      showVisual: true,
    };
  },

  house(level) {
    const w = pick([[4, 6], [4, 6, 8, 10], [6, 8, 10, 12, 14]][level - 1]);
    const h = level === 1 ? int(2, 5) : level === 2 ? int(3, 8) : int(5, 12);
    const roof = level === 1 ? int(2, 4) : level === 2 ? int(2, 5) : int(3, 7);
    const rect = w * h;
    const tri = (w * roof) / 2;
    const total = level === 3;
    return {
      v: total ? 'total' : 'roof',
      p: { w, h, roof, rect, tri, all: h + roof },
      answer: rect + tri,
      wrongs: [
        total ? [rect + 2 * tri, 'fullRect', x`${w} × ${h + roof}`] : [rect + 2 * tri, 'forgotHalf', x`${w} × ${h} + ${w} × ${roof}`],
        [rect, 'onlyRect', x`${w} × ${h}`],
        [tri, 'onlyTri', x`${w} × ${roof} : 2`],
        ...(total ? [[rect + (w * (h + roof)) / 2, 'usedTotal', x`${w} × ${h} + ${w} × ${h + roof} : 2`]] : []),
      ],
      visual: { type: 'house', w, h, roof, ...(total ? { all: h + roof } : {}) },
      showVisual: true,
    };
  },
};
