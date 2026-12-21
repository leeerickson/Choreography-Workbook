/* 3D view try-outs, shared by the desktop app (app/view3d.js) and the phone app (mobile/www/view3d.js; npm run sync-core).
   Each one is a separate switch here, and stagecore's render3D only acts on the options it is given, so any try-out can
   be dropped by deleting its switch (and its few lines in render3D or motion.js):
     mirror / back     flip left and right like the studio mirror; watch from behind the dancers
     preset, follow    camera: Audience, Overhead, Wings, or close on one dancer
     counts            the count, big, in the corner, and each dancer's move above their name
     trails            a faint line from each dancer to where they go next
     warn              red rings when dancers are closer than 2 ft, an amber "hidden" tag when someone is hidden behind another
     fancy             stage with wings, a velvet back curtain, coloured spotlights and tape marks
   Also: a "Slow loop" button (this 8-count at half speed, looping) and a "Save 3D video" button; the apps supply both.
   Dancer looks (skin, hair, outfit) are kept on each dancer as d.look = {skin, hair, outfit}; an unknown field to other apps.

   SView3D.opts(extra)          options for StageCore.render3D from the switches
   SView3D.bar(cv, hooks)       a "3D options" button and panel over a 3D canvas; hooks: {redraw, slowLoop, saveVideo, dancers}
   SView3D.lookHTML(d), SView3D.bindLook(root, d, change)   skin, hair and outfit pickers for one dancer */
