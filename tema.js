// Fundal deschis sau închis. Fără alegere, urmează setarea telefonului sau a laptopului.
// Alegerea se ține minte doar până se închide fila (sessionStorage) și nu este trimisă nicăieri.
(() => {
  const rad = document.documentElement, tine = v => { try { if (v) sessionStorage.setItem('fundal', v); return sessionStorage.getItem('fundal'); } catch { return null; } };
  const ales = tine(); if (ales === 'dark' || ales === 'light') rad.dataset.theme = ales;
  const sistem = matchMedia('(prefers-color-scheme: dark)'), inchis = () => (rad.dataset.theme ? rad.dataset.theme === 'dark' : sistem.matches);
  addEventListener('DOMContentLoaded', () => {
    const b = document.getElementById('lumina'); if (!b) return;
    const scrie = () => { const t = inchis() ? 'Aprinde lumina: fundal deschis' : 'Stinge lumina: fundal închis'; b.setAttribute('aria-label', t); b.title = t; b.classList.toggle('stins', inchis()); };
    b.onclick = () => { rad.dataset.theme = inchis() ? 'light' : 'dark'; tine(rad.dataset.theme); scrie(); };
    sistem.addEventListener('change', scrie); new MutationObserver(scrie).observe(rad, { attributes: true, attributeFilter: ['data-theme'] }); scrie(); b.hidden = false;
  });
})();
