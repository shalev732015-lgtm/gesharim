// מה ששני סוגי האחסון חולקים: צורת התשובות וזמן השמירה.
import { emptyStats } from './validate.js';

export const KEEP_DAYS = 400; // כיתה בלי פעילות נמחקת אחרי יותר משנת לימודים

// מה שהמורה רואה. save נשאר אצל התלמיד.
export const studentOf = ({ id, nickname, joinedAt, lastSeen, skills, stats }) =>
  ({ id, nickname, joinedAt, lastSeen, skills: skills ?? {}, stats: stats ?? emptyStats() });

// state הוא null עד השמירה הראשונה, כדי שהלקוח לא ידרוס התקדמות מקומית במצב ריק.
export const homeOf = (row, assignments) => ({
  assignments,
  state: row?.save ? { v: 2, skills: row.skills, stats: row.stats, save: JSON.parse(row.save) } : null,
});
