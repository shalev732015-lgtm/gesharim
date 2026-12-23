import test from 'node:test';
import assert from 'node:assert/strict';
import { bridges, skillIds, makeQuestion } from '../public/js/core/skills.js';
import { skillMeta, rootsOf, leansOn } from '../public/js/core/graph.js';
import { LIMITS, classify, createDiagnosis, nextQuestion, recordAnswer, statusOf, summarize } from '../public/js/core/diagnosis.js';

const KINDS = ['correct', 'concept', 'slip', 'unclear', 'skip'];

// מריץ אבחון שלם. answer(skill, n) מחזיר סוג תשובה או { kind, mistake, sure }.
function run(bridge, answer, known = []) {
  let state = createDiagnosis(bridge, known);
  const path = [];
  for (let step; (step = nextQuestion(state)); ) {
    const n = (state.answers[step.skill] ?? []).length;
    const given = answer(step.skill, n);
    path.push(step);
    state = recordAnswer(state, { ...step, mistake: null, sure: null, ...(typeof given === 'string' ? { kind: given } : given) });
    assert.ok(path.length <= LIMITS.hard, 'האבחון לא נעצר');
  }
  return { state, path, ...summarize(state) };
}
const x = { kind: 'concept', mistake: 'swapped' };

// ---------- מפת המיומנויות ----------

test('המפה: בלי מעגלים, וכל דרישה מופיעה לפני מה שנשען עליה', () => {
  assert.deepEqual(Object.keys(skillMeta).sort(), [...skillIds].sort());
  const depth = (id, trail = []) => {
    assert.ok(!trail.includes(id), `מעגל: ${[...trail, id]}`);
    skillMeta[id].needs.forEach((need) => { assert.ok(skillMeta[need], need); depth(need, [...trail, id]); });
  };
  const grades = 'גדהוזחט';
  for (const id of skillIds) {
    depth(id);
    const roots = rootsOf(id);
    assert.ok(!roots.includes(id));
    assert.equal(new Set(roots).size, roots.length);
    roots.forEach((root, i) => assert.ok(rootsOf(root).every((r) => roots.indexOf(r) < i)));
    assert.ok(grades.includes(skillMeta[id].grade));
    // לא נשענים על נושא שנלמד רק בכיתה גבוהה יותר
    skillMeta[id].needs.forEach((need) => assert.ok(grades.indexOf(skillMeta[need].grade) <= grades.indexOf(skillMeta[id].grade), `${id} -> ${need}`));
  }
  assert.ok(leansOn('percentChange', 'mult'));
  assert.ok(!leansOn('mult', 'percentChange'));
});

test('המפה מתאימה לסדר הקרשים בכל גשר', () => {
  for (const { id, skills } of bridges) {
    skills.forEach((skill, i) => rootsOf(skill).forEach((root) => {
      const at = skills.indexOf(root);
      assert.ok(at < i, `${id}: ${root} צריך להיות לפני ${skill}`);
    }));
    assert.ok(skills.slice(0, -1).filter((s) => leansOn(skills.at(-1), s)).length >= 2, id);
  }
});

// ---------- האבחון ----------

test('מתחילים מהיעד, והצלחה מאושרת בו מסיקה על מה שמתחתיו', () => {
  for (const bridge of bridges) {
    const { path, gaps, root, status, inferred, asked } = run(bridge.id, () => 'correct');
    const target = bridge.skills.at(-1);
    assert.deepEqual([path[0].skill, path[0].reason, path[0].level], [target, 'target', 2]);
    assert.equal(path[1].skill, target, 'היעד מקבל אישור לפני שמסיקים ממנו');
    assert.deepEqual([gaps, root], [[], null]);
    assert.ok(Object.values(status).every((s) => s === 'solid'));
    assert.ok(asked >= 4 && asked <= 6, `${bridge.id}: ${asked}`);
    inferred.forEach((s) => assert.ok(leansOn(target, s)));
  }
});

test('תשובה שגויה אחת, מכל סוג ובכל קרש, אף פעם לא קובעת פער', () => {
  for (const bridge of bridges) for (const skill of bridge.skills) for (const kind of KINDS.slice(1)) {
    const { gaps } = run(bridge.id, (s, n) => (s === skill && n === 0 ? { kind, mistake: kind === 'concept' ? 'x' : null } : 'correct'));
    assert.deepEqual(gaps, [], `${bridge.id} ${skill} ${kind}`);
  }
});

test('פער אחד: יורדים מהיעד, ומוצאים את הקרש הנמוך ביותר', () => {
  for (const bridge of bridges) for (const broken of bridge.skills) {
    const { root, gaps, asked, path, state } = run(bridge.id, (s) => (s === broken || leansOn(s, broken) ? x : 'correct'));
    assert.equal(root, broken, `${bridge.id}: ${broken}, נמצא ${root}`);
    gaps.forEach((g) => assert.ok(g === broken || leansOn(g, broken)));
    assert.ok(asked <= 9, `${asked}`);
    assert.ok(state.answers[broken].filter((a) => a.kind !== 'correct').length >= 2);
    if (leansOn(bridge.skills.at(-1), broken) && broken !== bridge.skills.at(-1)) assert.ok(path.some((p) => p.reason === 'descend'));
  }
});

