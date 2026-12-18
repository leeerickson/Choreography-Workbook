/* Startup screen, shared by the desktop app (app/splash.js, shown in its own small window by app/splash.html) and the
   phone app (mobile/www/splash.js, shown over the page while it starts; npm run sync-core).

   const s = SSplash.show(host, {title, sub, version, steps:[{id, label}]})   draws it into host (an element)
   s.step(id, detail)    that step is under way (earlier steps are ticked off); detail is optional extra text
   s.done(id, detail)    that step is finished
   s.finish()            everything is ready: fills the bar and ticks every step
   s.fail(text)          something went wrong (shown in the screen; the app carries on)
   s.close(ms)           fades out over ms and removes it (for the phone, where it covers the page)
   The labels are plain English; the language layer (i18n.js) translates them when it's loaded. */
(function (root) {
  'use strict';
  const CSS = `
.spl{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:24px;
  background:radial-gradient(60% 50% at 100% 0%, rgba(232,80,138,.16), transparent 70%), radial-gradient(55% 45% at 0% 100%, rgba(25,167,188,.14), transparent 70%), #0E1119;
  color:#EEF0F6;font-family:"Inter",system-ui,sans-serif;transition:opacity .35s ease;-webkit-user-select:none;user-select:none}
.spl.out{opacity:0;pointer-events:none}
.spl-card{width:min(420px,100%);display:flex;flex-direction:column;gap:18px}
.spl-brand{display:flex;align-items:center;gap:14px}
.spl-logo{width:60px;height:60px;flex:none;filter:drop-shadow(0 10px 24px rgba(0,0,0,.45))}
.spl-logo svg{width:100%;height:100%;display:block}
.spl-title{font-family:"Archivo","Arial Narrow",system-ui,sans-serif;font-stretch:118%;font-weight:850;font-size:22px;letter-spacing:-.01em;line-height:1.1}
.spl-title b{font-weight:inherit}
.spl-sub{font-size:12px;letter-spacing:1.6px;text-transform:uppercase;color:#8A91A6;margin-top:3px}
.spl-now{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:14px}
.spl-now span:first-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.spl-pct{font-variant-numeric:tabular-nums;color:#8A91A6;font-size:13px}
.spl-bar{height:6px;border-radius:99px;background:#1e2433;overflow:hidden}
.spl-fill{height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#19A7BC,#E8508A 60%,#F2C200);transition:width .3s ease}
.spl-steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px;font-size:13px}
.spl-steps li{display:flex;align-items:center;gap:10px;color:#8A91A6;transition:color .2s}
.spl-steps li i{width:16px;height:16px;flex:none;border-radius:50%;border:1.5px solid rgba(255,255,255,.22);position:relative}
.spl-steps li.on{color:#EEF0F6}
.spl-steps li.on i{border-color:#F2C200;border-right-color:transparent;animation:splspin .8s linear infinite}
.spl-steps li.ok{color:#EEF0F6}
.spl-steps li.ok i{border-color:#45A852;background:#45A852}
.spl-steps li.ok i::after{content:"";position:absolute;left:4.5px;top:1.5px;width:4px;height:8px;border:solid #06120a;border-width:0 2px 2px 0;transform:rotate(45deg)}
.spl-steps li em{font-style:normal;margin-left:auto;font-size:12px;color:#8A91A6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:45%}
.spl-err{font-size:13px;color:#FF8A7A}
.spl-ver{font-size:11px;color:#8A91A6;opacity:.7;text-align:center}
@keyframes splspin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion: reduce){.spl-steps li.on i{animation:none}.spl-fill,.spl{transition:none}}`;
  // the app icon (build/icon.png), drawn as SVG so it needs no file
  const LOGO = '<svg viewBox="0 0 512 512" aria-hidden="true"><rect x="16" y="16" width="480" height="480" rx="100" fill="#1A1F33"/><radialGradient id="glow-workbook"><stop offset="0" stop-color="#E8528A" stop-opacity=".55"/><stop offset="1" stop-color="#E8528A" stop-opacity="0"/></radialGradient><circle cx="404" cy="124" r="92" fill="url(#glow-workbook)"/><g transform="rotate(-5 256 256)"><rect x="92" y="142" width="248" height="58" rx="9" fill="#E8528A"/><rect x="158" y="232" width="262" height="58" rx="9" fill="#1BA8BC"/><rect x="110" y="322" width="246" height="58" rx="9" fill="#F4C200"/></g><circle cx="404" cy="82" r="19" fill="#F2F3F8"/><circle cx="362" cy="124" r="19" fill="#F2F3F8"/><circle cx="446" cy="124" r="19" fill="#F2F3F8"/><circle cx="404" cy="166" r="19" fill="#F2F3F8"/><circle cx="200" cy="440" r="9" fill="#3A4160"/><circle cx="237" cy="440" r="9" fill="#F2F3F8"/><circle cx="274" cy="440" r="9" fill="#3A4160"/><circle cx="311" cy="440" r="9" fill="#3A4160"/></svg>';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function show(host, o) {
    o = o || {};
    if (!document.getElementById('spl-css')) { const st = document.createElement('style'); st.id = 'spl-css'; st.textContent = CSS; document.head.appendChild(st); }
    const steps = o.steps || [], el = document.createElement('div');
    el.className = 'spl'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    const title = esc(o.title || 'Choreographers Workbook').replace(/(\S+)$/, '<b>$1</b>');
    el.innerHTML = `<div class="spl-card">
      <div class="spl-brand"><div class="spl-logo">${LOGO}</div><div><div class="spl-title">${title}</div><div class="spl-sub">${esc(o.sub || 'by Streaming Idiot')}</div></div></div>
      <div><div class="spl-now"><span class="spl-what">Opening…</span><span class="spl-pct" data-noi18n>0%</span></div></div>
      <div class="spl-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="spl-fill"></div></div>
      <ul class="spl-steps">${steps.map(s => `<li data-id="${esc(s.id)}"><i></i><span>${esc(s.label)}</span><em></em></li>`).join('')}</ul>
      <div class="spl-err" hidden></div>
      ${o.version ? `<div class="spl-ver" data-noi18n>${esc(o.version)}</div>` : ''}
    </div>`;
    (host || document.body).appendChild(el);
    const prevOverflow = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    const q = s => el.querySelector(s), li = id => el.querySelector(`li[data-id="${CSS_ESC(id)}"]`);
    const state = {};
    function paint() {
      const n = steps.length || 1;
      let score = 0; steps.forEach(s => { score += state[s.id] === 'ok' ? 1 : state[s.id] === 'on' ? 0.4 : 0; });
      const pct = Math.round(score / n * 100);
      q('.spl-fill').style.width = pct + '%'; q('.spl-pct').textContent = pct + '%'; q('.spl-bar').setAttribute('aria-valuenow', String(pct));
    }
    const api = {
      el,
      step(id, detail) {
        const i = steps.findIndex(s => s.id === id); if (i < 0) return api;
        steps.slice(0, i).forEach(s => { if (state[s.id] !== 'ok') api.done(s.id); });
        state[id] = 'on'; const e = li(id); e.className = 'on'; if (detail != null) e.querySelector('em').textContent = detail;
        q('.spl-what').textContent = steps[i].label + '…';
        paint(); return api;
      },
      done(id, detail) {
        const e = li(id); if (!e) return api;
        state[id] = 'ok'; e.className = 'ok'; if (detail != null) e.querySelector('em').textContent = detail;
        paint(); return api;
      },
      finish() { steps.forEach(s => { if (state[s.id] !== 'ok') api.done(s.id); }); q('.spl-what').textContent = 'Ready'; paint(); return api; },
      fail(text) { const e = q('.spl-err'); e.hidden = false; e.textContent = text; return api; },
      close(ms) {
        ms = ms == null ? 350 : ms; el.classList.add('out');
        return new Promise(r => setTimeout(() => { el.remove(); document.documentElement.style.overflow = prevOverflow; r(); }, ms));
      }
    };
    return api;
  }
  const CSS_ESC = s => (root.CSS && root.CSS.escape ? root.CSS.escape(s) : String(s).replace(/"/g, '\\"'));
  root.SSplash = { show };
})(typeof window !== 'undefined' ? window : globalThis);
