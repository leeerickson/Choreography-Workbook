/* Notes on filmed runs, shared by the desktop app (app/marks.js) and the phone app (mobile/www/marks.js;
   npm run sync-core). A note belongs to one run: at a moment in the song, a few drawn lines and/or a line of text.
     mark = {id, t: song time in seconds, text, color, strokes: [[[u, v], …], …]}
   u and v run 0 to 1 across the video picture itself (not the screen, and not mirrored), so a note lands on the
   same spot whether the run shows mirrored, side by side, full size, or in a saved video.

   SMarks.SHOW                      how long a note stays up, in seconds of song time
   SMarks.active(marks, t)          the notes to show at song time t
   SMarks.picRect(video)            where the picture sits inside the <video> box (object-fit contain/cover)
   SMarks.draw(c, marks, rect, mirrored, scale)   draws notes onto a canvas, the picture at rect {x, y, w, h}
   SMarks.editor(host, video, mirrored, opts)     drawing layer over the video: draw, type, Save / Cancel */
(function (root) {
  'use strict';
  const SHOW = 3;
  const COLORS = ['#F7C545', '#E8508A', '#19A7BC', '#FFFFFF'];
  const active = (marks, t) => (marks || []).filter(m => t >= m.t - 0.05 && t < m.t + SHOW);
  function picRect(v) {
    const r = v.getBoundingClientRect(), vw = v.videoWidth || 16, vh = v.videoHeight || 9, fit = getComputedStyle(v).objectFit || 'contain';
    const s = fit === 'cover' ? Math.max(r.width / vw, r.height / vh) : fit === 'fill' ? null : Math.min(r.width / vw, r.height / vh);
    if (!s) return { x: r.left, y: r.top, w: r.width, h: r.height };
    const w = vw * s, h = vh * s; return { x: r.left + (r.width - w) / 2, y: r.top + (r.height - h) / 2, w, h };
  }
  function draw(c, marks, R, mirrored, scale) {
    scale = scale || 1; const X = u => R.x + (mirrored ? 1 - u : u) * R.w, Y = v => R.y + v * R.h;
    (marks || []).forEach(m => {
      c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
      (m.strokes || []).forEach(s => { if (!s.length) return;
        c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 7 * scale; c.beginPath(); s.forEach(([u, v], i) => i ? c.lineTo(X(u), Y(v)) : c.moveTo(X(u), Y(v))); c.stroke();
        c.strokeStyle = m.color || COLORS[0]; c.lineWidth = 4 * scale; c.stroke(); });
      if (m.text) {
        const fs = Math.max(13, Math.round(17 * scale)); c.font = `600 ${fs}px Inter, system-ui, sans-serif`;
        const words = String(m.text).split(/\s+/), lines = []; let line = '';
        words.forEach(w => { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > R.w * 0.8 && line) { lines.push(line); line = w; } else line = t; }); if (line) lines.push(line);
        const lh = fs * 1.3, bw = Math.min(R.w * 0.86, Math.max(...lines.map(l => c.measureText(l).width)) + fs * 1.2), bh = lines.length * lh + fs * 0.7, bx = R.x + (R.w - bw) / 2, by = R.y + R.h - bh - Math.max(12, R.h * 0.2);
        c.fillStyle = 'rgba(14,16,30,.82)'; c.beginPath(); if (c.roundRect) c.roundRect(bx, by, bw, bh, fs * 0.5); else c.rect(bx, by, bw, bh); c.fill();
        c.fillStyle = m.color || COLORS[0]; c.fillRect(bx, by + fs * 0.4, 4 * scale, bh - fs * 0.8);
        c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; lines.forEach((l, i) => c.fillText(l, bx + bw / 2, by + fs * 0.35 + lh * (i + 0.5)));
      }
      c.restore();
    });
  }
  // A drawing layer over the paused video, with a small toolbar. opts: {onSave(mark), onCancel(), t, label}
  function editor(host, video, mirrored, o) {
    const wrap = document.createElement('div'); wrap.className = 'mk-editor';
    wrap.innerHTML = `<canvas class="mk-canvas" aria-label="Draw on the video"></canvas>
      <div class="mk-bar"><span class="mk-when">${o.label || ''}</span>
        <span class="mk-colors">${COLORS.map((c, i) => `<button type="button" class="mk-col" data-c="${c}" style="background:${c}" aria-label="Colour ${i + 1}" aria-pressed="${i === 0}"></button>`).join('')}</span>
        <button type="button" class="btn small" data-a="undo" data-icon="undo-2">Undo line</button>
        <input type="text" class="mk-text" maxlength="120" placeholder="Type a note (optional), e.g. Arms higher on 5">
        <button type="button" class="btn small primary" data-a="save" data-icon="check">Save note</button><button type="button" class="btn small" data-a="cancel">Cancel</button></div>`;
    host.appendChild(wrap);
    if (root.SMoves) wrap.querySelector('.mk-text').after(root.SMoves.button(wrap.querySelector('.mk-text'), 'Moves'));
    const cv = wrap.querySelector('canvas'), c = cv.getContext('2d'), strokes = []; let color = COLORS[0], cur = null;
    function size() { const r = host.getBoundingClientRect(), d = window.devicePixelRatio || 1; cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); paint(); }
    function rect() { const h = host.getBoundingClientRect(), p = picRect(video), d = window.devicePixelRatio || 1; return { x: (p.x - h.left) * d, y: (p.y - h.top) * d, w: p.w * d, h: p.h * d }; }
    function paint() { c.clearRect(0, 0, cv.width, cv.height); draw(c, [{ strokes, color, text: '' }], rect(), mirrored, window.devicePixelRatio || 1); }
    function uv(e) { const p = picRect(video); let u = (e.clientX - p.x) / p.w; const v = (e.clientY - p.y) / p.h; if (mirrored) u = 1 - u; return [Math.round(Math.min(1, Math.max(0, u)) * 1000) / 1000, Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000]; }
    cv.addEventListener('pointerdown', e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) {} cur = [uv(e)]; strokes.push(cur); paint(); });
    cv.addEventListener('pointermove', e => { if (!cur) return; const q = uv(e), l = cur[cur.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.004) { cur.push(q); paint(); } });
    ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, () => { cur = null; }));
    wrap.querySelectorAll('.mk-col').forEach(b => b.addEventListener('click', () => { color = b.dataset.c; wrap.querySelectorAll('.mk-col').forEach(x => x.setAttribute('aria-pressed', String(x === b))); paint(); }));
    const close = () => { window.removeEventListener('resize', size); wrap.remove(); if (root.SMoves) root.SMoves.close(); };
    wrap.querySelector('[data-a="undo"]').addEventListener('click', () => { strokes.pop(); paint(); });
    wrap.querySelector('[data-a="cancel"]').addEventListener('click', () => { close(); o.onCancel && o.onCancel(); });
    wrap.querySelector('[data-a="save"]').addEventListener('click', () => {
      const text = wrap.querySelector('.mk-text').value.trim(), keep = strokes.filter(s => s.length > 1 || strokes.length === 1);
      if (!text && !keep.length) { wrap.querySelector('.mk-text').focus(); return; }
      close(); o.onSave({ id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t: o.t, text, color, strokes: keep });
    });
    window.addEventListener('resize', size); size();
    return { close, wrap };
  }
  root.SMarks = { SHOW, COLORS, active, picRect, draw, editor };
})(typeof window !== 'undefined' ? window : globalThis);
