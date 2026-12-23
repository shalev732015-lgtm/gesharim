import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bridges, skillIds, makeQuestion, parseAnswer, checkAnswer } from '../public/js/core/skills.js';
import { classify } from '../public/js/core/diagnosis.js';
import { hint, hintCount, helpFor, similar, spotMistake, spotWork, MODES } from '../public/js/core/tutor.js';
import { fill, lookup, richText } from '../public/js/core/text.js';
import { describeVisual, drawVisual } from '../public/js/core/visuals.js';
import { dict, say, forQuestion, mathIn, evaluate, holds } from './core-texts.mjs';

const PER_LEVEL = 800; // 2400 שאלות לכל מיומנות
const LEVELS = [1, 2, 3];
const sum = (list) => list.reduce((a, b) => a + b, 0);
const numbers = (text) => (text.replace(/−/g, '-').match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
const upTo = (n, test) => Array.from({ length: n + 1 }, (_, i) => i).find(test);
const times = (n, size) => sum(Array(n).fill(size));

// ---------- פתרון בדרך שנייה ----------
// מקבל רק את מה שהתלמיד רואה בשאלה, ולא משתמש בנוסחה של המחולל:
// חיפוש, חיבור חוזר, ספירת משבצות או הצבה במשוואה.
const second = {
  mult: ({ p }) => times(p.a, p.b),
  divide: ({ p }) => upTo(p.whole, (n) => times(p.d, n) === p.whole),
  barChart: ({ v, p, visual: { values } }) => (v === 'value' ? values[p.i - 1] : v === 'diff' ? upTo(500, (n) => values[p.j - 1] + n === values[p.i - 1]) : sum(values)),
  mean: ({ p, visual }) => {
    const list = visual?.values ?? numbers(p.list);
    return upTo(500, (m) => Math.abs(sum(list.map((n) => n - m))) < 1e-9); // סכום ההפרשים מהממוצע הוא 0
  },
  median({ p }) {
    let list = numbers(p.list);
    const drop = (value) => { list = list.filter((n) => n !== value); };
    while (list.length > 2) { drop(Math.max(...list)); drop(Math.min(...list)); }
    return sum(list) / list.length;
  },
  meanMissing: ({ v, p }) => (v === 'one'
    ? upTo(500, (n) => sum(numbers(p.known), 0) + n === times(p.count, p.mean))
    : upTo(500, (n) => (times(p.count, p.old) + n) / (p.count + 1) === p.now)),
  fracEq: ({ v, p }) => (v === 'top' ? upTo(500, (n) => n * p.d === p.n * p.big) : upTo(500, (n) => p.n * n === p.top * p.d)),
  simplify: ({ p }) => upTo(500, (n) => n * p.big === p.top * p.d),
  lcd: ({ p }) => upTo(500, (n) => n > 0 && n % p.small === 0 && n % p.big === 0),
  fracAdd: ({ p }) => upTo(500, (n) => Math.abs(p.a / p.b + p.c / p.d - n / p.common) < 1e-9),
  ratioScale: ({ v, p }) => (v === 'up' ? upTo(500, (n) => n * p.a === p.b * p.big) : upTo(500, (n) => n * p.big === p.a * p.bigB)),
  fracOf: ({ p }) => upTo(5000, (n) => n * p.d === p.n * p.whole),
  ratioSplit({ v, p }) {
    // מחלקים בסיבובים, עד שהכסף נגמר
    const shares = v === 'two' ? [p.a, p.b] : [p.a, p.b, p.c];
    let left = p.total;
    let mine = 0;
    while (left > 0) { mine += shares.at(-1); left -= sum(shares); }
    return left === 0 ? mine : NaN;
  },
  percentOf: ({ p }) => upTo(1000, (n) => n * 100 === p.pct * p.whole),
  percentChange: ({ v, p }) => upTo(1000, (n) => n * 100 === p.whole * (v === 'sale' ? 100 - p.pct : 100 + p.pct)),
  orderOps: ({ v, p }) => evaluate(mathIn(fill(dict.skills.orderOps.q[v], p))[0]),
  negAdd: ({ v, p }) => evaluate(mathIn(fill(dict.skills.negAdd.q[v], p))[0]),
  // המקדם הוא ההפרש בין ערכי הביטוי ב-x=1 וב-x=0
  likeTerms: ({ v, p }) => { const e = mathIn(fill(dict.skills.likeTerms.q[v], p))[0]; return evaluate(e, 1) - evaluate(e, 0); },
  distribute({ v, p }) {
    const e = `${p.a}(${v === 'coef' ? `${p.k}x + ${p.b}` : `x ${v === 'plus' ? '+' : '−'} ${p.b}`})`;
    return v === 'coef' ? evaluate(e, 1) - evaluate(e, 0) : Math.abs(evaluate(e, 0));
  },
  oneStep: (q) => root(q, 'oneStep'),
  eqBoth: (q) => root(q, 'eqBoth'),
  substitute: ({ v, p }) => { let n = v === 'plus' ? p.b : -p.b; for (let i = 0; i < p.a; i++) n += p.x; return n; },
  rate: ({ table: { x, y } }) => {
    const all = x.slice(1).map((_, i) => (y[i + 1] - y[i]) / (x[i + 1] - x[i]));
    return new Set(all).size === 1 ? all[0] : NaN;
  },
  slope: ({ p }) => Array.from({ length: 41 }, (_, i) => i - 20).find((m) => p.y1 + m * (p.x2 - p.x1) === p.y2),
  square: ({ p }) => sum(Array.from({ length: p.n }, (_, i) => 2 * i + 1)), // סכום אי-זוגיים
  root: ({ p }) => upTo(500, (n) => n * n === p.sq),
  pythagoras: ({ v, p }) => (v === 'hyp' ? Math.hypot(p.a, p.b) : upTo(500, (n) => Math.abs(Math.hypot(p.a, n) - p.c) < 1e-9)),
  words: ({ v, p }) => times(p.a, p.x) + (v === 'more' ? p.b : -p.b),
  wordProblem: ({ v, p }) => upTo(1000, (n) => n + times(p.a, n) + (v === 'more' ? p.b : -p.b) === p.total),
  perimeter: ({ v, p }) => (v === 'around' ? p.a + p.b + p.a + p.b : upTo(500, (n) => p.a + n + p.a + n === p.around)),
  rectArea: ({ v, p }) => (v === 'area' ? times(p.b, p.a) : upTo(500, (n) => times(n, p.a) === p.area)),
  triArea: ({ v, p }) => (v === 'area' ? upTo(1000, (n) => n + n === p.a * p.h) : upTo(500, (n) => n * p.a === p.area + p.area)),
  house({ v, p }) { // מלבן גדול פחות שני המשולשים שבפינות
    const all = v === 'total' ? p.all : p.h + p.roof;
    return p.w * all - 2 * ((p.w / 2) * (all - p.h)) / 2;
  },
};
function root(q, skill) {
  const [left, right] = mathIn(fill(dict.skills[skill].q[q.v], q.p))[0].split('=');
  return upTo(500, (n) => Math.abs(evaluate(left, n) - evaluate(right, n)) < 1e-9);
}

// הנעלם בפתרון ידוע, ולכן אפשר לבדוק גם שורות עם x.
const unknown = (q) => (['oneStep', 'eqBoth', 'wordProblem'].includes(q.skill) ? q.answer : ['likeTerms', 'distribute'].includes(q.skill) ? 3.7 : NaN);

const clean = (html, at) => assert.doesNotMatch(html, /[{}]|\[\[|\]\]|NaN|undefined|null|Infinity|\d\.\d{4}/, `${at}: ${html}`);

for (const id of skillIds) {
  test(`שאלות תקינות: ${id}`, () => {
    const texts = dict.skills[id];
    let previous = null;
    const seen = new Set();
    for (const level of LEVELS) {
      for (let i = 0; i < PER_LEVEL; i++) {
        const q = makeQuestion(id, previous, level);
        const at = `${id} רמה ${level} ${q.key}`;
        previous = q;
        seen.add(q.key);
        assert.equal(q.level, level);
        assert.ok(Number.isInteger(q.answer), at);
        assert.ok(Math.abs(second[id](q) - q.answer) < 1e-9, `פתרון שני: ${second[id](q)}. ${at}`);

        // קריאת התשובה, גם כפי שהיא מוצגת
        for (const shown of [`${q.answer}`, `${q.answer}`.replace('-', '−'), ` ${q.answer} `, `x=${q.answer}`]) assert.equal(parseAnswer(shown), q.answer);
        assert.deepEqual(checkAnswer(q, q.answer), { correct: true, mistake: null });
        assert.equal(classify(q, q.answer).kind, 'correct');

        // טעויות: שונות מהתשובה וזו מזו, מזוהות, ויש להן הסבר
        const values = q.wrongs.map(([value]) => value);
        assert.equal(new Set(values.map((v) => v.toFixed(9))).size, values.length, at);
        assert.ok(new Set(q.wrongs.map(([, k]) => k)).size >= 2, `פחות משתי טעויות מזוהות: ${at}`);
        for (const [value, key, work] of q.wrongs) {
          assert.notEqual(value, q.answer);
          assert.deepEqual(checkAnswer(q, value), { correct: false, mistake: key });
          assert.ok(texts.wrong[key], `אין טקסט לטעות ${id}.${key}`);
          assert.ok(texts.spot[key], `אין אבחנה קצרה ${id}.${key}`);
          if (work) assert.ok(Math.abs(evaluate(work) - value) < 1e-9, `${work} אינו ${value}. ${at}`);
        }
        for (const value of q.mixed) assert.ok(value !== q.answer && !values.includes(value));

        // כל הטקסטים מתמלאים, וכל שוויון שכתוב בהם נכון
        const question = forQuestion(texts.q, q);
        const solve = forQuestion(texts.solve, q);
        const params = { ...q.p };
        delete params.answer;
        const hints = Array.from({ length: hintCount(q) }, (_, n) => hint(q, n + 1));
        assert.equal(hints.length, 3);
        const hintTexts = hints.map((h) => fill(lookup(dict, h.key), h.params));
        const wrongTexts = q.wrongs.map(([, k]) => fill(texts.wrong[k], params));
        for (const template of [question, ...solve, ...q.wrongs.map(([, k]) => texts.wrong[k])]) clean(richText(template, q.p, dict.app.fraction), at);
        hints.forEach((h) => clean(richText(lookup(dict, h.key), h.params, dict.app.fraction), at));
        for (const line of [...solve.map((s) => fill(s, q.p)), ...hintTexts, ...wrongTexts]) {
          for (const math of mathIn(line)) assert.notEqual(holds(math, unknown(q)), false, `שוויון לא נכון: ${math}. ${at}`);
        }

        // רמז והסבר לטעות לא מגלים את התשובה: לא לבדה, ולא כתוצאה של חישוב.
        const asked = [...numbers(fill(question, q.p)), ...(q.visual?.values ?? []), ...Object.values(q.table ?? {}).flat()];
        if (!asked.includes(q.answer)) {
          for (const line of [...hintTexts, ...wrongTexts]) {
            for (const math of mathIn(line)) {
              const alone = math.trim().replace('−', '-');
              const results = math.split('=').slice(1).map((s) => s.trim().replace('−', '-'));
              assert.ok(![alone, ...results].includes(String(q.answer)), `מגלה את התשובה: ${line} | ${at}`);
            }
          }
        }
        assert.ok(numbers(fill(solve.at(-1), q.p).replace(/x/g, ' ')).includes(q.answer) || numbers(solve.map((s) => fill(s, q.p)).join(' ')).includes(q.answer), at);

        const drawing = drawVisual(q.visual, say);
        assert.doesNotMatch(drawing, /NaN|undefined|Infinity/, at);
        if (drawing) assert.match(drawing, /^<svg [^>]*direction="ltr"/);
        if (q.visual?.type === 'bars') {
          assert.match(drawing, /role="img"/);
          const label = drawing.match(/aria-label="([^"]+)"/)[1];
          assert.equal(label, describeVisual(q.visual, say));
          q.visual.values.forEach((value, k) => assert.ok(label.includes(`${k + 1}: ${value}`), label));
        }
        assert.equal(similar(q).skill, id);
      }
    }
    assert.ok(seen.size >= 16, `רק ${seen.size} שאלות שונות`);
  });
}

