// מסך שאלה אחד לכל המצבים: בדיקה, תרגול, רענון ומבחן. בתרגול יש לצידו את סלע, המורה האישי.
import { parseAnswer, checkAnswer } from '../core/skills.js';
import { classify } from '../core/diagnosis.js';
import { hint, hintCount, helpFor, similar } from '../core/tutor.js';
import { drawVisual } from '../core/visuals.js';
import { t, rich, questionHtml, mistakeHtml, solveHtml, tableHtml } from '../core/content.js';
import { $, on, show, still, icon, portrait } from './dom.js';
import { speak } from './speak.js';

const sayButton = (target) => `<button type="button" class="icon-btn say-btn" data-say="${target}" aria-label="${t('question.say')}">${icon('say')}</button>`;
export const bindSay = () => on('[data-say]', (e, el) => speak($(el.dataset.say)));

const form = ({ skip, sure }) => `
  <form class="answer" novalidate>
    <label for="answer">${t('question.answer')}</label>
    <div class="answer-row">
      <input id="answer" class="field" dir="ltr" type="text" inputmode="decimal" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="12" aria-describedby="answer-error">
      <span class="keys" role="group" aria-label="${t('question.keys')}"><button type="button" class="btn" data-key="-" aria-label="${t('question.minus')}">−</button><button type="button" class="btn" data-key="/" aria-label="${t('question.slash')}">/</button></span>
      <button class="btn plank">${t('question.submit')}</button>
    </div>
    <p id="answer-error" class="error" role="alert"></p>
    ${sure ? `<label class="guess"><input type="checkbox" id="guess"> <span>${t('question.guess')}</span></label>` : ''}
    ${skip ? `<button type="button" class="link" data-skip>${t('question.skip')}</button>` : ''}
  </form>`;

const tutor = (world) => `
  <aside class="tutor" aria-label="${t('tutor.title')}">
    <div class="tutor-top">${portrait(world)}<p class="bubble" id="bubble" aria-live="polite">${t('tutor.hello')}</p></div>
    <div class="helps">
      ${['hint', 'simple', 'other', 'life', 'similar', 'how'].map((m) => `<button type="button" class="btn small" data-help="${m}">${icon(m)}<span>${t(`tutor.${m}`)}</span></button>`).join('')}
    </div>
    <p class="fine">${t('tutor.about')}</p>
  </aside>`;

