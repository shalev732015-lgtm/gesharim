// הגבלת קצב. המונים במסד, כי לכל מופע של הפונקציה יש זיכרון משלו.
// כתובת ה-IP לא נשמרת: רק HMAC שלה עם מלח אקראי יומי. המלח נמחק למחרת, ואז אי אפשר לשחזר ממנו דבר.
import { createHmac, randomBytes } from 'node:crypto';
import { ApiError } from './http.js';

// בית ספר שלם יוצא לרשת מכתובת אחת, ולכן המכסות לכתובת נדיבות. מכסת actor היא למשתמש יחיד.
export const LIMITS = {
  createHour: { max: 20, seconds: 3600 },
  createDay: { max: 60, seconds: 86_400 },
  join: { max: 400, seconds: 600 },
  guess: { max: 40, seconds: 600 }, // רק קודים שלא קיימים
  write: { max: 6000, seconds: 600 },
  actor: { max: 120, seconds: 60 },
};

export function createLimiter({ store, now, onError }) {
  let current = { day: '', salt: null };

  // הבקשה הראשונה בכל יום יוצרת את המלח, ועל הדרך מוחקת נתונים ישנים.
  async function loadSalt(day) {
    const { salt, fresh } = await store.daySalt(day, randomBytes(16).toString('hex'));
    if (fresh) await store.cleanup(day).catch(onError);
    return salt;
  }

  async function bucketFor(rule, who) {
    const day = now().toISOString().slice(0, 10);
    if (current.day !== day) {
      const salt = loadSalt(day);
      current = { day, salt };
      salt.catch(() => { current = { day: '', salt: null }; });
    }
    return `${rule}:${createHmac('sha256', await current.salt).update(who).digest('hex').slice(0, 32)}`;
  }

  // כל כלל הוא [שם, תוספת, את מי סופרים]. תוספת 0 רק בודקת אם המכסה כבר מלאה.
  async function count(...rules) {
    const buckets = await Promise.all(rules.map(async ([rule, by, who]) =>
      ({ rule, by, bucket: await bucketFor(rule, who), seconds: LIMITS[rule].seconds })));
    const counts = await store.hit(buckets);
    for (const { rule, by, bucket, seconds } of buckets) {
      if (counts.get(bucket) + (by ? 0 : 1) > LIMITS[rule].max) throw new ApiError(429, 'rate', { retryAfter: seconds });
    }
  }

  return {
    create: (ip) => count(['createHour', 1, ip], ['createDay', 1, ip]),
    join: (ip) => count(['join', 1, ip], ['guess', 0, ip]),
    missedCode: (ip) => count(['guess', 1, ip]),
    write: (ip, actorId) => count(['write', 1, ip], ['actor', 1, actorId]),
  };
}