test('"לא יודע/ת" הוא ראיה חלשה: שניים לא מספיקים', () => {
  let state = createDiagnosis('percent');
  const skip = (skill) => { state = recordAnswer(state, { skill, level: 2, kind: 'skip', mistake: null, sure: null }); };
  skip('mult'); skip('mult');
  assert.equal(statusOf(state).mult, 'cracked');
  skip('mult');
  assert.equal(statusOf(state).mult, 'missing');
});

test('ניחוש מוצלח שווה פחות, וסתירה גוררת שאלת אימות', () => {
  const add = (state, kind, sure = null) => recordAnswer(state, { skill: 'mult', level: 2, kind, mistake: null, sure });
  const start = createDiagnosis('percent');
  assert.equal(statusOf(add(start, 'correct', false)).mult, 'cracked');
  assert.equal(statusOf(add(start, 'correct', true)).mult, 'solid');
  assert.equal(statusOf(add(add(start, 'correct'), 'concept')).mult, 'cracked');
  // שתי טעויות ביעד שמעל לא מבטלות הצלחה בבסיס, אבל שתי הצלחות למעלה דורשות אימות לפני שקובעים פער
  let state = createDiagnosis('percent');
  for (let i = 0; i < 2; i++) state = recordAnswer(state, { skill: 'percentChange', level: 2, kind: 'correct', mistake: null, sure: null });
  state = add(add(state, 'concept'), 'concept');
  assert.equal(statusOf(state).mult, 'cracked');
  assert.deepEqual([nextQuestion(state).skill, nextQuestion(state).reason], ['mult', 'verify']);
  state = add(state, 'concept');
  assert.equal(statusOf(state).mult, 'missing');
  assert.equal(summarize(state).difficulty.mult, 'light');
});

test('סוג הקושי: בלבול חוזר, חישוב, או לא ברור', () => {
  const kind = (given) => { const r = run('percent', (s) => (s === 'percentChange' ? given : 'correct')); return [r.root, r.difficulty.percentChange, r.mistakes.percentChange]; };
  assert.deepEqual(kind({ kind: 'concept', mistake: 'raised' }), ['percentChange', 'concept', 'raised']);
  assert.deepEqual(kind('slip'), ['percentChange', 'slip', null]);
  assert.deepEqual(kind('skip'), ['percentChange', 'unsure', null]);
  assert.deepEqual(kind('unclear'), ['percentChange', 'unsure', null]);
});

test('קרש שכבר במקום לא נשאל שוב בלי סיבה', () => {
  const { path } = run('percent', () => 'correct', ['mult', 'fracEq', 'fracOf']);
  assert.ok(path.every((p) => !['mult', 'fracEq', 'fracOf'].includes(p.skill)));
  const hard = run('percent', (s) => (s === 'fracOf' || leansOn(s, 'fracOf') ? x : 'correct'), ['mult', 'fracOf']);
  assert.ok(['fracOf', 'percentOf'].includes(hard.root));
});

test('כל רצף תשובות מסתיים בתוצאה עקבית, והמצב נשמר כ-JSON', () => {
  for (let i = 0; i < 12000; i++) {
    const bridge = bridges[i % bridges.length];
    const known = bridge.skills.filter(() => Math.random() < 0.15);
    let state = createDiagnosis(bridge, known);
    for (let step; (step = nextQuestion(state)); ) {
      assert.ok(['target', 'descend', 'verify', 'climb'].includes(step.reason));
      const before = JSON.stringify(state);
      const next = recordAnswer(state, { ...step, kind: KINDS[Math.floor(Math.random() * 5)], mistake: null, sure: Math.random() < 0.2 ? false : null });
      assert.equal(JSON.stringify(state), before, 'recordAnswer שינתה את המצב הקודם');
      state = JSON.parse(JSON.stringify(next));
      assert.ok(state.answers[step.skill].length <= LIMITS.perSkill);
      assert.ok(state.asked <= LIMITS.hard);
    }
    const { status, gaps, root, difficulty, recheck } = summarize(state);
    assert.equal(root, gaps[0] ?? null);
    for (const s of bridge.skills) assert.ok(['solid', 'cracked', 'missing', 'unknown'].includes(status[s]));
    for (const gap of gaps) {
      assert.ok(state.answers[gap].filter((a) => a.kind !== 'correct').length >= 2, 'פער בלי שתי טעויות');
      assert.ok(['concept', 'slip', 'light', 'unsure'].includes(difficulty[gap]));
    }
    recheck.forEach((s) => assert.ok(['cracked', 'unknown'].includes(status[s])));
  }
});

test('הבחנה בין טעות חישוב לבלבול', () => {
  const q = { answer: 56, wrongs: [[49, 'offByOne'], [15, 'added']], mixed: [30] };
  assert.equal(classify(q, 56).kind, 'correct');
  assert.deepEqual(classify(q, 49), { kind: 'slip', mistake: 'offByOne' });
  assert.equal(classify(q, 54).kind, 'slip');
  assert.equal(classify(q, 46).kind, 'slip');
  assert.deepEqual(classify(q, 15), { kind: 'concept', mistake: 'added' });
  assert.deepEqual(classify(q, 30), { kind: 'concept', mistake: null });
  assert.equal(classify(q, 200).kind, 'unclear');
  assert.equal(classify({ answer: 4, wrongs: [] }, 6).kind, 'unclear');
  assert.equal(classify({ answer: -3, wrongs: [] }, 3).kind, 'unclear');
  for (const id of skillIds) assert.equal(classify(makeQuestion(id), NaN).kind, 'unclear');
});
