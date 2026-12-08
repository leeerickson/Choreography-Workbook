/* Languages, shared by the desktop app (app/i18n.js) and the phone app (mobile/www/i18n.js; npm run sync-core).
   The apps are written in English. In Spanish, every bit of interface text on screen is swapped for its
   translation from app/i18n-es.js as it appears, including text the app changes later (toasts, labels), using a
   MutationObserver. Your own words (titles, names, notes) aren't in the dictionary, so they stay as you wrote them;
   anything inside [data-noi18n], inputs and text areas is never touched.

   Dictionary keys can have {} for a changing part ("Formation {} of {}"); the part is translated too, if it can be.
   A translation can use {1}, {2}… to put the parts in a different order.

   SI18N.lang                'en' or 'es'
   SI18N.t(text)             the translation (for text drawn on a canvas)
   SI18N.set(lang)           remembers the choice; the app reloads to show it
   SI18N.missing()           (in Spanish) text seen on screen that has no translation yet, for filling the gaps */
(function (root) {
  'use strict';
  const LANGS = { en: 'English', es: 'Español' };
  let lang = 'en';
  try { lang = localStorage.getItem('lang') || ''; } catch (_) {}
  if (!LANGS[lang]) lang = (typeof navigator !== 'undefined' && /^es\b/i.test(navigator.language || '')) ? 'es' : 'en';
  const D = (lang === 'es' && root.SI18N_ES) || {}, exact = new Map(), pats = [], seen = new Set();
  const norm = s => s.replace(/\s+/g, ' ').trim();
  Object.keys(D).forEach(k => {
    const key = norm(k);
    if (!key.includes('{}')) { exact.set(key, D[k]); return; }
    const parts = key.split('{}');
    if (parts.join('').replace(/[^A-Za-zÀ-ÿ]/g, '').length < 4) return;   // too general to be safe
    pats.push({ re: new RegExp('^' + parts.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$'), out: D[k], lit: parts.join('').length });
  });
  pats.sort((a, b) => b.lit - a.lit);
  const outs = new Set(Object.values(D).map(norm));   // already-translated text, seen again by the observer
  function t(s) {
    if (lang === 'en' || s == null) return s;
    s = String(s); const core = norm(s); if (!core || !/[A-Za-z]{2}/.test(core)) return s;
    let v = exact.get(core);
    if (v == null) for (const p of pats) { const m = p.re.exec(core); if (m) { let i = 1; v = p.out.replace(/\{(\d?)\}/g, (_, k) => t(m[k ? +k : i++] || '')); break; } }
    if (v == null) { if (!outs.has(core)) seen.add(core); return s; }
    return s.match(/^\s*/)[0] + v + s.match(/\s*$/)[0];
  }
  const SKIP = 'script,style,textarea,input,select option[data-user],[data-noi18n],[contenteditable="true"]';
  const ATTRS = ['placeholder', 'title', 'aria-label'];
  function doNode(n) {
    if (n.nodeType === 3) { const p = n.parentElement; if (!p || p.closest(SKIP)) return; const v = t(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; return; }
    if (n.nodeType !== 1 || n.closest(SKIP)) return;
    ATTRS.forEach(a => { if (n.hasAttribute(a)) { const o = n.getAttribute(a), v = t(o); if (v !== o) n.setAttribute(a, v); } });
    if (n.tagName === 'INPUT' && (n.type === 'button' || n.type === 'submit') && n.value) { const v = t(n.value); if (v !== n.value) n.value = v; }
    for (let c = n.firstChild; c; c = c.nextSibling) doNode(c);
  }
  function start() {
    document.documentElement.lang = lang;
    if (lang === 'en') return;
    if (document.title) document.title = t(document.title);
    doNode(document.body);
    new MutationObserver(ms => ms.forEach(m => {
      if (m.type === 'characterData') doNode(m.target);
      else if (m.type === 'attributes') { const o = m.target.getAttribute(m.attributeName); if (o != null && !m.target.closest(SKIP)) { const v = t(o); if (v !== o) m.target.setAttribute(m.attributeName, v); } }
      else m.addedNodes.forEach(doNode);
    })).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  function set(l) { try { localStorage.setItem('lang', l); } catch (_) {} }
  // A language menu: <select data-lang-picker></select> anywhere fills itself in.
  function pickers() {
    document.querySelectorAll('select[data-lang-picker]').forEach(s => {
      if (s.options.length) return;
      s.setAttribute('data-noi18n', ''); s.innerHTML = Object.entries(LANGS).map(([k, v]) => `<option value="${k}">${v}</option>`).join(''); s.value = lang;
      s.addEventListener('change', () => { set(s.value); if (root.SI18N.onChange) root.SI18N.onChange(s.value); location.reload(); });
    });
  }
  if (typeof document !== 'undefined') { const go = () => { pickers(); start(); }; if (document.body) go(); else document.addEventListener('DOMContentLoaded', go); }
  root.SI18N = { get lang() { return lang; }, LANGS, t, set, pickers, missing: () => [...seen].sort(), onChange: null };
})(typeof window !== 'undefined' ? window : globalThis);
