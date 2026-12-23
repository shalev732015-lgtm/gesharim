# גשרים: ארכיטקטורה וחוזה בין המודולים

מסמך מחייב לכל מי שכותב קוד בפרויקט. מי שצריך לשנות חוזה, משנה קודם כאן.

## עקרונות

1. **בלי framework ובלי build.** ES modules בדפדפן, CSS רגיל, SVG. נטען מהר גם במחשבי בית ספר ישנים.
2. **עובד בלי חשבון ובלי רשת.** התלמיד מתחיל מיד; ההתקדמות נשמרת בדפדפן. השרת נדרש רק לכיתות.
3. **מינימום מידע.** כינוי בלבד. אין דוא״ל, אין שם מלא חובה, אין כתובות IP שמורות, אין צד שלישי בדף.
4. **לא מציגים כ-AI מה שאינו AI.** המורה האישי הוא מנוע כללים והוא נקרא כך.
5. **כל הטקסט בעברית, ב-locales.** דפי תוכן (דף הנחיתה, פרטיות) הם HTML רגיל כדי שייקראו גם בלי JavaScript.

## תיקיות

```
public/                 כל מה שמוגש לדפדפן (Vercel מגיש את public כשורש)
  index.html            דף הנחיתה (/)
  app.html              אזור התלמיד (/app)
  teacher.html          אזור המורה (/teacher)
  privacy.html          פרטיות ונגישות (/privacy)
  css/tokens.css base.css app.css landing.css teacher.css
  js/core/              לוגיקה טהורה, בלי DOM. נבדקת ב-node --test
  js/scene/             מנוע הגשר המאויר
  js/app/               מסכי התלמיד
  js/teacher/           מסכי המורה
  js/cloud.js           לקוח ה-API
  locales/app.json skills.json teacher.json
api/index.js            פונקציה אחת ב-Vercel, מפנה ל-server/
server/                 נתבים, אימות, אחסון (Postgres או זיכרון לבדיקות)
tests/                  node --test tests/*.test.mjs
dev-server.mjs          שרת פיתוח: public + api, פורט 4173
```

## בעלות על קבצים

| תחום | קבצים |
|---|---|
| מנוע למידה | `public/js/core/{skills,graph,diagnosis,practice,tutor,progress,activity,visuals}.js`, `public/locales/skills.json`, `tests/core-*.test.mjs` |
| שרת | `api/`, `server/`, `dev-server.mjs`, `public/js/cloud.js`, `package.json`, `vercel.json`, `tests/server-*.test.mjs` |
| מורה | `public/teacher.html`, `public/js/teacher/`, `public/css/teacher.css`, `public/locales/teacher.json`, `tests/teacher-*.test.mjs` |
| עיצוב, סצנה, תלמיד, נחיתה | כל השאר |

## מודולים קיימים שלא שוברים

- `text.js`: תבניות. `{name}` פרמטר, `[[...]]` ביטוי מתמטי שמוצג משמאל לימין.
- `skills.js`: `makeQuestion`, `parseAnswer`, `checkAnswer`, `bridges`, `skillIds`. קוד הגשר (`code`) קבוע לנצח.
- `share.js`: קוד תוצאה בהודעה, `[G2-10110] דנה`. נשאר כדרך גיבוי בלי שרת.
- `qr.js`: `qrSvg`/מטריצה בלי ספרייה חיצונית.
- `localStorage`: `gesharim-v1` (קרשים). כל גרסה חדשה ממירה, לא מוחקת.
- קישורים ישנים: `/#/percent`, `/#/class`, `/#/sheet/mult` מופנים ל-`/app#/percent`, `/teacher`, `/teacher#/sheet/mult`.

## חוזה: מנוע הלמידה

