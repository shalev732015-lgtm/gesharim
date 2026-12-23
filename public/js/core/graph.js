// מפת המיומנויות: על מה כל אחת נשענת ישירות, ובאיזו כיתה היא נלמדת לראשונה.
//
// הכיתות לפי תוכנית הלימודים של משרד החינוך: תוכנית היסודי (2006) ותוכנית ז-ט.
// approx: הנושא נפרש על כמה שנים, או שמקומו משתנה, ולכן זו הערכה.
// משפט פיתגורס: כיתה ח בתוכנית הקיימת. בפריסת תשפ"ז המעודכנת הוא מופיע כבר בכיתה ז.
export const skillMeta = {
  mult: { grade: 'ג', needs: [], approx: true },
  divide: { grade: 'ד', needs: ['mult'], approx: true },
  orderOps: { grade: 'ד', needs: ['mult'] },
  perimeter: { grade: 'ד', needs: ['mult'] },
  rectArea: { grade: 'ד', needs: ['mult'] },
  barChart: { grade: 'ד', needs: [] },
  fracEq: { grade: 'ה', needs: ['mult'] },
  simplify: { grade: 'ה', needs: ['fracEq', 'divide'] },
  lcd: { grade: 'ה', needs: ['mult'] },
  fracAdd: { grade: 'ה', needs: ['fracEq', 'lcd'] },
  triArea: { grade: 'ה', needs: ['rectArea'] },
  mean: { grade: 'ה', needs: ['divide', 'barChart'] },
  fracOf: { grade: 'ו', needs: ['divide'] },
  percentOf: { grade: 'ו', needs: ['fracEq', 'fracOf'] },
  percentChange: { grade: 'ו', needs: ['percentOf'] },
  ratioScale: { grade: 'ו', needs: ['simplify'] },
  ratioSplit: { grade: 'ו', needs: ['ratioScale', 'fracOf'], approx: true },
  negAdd: { grade: 'ז', needs: [] },
  substitute: { grade: 'ז', needs: ['orderOps', 'negAdd'] },
  likeTerms: { grade: 'ז', needs: ['negAdd'] },
  distribute: { grade: 'ז', needs: ['likeTerms', 'mult'] },
  oneStep: { grade: 'ז', needs: ['substitute', 'divide'] },
  eqBoth: { grade: 'ז', needs: ['likeTerms', 'distribute', 'oneStep'], approx: true },
  words: { grade: 'ז', needs: ['substitute'], approx: true },
  wordProblem: { grade: 'ז', needs: ['likeTerms', 'oneStep', 'words'] },
  rate: { grade: 'ז', needs: ['substitute', 'divide'] },
  square: { grade: 'ז', needs: ['mult'], approx: true },
  root: { grade: 'ז', needs: ['square'] },
  house: { grade: 'ז', needs: ['triArea'], approx: true },
  slope: { grade: 'ח', needs: ['rate', 'negAdd'] },
  pythagoras: { grade: 'ח', needs: ['orderOps', 'root'], approx: true },
  median: { grade: 'ח', needs: ['mean'] },
  meanMissing: { grade: 'ח', needs: ['mean'] },
};

// כל המיומנויות שהיא נשענת עליהן, גם בעקיפין. כל מיומנות מופיעה אחרי מה שהיא צריכה.
export function rootsOf(skill) {
  const found = [];
  const visit = (id) => {
    for (const need of skillMeta[id].needs) {
      if (found.includes(need)) continue;
      visit(need);
      found.push(need);
    }
  };
  visit(skill);
  return found;
}

export const leansOn = (skill, base) => rootsOf(skill).includes(base);
