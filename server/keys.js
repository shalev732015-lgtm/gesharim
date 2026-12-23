// מפתחות וקודי כיתה. המפתח עצמו נמסר פעם אחת ללקוח; במסד נשמר רק ה-SHA-256 שלו.
import { createHash, randomBytes, randomInt } from 'node:crypto';

const PREFIX = { teacher: 'gt_', student: 'gs_' };

// בלי תווים שמתבלבלים (0 O 1 I L) ובלי תנועות, כדי שלא ייווצרו מילים.
export const CODE_ALPHABET = 'BCDFGHJKMNPQRSTVWXYZ23456789';
const CODE_LENGTH = 6;
const CODE_PATTERN = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);

// 192 ביט אקראיים. הקידומת מפרידה בין מורה לתלמיד עוד לפני הפנייה למסד.
export const newKey = (role) => PREFIX[role] + randomBytes(24).toString('base64url');

export const hashKey = (key) => createHash('sha256').update(key).digest('hex');

// מחזיר את ה-hash של המפתח מהכותרת, או null אם אין מפתח תקין מהסוג המבוקש.
// החיפוש במסד הוא לפי hash, ולכן זמן ההשוואה לא מגלה דבר על המפתח.
export function bearerHash(request, role) {
  const key = request.headers.get('authorization')?.match(/^Bearer (g[ts]_[A-Za-z0-9_-]{32})$/i)?.[1];
  return key?.startsWith(PREFIX[role]) ? hashKey(key) : null;
}

export const newCode = () =>
  Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');

// תלמידים מקלידים באותיות קטנות, עם רווח או מקף. מחזיר קוד נקי או null.
export function normalizeCode(value) {
  if (typeof value !== 'string' || value.length > 20) return null;
  const code = value.replace(/[\s-]/g, '').toUpperCase();
  return CODE_PATTERN.test(code) ? code : null;
}
