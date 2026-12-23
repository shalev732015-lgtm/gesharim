// בניית HTML בטוחה: כל ערך שנכנס לתבנית עובר escape, אלא אם סומן במפורש כ-HTML שלנו.
class Safe {
  constructor(text) { this.text = text; }
  toString() { return this.text; }
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
export const escape = (value) => String(value).replace(/[&<>"'`]/g, (ch) => ENTITIES[ch]);

// רק ל-HTML שנוצר בקוד שלנו: איורים, אייקונים וטקסטים מתמטיים מ-locales. לעולם לא לטקסט של תלמידים.
export const raw = (text) => new Safe(String(text));

function show(value) {
  if (value instanceof Safe) return value.text;
  if (Array.isArray(value)) return value.map(show).join('');
  if (value === null || value === undefined || value === false || value === true) return '';
  return escape(value);
}

export function html(strings, ...values) {
  return new Safe(strings.reduce((out, part, i) => out + part + (i < values.length ? show(values[i]) : ''), ''));
}

// תווי כיוון ותווי בקרה בכינוי יכולים להפוך את סדר המילים בשורה כולה.
export const cleanLabel = (text) => String(text ?? '').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim();

// שם בתוך משפט רגיל (לא HTML): מבודד כיווניות בלי תגיות.
export const isolate = (text) => `\u2068${cleanLabel(text)}\u2069`;
