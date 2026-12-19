/* "Choreograph for me": the app writes 8-count notes (and, if you like, formations) that fit the music. Shared by the
   desktop app (app/choreo.js) and the phone app (mobile/www/choreo.js; npm run sync-core).

   It uses ordinary dance-composition practice rather than random steps:
   - Music visualisation: the dance's structure follows the song's. Phrases line up with 8-counts, and a section that
     comes back (every Chorus) brings back the same steps, so the audience recognises it.
     (Dance Spirit, "How to structure a dance"; Mark Morris's L'Allegro is the usual example.)
   - Motif and development: a short phrase (the motif) is shown, repeated on the other side (mirroring), then varied
     with the standard choreographic devices: retrograde (backwards), augmentation (half time), level change and
     embellishment (adding a turn or jump), and canon (rows starting one after another).
     (Ohio State Dance, "Catalogue of compositional devices"; Smith-Autard, "Dance Composition".)
   - Contrast and energy: each section gets its own character. Verses build groundwork, a pre-chorus quickens
     (diminution), choruses carry the biggest moves, a bridge contrasts (slower, lower, canon), and the ending winds
     down into a held final pose. Louder 8-counts (from the song's waveform) get bigger moves.
   - Formations change at section starts, with dancers travelling on the last counts before; choruses face the
     audience (V, diamond), bridges open out (circle, arc), and a repeated section returns to its shape.
   Every move it writes is one the 3D view can act out (app/motion.js), with its counts, e.g. "Step touch 1-2, Hit 8".

   SChoreo.plan(input, opts)   -> {notes:{phrase:text}, rows:[…], sections:[…], formations:[…]}
     input: {sections:[{name,start}], total, per, bpm, style, notes, energy:[per phrase 0..1, index 1..total] | null,
             dancers: count, hasForms(fromPhrase, toPhrase) -> bool}
     opts:  {from, to (phrases, inclusive; default whole song), level 1-3, keep (keep notes already written),
             forms (plan formations), seed}
     rows:  [{p, section, role, text, why, kept}]   formations: [{name, at (beat), travel, kind, stagger}]
   SChoreo.styleOf(text)         a typed style matched to one it knows ("hip hop" -> 'Hip-hop')
   SChoreo.STYLES                the styles it knows (the Style list of a number); others use a general mix
   SChoreo.roleOf(name)          'intro' | 'verse' | 'pre' | 'chorus' | 'bridge' | 'break' | 'outro' | 'other' */