```js
// skills.js
makeQuestion(skill, previous = null, level = 2) // level: 1 קל, 2 רגיל, 3 מאתגר
// => { skill, level, key, v?, p, answer, wrongs:[[value, mistakeKey]], visual?, showVisual?, table? }
checkAnswer(q, value) // => { correct, mistake }
bridges // [{ id, code, world, skills:[מהבסיס ליעד] }]

// graph.js
skillMeta[id]        // { grade: 'ד'..'ט', needs: [skillId...] }
rootsOf(skill)       // כל המיומנויות שהיא נשענת עליהן, מהבסיס למעלה

// diagnosis.js  (פונקציות טהורות; state הוא JSON רגיל שאפשר לשמור ולהמשיך)
createDiagnosis(bridge, known = [])      // => state
nextQuestion(state)                      // => { skill, level, reason:'target'|'descend'|'verify'|'climb' } | null
recordAnswer(state, { skill, level, kind, mistake, sure }) // => state חדש. kind: 'correct'|'concept'|'slip'|'unclear'|'skip'; sure: true|false|null
statusOf(state)                          // => { [skill]: 'solid'|'cracked'|'missing'|'unknown' }
summarize(state)                         // => { status, root, gaps:[...מהבסיס], difficulty:{skill:'concept'|'slip'|'light'|'unsure'}, mistakes:{skill:mistakeKey|null}, asked, inferred:[...] }
classify(q, value)                       // => { kind, mistake }

// practice.js
createPractice(skill)                    // => state
practiceStep(state)                      // => { level, streak, goal, done }
recordPractice(state, { correct, hints, kind }) // => state חדש

// tutor.js  (מנוע כללים, לא AI)
hint(q, n)              // n=1..3 => { key/params } או null; רמז מדורג שלא מגלה את התשובה
hintCount(q)
helpFor(skill, mode, q) // mode: 'simple'|'other'|'life' => נתיב טקסט + params
similar(q)              // תרגיל דומה, אותה מיומנות ורמה
spotMistake(skill)      // => { q, shownValue, mistake, choices:[mistakeKey...] } | null  "מצאו את הטעות"
```

`skills.json`: `{ bridges:{id:{name,goal,sample,world}}, skills:{id:{name, idea, q, solve, wrong, hint, simple, other, life}} }`.
כל טקסט הסבר יכול להיות מחרוזת או אובייקט לפי `q.v`.

## חוזה: מצב התלמיד שנשלח לשרת

```js
{ v: 2,
  skills: { [skillId]: { s: 'solid'|'fixed'|'missing', k: 'concept'|'slip'|'light'|'unsure'|null, m: mistakeKey|null, d: dayNumber } },
  stats: { points, answers, activeDays, bridges: { [bridgeId]: timesCrossed } },
  save: { ...כל ההתקדמות המקומית, כדי להמשיך ממכשיר אחר } }
```

## חוזה: API

JSON בלבד. שגיאה: `{ error: 'code' }` עם סטטוס מתאים. אימות: `Authorization: Bearer <key>`.
במסד נשמר רק SHA-256 של המפתחות. מפתח מורה ומפתח תלמיד הם מרחבים נפרדים.

| פעולה | הרשאה | גוף ⇒ תשובה |
|---|---|---|
| `GET /api/health` | – | `{ ok, db }` |
| `POST /api/classes` | – | `{name}` ⇒ `{ class, teacherKey }` |
| `GET /api/class` | מורה | `{ class:{id,name,code,open,createdAt}, students:[{id,nickname,joinedAt,lastSeen,skills,stats}], assignments:[{id,kind,target,title,due,createdAt,results:[{studentId,correct,total,at}]}] }` |
| `PATCH /api/class` | מורה | `{name?, open?, newCode?:true}` ⇒ `{class}` |
| `DELETE /api/class` | מורה | מוחק הכול ⇒ 204 |
| `PATCH/DELETE /api/class/students/:id` | מורה | `{nickname}` ⇒ `{student}` / 204 |
| `POST /api/class/assignments` | מורה | `{kind:'bridge'|'skill'|'test', target, title, due?}` ⇒ `{assignment}`. ב-test: `target` הוא רשימת מיומנויות מופרדת בפסיקים, ואחריה מספר השאלות: `mult,fracOf,n12` (ברירת מחדל 10) |
| `DELETE /api/class/assignments/:id` | מורה | 204 |
| `GET /api/join/:code` | – | `{ name, open }` |
| `POST /api/join` | – | `{code, nickname}` ⇒ `{ studentKey, nickname, className }` |
| `GET /api/me` | תלמיד | `{ nickname, className, assignments:[{id,kind,target,title,due,done}], state }` |
| `PUT /api/me/state` | תלמיד | state ⇒ `{ ok }` |
| `POST /api/me/results` | תלמיד | `{assignmentId, correct, total}` ⇒ `{ ok }` |
| `DELETE /api/me` | תלמיד | עוזב ומוחק ⇒ 204 |

`cloud.js`: `createClass, getClass, updateClass, deleteClass, renameStudent, removeStudent, addAssignment, removeAssignment, peekClass, joinClass, getMe, saveState, sendResult, leaveClass`.
כולן מחזירות את גוף התשובה או זורקות `CloudError` עם `code` (`offline`, `not_found`, `closed`, `taken`, `rate`, `unauthorized`, `invalid`, `server`).

מפתחות: מורה `localStorage['gesharim-teacher-v1'] = [{key,name}]`; תלמיד `localStorage['gesharim-student-v1'] = {key,nickname,className}`.
קישורים: הצטרפות `/app#/join/CODE`, המשך ממכשיר אחר `/app#/resume/KEY`, מורה `/teacher#/key/KEY`. החלק שאחרי `#` לא נשלח לשרת.
