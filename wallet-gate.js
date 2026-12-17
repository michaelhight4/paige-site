/* Wallet / Blue Bucks / daily gift: only for signed-in (non-guest) users. Hidden by default until auth confirms. */
(() => {
  const set = (real) => {
    document.documentElement.classList.toggle('paige-signed-in', !!real);
    document.querySelectorAll('.wallet-only').forEach((li) => { li.hidden = !real; });
    const g = document.getElementById('gift-btn'); if (g) g.hidden = !real;
    document.querySelectorAll('#dlinks a[data-go="wallet"]').forEach((a) => { const li = a.closest('li') || a; li.hidden = !real; });
    if (!real) {
      const d = document.getElementById('gift'); if (d && d.open) d.close();
      if (location.hash === '#wallet') { history.replaceState(null, '', location.pathname + '#home'); dispatchEvent(new HashChangeEvent('hashchange')); }
    }
  };
  window.__paigeRealUser = false;
  set(false);
  addEventListener('paige:user', (e) => { window.__paigeRealUser = !!(e.detail && e.detail.real); set(window.__paigeRealUser); });
  addEventListener('DOMContentLoaded', () => set(window.__paigeRealUser));
})();
