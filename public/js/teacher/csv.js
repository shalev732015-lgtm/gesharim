// ייצוא לגיליון. תא שמתחיל בסימן של נוסחה מקבל גרש, אחרת Excel ו-Sheets יריצו כינוי כמו ‎=1+1.
const RISKY = /^[\s\p{C}]*[=+\-@\uFF0B\uFF0D\uFF1D\uFF20|%]/u;

export function csvCell(value) {
  if (typeof value === 'number') return String(value);
  let text = String(value ?? '');
  if (RISKY.test(text) || /^[\t\r\n]/.test(text)) text = `'${text}`;
  return /[",;\n\r\t']/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// ה-BOM בהתחלה גורם ל-Excel לקרוא את העברית נכון.
export const toCsv = (rows) => `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