test('שאלה לא חוזרת מיד, ורמה חריגה מתוקנת', () => {
  for (const id of skillIds) {
    let q = null;
    for (let i = 0; i < 200; i++) {
      const next = makeQuestion(id, q);
      assert.notEqual(next.key, q?.key);
      q = next;
    }
    assert.equal(makeQuestion(id).level, 2);
    assert.equal(makeQuestion(id, null, 9).level, 3);
    assert.equal(makeQuestion(id, null, 0).level, 2);
  }
});

test('הטקסטים: מבנה מלא, ניסוח נקי, ודוגמאות שחושבו נכון', () => {
  const lines = (value) => (typeof value === 'string' ? [value] : Object.values(value).flatMap(lines));
  assert.deepEqual(Object.keys(dict.skills).sort(), [...skillIds].sort());
  for (const id of skillIds) {
    const texts = dict.skills[id];
    assert.deepEqual(Object.keys(texts), ['name', 'idea', 'q', 'solve', 'wrong', 'hint', 'simple', 'other', 'life', 'spot'], id);
    assert.deepEqual(Object.keys(texts.wrong).sort(), Object.keys(texts.spot).sort(), id);
    for (const mode of MODES) {
      const help = helpFor(id, mode, makeQuestion(id));
      const text = fill(lookup(dict, help.key), help.params);
      assert.ok(text.length > 40, `${id}.${mode}`);
      for (const math of mathIn(text)) if (!/x/.test(math)) assert.notEqual(holds(math), false, `${id}.${mode}: ${math}`);
    }
    assert.ok(new Set([texts.idea, texts.simple, texts.other, texts.life]).size === 4);
    for (const line of lines(texts)) {
      assert.doesNotMatch(line, /[—–]|"| {2}|[א-ת]-\[\[|\b(?!x\b)[a-z]{2,}\b(?![^{]*\})/, `${id}: ${line}`);
      assert.equal((line.match(/\[\[/g) ?? []).length, (line.match(/\]\]/g) ?? []).length, line);
    }
  }
  assert.equal(helpFor('mult', 'nope'), null);
  assert.equal(hint(makeQuestion('mult'), 4), null);
});

test('כל גשר מצביע על מיומנויות קיימות, על עולם ועל טקסט', () => {
  const worlds = ['islands', 'city', 'area', 'construction', 'space', 'mountains', 'datacity'];
  for (const b of bridges) {
    for (const key of ['name', 'goal', 'sample', 'world']) assert.ok(dict.bridges[b.id][key], `${b.id}.${key}`);
    assert.ok(worlds.includes(b.world));
    assert.equal(b.skills.length, 5);
    b.skills.forEach((s) => assert.ok(skillIds.includes(s)));
  }
  assert.equal(new Set(bridges.map((b) => b.code)).size, bridges.length);
  assert.deepEqual(Object.fromEntries(bridges.map((b) => [b.id, b.code])), { equations: 1, percent: 2, slope: 3, pythagoras: 4, fractions: 5, ratio: 6, words: 7, area: 8, stats: 9 });
});

test('מצאו את הטעות: שלוש אבחנות, אחת נכונה, והדרך השגויה מובילה למספר', () => {
  for (const id of skillIds) {
    for (const level of LEVELS) {
      for (let i = 0; i < 150; i++) {
        const c = spotMistake(id, level);
        assert.ok(c, `${id} רמה ${level}`);
        assert.equal(new Set(c.choices).size, 3);
        assert.ok(c.choices.includes(c.mistake));
        c.choices.forEach((k) => assert.ok(dict.skills[id].spot[k], `${id}.${k}`));
        assert.notEqual(c.shownValue, c.q.answer);
        assert.equal(checkAnswer(c.q, c.shownValue).mistake, c.mistake);
        const { key, params } = spotWork(c);
        const [line] = mathIn(say(key, params));
        if (c.work) assert.equal(holds(line), true, line);
      }
    }
  }
});

test('קריאת תשובות', () => {
  assert.equal(parseAnswer(' −5 '), -5);
  assert.equal(parseAnswer('x = 7'), 7);
  assert.equal(parseAnswer('3/4'), 0.75);
  assert.equal(parseAnswer('0,5'), 0.5);
  assert.equal(parseAnswer('24 ₪'), 24);
  for (const bad of ['', 'abc', '1/0', '--3', '5x']) assert.equal(parseAnswer(bad), null);
});

test('אין טקסט בעברית בתוך הקוד', () => {
  // ב-graph.js אותיות הכיתות הן חלק מהחוזה.
  for (const file of ['skills', 'generators', 'diagnosis', 'practice', 'tutor', 'progress', 'activity', 'visuals']) {
    const code = readFileSync(new URL(`../public/js/core/${file}.js`, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(code, /[א-ת]/, file);
  }
});
