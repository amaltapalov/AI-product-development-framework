/* Analytics consent. Google Tag Manager loads only after the visitor allows it, and never starts while #/templates
   is open (it waits until they leave). Once loaded it stays until the page reloads.
   Saved as cadf.consent.v1 = { choice: 'granted' | 'denied', at: ms }. A "No thanks" is asked again after
   REASK_MS. Privacy settings in the footer (or any [data-privacy-settings] button) reopens the banner. */
(function () {
  'use strict';
  const GTM_ID = 'GTM-5JRWWD5L';
  const KEY = 'cadf.consent.v1';
  const REASK_MS = 3 * 24 * 60 * 60 * 1000;
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === 'object' ? v : null; } catch { return null; } };
  const choice = () => (read() || {}).choice || null;
  const save = (c) => { try { localStorage.setItem(KEY, JSON.stringify({ choice: c, at: Date.now() })); } catch { /* private mode */ } };
  const onTemplates = () => /^#\/templates(\/|$)/.test(location.hash);

  let loaded = false;
  function loadGtm() {
    if (loaded || choice() !== 'granted' || onTemplates()) return;
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_ID;
    document.head.append(s);
  }

  // Withdrawing consent must stop tracking now: clear Google's cookies, then reload so GTM is gone.
  function clearGoogleCookies() {
    const host = location.hostname;
    document.cookie.split(';').map(c => c.split('=')[0].trim()).filter(n => /^(_ga|_gid|_gat|_gcl)/.test(n)).forEach(n => {
      for (const d of ['', host, '.' + host]) document.cookie = `${n}=; Max-Age=0; path=/${d ? '; domain=' + d : ''}`;
    });
  }

  let banner = null, opener = null;
  function choose(c) {
    const was = choice();
    save(c);
    hide();
    if (c === 'granted') loadGtm();
    else if (loaded || was === 'granted') { clearGoogleCookies(); if (loaded) location.reload(); }
  }
  function hide() {
    if (!banner) return;
    if (banner.contains(document.activeElement)) (opener && opener.isConnected ? opener : document.getElementById('main')).focus({ preventScroll: true });
    banner.remove();
    banner = opener = null;
  }
  function show(from) {
    if (banner) return;
    opener = from || null;
    banner = document.createElement('section');
    banner.className = 'consent';
    banner.setAttribute('aria-labelledby', 'consent-title');
    const cur = choice();
    banner.innerHTML = `<h2 id="consent-title">Analytics</h2>
      <p>Can we use Google Tag Manager to count page visits? It helps us improve the framework. You can change your choice anytime under Privacy settings at the bottom of the page.</p>
      <div class="btn-row">
        <button type="button" class="btn btn--outline btn--sm" data-consent="denied"${cur === 'denied' ? ' aria-pressed="true"' : ''}>No thanks</button>
        <button type="button" class="btn btn--primary btn--sm" data-consent="granted"${cur === 'granted' ? ' aria-pressed="true"' : ''}>Allow</button>
      </div>`;
    banner.addEventListener('click', (e) => { const b = e.target.closest('[data-consent]'); if (b) choose(b.dataset.consent); });
    banner.addEventListener('keydown', (e) => { if (e.key === 'Escape' && cur) hide(); });
    document.body.append(banner);
    if (from) banner.querySelector('[data-consent]').focus();
  }

  document.addEventListener('click', (e) => { const b = e.target.closest('[data-privacy-settings]'); if (b) show(b); });
  const footer = document.getElementById('footer');
  if (footer) footer.insertAdjacentHTML('beforeend', '<button type="button" class="footer-link" data-privacy-settings>Privacy settings</button>');
  window.addEventListener('hashchange', loadGtm);
  const saved = read();
  if (!saved || !saved.choice || (saved.choice === 'denied' && !(Date.now() - saved.at < REASK_MS))) show();
  loadGtm();
})();
