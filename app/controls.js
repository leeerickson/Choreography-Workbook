/* Plugin-style controls shared by the desktop app (app/controls.js) and the phone app (mobile/www/controls.js;
   npm run sync-core), in the look of the Streaming Idiot VST plugins.

   SControls.knob(seg): turns a row of speed buttons (a .seg of radio buttons with labels) into a round knob with a
   gold arc. The radio buttons stay underneath and do the work, so everything that reads or clicks them keeps
   working; their labels sit around the dial as the stops. Drag the knob up or down, scroll it, or use the arrow
   keys; or click a stop. */
(function (root) {
  'use strict';
  const A0 = -135, A1 = 135, R = 40, NS = 'http://www.w3.org/2000/svg';
  const pt = a => { const r = a * Math.PI / 180; return [50 + R * Math.sin(r), 50 - R * Math.cos(r)]; };
  const arc = (a, b) => { if (b - a < 0.5) return ''; const [x0, y0] = pt(a), [x1, y1] = pt(b); return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${R} ${R} 0 ${b - a > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; };
  let uidN = 0;
  function knob(seg, opts) {
    opts = opts || {};
    const radios = [...seg.querySelectorAll('input[type="radio"]')], labels = radios.map(r => seg.querySelector(`label[for="${r.id}"]`)), n = radios.length;
    if (n < 2 || seg.classList.contains('knob-seg')) return null;
    const size = opts.size || 74, box = size + (opts.pad || 44), id = 'kn' + (++uidN), ang = i => A0 + (A1 - A0) * i / (n - 1);
    seg.classList.add('knob-seg'); seg.style.setProperty('--kbox', box + 'px'); seg.style.setProperty('--ksize', size + 'px');
    const dial = document.createElement('div');
    dial.className = 'knob-dial'; dial.tabIndex = 0; dial.setAttribute('role', 'slider');
    dial.setAttribute('aria-label', seg.getAttribute('aria-label') || 'Speed'); dial.setAttribute('aria-valuemin', '0'); dial.setAttribute('aria-valuemax', String(n - 1));
    dial.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><defs>
        <radialGradient id="${id}b" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#6E7099"/><stop offset=".7" stop-color="#2C2D4A"/><stop offset="1" stop-color="#1B1C30"/></radialGradient>
        <linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8FD6E4"/><stop offset=".55" stop-color="#9C8CC0"/><stop offset="1" stop-color="#E7A0A6"/></linearGradient>
        <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#F7C545"/><stop offset="1" stop-color="#F0883A"/></linearGradient></defs>
      <path d="${arc(A0, A1)}" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="5" stroke-linecap="round"/>
      <path class="k-val" fill="none" stroke="url(#${id}g)" stroke-width="5" stroke-linecap="round"/>
      <circle cx="50" cy="50" r="31" fill="url(#${id}b)" stroke="rgba(0,0,0,.45)" stroke-width="1"/>
      <circle cx="50" cy="50" r="31" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="2.4" stroke-dasharray="1.2 2.1"/>
      <circle cx="50" cy="50" r="21" fill="url(#${id}f)" stroke="rgba(255,255,255,.35)" stroke-width="1"/>
      <line class="k-ptr" x1="50" y1="46" x2="50" y2="33" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></svg>`;
    seg.prepend(dial);
    labels.forEach((l, i) => { if (!l) return; const a = ang(i) * Math.PI / 180, rr = size / 2 + 13; l.style.left = (box / 2 + rr * Math.sin(a)) + 'px'; l.style.top = (box / 2 - rr * Math.cos(a)) + 'px'; });
    const idx = () => Math.max(0, radios.findIndex(r => r.checked));
    function update() {
      const i = idx(); dial.querySelector('.k-val').setAttribute('d', arc(A0, ang(i)));
      dial.querySelector('.k-ptr').setAttribute('transform', `rotate(${ang(i)} 50 50)`);
      dial.setAttribute('aria-valuenow', String(i)); dial.setAttribute('aria-valuetext', labels[i] ? labels[i].textContent : '');
    }
    function set(i) {
      i = Math.max(0, Math.min(n - 1, i)); if (i === idx()) return;
      radios[i].checked = true; radios[i].dispatchEvent(new Event('change', { bubbles: true })); update();
    }
    radios.forEach(r => r.addEventListener('change', update));
    let drag = null;
    dial.addEventListener('pointerdown', e => { drag = { y: e.clientY, x: e.clientX, i: idx() }; try { dial.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); dial.focus(); });
    dial.addEventListener('pointermove', e => { if (!drag) return; const d = (drag.y - e.clientY) + (e.clientX - drag.x); set(drag.i + Math.round(d / 24)); });
    ['pointerup', 'pointercancel'].forEach(t => dial.addEventListener(t, () => { drag = null; }));
    dial.addEventListener('wheel', e => { e.preventDefault(); set(idx() + (e.deltaY < 0 ? 1 : -1)); }, { passive: false });
    dial.addEventListener('keydown', e => {
      const k = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
      if (k){ e.preventDefault(); set(idx() + k); } else if (e.key === 'Home'){ e.preventDefault(); set(0); } else if (e.key === 'End'){ e.preventDefault(); set(n - 1); }
    });
    update();
    return { update, set };
  }
  root.SControls = { knob };
})(typeof window !== 'undefined' ? window : globalThis);