(function (root) {
  'use strict';
  const DEF = { mirror: false, back: false, preset: 'aud', follow: '', counts: true, trails: true, warn: true, fancy: true };
  let S = { ...DEF };
  try { const v = JSON.parse((root.localStorage && root.localStorage.getItem('view3d')) || 'null'); if (v && typeof v === 'object') S = { ...DEF, ...v }; } catch (_) {}
  const keep = () => { try { root.localStorage.setItem('view3d', JSON.stringify(S)); } catch (_) {} };
  const t0 = Date.now();
  function opts(extra) {
    return Object.assign({ mirror: S.mirror, back: S.back, preset: S.preset, follow: S.follow, trails: S.trails, warn: S.warn, fancy: S.fancy, t: (Date.now() - t0) / 1000 }, extra || {});
  }
  function set(k, v) { S[k] = v; keep(); }

  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  function css(doc) {
    if (doc.getElementById('v3-css')) return; const st = doc.createElement('style'); st.id = 'v3-css';
    st.textContent = '.v3-btn{position:absolute;right:8px;top:8px;z-index:3;font-family:inherit;font-weight:600;font-size:12px;line-height:1;padding:6px 10px;border-radius:999px;border:1px solid rgba(255,255,255,.25);background:rgba(10,12,24,.7);color:#fff;cursor:pointer}'
      + '.v3-btn[hidden],.v3-panel[hidden]{display:none}'
      + '.v3-panel{position:absolute;right:8px;top:40px;z-index:4;width:min(290px,calc(100% - 16px));max-height:calc(100% - 48px);overflow:auto;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(12,14,28,.94);color:#E9E8F5;font-size:13px;box-shadow:0 10px 30px rgba(0,0,0,.45)}'
      + '.v3-panel h4{margin:8px 0 4px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#A9A8C6}.v3-panel h4:first-child{margin-top:0}'
      + '.v3-seg{display:flex;flex-wrap:wrap;gap:4px}.v3-seg button,.v3-act{font:inherit;font-size:12px;padding:5px 9px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:transparent;color:inherit;cursor:pointer}'
      + '.v3-seg button[aria-pressed="true"]{background:#8B7CF6;border-color:#8B7CF6;color:#fff}.v3-panel label{display:flex;gap:8px;align-items:center;margin:4px 0;cursor:pointer}'
      + '.v3-panel select{font:inherit;font-size:12px;margin-top:6px;width:100%;padding:4px;border-radius:6px;background:#1A1E33;color:#fff;border:1px solid rgba(255,255,255,.2)}'
      + '.v3-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.v3-act{background:rgba(255,255,255,.06)}'
      + '.v3-sw{display:flex;flex-wrap:wrap;gap:5px}.v3-sw button{width:24px;height:24px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0}.v3-sw button[aria-pressed="true"]{border-color:#fff;box-shadow:0 0 0 2px #8B7CF6}';
    doc.head.appendChild(st);
  }
  // the "3D options" button and its panel, shown while the canvas is
  function bar(cv, hooks) {
    const doc = root.document; if (!doc || !cv || cv.__v3) return null; hooks = hooks || {}; css(doc);
    const wrap = cv.parentNode.classList.contains('mo-wrap') ? cv.parentNode : (() => { const w = doc.createElement('div'); w.className = 'mo-wrap'; w.style.position = 'relative'; cv.parentNode.insertBefore(w, cv); w.appendChild(cv); return w; })();
    const b = doc.createElement('button'); b.type = 'button'; b.className = 'v3-btn'; b.textContent = '3D options'; b.title = 'Mirror, camera, counts, trails, spacing, stage lights, slow loop and video';
    const pn = doc.createElement('div'); pn.className = 'v3-panel'; pn.hidden = true; wrap.appendChild(b); wrap.appendChild(pn);
    const seg = (k, list) => `<div class="v3-seg" data-k="${k}">${list.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${String(S[k]) === String(v)}">${l}</button>`).join('')}</div>`;
    const render = () => {
      const view = S.back ? 'back' : S.mirror ? 'mirror' : 'front', ds = (hooks.dancers && hooks.dancers()) || [];
      pn.innerHTML = `<h4>View</h4><div class="v3-seg" data-k="view">${[['front', 'Front'], ['mirror', 'Mirror'], ['back', 'From behind']].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${view === v}">${l}</button>`).join('')}</div>
        <h4>Camera</h4>${seg('preset', [['aud', 'Audience'], ['top', 'Overhead'], ['wings', 'Wings'], ['follow', 'Follow a dancer']])}
        ${S.preset === 'follow' ? `<select data-k="follow" aria-label="Dancer to follow">${ds.map(d => `<option value="${esc(d.id)}" ${d.id === S.follow ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>` : ''}
        <h4>Show</h4>
        <label><input type="checkbox" data-k="counts" ${S.counts ? 'checked' : ''}> Counts and move names</label>
        <label><input type="checkbox" data-k="trails" ${S.trails ? 'checked' : ''}> Path trails to the next formation</label>
        <label><input type="checkbox" data-k="warn" ${S.warn ? 'checked' : ''}> Spacing warnings (too close, hidden)</label>
        <label><input type="checkbox" data-k="fancy" ${S.fancy ? 'checked' : ''}> Stage, curtains and spotlights</label>
        <div class="v3-acts">${hooks.slowLoop ? '<button type="button" class="v3-act" data-a="slow">Slow loop this 8-count</button>' : ''}${hooks.saveVideo ? '<button type="button" class="v3-act" data-a="video">Save 3D video</button>' : ''}</div>`;
      if (S.preset === 'follow' && ds.length && !ds.some(d => d.id === S.follow)) set('follow', ds[0].id);
    };
    pn.addEventListener('click', e => {
      const btn = e.target.closest('button'); if (!btn) return; e.stopPropagation();
      const sg = btn.closest('.v3-seg');
      if (sg) { const k = sg.dataset.k, v = btn.dataset.v; if (k === 'view') { set('mirror', v === 'mirror'); set('back', v === 'back'); } else set(k, v); render(); hooks.redraw && hooks.redraw(); return; }
      if (btn.dataset.a === 'slow' && hooks.slowLoop) hooks.slowLoop();
      if (btn.dataset.a === 'video' && hooks.saveVideo) { pn.hidden = true; hooks.saveVideo(); }
    });
    pn.addEventListener('change', e => { const k = e.target.dataset.k; if (!k) return; set(k, e.target.type === 'checkbox' ? e.target.checked : e.target.value); hooks.redraw && hooks.redraw(); });
    b.addEventListener('click', e => { e.stopPropagation(); pn.hidden = !pn.hidden; if (!pn.hidden) render(); });
    ['pointerdown', 'mousedown', 'touchstart', 'dblclick', 'wheel'].forEach(t => { b.addEventListener(t, e => e.stopPropagation()); pn.addEventListener(t, e => e.stopPropagation()); });
    const sync = () => { b.hidden = cv.style.display === 'none'; if (b.hidden) pn.hidden = true; }; sync();
    new MutationObserver(sync).observe(cv, { attributes: true, attributeFilter: ['style'] });
    cv.__v3 = b; return b;
  }

  // skin, hair and outfit for one dancer (3D)
  const M = () => root.SMotion || { SKINS: [], HAIRS: [], OUTFITS: [] };
  const OUTFIT_NAME = { '': 'From the dance style', leotard: 'Leotard and tights', tutu: 'Tutu', jazz: 'Jazz pants', hiphop: 'Hip-hop (hoodie and baggy pants)' };
  function lookHTML(d) {
    const lk = d.look || {}, sw = (k, list) => `<div class="v3-sw" data-look="${k}">${list.map(c => `<button type="button" data-c="${c}" style="background:${c}" aria-label="${k} ${c}" aria-pressed="${lk[k] === c}"></button>`).join('')}</div>`;
    css(root.document);
    return `<div class="v3-look"><div class="label" style="margin:8px 0 4px">3D look: skin</div>${sw('skin', M().SKINS)}
      <div class="label" style="margin:8px 0 4px">Hair</div>${sw('hair', M().HAIRS)}
      <div class="label" style="margin:8px 0 4px">Outfit</div><select data-look="outfit">${[''].concat(M().OUTFITS).map(v => `<option value="${v}" ${(lk.outfit || '') === v ? 'selected' : ''}>${OUTFIT_NAME[v] || v}</option>`).join('')}</select></div>`;
  }
  function bindLook(el, d, change) {
    const put = (k, v) => change(() => { const lk = { ...(d.look || {}) }; if (v) lk[k] = v; else delete lk[k]; if (Object.keys(lk).length) d.look = lk; else delete d.look; });
    el.querySelectorAll('[data-look] button').forEach(b => b.addEventListener('click', () => { const k = b.closest('[data-look]').dataset.look; put(k, (d.look || {})[k] === b.dataset.c ? '' : b.dataset.c); }));
    const s = el.querySelector('select[data-look]'); if (s) s.addEventListener('change', () => put('outfit', s.value));
  }

  root.SView3D = { opts, bar, lookHTML, bindLook, get state() { return { ...S }; }, set(k, v) { set(k, v); }, get counts() { return S.counts; } };
})(typeof window !== 'undefined' ? window : globalThis);
