// Runs before first paint so the page never flashes before the startup animation.
(function () {
  var d = document.documentElement, seen = false;
  d.classList.add('js');
  try { seen = sessionStorage.getItem('booted') === '1'; } catch (e) {}
  if (!seen && !location.hash && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    d.classList.add('booting');
    // Safety net: show the page even if the animation never starts.
    setTimeout(function () { if (!window.__bootStarted) d.classList.remove('booting'); }, 4000);
  }
})();