// mode: check (בלי משוב) | practice (עם מורה אישי) | plain (משוב בלי עזרה) | test
// מחזיר { value, correct, kind, mistake, sure, hints, skipped }. value הוא הניסיון הראשון.
export function askQuestion(q, { mode = 'check', world, where = '', above = '', note = '', meter = '', title = '', nextText = t('question.next') } = {}) {
  const teach = mode === 'practice';
  const silent = mode === 'check' || mode === 'test';
  show(`
    <div class="wrap work${teach ? ' with-tutor' : ''}">
      <article class="ask">
        ${above}
        <div class="ask-top"><p class="where">${where}</p>${meter}</div>
        ${title ? `<p class="kicker">${title}</p>` : ''}
        <div class="q-line"><h1 class="question" id="question">${questionHtml(q)}</h1>${sayButton('#question')}</div>
        ${tableHtml(q.table)}
        ${q.showVisual ? `<div class="q-visual">${drawVisual(q.visual)}</div>` : ''}
        <div class="slot">${form({ skip: silent, sure: mode === 'check' })}</div>
        <div class="after" role="status"></div>
        ${note ? `<p class="fine ask-note">${note}</p>` : ''}
      </article>
      ${teach ? tutor(world) : ''}
    </div>`, { focus: '#answer', layout: 'work' });
  bindSay();

  return still(new Promise((resolve) => {
    const input = $('#answer');
    let first = null;
    let hints = 0;
    let shown = 0;
    let solved = false;

    on('[data-key]', (e, el) => {
      const [from, to] = [input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length];
      // מינוס תמיד בתחילת המספר
      input.value = el.dataset.key === '-' ? (input.value.startsWith('-') ? input.value.slice(1) : `-${input.value}`) : input.value.slice(0, from) + '/' + input.value.slice(to);
      input.focus();
    });

    const finish = (last) => {
      const next = document.createElement('button');
      next.className = 'btn plank';
      next.textContent = nextText;
      next.addEventListener('click', () => resolve({ ...first, solved: last }));
      $('.after').append(next);
      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };

    const reveal = () => {
      $('.slot').hidden = true;
      $('.after').innerHTML = `<div class="feedback bad"><p><strong>${rich('question.answerIs', { answer: q.answer })}</strong></p>${solveHtml(q)}</div>`;
      finish(false);
    };

    const bubble = (html) => { $('#bubble').innerHTML = html; $('#bubble').animate?.([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: window.look.still() ? 0 : 220, easing: 'ease-out' }); };

    on('[data-help]', (e, el) => {
      const mode2 = el.dataset.help;
      if (solved && mode2 === 'how') return;
      if (mode2 === 'hint') {
        shown = Math.min(hintCount(q), shown + 1);
        hints = Math.max(hints, shown);
        const h = hint(q, shown);
        bubble(`<b>${t('tutor.hintN', { n: shown, total: hintCount(q) })}</b> ${rich(h.key, h.params)}`);
        el.querySelector('span').textContent = shown < hintCount(q) ? t('tutor.moreHint') : t('tutor.lastHint');
        el.disabled = shown >= hintCount(q);
      } else if (mode2 === 'similar') {
        const s = similar(q);
        hints = Math.max(hints, 1);
        bubble(`<b>${t('tutor.similarLead')}</b> ${questionHtml(s)}${tableHtml(s.table)}${solveHtml(s)}`);
      } else if (mode2 === 'how') {
        first ??= { value: null, correct: false, kind: 'skip', mistake: null, sure: null, hints };
        bubble(t('tutor.howSaid'));
        solved = true;
        reveal();
      } else {
        const h = helpFor(q.skill, mode2, q);
        bubble(rich(h.key, h.params));
      }
    });

    on('[data-lesson]', () => resolve({ lesson: true }));
    on('[data-skip]', () => resolve({ value: null, correct: false, kind: 'skip', mistake: null, sure: null, hints: 0, skipped: true }));

    on('.answer', (event) => {
      event.preventDefault();
      const value = parseAnswer(input.value);
      if (value === null) {
        $('#answer-error').textContent = t('question.invalid');
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        return;
      }
      input.removeAttribute('aria-invalid');
      $('#answer-error').textContent = '';
      const result = { value, ...checkAnswer(q, value), ...classify(q, value) };
      const guess = $('#guess')?.checked;
      if (silent) { resolve({ ...result, sure: mode === 'check' && guess ? false : null, hints: 0 }); return; }
      const retry = Boolean(first);
      first ??= { ...result, sure: null, hints };
      if (result.correct) {
        solved = true;
        $('.slot').hidden = true;
        $('.after').innerHTML = `<div class="feedback good"><p>${icon('check')}<strong>${retry ? t('question.rightNow') : t(`question.right${hints >= 2 ? 'Hinted' : ''}`)}</strong></p></div>`;
        if (teach) bubble(retry ? t('tutor.recovered') : t('tutor.nice'));
        finish(true);
        return;
      }
      const why = result.mistake ? mistakeHtml(q, result.mistake) : t(result.kind === 'slip' ? 'question.slip' : 'question.noPattern');
      if (retry) { solved = true; if (teach) bubble(why); reveal(); return; }
      // ניסיון שני: מסבירים מה השתבש בלי לגלות את התשובה
      $('.after').innerHTML = `<div class="feedback bad"><p><strong>${t('question.notYet')}</strong> ${why}</p><p>${t('question.tryAgain')}</p></div>`;
      if (teach) bubble(t('tutor.wrong'));
      input.select();
      input.focus();
    }, 'submit');
  }));
}
