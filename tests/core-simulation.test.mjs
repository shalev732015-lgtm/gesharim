// סימולציה של האבחון. אלה תלמידים מדומים, לא נתונים של תלמידים אמיתיים.
// לעדכון הדוח: ‎GESHARIM_REPORT=1 node --test tests/core-simulation.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { bridges } from '../public/js/core/skills.js';
import { rootsOf } from '../public/js/core/graph.js';
import { dict } from './core-texts.mjs';
import { createDiagnosis, nextQuestion, recordAnswer, summarize } from '../public/js/core/diagnosis.js';

const PUPILS = 40000;
// האלגוריתם כוון עם זרע 2027. המספרים שמדווחים באים מזרע אחר, שלא שימש לכיוון.
const SEED = 91;

// mulberry32: מחולל עם זרע, כדי שכל הרצה תיתן אותן תוצאות.
function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- השיטה הישנה: git show v1-original:diagnosis.js ----------

function oldEvaluate(skills, answers) {
  const of = (s) => answers[s] ?? [];
  const status = Object.fromEntries(
    skills.map((s) => [s, of(s).some((a) => a.kind === 'correct') ? 'solid' : of(s).length ? 'cracked' : 'unknown']),
  );
  const first = skills.find((s) => status[s] !== 'solid' && of(s).length < 2);
  if (first) return { status, next: first };
  const builtAbove = (s) => skills.slice(skills.indexOf(s) + 1).some((x) => status[x] === 'solid');
  const verify = skills.find(
    (s) => status[s] === 'cracked' && of(s).length === 2 && (builtAbove(s) || of(s).some((a) => a.kind === 'slip')),
  );
  if (verify) return { status, next: verify };
  for (const s of skills) if (status[s] === 'cracked') status[s] = 'missing';
  return { status, next: null };
}

const methods = {
  old(skills, answer) {
    const answers = {};
    let asked = 0;
    for (;;) {
      const { status, next } = oldEvaluate(skills, answers);
      if (!next) return { gaps: skills.filter((s) => status[s] === 'missing'), asked };
      (answers[next] ??= []).push(answer(next));
      asked++;
    }
  },
  adaptive(skills, answer, bridge) {
    let state = createDiagnosis(bridge);
    for (let next; (next = nextQuestion(state)); ) state = recordAnswer(state, { ...next, ...answer(next.skill) });
    const { gaps, asked } = summarize(state);
    return { gaps, asked };
  },
};

// ---------- התלמידים המדומים ----------
// ההנחות נקבעו לפני כיוון האלגוריתם, ולא שונו אחריו.

const BASE = {
  profiles: { none: 0.25, target: 0.15, single: 0.35, double: 0.15, light: 0.1 },
  slip: 0.08, // ועוד עד 2%, משתנה מתלמיד לתלמיד
  guess: 0.05, // תשובה נכונה במקרה כשהקרש חסר
  blocked: 0.15, // הצלחה בקרש תקין שנשען על קרש חסר
};

// הנחות אחרות, לבדיקת רגישות.
const OTHER = {
  blocked: { ...BASE, blocked: 0.3 },
  slips: { ...BASE, slip: 0.15 },
  guesses: { ...BASE, guess: 0.15 },
  noLight: { ...BASE, profiles: { none: 0.3, target: 0.15, single: 0.4, double: 0.15 } },
};

function makePupil(skills, rnd, world) {
  const pickOne = (list) => list[Math.floor(rnd() * list.length)];
  let roll = rnd();
  const type = Object.keys(world.profiles).find((k) => (roll -= world.profiles[k]) < 0) ?? 'none';
  const lower = skills.slice(0, -1);
  const own = new Set();
  if (type === 'target') own.add(skills.at(-1));
  if (type === 'single' || type === 'light') own.add(pickOne(lower));
  if (type === 'double') while (own.size < 2) own.add(pickOne(skills));
  const slip = world.slip + rnd() * 0.02;
  const blocked = (s) => type !== 'light' && rootsOf(s).some((r) => own.has(r));
  const weak = new Set(skills.filter((s) => own.has(s) || blocked(s)));
  const kindOf = (table) => {
    let r = rnd();
    return Object.keys(table).find((k) => (r -= table[k]) < 0) ?? 'unclear';
  };
  const answer = (s) => {
    const chance = own.has(s) ? world.guess : blocked(s) ? world.blocked : 1 - slip;
    if (rnd() < chance) return { kind: 'correct', mistake: null, sure: weak.has(s) && rnd() < 0.5 ? false : null };
    // סוג הטעות זהה בקרש חסר ובקרש שנשען עליו, כדי לא לעזור לאלגוריתם לנחש איזה מהם השורש.
    const kind = kindOf(weak.has(s) ? { concept: 0.5, skip: 0.3, unclear: 0.2 } : { slip: 0.7, unclear: 0.2, concept: 0.1 });
    return { kind, mistake: kind === 'concept' ? 'x' : null, sure: null };
  };
  return { type, weak, root: skills.find((s) => own.has(s)) ?? null, answer };
}