(function (root) {
  'use strict';
  // [name, counts, energy 1 calm .. 3 big, level 1 beginner .. 3 advanced, kind]
  const M = (n, c, e, l, k) => ({ n, c, e, l, k });
  const COMMON = [M('Walk', 1, 1, 1, 'travel'), M('Step touch', 2, 1, 1, 'step'), M('Ball change', 1, 2, 1, 'step'), M('Kick ball change', 1, 2, 1, 'step'),
    M('Clap', 1, 2, 1, 'hit'), M('Hit', 1, 3, 1, 'hit'), M('Lunge', 1, 2, 1, 'hold'), M('Arms up', 1, 1, 1, 'arms'), M('Reach', 1, 1, 1, 'arms'),
    M('Jump', 1, 3, 1, 'jump'), M('Slide', 2, 2, 1, 'travel'), M('Full turn', 2, 2, 1, 'turn'), M('Body roll', 2, 1, 1, 'groove')];
  const POOLS = {
    'Jazz': [M('Jazz walk', 1, 1, 1, 'travel'), M('Jazz square', 2, 1, 1, 'step'), M('Chassé', 1, 2, 1, 'travel'), M('Pas de bourrée', 1, 2, 1, 'step'),
      M('Kick ball change', 1, 2, 1, 'step'), M('Ball change', 1, 2, 1, 'step'), M('Pirouette', 2, 2, 2, 'turn'), M('Double pirouette', 2, 3, 3, 'turn'),
      M('Chaîné turns', 2, 2, 2, 'turn'), M('Barrel turn', 2, 3, 3, 'turn'), M('Fan kick', 1, 3, 2, 'kick'), M('Kick', 1, 3, 1, 'kick'), M('Battement', 1, 3, 2, 'kick'),
      M('Hitch kick', 1, 3, 2, 'jump'), M('Toe touch', 1, 3, 2, 'jump'), M('Switch leap', 1, 3, 3, 'jump'), M('Stag leap', 1, 3, 3, 'jump'), M('Jazz hands', 1, 2, 1, 'arms'),
      M('Hip roll', 2, 1, 1, 'groove'), M('Body roll', 2, 1, 1, 'groove'), M('Isolations', 2, 1, 1, 'groove'), M('Shoulder roll', 1, 1, 1, 'groove'),
      M('Contraction', 1, 1, 2, 'hold'), M('Layout', 1, 2, 3, 'hold'), M('Lunge', 1, 2, 1, 'hold'), M('Hit', 1, 3, 1, 'hit'), M('Snap', 1, 1, 1, 'hit')],
    'Hip-hop': [M('Bounce', 1, 1, 1, 'groove'), M('Rock', 2, 1, 1, 'groove'), M('Groove', 2, 1, 1, 'groove'), M('Two-step', 2, 2, 1, 'step'), M('Running man', 2, 3, 2, 'step'),
      M('Body wave', 2, 2, 1, 'groove'), M('Arm wave', 2, 2, 2, 'arms'), M('Pop', 1, 2, 2, 'hit'), M('Lock', 1, 3, 2, 'hit'), M('Dougie', 2, 2, 1, 'groove'),
      M('Footwork', 1, 3, 2, 'step'), M('Toprock', 2, 2, 2, 'step'), M('Hit', 1, 3, 1, 'hit'), M('Punch', 1, 3, 1, 'hit'), M('Stomp', 1, 3, 1, 'hit'),
      M('Knee drop', 1, 2, 2, 'floor'), M('Spin', 2, 3, 2, 'turn'), M('Jump', 1, 3, 1, 'jump'), M('Shoulder roll', 1, 1, 1, 'groove'), M('Snap', 1, 1, 1, 'hit'), M('Clap', 1, 2, 1, 'hit')],
    'Ballet': [M('Plié', 2, 1, 1, 'hold'), M('Relevé', 2, 1, 1, 'hold'), M('Tendu', 1, 1, 1, 'step'), M('Dégagé', 1, 1, 1, 'step'), M('Rond de jambe', 2, 1, 1, 'step'),
      M('Passé', 2, 1, 1, 'hold'), M('Développé', 2, 1, 2, 'hold'), M('Arabesque', 2, 1, 2, 'hold'), M('Attitude', 2, 1, 2, 'hold'), M('Glissade', 2, 2, 1, 'travel'),
      M('Pas de bourrée', 1, 2, 1, 'step'), M('Balancé', 2, 1, 1, 'step'), M('Port de bras', 2, 1, 1, 'arms'), M('Pirouette', 2, 2, 2, 'turn'), M('Double pirouette', 2, 3, 3, 'turn'),
      M('Soutenu', 2, 2, 1, 'turn'), M('Piqué turn', 2, 2, 2, 'turn'), M('Chaîné turns', 2, 2, 2, 'turn'), M('Fouetté', 2, 3, 3, 'turn'), M('Sauté', 1, 2, 1, 'jump'),
      M('Changement', 1, 2, 1, 'jump'), M('Sissonne', 1, 3, 2, 'jump'), M('Assemblé', 1, 3, 2, 'jump'), M('Grand jeté', 1, 3, 3, 'jump')],
    'Contemporary': [M('Walk', 1, 1, 1, 'travel'), M('Run', 1, 2, 1, 'travel'), M('Contraction', 1, 1, 1, 'hold'), M('Body roll', 2, 1, 1, 'groove'), M('Port de bras', 2, 1, 1, 'arms'),
      M('Reach', 1, 1, 1, 'arms'), M('Développé', 2, 1, 2, 'hold'), M('Arabesque', 2, 1, 2, 'hold'), M('Fall', 1, 2, 2, 'floor'), M('Floor roll', 2, 1, 2, 'floor'),
      M('Knee slide', 1, 2, 2, 'floor'), M('Get up', 1, 1, 1, 'floor'), M('Attitude turn', 2, 2, 2, 'turn'), M('Pencil turn', 2, 2, 2, 'turn'), M('Barrel turn', 2, 3, 3, 'turn'),
      M('Chaîné turns', 2, 2, 2, 'turn'), M('Grand jeté', 1, 3, 3, 'jump'), M('Layout', 1, 2, 3, 'hold'), M('Lunge', 1, 2, 1, 'hold'), M('Spin', 2, 2, 1, 'turn'), M('Sauté', 1, 2, 1, 'jump')],
    'Tap': [M('Shuffle', 1, 1, 1, 'step'), M('Flap', 1, 2, 1, 'travel'), M('Ball change', 1, 2, 1, 'step'), M('Stamp', 1, 2, 1, 'hit'), M('Stomp', 1, 3, 1, 'hit'),
      M('Heel drop', 1, 1, 1, 'step'), M('Toe tap', 1, 1, 1, 'step'), M('Riff', 1, 2, 2, 'step'), M('Paddle and roll', 1, 2, 2, 'travel'), M('Cramp roll', 1, 2, 2, 'step'),
      M('Time step', 2, 2, 1, 'step'), M('Buffalo', 1, 3, 2, 'jump'), M('Maxie Ford', 1, 3, 3, 'jump'), M('Pullback', 1, 3, 3, 'jump'), M('Jazz hands', 1, 2, 1, 'arms'),
      M('Pivot turn', 2, 2, 1, 'turn'), M('Hit', 1, 3, 1, 'hit'), M('Clap', 1, 2, 1, 'hit')],
    'Musical theatre': [M('Step touch', 2, 1, 1, 'step'), M('Box step', 2, 1, 1, 'step'), M('Grapevine', 2, 2, 1, 'travel'), M('Jazz square', 2, 1, 1, 'step'), M('Kick ball change', 1, 2, 1, 'step'),
      M('Pivot turn', 2, 2, 1, 'turn'), M('Pirouette', 2, 2, 2, 'turn'), M('Kick', 1, 3, 1, 'kick'), M('Fan kick', 1, 3, 2, 'kick'), M('Jazz hands', 1, 2, 1, 'arms'),
      M('Wave', 2, 1, 1, 'arms'), M('Frame face', 1, 2, 1, 'hit'), M('Swing arms', 2, 1, 1, 'arms'), M('Hands on hips', 1, 1, 1, 'hold'), M('Jazz walk', 1, 1, 1, 'travel'),
      M('Chassé', 1, 2, 1, 'travel'), M('Toe touch', 1, 3, 2, 'jump'), M('Hit', 1, 3, 1, 'hit'), M('Clap', 1, 2, 1, 'hit')],
    'Ballroom': [M('Box step', 2, 1, 1, 'step'), M('Chassé', 1, 2, 1, 'travel'), M('Walk', 1, 1, 1, 'travel'), M('Rock', 2, 1, 1, 'groove'), M('Balancé', 2, 1, 1, 'step'),
      M('Pivot turn', 2, 2, 1, 'turn'), M('Inside turn', 2, 2, 2, 'turn'), M('Outside turn', 2, 2, 2, 'turn'), M('Spin', 2, 3, 2, 'turn'), M('Lunge', 1, 2, 1, 'hold'),
      M('Arms in second', 1, 1, 1, 'arms'), M('Slide', 2, 2, 1, 'travel'), M('Hit', 1, 3, 1, 'hit')]
  };
  POOLS['Lyrical'] = POOLS['Contemporary'];
  const STYLES = Object.keys(POOLS);
  // the style as typed ("hip hop", "contemporary jazz") matched to a list, else a general mix
  const squash = x => String(x || '').toLowerCase().replace(/[^a-z]/g, '');
  const styleOf = style => STYLES.find(k => squash(k) === squash(style)) || STYLES.find(k => squash(style).includes(squash(k))) || style;
  const poolFor = style => POOLS[styleOf(style)] || COMMON.concat(POOLS['Jazz'].filter(m => !COMMON.some(c => c.n === m.n)));
  // where to go low, by style (level change)
  const LOW = { 'Ballet': ['Plié'], 'Tap': ['Heel drop'], 'Hip-hop': ['Knee drop', 'Body wave'], 'Ballroom': ['Lunge'], 'Musical theatre': ['Lunge'] };
  const lowFor = style => LOW[style] || ['Contraction', 'Body roll', 'Lunge'];

  function roleOf(name) {
    const s = String(name || '').toLowerCase();
    if (/pre.?chorus|build|lift|climb|rise/.test(s)) return 'pre';
    if (/chorus|hook|refrain|drop/.test(s)) return 'chorus';
    if (/intro|opening|start/.test(s)) return 'intro';
    if (/bridge|middle/.test(s)) return 'bridge';
    if (/break|instrumental|solo|interlude|dance break/.test(s)) return 'break';
    if (/outro|ending|\bend\b|coda|finale|final pose|tag/.test(s)) return 'outro';
    if (/verse|story/.test(s)) return 'verse';
    return 'other';
  }
  const isFinal = name => /final|last|big/i.test(name || '');
  const keyOf = name => String(name || '').toLowerCase().replace(/\b(final|last|big|again|reprise|repeat)\b/g, '').replace(/[\d#.()]+/g, '').replace(/\s+/g, ' ').trim() || 'x';
  const BASE_E = { intro: 1.3, verse: 2, pre: 2.3, chorus: 2.8, bridge: 1.4, break: 1.7, outro: 1.4 };
  const WHY = {
    intro: 'Opening: start still and build, so the first big move lands with the music.',
    verse: 'Verse: a phrase, the same phrase on the other side, then a variation. Repetition with change keeps it learnable.',
    pre: 'Build: the steps get quicker toward the chorus (diminution), so the energy rises with the music.',
    chorus: 'Chorus: the signature combination. It comes back every chorus, the way the music does, so the audience recognises it.',
    final: 'Last chorus: the same steps, bigger. Jumps and turns are added (embellishment).',
    bridge: 'Bridge: contrast. Slower moves, a lower level, and rows starting one after another (canon).',
    break: 'Break: a change of texture. Grooves, hits and holds that let the music breathe.',
    outro: 'Ending: wind down and finish in a held pose on the last count.',
    other: 'A phrase sized to how loud the music is here, repeated on the other side, then varied.'
  };
  const SHAPES = { intro: ['clump', 'block'], verse: ['windows', 'lines2', 'block'], pre: ['diagonal', 'arc'], chorus: ['v', 'diamond', 'inv'],
    bridge: ['circle', 'arc'], break: ['clump', 'circle', 'windows'], outro: ['arc', 'clump'], other: ['windows', 'lines2', 'diagonal', 'arc'] };
  const SHAPE_NAME = { clump: 'clump', block: 'block', windows: 'staggered rows', lines2: 'two lines', diagonal: 'diagonal', arc: 'arc', v: 'V', diamond: 'diamond',
    inv: 'inverted V', circle: 'circle', line: 'line' };

  // small seeded random numbers, so "Try another" gives a new dance and the same seed gives the same one
  function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const hash = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  function pickW(r, list, w) { const ws = list.map(w), tot = ws.reduce((a, b) => a + b, 0); if (!(tot > 0)) return list[Math.floor(r() * list.length)]; let x = r() * tot; for (let i = 0; i < list.length; i++) { x -= ws[i]; if (x <= 0) return list[i]; } return list[list.length - 1]; }
  const pick = (r, list) => list[Math.floor(r() * list.length)];

  // one phrase of moves filling `per` counts; the last count is an accent (the "button") unless o.noButton
  // the rhythm of a phrase first (mostly 2-count steps, more single counts when the music is big or the level is
  // higher), then a move for each slot, so an 8-count has about 4 or 5 moves
  function rhythm(r, n, E, level) {
    let ones = n % 2; const extra = Math.round(Math.max(0, (E - 1.8) + (level - 1) * 0.5) * r() * 1.6);
    ones = Math.min(n, ones + 2 * extra); const slots = Array(ones).fill(1).concat(Array((n - ones) / 2).fill(2));
    for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }
    return slots;
  }
  // one phrase of moves filling `per` counts; the last count is an accent (the "button") unless o.noButton
  function build(r, pool, per, E, o) {
    o = o || {}; const out = []; let t = 0, turns = 0, jumps = 0;
    const end = o.noButton ? per : per - 1, maxTurns = o.level >= 2 ? 2 : 1, maxJumps = E >= 2.4 ? 2 : 1;
    let slots = rhythm(r, end, o.slow ? Math.min(E, 1.5) : E, o.level);
    if (o.quicken) slots.sort((a, b) => b - a);                                          // pre-chorus: 2-count moves first, quicker toward the end
    for (const len of slots) {
      const last = out[out.length - 1];
      let cands = pool.filter(m => m.c === len && m.l <= o.level && (!last || m.n !== last.n) && !(m.k === 'turn' && turns >= maxTurns) && !(m.k === 'jump' && jumps >= maxJumps)
        && !(m.k === 'floor' && E >= 2.6) && !out.some(x => x.n === m.n && r() < 0.7));
      if (!cands.length) cands = pool.filter(m => m.c === len && m.l <= o.level && (!last || m.n !== last.n));
      if (!cands.length) cands = [len === 2 ? M('Step touch', 2, 1, 1, 'step') : M('Walk', 1, 1, 1, 'travel')];
      const m = pickW(r, cands, x => {
        let w = 1 / Math.pow(1 + Math.abs(x.e - E) * 1.5, 2);
        if (last && last.k === x.k && x.k !== 'step') w *= 0.35;                         // vary the kind of move
        if (x.k === 'hit') w *= 0.35;                                                     // accents mostly at the end of a phrase
        if (o.slow) w *= ['turn', 'jump', 'kick', 'hit'].includes(x.k) ? 0.3 : ['arms', 'hold', 'groove', 'floor'].includes(x.k) ? 1.8 : 1;   // bridge: sustained, lower
        return w; });
      out.push({ n: m.n, s: t, l: len, k: m.k }); t += len;
      if (m.k === 'turn') turns++; if (m.k === 'jump') jumps++;
    }
    if (!o.noButton) { const b = button(r, pool, E, o, out[out.length - 1]); b.s = per - 1; out.push(b); }
    return out;
  }
  function button(r, pool, E, o, last) {
    const ones = pool.filter(m => m.c === 1 && m.l <= o.level && (!last || m.n !== last.n));
    let c = ones.filter(m => (E >= 2.4 ? ['hit', 'jump'] : E >= 1.7 ? ['hit', 'hold'] : ['hold', 'arms']).includes(m.k));
    if (!c.length) c = ones.filter(m => ['hit', 'hold', 'jump'].includes(m.k));
    const m = c.length ? pick(r, c) : M(E >= 1.7 ? 'Hit' : 'Hold', 1, 2, 1, 'hit');
    return { n: m.n, s: 0, l: 1, k: m.k };
  }
  const restart = mv => { let t = 0; return mv.map(m => { const o = { ...m, s: t }; t += m.l; return o; }); };
  const counts = (s, l) => l === 1 ? String(s + 1) : `${s + 1}-${s + l}`;
  const say = n => (root.SMoves && root.SI18N && root.SI18N.lang === 'es' && root.SMoves.ES[n]) || n;
  const text = mv => mv.map(m => `${say(m.n)} ${counts(m.s, m.l)}`).join(', ');
  const ES = { 'Repeat on the left:': 'Repite a la izquierda:', 'Same steps backwards:': 'Los mismos pasos al revés:', 'Half time:': 'A medio tiempo:', 'Go low:': 'Abajo:',
    'Add a turn:': 'Añade un giro:', 'Bigger:': 'Más grande:', 'In canon by rows:': 'En canon por filas:', 'Opening pose, head down:': 'Pose inicial, cabeza abajo:',
    'Final pose:': 'Pose final:', 'travel to the': 'desplázate a', 'Build:': 'Crece:' };
  const tr = s => (root.SI18N && root.SI18N.lang === 'es' && ES[s]) || s;

  // the choreographic devices, applied to a motif
  function retrograde(mv) { const body = mv.slice(0, -1).reverse(), b = mv[mv.length - 1]; return restart(body.concat([b])); }
  function augment(mv, per) { const out = []; let t = 0; for (const m of mv.slice(0, -1)) { if (t + m.l * 2 > per - 1) break; out.push({ ...m, s: t, l: m.l * 2 }); t += m.l * 2; }
    if (!out.length) return mv; if (t < per - 1) out.push({ n: 'Hold', s: t, l: per - 1 - t, k: 'hold' }); return out.concat([{ ...mv[mv.length - 1], s: per - 1, l: 1 }]); }
  function swap(mv, r, pred, sub) { const idx = mv.map((m, i) => i).filter(i => i < mv.length - 1 && pred(mv[i])); if (!idx.length) return null;
    const i = pick(r, idx), out = mv.slice(); let x = null;
    for (let tries = 0; tries < 6; tries++) { x = sub(out[i]); if (![out[i - 1], out[i + 1], out[i]].some(m => m && m.n === x.n)) break; }   // not the same move twice in a row
    out[i] = { ...out[i], ...x }; return out; }
  function levelChange(mv, r, style, pool) { const lows = lowFor(style).filter(n => pool.some(m => m.n === n) || ['Contraction', 'Body roll', 'Lunge', 'Plié', 'Heel drop'].includes(n));
    return swap(mv, r, m => m.k !== 'hold' && m.k !== 'floor', () => ({ n: pick(r, lows), k: 'hold' })); }
  function embellish(mv, r, pool, level) {
    const turns = pool.filter(m => m.k === 'turn' && m.c === 2 && m.l <= Math.max(2, level)), jumps = pool.filter(m => m.k === 'jump' && m.l <= Math.max(2, level));
    return swap(mv, r, m => m.l === 2 && m.k !== 'turn' && turns.length, () => ({ n: pick(r, turns).n, k: 'turn' }))
      || swap(mv, r, m => m.l === 1 && m.k !== 'jump' && jumps.length, () => ({ n: pick(r, jumps).n, k: 'jump' })); }
  function develop(mv, r, role, style, pool, o) {
    const opts = role === 'bridge' || role === 'break' ? ['augment', 'level'] : role === 'chorus' ? ['embellish', 'retrograde', 'level'] : ['retrograde', 'level', 'embellish', 'augment'];
    for (let tries = 0; tries < 4; tries++) {
      const d = pick(r, opts);
      if (d === 'retrograde' && mv.length > 2) return { mv: retrograde(mv), pre: 'Same steps backwards:', why: 'Backwards (retrograde)' };
      if (d === 'augment') return { mv: augment(mv, o.per), pre: 'Half time:', why: 'Half time (augmentation)' };
      if (d === 'level') { const x = levelChange(mv, r, style, pool); if (x) return { mv: x, pre: 'Go low:', why: 'Level change' }; }
      if (d === 'embellish') { const x = embellish(mv, r, pool, o.level); if (x) return { mv: x, pre: 'Add a turn:', why: 'Add a turn or jump (embellishment)' }; }
    }
    return { mv: retrograde(mv), pre: 'Same steps backwards:', why: 'Backwards (retrograde)' };
  }

  function plan(input, opts) {
    opts = opts || {};
    const per = input.per || 8, total = Math.max(1, input.total | 0), style = styleOf(input.style || 'Other'), pool = poolFor(style), level = Math.max(1, Math.min(3, opts.level || 1));
    const seed = (opts.seed >>> 0) || 1, from = Math.max(1, opts.from || 1), to = Math.min(total, opts.to || total), have = input.notes || {}, energy = input.energy;
    const secs = (input.sections && input.sections.length ? input.sections : [{ name: 'Dance', start: 1 }]).map(s => ({ ...s })).sort((a, b) => a.start - b.start);
    secs.forEach((s, i) => { s.end = i < secs.length - 1 ? secs[i + 1].start - 1 : total; s.role = roleOf(s.name); s.key = keyOf(s.name); s.i = i; });
    // unnamed parts: the loudest repeated ones act as choruses, the rest as verses
    secs.forEach(s => { if (s.role !== 'other' || !energy) return; let e = 0, n = 0; for (let p = s.start; p <= s.end; p++) if (energy[p] != null) { e += energy[p]; n++; } s.role = n && e / n > 0.62 ? 'chorus' : 'verse'; });
    const lastOf = {}; secs.forEach(s => { if (s.role === 'chorus') lastOf.chorus = s.i; });
    secs.forEach(s => { s.final = s.role === 'chorus' && (isFinal(s.name) || (s.i === lastOf.chorus && secs.filter(x => x.role === 'chorus').length > 1)); });
    const firstOfKey = {}; secs.forEach(s => { if (firstOfKey[s.key] == null) firstOfKey[s.key] = s.i; });

    const notes = {}, rows = [], motifs = {};
    const E = (s, p) => { const b = BASE_E[s.role] || 2; return energy && energy[p] != null ? Math.max(1, Math.min(3, b * 0.6 + (1 + 2 * energy[p]) * 0.4)) : b; };
    // the formation each section starts in (only where the dancers have none yet)
    const formations = [], shapeOfKey = {};
    const formAt = {};
    if (opts.forms && (input.dancers || 0) >= 2) {
      secs.forEach(s => {
        if (s.start > to || s.end < from || s.start < from) return;
        if (input.hasForms && input.hasForms(s.start, s.end)) return;
        const r = rng(seed ^ hash('form' + s.key));
        let kind = shapeOfKey[s.key] || pick(r, SHAPES[s.role] || SHAPES.other);
        if (s.final) kind = 'v';
        if (kind === 'diamond' && ![4, 8, 9].includes(input.dancers)) kind = 'v';   // the diamond shape only reads as a diamond for 4, 8 or 9 dancers
        const prev = formations[formations.length - 1];
        if (prev && prev.kind === kind && !shapeOfKey[s.key]) kind = (SHAPES[s.role] || SHAPES.other).find(k => k !== kind) || kind;
        shapeOfKey[s.key] = shapeOfKey[s.key] || kind;
        const at = (s.start - 1) * per, f = { name: `${s.name} ${SHAPE_NAME[kind] || kind}`, at, travel: at === 0 ? 0 : Math.min(per / 2, 4), kind };
        if (s.role === 'bridge') f.stagger = { order: 'front', len: 2 };
        formations.push(f); formAt[s.start] = f;
        // a long section changes shape halfway
        const n = s.end - s.start + 1;
        if (n >= 6 && s.start + Math.floor(n / 2) <= to) { const alt = (SHAPES[s.role] || SHAPES.other).find(k => k !== kind) || 'windows', mp = s.start + Math.floor(n / 2);
          const g = { name: `${s.name} ${SHAPE_NAME[alt] || alt}`, at: (mp - 1) * per, travel: Math.min(per / 2, 4), kind: alt }; formations.push(g); formAt[mp] = g; }
      });
    }

    secs.forEach(s => {
      if (s.end < from || s.start > to) return;
      const n = s.end - s.start + 1, r = rng(seed ^ hash(s.key)), first = secs[firstOfKey[s.key]];
      // the motif for this kind of section; a section that comes back reuses it
      if (!motifs[s.key]) {
        const e0 = E(s, s.start);
        motifs[s.key] = { A: build(r, pool, per, e0, { level, bpm: input.bpm, quicken: s.role === 'pre', slow: s.role === 'bridge' }) };
        motifs[s.key].B = develop(motifs[s.key].A, r, s.role, style, pool, { per, level });
      }
      const mot = motifs[s.key];
      for (let k = 0; k < n; k++) {
        const p = s.start + k; if (p < from || p > to) continue;
        const why0 = s.final ? WHY.final : WHY[s.role] || WHY.other;
        if (opts.keep && have[p] && String(have[p]).trim()) { rows.push({ p, section: s.name, role: s.role, text: have[p], why: why0, kept: true }); continue; }
        // a repeat of a section you've already written: copy your steps (same music, same steps)
        if (opts.keep && first !== s) { const q = first.start + k, mine = q <= first.end && have[q] && String(have[q]).trim();
          if (mine) { const t = (s.final ? tr('Bigger:') + ' ' : '') + have[q]; notes[p] = t; rows.push({ p, section: s.name, role: s.role, text: t, why: `Same as ${first.name} ${k + 1}`, device: 'copy' }); continue; } }
        let mv, pre = '', dev;
        const lastOfSong = p === total, lastOfSec = k === n - 1, nextForm = formAt[p + 1];
        if (p === 1 && per >= 4 && s.role !== 'chorus' && !lastOfSong) {
          const h = Math.floor(per / 2); mv = [{ n: 'Hold', s: 0, l: h }]; let t = h;
          const arm = style === 'Ballet' ? 'Port de bras' : 'Reach'; if (t + 2 <= per - 1) { mv.push({ n: arm, s: t, l: 2 }); t += 2; }
          while (t < per - 1) { mv.push({ n: 'Walk', s: t, l: 1 }); t++; } mv.push({ n: E(s, p) >= 1.8 ? 'Hit' : 'Arms up', s: per - 1, l: 1 });
          pre = 'Opening pose, head down:'; dev = 'Opening pose';
        } else if (lastOfSong) {
          const h = Math.floor(per / 2); mv = mot.A.filter(m => m.s + m.l <= h).map(m => ({ ...m }));
          let t = mv.length ? mv[mv.length - 1].s + mv[mv.length - 1].l : 0; if (t < h) { mv.push({ n: 'Walk', s: t, l: h - t }); t = h; }
          mv.push({ n: 'Hit', s: t, l: 1 }); if (t + 1 < per) mv.push({ n: 'Hold', s: t + 1, l: per - t - 1 });
          pre = 'Final pose:'; dev = 'Final pose';
        } else if (lastOfSec && n > 1 || nextForm) {
          // the last 8-count of a section: half the motif, then travel into the next formation and accent the last count
          const h = Math.floor(per / 2); mv = mot.A.filter(m => m.s + m.l <= h).map(m => ({ ...m }));
          let t = mv.length ? mv[mv.length - 1].s + mv[mv.length - 1].l : 0;
          const mover = E(s, p) >= 2.3 ? 'Run' : 'Walk';
          if (per - 1 - t >= 1) { mv.push({ n: mover, s: t, l: per - 1 - t }); t = per - 1; }
          mv.push({ n: E(s, p + 1 <= total ? p + 1 : p) >= 1.7 ? 'Hit' : 'Hold', s: per - 1, l: 1 });
          dev = nextForm ? `Travel into the ${SHAPE_NAME[nextForm.kind] || nextForm.kind}` : 'Transition';
          const tx = text(mv); notes[p] = (s.final ? tr('Bigger:') + ' ' : '') + tx + (nextForm ? ` (${tr('travel to the')} ${SHAPE_NAME[nextForm.kind] || nextForm.kind})` : '');
          rows.push({ p, section: s.name, role: s.role, text: notes[p], why: dev, device: 'transition' }); continue;
        } else {
          const c = k % 4;
          if (c === 0) { mv = mot.A; dev = s.role === 'pre' ? 'Build (diminution)' : 'Motif'; pre = s.role === 'pre' ? 'Build:' : ''; }
          else if (c === 1) { mv = mot.A; pre = 'Repeat on the left:'; dev = 'Other side (mirroring)'; }
          else if (c === 2) { mv = mot.B.mv; pre = mot.B.pre; dev = mot.B.why; }
          else { mv = mot.B.mv; pre = s.role === 'bridge' ? 'In canon by rows:' : 'Repeat on the left:'; dev = s.role === 'bridge' ? 'Canon by rows' : 'Other side (mirroring)'; }
        }
        let lead = pre ? tr(pre) + ' ' : '';
        if (s.final && dev !== 'Final pose') { const big = embellish(mv, rng(seed ^ hash('big' + p)), pool, Math.max(2, level)); if (big) mv = big; lead = tr('Bigger:') + ' ' + lead; }
        const t = lead + text(mv);
        notes[p] = t; rows.push({ p, section: s.name, role: s.role, text: t, why: dev });
      }
    });
    const sections = secs.filter(s => s.end >= from && s.start <= to).map(s => ({ name: s.name, role: s.role, start: s.start, end: s.end, why: s.final ? WHY.final : WHY[s.role] || WHY.other }));
    return { notes, rows, sections, formations };
  }

  root.SChoreo = { plan, roleOf, styleOf, STYLES, POOLS, COMMON, WHY };
})(typeof window !== 'undefined' ? window : globalThis);
