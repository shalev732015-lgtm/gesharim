// תבניות טקסט: ‎{name} הוא פרמטר, ו-‎[[...]] הוא ביטוי מתמטי שמוצג משמאל לימין.

export function lookup(dict, path) {
  const value = path.split('.').reduce((node, key) => node?.[key], dict);
  if (value === undefined) throw new Error(`Missing text: ${path}`);
  return value;
}

export function fill(template, params = {}) {
  return template.replace(/\{(\w+)\}/g, (_, key, offset) => {
    const value = params[key];
    if (value === undefined) throw new Error(`Missing param "${key}" in: ${template}`);
    if (typeof value !== 'number') return value;
    const shown = String(value).replace('-', '−');
    // מספר שלילי אחרי סימן פעולה מקבל סוגריים: 4 − (−2)
    return value < 0 && /[−+×:]\s$/.test(template.slice(0, offset)) ? `(${shown})` : shown;
  });
}

export function richText(template, params, fractionLabel) {
  return fill(template, params).replace(/\[\[(.+?)\]\]/g, (_, math) => {
    const body = math
      .replace(/([\d?]+)\/([\d?]+)/g, (_match, n, d) => {
        const label = fill(fractionLabel, { n, d });
        return `<span class="frac" role="img" aria-label="${label}"><span>${n}</span><span>${d}</span></span>`;
      })
      .replace(/[a-zA-Z]/g, (ch, offset, all) => (insideTag(all, offset) ? ch : `<i>${ch}</i>`));
    return `<bdi class="math" dir="ltr">${body}</bdi>`;
  });
}

const insideTag = (text, offset) => text.lastIndexOf('<', offset) > text.lastIndexOf('>', offset);
