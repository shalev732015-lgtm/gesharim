// נטען לפני הציור הראשון, כדי שהדף לא יהבהב בצבע הלא נכון.
(function () {
  var root = document.documentElement;
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem('gesharim-look') || '{}') || {}; } catch (e) { /* אחסון חסום */ }
  var dark = window.matchMedia('(prefers-color-scheme: dark)');
  function apply() {
    root.dataset.theme = saved.theme === 'dark' || saved.theme === 'light' ? saved.theme : dark.matches ? 'dark' : 'light';
    if (saved.motion === 'off') root.dataset.motion = 'off'; else delete root.dataset.motion;
    window.dispatchEvent(new Event('look'));
  }
  dark.addEventListener('change', apply);
  window.look = {
    get: function () { return { theme: saved.theme || 'auto', motion: saved.motion || 'on' }; },
    set: function (key, value) {
      saved[key] = value;
      try { localStorage.setItem('gesharim-look', JSON.stringify(saved)); } catch (e) { /* ממשיכים בלי שמירה */ }
      apply();
    },
    still: function () { return saved.motion === 'off' || window.matchMedia('(prefers-reduced-motion: reduce)').matches; },
  };
  apply();
})();
