/* COD-415: mobile top-bar guard. Works with mobile-viewport.css.
   1. --hs-vv-top is never negative (a negative visualViewport.offsetTop would drag the game shell up).
   2. If the game shell still sits above the visible top (rect.top < 0), push it down by that amount.
   Runs after portraits.js, on load, resize, visual-viewport changes, orientation change and when a match starts. */
(function () {
  var root = document.documentElement;
  var pending = false;

  function guard() {
    pending = false;
    var vv = window.visualViewport;
    var top = vv ? vv.offsetTop : 0;
    if (!(top > 0)) top = 0;                       // also catches NaN
    var h = vv && vv.height > 0 ? vv.height : window.innerHeight;
    root.style.setProperty('--hs-vv-top', Math.round(top) + 'px');
    root.style.setProperty('--hs-vv-h', Math.round(h) + 'px');

    var app = document.querySelector('.app.game');
    if (!app) return;
    var r = app.getBoundingClientRect();
    if (r.top < -0.5) {
      root.style.setProperty('--hs-vv-top', Math.round(top - r.top) + 'px');
    }
    if (window.scrollY) window.scrollTo(0, 0);
  }

  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(guard);
    setTimeout(guard, 250);                        // catch late browser-bar animations
  }

  function start() {
    schedule();
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    window.addEventListener('pageshow', schedule);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', schedule);
      window.visualViewport.addEventListener('scroll', schedule);
    }
    var obs = new MutationObserver(schedule);
    obs.observe(document.getElementById('root') || document.body, { childList: true, subtree: false });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
