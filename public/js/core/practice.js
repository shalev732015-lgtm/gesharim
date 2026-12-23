// התרגול: שלוש תשובות נכונות ברצף, והקרש במקום. הרמה עולה ויורדת לפי מה שקורה.
export const GOAL = 3;

// מתחילים קל כשהרעיון עצמו לא ברור, וברמה רגילה כשזו פליטה או משהו שנשכח.
const START = { concept: 1, unsure: 1, slip: 2, light: 2 };

export const createPractice = (skill, difficulty = null) => ({
  skill,
  level: START[difficulty] ?? 1,
  streak: 0,
  misses: 0, // טעויות ברצף
  passed: 0, // הצלחות ברצף באותה רמה
  answers: 0,
  done: false,
});

export const practiceStep = ({ level, streak, done }) => ({ level, streak, goal: GOAL, done });

// hints: כמה רמזים נפתחו לפני התשובה. מרמז שני ומעלה התשובה טובה, אבל לא מקדמת את הרצף.
export function recordPractice(state, { correct, hints = 0 }) {
  if (state.done) return state;
  const answers = state.answers + 1;
  if (!correct) {
    const misses = state.misses + 1;
    return misses >= 2
      ? { ...state, answers, streak: 0, misses: 0, passed: 0, level: Math.max(1, state.level - 1) }
      : { ...state, answers, streak: 0, misses, passed: 0 };
  }
  if (hints >= 2) return { ...state, answers, misses: 0 };
  const streak = state.streak + 1;
  // התשובה שסוגרת את הרצף חייבת להיות לפחות ברמה 2.
  const done = streak >= GOAL && state.level >= 2;
  // לרמה 2 עולים מיד. לרמה 3 רק אחרי שתי הצלחות ברצף ברמה 2.
  const ready = state.level === 1 || (state.level === 2 && state.passed >= 1);
  const level = done || !ready ? state.level : Math.min(3, state.level + 1);
  return { ...state, answers, streak, misses: 0, done, level, passed: level === state.level ? state.passed + 1 : 0 };
}
