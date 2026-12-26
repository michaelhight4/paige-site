// Homepage account bar state. auth.js (unchanged, shared with /portal.html) paints #acct-btn / #dacct-btn
// and fires 'paige:user'. This mirrors that state onto the visible "Sign in with Google" buttons.
function sync(real) {
  document.querySelectorAll('[data-home-google]').forEach((b) => { b.hidden = !!real; });
  document.querySelectorAll('[data-home-account]').forEach((b) => { b.hidden = !real; });
  const so = document.getElementById('home-signout'); if (so) so.hidden = !real;
}
sync(false);
addEventListener('paige:user', (e) => sync(!!(e.detail && e.detail.real)));
// Header "Sign out" reuses the dialog's own sign-out handler in auth.js.
document.getElementById('home-signout')?.addEventListener('click', () => document.getElementById('signout')?.click());
// auth.js binds [data-google] only inside the #auth dialog, so the header/menu Google buttons
// start that same flow by pressing the dialog's own "Continue with Google" button.
document.querySelectorAll('[data-home-google]').forEach((b) => b.addEventListener('click', () => {
  const g = document.querySelector('#auth [data-view="signin"] [data-google]') || document.querySelector('#auth [data-google]');
  if (g) g.click();
}));

// Below 1200px the header cannot fit the account bar without squeezing the logo, so park it at the
// top of the hero text column instead; at 1200px and wider it sits in the header beside the logo.
(() => {
  const bar = document.getElementById('acct');
  const heroIn = document.querySelector('.hero .in');
  const wrap = document.querySelector('.mh .wrap');
  const burger = document.querySelector('.mburger');
  if (!bar || !heroIn || !wrap) return;
  const mq = matchMedia('(max-width:1199px)');
  const place = () => {
    if (mq.matches) { if (bar.parentElement !== heroIn) heroIn.insertBefore(bar, heroIn.firstChild); }
    else if (bar.parentElement !== wrap) wrap.insertBefore(bar, burger || null);
  };
  place();
  mq.addEventListener('change', place);
})();
