// הקראה בקול של הדפדפן. הכפתור מופיע רק אם מותקן במכשיר קול בעברית.
const synth = window.speechSynthesis;
const hebrew = () => synth?.getVoices().find((v) => /^(he|iw)/i.test(v.lang));
let ready = Boolean(hebrew());
synth?.addEventListener?.('voiceschanged', () => { ready = Boolean(hebrew()); document.documentElement.toggleAttribute('data-voice', ready); });
document.documentElement.toggleAttribute('data-voice', ready);

const words = { '×': ' כפול ', ':': ' חלקי ', '+': ' ועוד ', '−': ' פחות ', '=': ' שווה ', '%': ' אחוז ', '²': ' בריבוע ', '√': ' שורש ' };

export function speak(element) {
  if (!ready) return;
  if (synth.speaking) { synth.cancel(); return; }
  const copy = element.cloneNode(true);
  copy.querySelectorAll('.frac').forEach((f) => { f.textContent = ` ${f.getAttribute('aria-label')} `; });
  copy.querySelectorAll('.math').forEach((m) => { m.textContent = m.textContent.replace(/[×:+−=%²√]/g, (c) => words[c]); });
  const say = new SpeechSynthesisUtterance(copy.textContent.replace(/\s+/g, ' ').trim());
  say.voice = hebrew();
  say.lang = 'he-IL';
  say.rate = 0.95;
  synth.speak(say);
}
export const hush = () => synth?.cancel();
