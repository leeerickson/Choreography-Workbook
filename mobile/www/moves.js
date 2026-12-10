/* Dance moves for notes, shared by the desktop app (app/moves.js) and the phone app (mobile/www/moves.js;
   npm run sync-core). A "Dance moves" button next to a note box opens a panel of common steps sorted by style;
   tapping one adds it to the note where the cursor was (with a comma before it if needed), so you can build
   "Ball change, pirouette, 5-6" in a few taps. The panel stays open for more taps until you press Done.

   SMoves.CATS                          [{name, moves:[…]}] the lists (names in English)
   SMoves.open(target, opts)            opens the panel for a <textarea>/<input> (or a function returning one); opts.title, opts.onAdd(text)
   SMoves.button(target, label)         a ready-made button that opens the panel for target
   SMoves.insert(target, text)          adds text to target as if typed (fires 'input', so the app saves it)
   In Spanish, plain words (Walk, Arms up) come out in Spanish; ballet and tap terms stay as dancers say them. */
(function (root) {
  'use strict';
  const CATS = [
    { name: 'Counts', moves: ['on 1', '1-2', '3-4', '5-6', '7-8', '&', 'a', 'and hold', 'repeat', 'other side', 'x2', 'x4', 'Hold', 'Freeze'] },
    { name: 'Basics', moves: ['Walk', 'Run', 'Step touch', 'Ball change', 'Kick ball change', 'Box step', 'Grapevine', 'Chassé', 'Pivot turn', 'Jazz square', 'Body roll', 'Hip roll', 'Clap', 'Snap', 'Hop', 'Jump', 'Slide', 'Lunge', 'Point', 'Kick'] },
    { name: 'Turns', moves: ['Pirouette', 'Double pirouette', 'Chaîné turns', 'Piqué turn', 'Soutenu', 'Pencil turn', 'Attitude turn', 'Fouetté', 'Barrel turn', 'Inside turn', 'Outside turn', 'Spin'] },
    { name: 'Jumps & leaps', moves: ['Sauté', 'Changement', 'Tuck jump', 'Straddle jump', 'Toe touch', 'Grand jeté', 'Switch leap', 'Stag leap', 'Calypso', 'Sissonne', 'Assemblé', 'Russian'] },
    { name: 'Ballet', moves: ['Plié', 'Relevé', 'Tendu', 'Dégagé', 'Rond de jambe', 'Passé', 'Développé', 'Arabesque', 'Attitude', 'Glissade', 'Pas de bourrée', 'Balancé', 'Port de bras', 'Révérence'] },
    { name: 'Jazz', moves: ['Jazz walk', 'Jazz run', 'Jazz hands', 'Fan kick', 'Hitch kick', 'Battement', 'Layout', 'Fall', 'Contraction', 'Isolations', 'Shoulder roll', 'Stag', 'Fan'] },
    { name: 'Hip-hop', moves: ['Bounce', 'Rock', 'Groove', 'Two-step', 'Running man', 'Body wave', 'Arm wave', 'Pop', 'Lock', 'Dougie', 'Footwork', 'Toprock', 'Hit'] },
    { name: 'Tap', moves: ['Shuffle', 'Flap', 'Ball change', 'Stamp', 'Stomp', 'Heel drop', 'Toe tap', 'Riff', 'Paddle and roll', 'Cramp roll', 'Time step', 'Buffalo', 'Maxie Ford', 'Pullback'] },
    { name: 'Floor work', moves: ['Knee drop', 'Knee slide', 'Floor roll', 'Shoulder roll to floor', 'Sit', 'Lie down', 'Fan kick on the floor', 'Sweep', 'Get up', 'Recover'] },
    { name: 'Arms', moves: ['Arms up', 'Arms down', 'Arms in first', 'Arms in second', 'Arms in fifth', 'Arms in a V', 'Hands on hips', 'Reach', 'Swing arms', 'Punch', 'Wave', 'Frame face'] },
    { name: 'Facing & travel', moves: ['Face front', 'Face back', 'Face stage left', 'Face stage right', 'Quarter turn right', 'Quarter turn left', 'Half turn', 'Full turn', 'Travel downstage', 'Travel upstage', 'Travel stage left', 'Travel stage right', 'Cross over', 'Switch places', 'Exit', 'Enter'] }
  ];
  // Spanish for the plain words; ballet, tap and named steps stay as dancers say them
  const ES = {
    'on 1': 'en 1', 'and hold': 'y mantén', 'repeat': 'repite', 'other side': 'al otro lado', 'Hold': 'Mantén', 'Freeze': 'Congela',
    'Walk': 'Camina', 'Run': 'Corre', 'Step touch': 'Paso y toque', 'Box step': 'Paso de caja', 'Pivot turn': 'Giro pivote', 'Jazz square': 'Cuadrado de jazz',
    'Body roll': 'Ondulación de cuerpo', 'Hip roll': 'Círculo de cadera', 'Clap': 'Aplauso', 'Snap': 'Chasquido', 'Hop': 'Saltito', 'Jump': 'Salto', 'Slide': 'Deslizar',
    'Lunge': 'Estocada', 'Point': 'Punta', 'Kick': 'Patada', 'Double pirouette': 'Doble pirouette', 'Pencil turn': 'Giro lápiz', 'Attitude turn': 'Giro en attitude',
    'Barrel turn': 'Giro barril', 'Inside turn': 'Giro hacia dentro', 'Outside turn': 'Giro hacia fuera', 'Spin': 'Vuelta',
    'Tuck jump': 'Salto agrupado', 'Straddle jump': 'Salto en straddle', 'Toe touch': 'Toe touch', 'Switch leap': 'Salto cambiado', 'Stag leap': 'Salto stag',
    'Jazz walk': 'Caminata de jazz', 'Jazz run': 'Carrera de jazz', 'Jazz hands': 'Manos de jazz', 'Fan kick': 'Patada en abanico', 'Hitch kick': 'Hitch kick',
    'Fall': 'Caída', 'Contraction': 'Contracción', 'Isolations': 'Aislamientos', 'Shoulder roll': 'Círculo de hombros', 'Fan': 'Abanico',
    'Bounce': 'Rebote', 'Rock': 'Balanceo', 'Body wave': 'Onda de cuerpo', 'Arm wave': 'Onda de brazos', 'Footwork': 'Trabajo de pies', 'Hit': 'Golpe',
    'Stamp': 'Pisotón', 'Stomp': 'Zapateo', 'Heel drop': 'Golpe de talón', 'Toe tap': 'Toque de punta',
    'Knee drop': 'Caída de rodillas', 'Knee slide': 'Deslizar de rodillas', 'Floor roll': 'Rodar en el suelo', 'Shoulder roll to floor': 'Rodar por el hombro al suelo',
    'Sit': 'Siéntate', 'Lie down': 'Acuéstate', 'Fan kick on the floor': 'Patada en abanico en el suelo', 'Sweep': 'Barrido', 'Get up': 'Levántate', 'Recover': 'Recupera',
    'Arms up': 'Brazos arriba', 'Arms down': 'Brazos abajo', 'Arms in first': 'Brazos en primera', 'Arms in second': 'Brazos en segunda', 'Arms in fifth': 'Brazos en quinta',
    'Arms in a V': 'Brazos en V', 'Hands on hips': 'Manos en la cadera', 'Reach': 'Alcanza', 'Swing arms': 'Balancea los brazos', 'Punch': 'Puñetazo', 'Wave': 'Saluda',
    'Frame face': 'Enmarca la cara', 'Face front': 'Mira al frente', 'Face back': 'Mira atrás', 'Face stage left': 'Mira a la izquierda del escenario',
    'Face stage right': 'Mira a la derecha del escenario', 'Quarter turn right': 'Cuarto de giro a la derecha', 'Quarter turn left': 'Cuarto de giro a la izquierda',
    'Half turn': 'Medio giro', 'Full turn': 'Giro completo', 'Travel downstage': 'Avanza hacia el público', 'Travel upstage': 'Retrocede hacia el fondo',
    'Travel stage left': 'Desplázate a la izquierda del escenario', 'Travel stage right': 'Desplázate a la derecha del escenario', 'Cross over': 'Cruza',
    'Switch places': 'Cambia de lugar', 'Exit': 'Sale', 'Enter': 'Entra'
  };
  const say = m => (root.SI18N && root.SI18N.lang === 'es' && ES[m]) || m;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CSS = `
.mv-sheet{position:fixed;left:0;right:0;bottom:0;z-index:9000;display:flex;justify-content:center;padding:0 10px calc(10px + env(safe-area-inset-bottom,0px));pointer-events:none}
.mv-card{pointer-events:auto;width:min(720px,100%);max-height:min(62vh,520px);display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:18px;
  background:var(--surface,#23243b);color:var(--ink,#f2f1f8);border:1px solid var(--line,rgba(255,255,255,.12));box-shadow:0 -10px 40px rgba(0,0,0,.45)}
.mv-head{display:flex;align-items:center;gap:10px}
.mv-head h3{margin:0;font-size:15px;flex:1}
.mv-head .muted{font-size:12px;color:var(--muted,#a9a8c6)}
.mv-cats{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;scrollbar-width:thin}
.mv-cats button{flex:none;border:1px solid var(--line,rgba(255,255,255,.14));background:transparent;color:inherit;border-radius:99px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer;white-space:nowrap}
.mv-cats button[aria-pressed="true"]{background:var(--accent,#f6be3e);color:var(--accent-ink,#15162a);border-color:transparent;font-weight:600}
.mv-list{display:flex;flex-wrap:wrap;gap:6px;overflow-y:auto;min-height:0}
.mv-list button{border:1px solid var(--line,rgba(255,255,255,.14));background:var(--surface-2,rgba(255,255,255,.05));color:inherit;border-radius:10px;padding:8px 11px;font:inherit;font-size:13.5px;cursor:pointer}
.mv-list button:active,.mv-list button.mv-hit{background:var(--accent,#f6be3e);color:var(--accent-ink,#15162a)}
.mv-last{font-size:12px;color:var(--muted,#a9a8c6);min-height:1.3em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}`;
  let open_ = null;

  function insert(t, text) {
    const v = t.value || '', pos = t.__mvPos != null ? Math.min(t.__mvPos, v.length) : v.length;
    const before = v.slice(0, pos), after = v.slice(pos);
    const sep = !before || /[\s(]$/.test(before) ? '' : /[,;:.]$/.test(before) ? ' ' : ', ';
    const tail = after && !/^[\s,.;:)]/.test(after) ? ', ' : '';
    t.value = before + sep + text + tail + after; t.__mvPos = (before + sep + text).length; t.__mvVal = t.value;
    t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function close() { if (open_) { open_.remove(); open_ = null; document.removeEventListener('keydown', onKey); } }
  function onKey(e) { if (e.key === 'Escape') close(); }

  function open(target, o) {
    o = o || {}; close();
    const T = () => (typeof target === 'function' ? target() : target);   // a function finds the box again if the app redraws it
    const t0 = T(); if (!t0) return null;
    if (!document.getElementById('mv-css')) { const st = document.createElement('style'); st.id = 'mv-css'; st.textContent = CSS; document.head.appendChild(st); }
    // the cursor: where it is now, or where it was when the box was last used, or the end of the note
    t0.__mvPos = document.activeElement === t0 ? t0.selectionStart : t0.__mvVal === t0.value && t0.__mvPos != null ? t0.__mvPos : (t0.value || '').length;
    let cat = 1; try { cat = Math.min(CATS.length - 1, +localStorage.getItem('movesCat') || 1); } catch (_) {}
    const el = document.createElement('div'); el.className = 'mv-sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Dance moves');
    el.innerHTML = `<div class="mv-card"><div class="mv-head"><h3>${esc(o.title || 'Dance moves')}</h3><span class="muted">Tap a move to add it to the note</span>
      <button type="button" class="btn small primary" data-mv="done">Done</button></div>
      <div class="mv-cats" role="group" aria-label="Style">${CATS.map((c, i) => `<button type="button" data-cat="${i}" aria-pressed="${i === cat}">${esc(c.name)}</button>`).join('')}</div>
      <div class="mv-list" data-noi18n></div><div class="mv-last" data-noi18n></div></div>`;
    document.body.appendChild(el); open_ = el;
    const list = el.querySelector('.mv-list'), last = el.querySelector('.mv-last');
    const fill = () => { list.innerHTML = CATS[cat].moves.map(m => `<button type="button" data-m="${esc(m)}">${esc(say(m))}</button>`).join(''); };
    fill();
    el.addEventListener('pointerdown', e => { if (e.target.closest('button')) e.preventDefault(); });   // keep the note's cursor and keyboard where they are
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.mv === 'done') { close(); return; }
      if (b.dataset.cat != null) { cat = +b.dataset.cat; try { localStorage.setItem('movesCat', String(cat)); } catch (_) {} el.querySelectorAll('[data-cat]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); fill(); return; }
      if (b.dataset.m != null) { const text = say(b.dataset.m), t = T(); if (!t) { close(); return; } insert(t, text); b.classList.add('mv-hit'); setTimeout(() => b.classList.remove('mv-hit'), 250);
        last.textContent = '“' + t.value.slice(-90) + '”'; if (o.onAdd) o.onAdd(text); }
    });
    document.addEventListener('keydown', onKey);
    return { close, el };
  }
  // remember where the cursor was, so moves land there even after the note box loses focus
  function track(t) { const k = () => { t.__mvPos = t.selectionStart; t.__mvVal = t.value; }; ['keyup', 'click', 'input', 'select', 'blur'].forEach(ev => t.addEventListener(ev, k)); }
  function button(target, label) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small mv-btn'; b.dataset.icon = 'footprints'; b.textContent = label || 'Dance moves';
    b.addEventListener('pointerdown', e => e.preventDefault());
    b.addEventListener('click', () => open(target));
    if (typeof target !== 'function') track(target);
    return b;
  }
  root.SMoves = { CATS, ES, open, close, insert, button, track, get isOpen() { return !!open_; } };
})(typeof window !== 'undefined' ? window : globalThis);
