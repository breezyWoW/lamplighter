'use strict';
// Точка входа.
(function (G) {
  function boot() {
    try {
      G.game = new G.Game();
    } catch (e) {
      console.error(e);
      const ui = document.getElementById('ui');
      if (ui) ui.innerHTML = '<div class="screen"><div class="panel small"><h1>Ошибка запуска</h1><p class="note">' + String(e && e.message ? e.message : e) + '</p></div></div>';
    }
  }
  if (document.readyState === 'complete') boot();
  else window.addEventListener('load', boot);
})(window.G);