function simulate(method, { seed = SEED, world = BASE } = {}) {
  const rnd = seeded(seed);
  const rows = {};
  const add = (key, data) => {
    const row = (rows[key] ??= { n: 0, exact: 0, falseGap: 0, asked: 0, max: 0, lengths: [] });
    row.n++;
    for (const k of ['exact', 'falseGap', 'asked']) row[k] += data[k];
    row.max = Math.max(row.max, data.asked);
    row.lengths.push(data.asked);
  };
  for (let i = 0; i < PUPILS; i++) {
    const bridge = bridges[i % bridges.length];
    const pupil = makePupil(bridge.skills, rnd, world);
    const { gaps, asked } = methods[method](bridge.skills, pupil.answer, bridge);
    const data = {
      exact: Number((gaps[0] ?? null) === pupil.root),
      falseGap: Number(gaps.some((s) => !pupil.weak.has(s))),
      asked,
    };
    add(pupil.type, data);
    add('all', data);
    if (pupil.root) add('withGap', data);
    add(bridge.id, data);
  }
  for (const row of Object.values(rows)) {
    for (const k of ['exact', 'falseGap', 'asked']) row[k] /= row.n;
    row.median = row.lengths.sort((a, b) => a - b)[Math.floor(row.n / 2)];
  }
  return rows;
}

const both = (world) => ({ old: simulate('old', { world }), adaptive: simulate('adaptive', { world }) });
const main = both(BASE);

test('סימולציה: השורש מזוהה טוב יותר מהשיטה הישנה, ובפחות שאלות', () => {
  const { old, adaptive } = main;
  assert.ok(adaptive.all.exact >= 0.91, `דיוק כולל ${adaptive.all.exact}`);
  assert.ok(adaptive.withGap.exact >= 0.88, `דיוק עם פער ${adaptive.withGap.exact}`);
  for (const type of ['all', 'withGap', 'single', 'double', 'target']) assert.ok(adaptive[type].exact > old[type].exact, type);
  assert.ok(adaptive.all.asked < old.all.asked - 1.5);
});

test('סימולציה: מעט פערים שגויים, ואורך חסום', () => {
  const { adaptive } = main;
  assert.ok(adaptive.none.falseGap <= 0.015, `פער שגוי בלי קושי: ${adaptive.none.falseGap}`);
  assert.ok(adaptive.all.falseGap <= 0.01);
  assert.ok(adaptive.all.asked >= 4 && adaptive.all.asked <= 7);
  assert.ok(adaptive.all.max <= 10);
});

test('סימולציה: הגבול הידוע. פער קל נמצא פחות מבעבר', () => {
  assert.ok(main.adaptive.light.exact >= 0.58, `${main.adaptive.light.exact}`);
});

test('סימולציה: גם בהנחות קשות יותר אין קריסה', () => {
  for (const [name, world] of Object.entries(OTHER)) {
    const { all, none } = simulate('adaptive', { world });
    assert.ok(all.exact >= 0.8, `${name}: ${all.exact}`);
    assert.ok(none.falseGap <= 0.05, `${name}: ${none.falseGap}`);
  }
});

// ---------- הדוח ----------

if (process.env.GESHARIM_REPORT) {
  const pct = (n, digits = 1) => `${(100 * n).toFixed(digits)}%`;
  const pair = (r) => `${r.asked.toFixed(1)} / ${r.median}`;
  const row = (label, o, a) => `| ${label} | ${pct(o.exact)} | ${pct(a.exact)} | ${pct(o.falseGap, 2)} | ${pct(a.falseGap, 2)} | ${pair(o)} | ${pair(a)} |`;
  const table = (rows) => ['| קבוצה | שורש נכון, ישן | שורש נכון, חדש | פער שגוי, ישן | פער שגוי, חדש | שאלות, ישן | שאלות, חדש |', '|---|---|---|---|---|---|---|', ...rows].join('\n');
  const names = { all: 'כולם', withGap: 'כל מי שיש לו פער', single: 'פער אחד מתחת ליעד', double: 'שני פערים', target: 'פער ביעד בלבד', light: 'פער קל', none: 'בלי פער' };
  const others = { blocked: '30% הצלחה למרות קרש חסר מתחת', slips: 'החלקות של 15% עד 17%', guesses: 'ניחוש מוצלח של 15%', noLight: 'בלי תלמידים עם פער קל' };
  const { old, adaptive } = main;
  const values = {
    pupils: PUPILS.toLocaleString('en'),
    found: pct(adaptive.withGap.exact), foundOld: pct(old.withGap.exact),
    all: pct(adaptive.all.exact), allOld: pct(old.all.exact),
    alarm: pct(adaptive.none.falseGap, 2), alarmOld: pct(old.none.falseGap, 2),
    mean: adaptive.all.asked.toFixed(1), meanOld: old.all.asked.toFixed(1),
    median: adaptive.all.median, medianOld: old.all.median,
    max: adaptive.all.max, maxOld: old.all.max,
    light: pct(adaptive.light.exact), lightOld: pct(old.light.exact),
    main: table(Object.entries(names).map(([k, label]) => row(label, old[k], adaptive[k]))),
    bridges: table(bridges.map(({ id }) => row(dict.bridges[id].name, old[id], adaptive[id]))),
    others: table(Object.entries(OTHER).map(([k, world]) => { const r = both(world); return row(others[k], r.old.all, r.adaptive.all); })),
  };
  const template = readFileSync(new URL('./core-simulation.md', import.meta.url), 'utf8');
  writeFileSync(new URL('../docs/simulation.md', import.meta.url), template.replace(/\{\{(\w+)\}\}/g, (_, key) => String(values[key])));
}
