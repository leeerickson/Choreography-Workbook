/* Dancers acting out moves in the 3D view, shared by the desktop app (app/motion.js) and the phone app
   (mobile/www/motion.js; npm run sync-core). The moves come from the 8-count notes: "Step touch 1-2, Pirouette 3-4,
   Sauté 5" makes everyone do those moves on those counts. A move with no counts follows the one before it.
   Each move is a few hand-made poses (joint angles) timed in counts, so it follows the tempo and speed.

   SMotion.plan(text, per)              the moves found in one note: [{name, start, len}] (start 0-based, in counts)
   SMotion.at(notes, phrase, within, per)   the pose at that moment (within = counts into the 8-count, may be
                                        fractional), BASE when the number uses moves but none is on, or null when
                                        no note in the number names a move (the 3D view then draws its usual figure)
   SMotion.figure(pose)                 a drawing function for stagecore's render3D (o.figure)
   SMotion.NAMES                        every move name it can act out (English) */
(function (root) {
  'use strict';
  const D2R = Math.PI / 180;
  const BASE = { dx: 0, dy: 0, spin: 0, face: 0, fw: 0, lean: 0, tilt: 0, lh: [0, 4, 0], rh: [0, 4, 0], la: [0, 12, 12], ra: [0, 12, 12] };
  // arm and leg shapes: arms [forward, out to the side, elbow], legs [forward, out to the side, knee]
  const AR = { low: [0, 12, 12], first: [65, 22, 75], second: [0, 88, 12], fifth: [8, 165, -22], V: [10, 150, 12], jazz: [0, 95, 0], punch: [90, 0, 0],
    clap: [80, 10, 70], reach: [150, 10, 0], hips: [-15, 45, 115], front: [85, 8, 8], up: [10, 172, 0] };
  const both = a => ({ la: a, ra: a });
  const PASSE = { dy: 0.18, rh: [75, 48, 145], lh: [0, 2, 0], ...both(AR.first) };
  const PLIE = { dy: -0.32, lh: [8, 6, 32], rh: [8, 6, 32] };
  const KNEEL = { dy: -1.5, lh: [0, 6, 90], rh: [0, 6, 90], lean: 4, ...both(AR.low) };
  const SIT = { dy: -2.45, lh: [88, 8, 10], rh: [88, 8, 10], lean: -14, la: [-30, 25, 0], ra: [-30, 25, 0] };

  // move shapes
  const hold = (p, len) => ({ len: len || 1, keys: [[0, {}], [Math.min(0.4, (len || 1) * 0.35), p], [len || 1, p]] });
  const pulse = (p, len) => ({ len: len || 1, keys: [[0, {}], [(len || 1) * 0.5, p], [len || 1, {}]] });
  const jump = (air, len) => ({ len: len || 1, keys: [[0, {}], [0.3, { dy: -0.38, lh: [10, 4, 38], rh: [10, 4, 38], ...both([10, 15, 15]) }], [0.6, { dy: 1.25, lh: [0, 3, 0], rh: [0, 3, 0], ...both(AR.V), ...air }],
    [0.88, { dy: -0.28, lh: [8, 4, 30], rh: [8, 4, 30], ...both([10, 60, 15]) }], [1, {}]].map(([t, p]) => [t * (len || 1), p]) });
  const turn = (p, turns, len) => { len = len || 2; turns = turns || 1; return { len, keys: [[0, {}], [len * 0.28, { ...PLIE, la: AR.first, ra: [10, 85, 12] }], [len * 0.5, { ...p, spin: 0 }], [len * 0.93, { ...p, spin: -360 * turns }], [len, { spin: -360 * turns }]] }; };
  const walk = (len, o) => { o = o || {}; const lift = o.run ? 60 : 25, k = o.run ? 70 : 20, dy = o.dy || 0, arm = o.arms; const ks = [[0, { dy }]];
    for (let i = 0; i < (len || 1); i++) ks.push([i + 0.25, { dy: dy + (o.run ? 0.12 : 0.03), rh: [lift, 4, k], lh: [-12, 4, 6], la: arm || [30, 14, 30], ra: arm || [-20, 14, 20] }], [i + 0.5, { dy: dy - 0.06, lh: [4, 4, 14], rh: [4, 4, 14] }],
      [i + 0.75, { dy: dy + (o.run ? 0.12 : 0.03), lh: [lift, 4, k], rh: [-12, 4, 6], ra: arm || [30, 14, 30], la: arm || [-20, 14, 20] }], [i + 1, { dy }]);
    return { len: len || 1, keys: ks }; };
  const stepTouch = (w, arms) => ({ len: 2, keys: [[0, {}], [0.5, { dx: w, lh: [0, 20, 8], rh: [0, 4, 6], ...both(arms || [20, 35, 40]), tilt: 4 }], [1, { dy: -0.12, lh: [0, 4, 18], rh: [0, 4, 18] }],
    [1.5, { dx: -w, rh: [0, 20, 8], lh: [0, 4, 6], ...both(arms || [20, 35, 40]), tilt: -4 }], [2, {}]] });
  const ballChange = { len: 1, keys: [[0, {}], [0.3, { rh: [-18, 6, 35], dy: -0.04, lean: 4 }], [0.6, { dy: -0.12, lh: [4, 4, 18], rh: [4, 4, 18] }], [1, {}]] };
  const bodyRoll = t => ({ len: 2, keys: [[0, {}], [0.5, { lean: 16, tilt: t, dy: -0.2, lh: [6, 6, 25], rh: [6, 6, 25], ...both([30, 30, 60]) }], [1, { lean: -12, tilt: -t, dy: -0.05, lh: [0, 6, 10], rh: [0, 6, 10], ...both([10, 40, 30]) }],
    [1.5, { lean: 6, dy: -0.12, lh: [0, 6, 15], rh: [0, 6, 15] }], [2, {}]] });
  const kick = (h, o) => ({ len: 1, keys: [[0, {}], [0.25, { rh: [20, 4, 30], ...both(AR.side || AR.second) }], [0.5, { rh: [h, 4, 0], lean: -6, ...both(AR.second), ...(o || {}) }], [1, {}]] });
  const fanKick = { len: 1, keys: [[0, {}], [0.22, { rh: [45, -38, 0], ...both(AR.second) }], [0.55, { rh: [115, 15, 0], lean: -8, dy: 0.05, ...both(AR.second) }], [0.8, { rh: [55, 62, 0], ...both(AR.second) }], [1, {}]] };
  const keys = (len, list) => ({ len, keys: list });
  // turn to face a stage direction (absolute: 0 front, 180 back, 90 stage left, -90 stage right), stepping round
  const face = (deg, len) => { len = len || 1; return { len, keys: [[0, { face: deg }], [len * 0.25, { face: deg, fw: 0.45, dy: 0.04, rh: [22, 6, 30], ...both([15, 25, 25]) }],
    [len * 0.6, { face: deg, fw: 1, dy: -0.06, lh: [4, 5, 12], rh: [4, 5, 12] }], [len, { face: deg, fw: 1 }]] }; };
  const quarter = (sp, len) => { len = len || 1; return { len, keys: [[0, {}], [len * 0.3, { spin: sp * 0.35, dy: 0.04, rh: [22, 6, 30], ...both([15, 25, 25]) }],
    [len * 0.7, { spin: sp * 0.95, dy: -0.06, lh: [4, 5, 12], rh: [4, 5, 12] }], [len, { spin: sp }]] }; };
  const travel = deg => keys(2, walk(2).keys.map(([t, p]) => [t, { ...p, face: deg, fw: Math.min(1, t * 2) }]));
  const shuffle = { len: 1, keys: [[0, {}], [0.25, { rh: [30, 4, 40] }], [0.5, { rh: [-10, 4, 30] }], [0.75, { rh: [4, 4, 10], dy: -0.06 }], [1, {}]] };
  const stomp = pulse({ rh: [35, 4, 70], dy: -0.06, lean: 6, ...both([20, 30, 60]) });

  const MOVES = {
    'Walk': walk(1), 'Run': walk(1, { run: true }), 'Step touch': stepTouch(0.55), 'Ball change': ballChange,
    'Kick ball change': keys(1, [[0, {}], [0.3, { rh: [70, 4, 0], ...both(AR.second) }], [0.55, { rh: [-18, 6, 35], dy: -0.04 }], [0.8, { dy: -0.12, lh: [4, 4, 18], rh: [4, 4, 18] }], [1, {}]]),
    'Box step': walk(2), 'Grapevine': stepTouch(0.9), 'Chassé': keys(1, [[0, {}], [0.4, { dx: 0.6, dy: 0.35, lh: [0, 14, 10], rh: [0, 14, 10], ...both(AR.second) }], [0.8, { dx: 0.2, ...PLIE }], [1, {}]]),
    'Pivot turn': turn({ dy: 0, rh: [10, 6, 10], lh: [0, 4, 0], ...both([20, 40, 30]) }, 1, 2), 'Jazz square': walk(2, { dy: -0.12 }), 'Body roll': bodyRoll(0), 'Hip roll': bodyRoll(10),
    'Clap': pulse({ ...both(AR.clap) }), 'Snap': pulse({ ...both([20, 35, 100]), dy: -0.08 }), 'Hop': jump({ dy: 0.6, lh: [20, 4, 70], rh: [0, 3, 0], ...both(AR.second) }),
    'Jump': jump({}), 'Slide': stepTouch(1.1, AR.second), 'Lunge': hold({ dy: -0.6, rh: [48, 4, 75], lh: [-28, 4, 0], lean: 6, ...both(AR.second) }), 'Point': hold({ rh: [28, 6, 0], ...both(AR.second) }), 'Kick': kick(95),
    'Pirouette': turn(PASSE, 1), 'Double pirouette': turn(PASSE, 2), 'Chaîné turns': turn({ dy: 0.18, lh: [0, 2, 0], rh: [0, 2, 0], ...both(AR.first) }, 2), 'Piqué turn': turn(PASSE, 1),
    'Soutenu': turn({ dy: 0.18, lh: [0, -4, 0], rh: [0, -4, 0], ...both(AR.fifth) }, 1), 'Pencil turn': turn({ dy: 0.18, lh: [0, 0, 0], rh: [0, 0, 0], ...both(AR.up) }, 1),
    'Attitude turn': turn({ dy: 0.18, rh: [-55, 12, 70], lh: [0, 2, 0], la: AR.fifth, ra: AR.second, lean: 8 }, 1), 'Fouetté': turn({ ...PASSE, rh: [80, 60, 60] }, 1),
    'Barrel turn': turn({ lean: 28, dy: -0.1, lh: [10, 6, 20], rh: [10, 6, 20], ...both(AR.second) }, 1), 'Inside turn': turn(PASSE, 1), 'Outside turn': turn(PASSE, 1), 'Spin': turn({ dy: 0.1, ...both(AR.first) }, 1),
    'Sauté': jump({ ...both(AR.low) }), 'Changement': jump({ lh: [0, -4, 0], rh: [0, -4, 0], ...both(AR.low) }), 'Tuck jump': jump({ lh: [85, 8, 130], rh: [85, 8, 130], ...both(AR.front) }),
    'Straddle jump': jump({ lh: [60, 60, 0], rh: [60, 60, 0], ...both(AR.V) }), 'Toe touch': jump({ lh: [55, 70, 0], rh: [55, 70, 0], ...both(AR.second) }),
    'Grand jeté': jump({ rh: [85, 4, 0], lh: [-50, 4, 0], la: AR.front, ra: AR.second, lean: 6 }), 'Switch leap': jump({ rh: [85, 4, 0], lh: [-55, 4, 0], ...both(AR.V) }),
    'Stag leap': jump({ rh: [70, 4, 110], lh: [-45, 4, 0], la: AR.fifth, ra: AR.second }), 'Calypso': jump({ rh: [70, 10, 100], lh: [-50, 4, 0], lean: -18, ...both(AR.V) }),
    'Sissonne': jump({ dy: 0.8, lh: [-40, 4, 0], rh: [0, 3, 0], la: AR.front, ra: AR.second }), 'Assemblé': jump({ dy: 0.8, ...both(AR.second) }), 'Russian': jump({ lh: [80, 50, 0], rh: [80, 50, 0], ...both(AR.front) }),
    'Plié': pulse({ dy: -0.4, lh: [10, 22, 40], rh: [10, 22, 40], ...both(AR.second) }, 2), 'Relevé': pulse({ dy: 0.2, ...both(AR.fifth) }, 2), 'Tendu': pulse({ rh: [24, 6, 0], ...both(AR.second) }),
    'Dégagé': pulse({ rh: [38, 6, 0], ...both(AR.second) }), 'Rond de jambe': keys(2, [[0, {}], [0.5, { rh: [30, 0, 0], ...both(AR.second) }], [1, { rh: [0, 35, 0], ...both(AR.second) }], [1.5, { rh: [-28, 6, 0], ...both(AR.second) }], [2, {}]]),
    'Passé': hold(PASSE, 2), 'Développé': keys(2, [[0, {}], [0.7, { rh: [75, 30, 145], ...both(AR.first) }], [1.5, { rh: [92, 20, 0], la: AR.fifth, ra: AR.second }], [2, { rh: [92, 20, 0], la: AR.fifth, ra: AR.second }]]),
    'Arabesque': hold({ rh: [-75, 4, 0], lean: 24, la: AR.front, ra: [20, 80, 0], dy: 0.05 }, 2), 'Attitude': hold({ rh: [-60, 12, 70], lean: 10, la: AR.fifth, ra: AR.second }, 2), 'Glissade': stepTouch(0.7, AR.second),
    'Pas de bourrée': keys(1, [[0, {}], [0.33, { rh: [-15, 6, 35], dy: 0.1 }], [0.66, { dx: 0.3, lh: [0, 14, 10], dy: 0.1 }], [1, { ...PLIE, dy: -0.15 }]]), 'Balancé': stepTouch(0.5, AR.second),
    'Port de bras': keys(2, [[0, {}], [0.5, both(AR.first)], [1, both(AR.fifth)], [1.5, both(AR.second)], [2, {}]]), 'Révérence': keys(2, [[0, {}], [0.8, { lean: 32, dy: -0.25, lh: [8, 6, 30], rh: [-20, 6, 10], ...both(AR.second) }], [1.4, { lean: 32, dy: -0.25, lh: [8, 6, 30], rh: [-20, 6, 10], ...both(AR.second) }], [2, {}]]),
    'Jazz walk': walk(1, { dy: -0.2 }), 'Jazz run': walk(1, { run: true, dy: -0.15 }), 'Jazz hands': hold({ ...both(AR.jazz), dy: -0.1, lh: [4, 10, 18], rh: [4, 10, 18] }), 'Fan kick': fanKick,
    'Hitch kick': jump({ rh: [95, 4, 0], lh: [60, 4, 90], ...both(AR.V) }), 'Battement': kick(125), 'Layout': hold({ lean: -32, rh: [80, 4, 0], lh: [0, 2, 12], ...both(AR.V) }),
    'Fall': hold({ lean: 38, dy: -0.7, rh: [60, 4, 90], lh: [-30, 4, 10], ...both(AR.front) }), 'Contraction': hold({ lean: 26, dy: -0.3, lh: [10, 8, 30], rh: [10, 8, 30], ...both(AR.front) }),
    'Isolations': keys(2, [[0, {}], [0.5, { tilt: 9 }], [1, { tilt: -9 }], [1.5, { lean: 8 }], [2, {}]]), 'Shoulder roll': keys(1, [[0, {}], [0.5, { tilt: 6, lean: 6, ...both([20, 30, 40]) }], [1, {}]]),
    'Stag': hold({ rh: [70, 4, 110], dy: 0.15, la: AR.fifth, ra: AR.second }), 'Fan': fanKick,
    'Bounce': pulse({ dy: -0.18, lh: [6, 8, 24], rh: [6, 8, 24], lean: 9, ...both([35, 25, 85]) }), 'Rock': keys(2, [[0, {}], [0.5, { lean: -12, dy: -0.08, ...both([30, 25, 90]) }], [1, { lean: 12, dy: -0.15 }], [1.5, { lean: -12, dy: -0.08 }], [2, {}]]),
    'Groove': keys(2, [[0, {}], [0.5, { dx: 0.3, dy: -0.16, tilt: 6, lh: [6, 8, 22], rh: [6, 8, 22], ...both([35, 25, 85]) }], [1, {}], [1.5, { dx: -0.3, dy: -0.16, tilt: -6, lh: [6, 8, 22], rh: [6, 8, 22], ...both([35, 25, 85]) }], [2, {}]]),
    'Two-step': stepTouch(0.45, [35, 25, 85]), 'Running man': keys(2, [[0, {}], [0.5, { dy: 0.06, rh: [62, 4, 95], lh: [-22, 4, 12], la: [45, 15, 70], ra: [-25, 15, 30] }], [1, { dy: -0.1, lh: [4, 4, 18], rh: [4, 4, 18] }],
      [1.5, { dy: 0.06, lh: [62, 4, 95], rh: [-22, 4, 12], ra: [45, 15, 70], la: [-25, 15, 30] }], [2, {}]]),
    'Body wave': bodyRoll(0), 'Arm wave': keys(2, [[0, {}], [0.5, { la: [0, 100, -20], ra: [0, 80, 20] }], [1, { la: [0, 80, 20], ra: [0, 100, -20] }], [1.5, { la: [0, 100, -20], ra: [0, 80, 20] }], [2, {}]]),
    'Pop': pulse({ lean: -6, dy: -0.06, ...both([30, 40, 90]) }), 'Lock': keys(1, [[0, {}], [0.3, { ...both(AR.punch), dy: -0.12 }], [0.6, { ...both([0, 90, 90]) }], [1, {}]]), 'Dougie': keys(2, [[0, {}], [0.5, { tilt: 10, dx: 0.25, dy: -0.12, ...both([20, 30, 70]) }], [1, {}], [1.5, { tilt: -10, dx: -0.25, dy: -0.12, ...both([20, 30, 70]) }], [2, {}]]),
    'Footwork': walk(1, { run: true, dy: -0.2 }), 'Toprock': stepTouch(0.5, [40, 20, 90]), 'Hit': hold({ dy: -0.16, lh: [0, 20, 22], rh: [0, 20, 22], la: [0, 92, 0], ra: [0, 168, -5], tilt: -6 }, 1),
    'Shuffle': shuffle, 'Flap': shuffle, 'Stamp': stomp, 'Stomp': stomp, 'Heel drop': pulse({ dy: 0.12 }), 'Toe tap': pulse({ rh: [-14, 6, 40] }), 'Riff': shuffle, 'Paddle and roll': walk(1, { dy: -0.1 }),
    'Cramp roll': keys(1, [[0, {}], [0.25, { dy: 0.15 }], [0.5, { dy: 0.05 }], [0.75, { dy: 0.15 }], [1, {}]]), 'Time step': walk(2, { dy: -0.08 }), 'Buffalo': keys(1, [[0, {}], [0.4, { dy: 0.4, rh: [40, 4, 60], ...both(AR.second) }], [1, {}]]),
    'Maxie Ford': keys(1, [[0, {}], [0.3, shuffle.keys[1][1]], [0.6, { dy: 0.35, lh: [30, 4, 50] }], [1, {}]]), 'Pullback': jump({ dy: 0.5, lh: [-10, 4, 30], rh: [-10, 4, 30], ...both(AR.second) }),
    'Knee drop': hold(KNEEL), 'Knee slide': hold({ ...KNEEL, lean: -20, ...both(AR.V) }), 'Floor roll': hold({ ...KNEEL, lean: 40 }), 'Shoulder roll to floor': hold({ ...KNEEL, lean: 40 }), 'Sit': hold(SIT),
    'Lie down': hold({ ...SIT, lean: -60 }), 'Fan kick on the floor': keys(1, [[0, SIT], [0.5, { ...SIT, rh: [130, 30, 0] }], [1, SIT]]), 'Sweep': hold({ ...KNEEL, rh: [0, 60, 0], dy: -1.2 }), 'Get up': hold({}), 'Recover': hold({}),
    'Arms up': hold(both(AR.up)), 'Arms down': hold(both(AR.low)), 'Arms in first': hold(both(AR.first)), 'Arms in second': hold(both(AR.second)), 'Arms in fifth': hold(both(AR.fifth)), 'Arms in a V': hold(both(AR.V)),
    'Hands on hips': hold(both(AR.hips)), 'Reach': hold({ ...both(AR.reach), dy: 0.15, lean: -4 }), 'Swing arms': keys(2, [[0, {}], [0.5, { la: [70, 10, 20], ra: [-40, 10, 10] }], [1, { la: [-40, 10, 10], ra: [70, 10, 20] }], [1.5, { la: [70, 10, 20], ra: [-40, 10, 10] }], [2, {}]]),
    'Punch': keys(1, [[0, {}], [0.3, { ra: AR.punch, la: [20, 20, 120], lean: 6 }], [1, {}]]), 'Wave': keys(2, [[0, {}], [0.4, { ra: [10, 150, 40] }], [0.8, { ra: [10, 150, -10] }], [1.2, { ra: [10, 150, 40] }], [1.6, { ra: [10, 150, -10] }], [2, {}]]),
    'Frame face': hold({ ...both([40, 60, 140]) }), 'Full turn': turn({ dy: 0.1, ...both(AR.second) }, 1, 2),
    'Hold': { len: 1, freeze: true }, 'Freeze': { len: 1, freeze: true },
    // facing and travel: turn to face that way (front = toward the audience) with a step, or walk that way
    'Face front': face(0), 'Face back': face(180), 'Face stage left': face(90), 'Face stage right': face(-90),
    'Quarter turn right': quarter(-90), 'Quarter turn left': quarter(90), 'Half turn': quarter(-180, 2),
    'Travel downstage': travel(0), 'Travel upstage': travel(180), 'Travel stage left': travel(90), 'Travel stage right': travel(-90),
    'Cross over': keys(2, walk(2).keys.map(([t, p]) => [t, { ...p, dx: 0.5 * Math.sin(Math.PI * t / 2) }])), 'Switch places': keys(2, walk(2).keys.map(([t, p]) => [t, { ...p, dx: -0.6 * Math.sin(Math.PI * t / 2) }])),
    'Exit': walk(2, { arms: [25, 14, 25] }), 'Enter': walk(2, { arms: [25, 14, 25] }),
    // count words that refer to the move before: "Step touch 1-2, other side 3-4", "Pirouette, repeat"
    'Repeat': { len: 1, ref: 'same' }, 'Other side': { len: 1, ref: 'mirror' }
  };
  const NAMES = Object.keys(MOVES);

  // names in Spanish too (from the Dance moves list), so a note written in Spanish works
  // names in Spanish too (from the Dance moves list), so a note written in Spanish works, and a few everyday words
  const EXTRA = { 'leap': 'Grand jeté', 'rise': 'Relevé', 'roll down': 'Body roll', 'pirouettes': 'Pirouette', 'chaînés': 'Chaîné turns', 'chaines': 'Chaîné turns', 'chaîné': 'Chaîné turns',
    'jete': 'Grand jeté', 'jeté': 'Grand jeté', 'saute': 'Sauté', 'plie': 'Plié', 'releve': 'Relevé', 'developpe': 'Développé', 'chasse': 'Chassé', 'pas de bourree': 'Pas de bourrée', 'fouette': 'Fouetté',
    'salto': 'Jump', 'giro': 'Spin', 'patada': 'Kick', 'camina': 'Walk', 'corre': 'Run' };
  function aliases() {
    const out = new Map(); NAMES.forEach(n => out.set(n.toLowerCase(), n));
    Object.keys(EXTRA).forEach(k => out.set(k, EXTRA[k]));
    const es = (root.SMoves && root.SMoves.ES) || {}; Object.keys(es).forEach(k => { if (MOVES[k]) out.set(es[k].toLowerCase(), k); });
    return out;
  }
  let ALIAS = null, RE = null;
  function matcher() {
    if (RE) return RE; ALIAS = aliases();
    const alt = [...ALIAS.keys()].sort((a, b) => b.length - a.length).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    RE = new RegExp(`(^|[^\\p{L}])(${alt})(?:e?s)?(?![\\p{L}])`, 'giu'); return RE;
  }
  const COUNTS = /^[\s,:]*(?:(?:on|en|counts?|conteos?)\s+)?\(?(\d{1,2})(?:\s*(?:-|–|to|a)\s*(\d{1,2}))?(?![\d\p{L}])/iu;   // right after the name: "Sauté 5", "Pirouette, 5-6"
  const LATER = /(?<![\d×x\p{L}])\(?(\d{1,2})(?:\s*(?:-|–|to)\s*(\d{1,2}))?(?![\d\p{L}])/u;                                    // later in the same phrase: "pirouette R from 4th on 5-6"
  const TIMES = /[×x]\s*(\d)(?!\d)/;                                                                                         // "Kick ball change ×2"
  const planCache = new Map();
  function plan(text, per) {
    per = per || 8; if (!text) return [];
    text = String(text); const ck = per + '|' + text; if (planCache.has(ck)) return planCache.get(ck);
    const re = matcher(), found = [], out = []; let m, next = 0; re.lastIndex = 0;
    while ((m = re.exec(text))) { const name = ALIAS.get(m[2].toLowerCase()); if (name) found.push({ name, at: m.index + m[1].length, end: m.index + m[0].length }); }
    found.forEach((f, i) => {
      let mv = MOVES[f.name], name = f.name, mirror = false;
      if (mv.ref) { const pv = out[out.length - 1]; if (!pv) return; name = pv.name; mirror = mv.ref === 'mirror' ? !pv.mirror : !!pv.mirror; mv = { len: pv.len }; }
      const stop = i + 1 < found.length ? found[i + 1].at : text.length, rest = text.slice(f.end, stop);
      const clause = rest.split(/[.;,]/)[0];
      let c = COUNTS.exec(rest); if (!c) c = LATER.exec(clause);
      const times = TIMES.exec(rest);
      let start = next, len = mv.len * (times ? Math.min(8, +times[1]) : 1);
      if (c) { const a = +c[1], b = c[2] ? +c[2] : a; if (a >= 1 && a <= per && b >= a && b <= per) { start = a - 1; len = b - a + 1; } }
      if (start >= per) return;
      len = Math.min(len, per - start); out.push(mirror ? { name, start, len, mirror } : { name, start, len }); next = start + len;
    });
    if (planCache.size > 400) planCache.clear(); planCache.set(ck, out); return out;
  }

  // poses
  const full = o => ({ ...BASE, ...o });
  const ease = x => x * x * (3 - 2 * x);
  function mix(a, b, k) { const o = {}; for (const key in BASE) { const A = a[key], B = b[key]; o[key] = Array.isArray(A) ? A.map((v, i) => v + (B[i] - v) * k) : A + (B - A) * k; } return o; }
  // smooth curves through a move's poses (no stop at each pose), the other way round for "other side"
  const TENSION = 0.75;
  function mirrorPose(p) { return { ...p, lh: p.rh, rh: p.lh, la: p.ra, ra: p.la, dx: -p.dx, tilt: -p.tilt, spin: -p.spin, face: -p.face }; }
  function hermite(p0, p1, m0, m1, h, s) {
    const s2 = s * s, s3 = s2 * s, a = 2 * s3 - 3 * s2 + 1, b = s3 - 2 * s2 + s, c = -2 * s3 + 3 * s2, d = s3 - s2, o = {};
    for (const key in BASE) { const A = p0[key], B = p1[key], M0 = m0[key], M1 = m1[key];
      o[key] = Array.isArray(A) ? A.map((v, i) => a * v + b * h * M0[i] + c * B[i] + d * h * M1[i]) : a * A + b * h * M0 + c * B + d * h * M1; }
    return o;
  }
  const ZERO = (() => { const z = {}; for (const k in BASE) z[k] = Array.isArray(BASE[k]) ? BASE[k].map(() => 0) : 0; return z; })();
  function slope(pa, pb, dt) { const o = {}; for (const k in BASE) o[k] = Array.isArray(pa[k]) ? pa[k].map((v, i) => TENSION * (pb[k][i] - v) / dt) : TENSION * (pb[k] - pa[k]) / dt; return o; }
  const curveCache = new Map();
  function curve(name) {
    if (curveCache.has(name)) return curveCache.get(name);
    const ks = MOVES[name].keys.map(([t, p]) => [t, full(p)]), n = ks.length;
    const m = ks.map((k, i) => (i === 0 || i === n - 1) ? ZERO : slope(ks[i - 1][1], ks[i + 1][1], ks[i + 1][0] - ks[i - 1][0]));
    const c = { ks, m }; curveCache.set(name, c); return c;
  }
  // a move that ends where it started (walks, step touches, turns) repeats when given more counts; others stretch
  const cycCache = new Map();
  function cyclic(name) {
    if (cycCache.has(name)) return cycCache.get(name);
    const ks = MOVES[name].keys, a = full(ks[0][1]), b = full(ks[ks.length - 1][1]); let d = Math.abs(a.dy - b.dy) * 30 + Math.abs(a.dx - b.dx) * 30 + Math.abs((b.spin - a.spin) % 360) + Math.abs(a.fw - b.fw) * 90;
    ['lh', 'rh', 'la', 'ra'].forEach(k => a[k].forEach((v, i) => { d += Math.abs(v - b[k][i]); }));
    const r = d < 15; cycCache.set(name, r); return r;
  }
  function poseOf(name, tl, mirror) {
    if (!MOVES[name].keys) return full({});
    const { ks, m } = curve(name); let p;
    if (tl <= ks[0][0]) p = ks[0][1];
    else if (tl >= ks[ks.length - 1][0]) p = ks[ks.length - 1][1];
    else for (let i = 1; i < ks.length; i++) if (tl <= ks[i][0]) { const h = ks[i][0] - ks[i - 1][0]; p = hermite(ks[i - 1][1], ks[i][1], m[i - 1], m[i], h, h > 0 ? (tl - ks[i - 1][0]) / h : 1); break; }
    p = { ...p }; return mirror ? mirrorPose(p) : p;
  }
  const endPose = (item, prevEnd) => { const mv = MOVES[item.name]; if (mv.freeze) return prevEnd || full({}); const p = poseOf(item.name, mv.len, item.mirror); p.spin %= 360; return p; };
  const startPose = item => MOVES[item.name].freeze ? null : poseOf(item.name, 0, item.mirror);
  let usesKey = '', usesVal = false;
  function uses(notes) {
    const vals = Object.values(notes || {}).join('\n'); if (vals === usesKey) return usesVal;
    usesKey = vals; usesVal = Object.values(notes || {}).some(t => plan(String(t)).length > 0); return usesVal;
  }
  // standing between moves: a light bounce on the beat and a weight shift, so the dancers stay alive
  function groove(beat, amt) {
    const b = full({}); if (amt <= 0) return b; const ph = beat * Math.PI * 2;
    b.dy = -0.07 * amt * (1 - Math.cos(ph)) / 2; b.dx = 0.07 * amt * Math.sin(ph / 2); b.tilt = 2.5 * amt * Math.sin(ph / 2);
    const k = 7 * amt * (1 - Math.cos(ph)) / 2; b.lh = [BASE.lh[0], BASE.lh[1], k]; b.rh = [BASE.rh[0], BASE.rh[1], k];
    b.la = [BASE.la[0] + 6 * amt * Math.sin(ph / 2), BASE.la[1], BASE.la[2] + 8 * amt]; b.ra = [BASE.ra[0] - 6 * amt * Math.sin(ph / 2), BASE.ra[1], BASE.ra[2] + 8 * amt];
    return b;
  }
  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  function at(notes, phrase, within, per) {
    per = per || 8; if (!notes || !uses(notes)) return null;
    const P = plan(notes[phrase], per), nextP = plan(notes[phrase + 1], per);
    const prevP = plan(notes[phrase - 1], per), prevLast = prevP.length ? prevP[prevP.length - 1] : null;
    let carry = prevLast && prevLast.start + prevLast.len >= per ? endPose(prevLast) : null;   // a move that ran to the end of the last 8-count
    let lastEnd = carry ? 0 : -9, lastPose = carry;
    for (let i = 0; i < P.length; i++) {
      const it = P[i], mv = MOVES[it.name];
      if (within < it.start) {
        // between moves: flow from the last move's end pose into the next move's first pose, grooving on the way
        const gap = it.start - Math.max(lastEnd, 0), into = within - Math.max(lastEnd, 0), to = startPose(it) || full({});
        if (lastPose && gap <= 1.01) return mix(lastPose, to, smooth(into / gap));
        const idle = groove(within, 1);
        if (lastPose && into < 0.75) return mix(lastPose, idle, smooth(into / 0.75));
        const left = it.start - within; return left < 0.6 ? mix(idle, to, smooth(1 - left / 0.6)) : idle;
      }
      if (within < it.start + it.len) {
        if (mv.freeze) return lastPose || groove(within, 1);
        const reps = mv.keys && cyclic(it.name) && it.len >= mv.len * 2 ? Math.round(it.len / mv.len) : 1, span = it.len / reps, into = (within - it.start) % span;
        let p = poseOf(it.name, into * (mv.len / span), it.mirror);
        // blend out of what came before over the first part of the move
        const from = lastEnd >= it.start - 0.01 ? lastPose : null, win = Math.min(0.5, it.len * 0.4), k = (within - it.start) / win;
        if (from && k < 1) { if (MOVES[it.name].keys && Math.abs(p.spin) < 1) from.spin = from.spin % 360; p = mix(from, p, smooth(k)); }
        return p;
      }
      lastPose = endPose(it, lastPose); lastEnd = it.start + it.len;
    }
    // after the last move of the 8-count: flow into the next 8-count's first move, or settle into the groove
    const nx = nextP[0], since = within - Math.max(lastEnd, 0);
    if (nx && nx.start === 0 && !MOVES[nx.name].freeze && lastPose && per - lastEnd <= 1.01) return mix(lastPose, startPose(nx), smooth(since / Math.max(0.01, per - lastEnd)));
    const idle = groove(within, 1);
    if (lastPose && since < 0.75) return mix(lastPose, idle, smooth(since / 0.75));
    if (nx && nx.start === 0 && !MOVES[nx.name].freeze && per - within < 0.6) return mix(idle, startPose(nx), smooth(1 - (per - within) / 0.6));
    return idle;
  }

  // ---------- the figure ----------
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const rx = (v, a) => { a *= D2R; const c = Math.cos(a), s = Math.sin(a); return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]; };
  const rz = (v, a) => { a *= D2R; const c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; };
  const fwd = (v, a) => rx(v, -a), DOWN = [0, -1, 0];
  // in the dancer's own frame: +z their front, +y up, +x their left
  function skeleton(p) {
    const hip = [0, 3.0 + p.dy, 0], up = rz(rx([0, 1, 0], p.lean), -p.tilt), neck = add(hip, mul(up, 1.75)), head = add(neck, mul(up, 0.5)), parts = [];
    const leg = (s, a) => { const h = add(hip, [s * 0.3, 0, 0]), k = add(h, mul(rz(fwd(DOWN, a[0]), s * a[1]), 1.5)), f = add(k, mul(rz(fwd(DOWN, a[0] - a[2]), s * a[1]), 1.45));
      parts.push({ a: h, b: k, w: 0.4, s }, { a: k, b: f, w: 0.3, s }); };
    const arm = (s, a) => { const sh = add(add(neck, [s * 0.5, 0, 0]), mul(up, -0.2)), e = add(sh, mul(fwd(rz(DOWN, s * a[1]), a[0]), 1.0)), w = add(e, mul(fwd(rz(DOWN, s * (a[1] - a[2])), a[0] + a[2] * 0.3), 0.95));
      parts.push({ a: sh, b: e, w: 0.26, s }, { a: e, b: w, w: 0.22, s }); };
    leg(1, p.lh); leg(-1, p.rh); arm(1, p.la); arm(-1, p.ra);
    return { hip, neck, head, up, parts };
  }
  function shade(hex, f) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return hex; const n = parseInt(m[1], 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  }
  // a: {d, q:[x, y] on stage, deg facing, pr(x, h, y) → screen, px (pixels per foot here), cam:{C}}; returns the head [x, y, r]
  function figure(pose) {
    return (c, a) => {
      const p = pose, r0 = a.deg * D2R, F0 = [Math.sin(r0), -Math.cos(r0)], L0 = [-F0[1], F0[0]];
      const turnTo = ((a.deg - p.face) % 360 + 540) % 360 - 180, r = (a.deg - p.spin - p.fw * turnTo) * D2R, F = [Math.sin(r), -Math.cos(r)], L = [-F[1], F[0]];
      const bx = a.q[0] + p.dx * L0[0], by = a.q[1] + p.dx * L0[1];
      const W = v => [bx + v[0] * L[0] + v[2] * F[0], v[1], by + v[0] * L[1] + v[2] * F[1]];
      const P = v => { const w = W(v); return a.pr(w[0], w[1], w[2]); };
      const sk = skeleton(p), px = a.px, col = a.d.color || '#E8528A';
      const sideZ = s => P([s * 0.5, sk.neck[1], 0])[2], far = sideZ(1) > sideZ(-1) ? 1 : -1;
      const list = sk.parts.map(s => { const A = P(s.a), B = P(s.b); return { A, B, w: s.w, s: s.s, z: (A[2] + B[2]) / 2 }; });
      const hipS = P(sk.hip), neckS = P(sk.neck); list.push({ torso: true, z: (hipS[2] + neckS[2]) / 2 });
      list.sort((x, y) => y.z - x.z);
      c.lineCap = 'round'; c.lineJoin = 'round';
      list.forEach(s => {
        if (s.torso) {
          const q = [P(add(sk.neck, [0.48, -0.15, 0])), P(add(sk.neck, [-0.48, -0.15, 0])), P(add(sk.hip, [-0.34, 0.05, 0])), P(add(sk.hip, [0.34, 0.05, 0]))];
          c.fillStyle = c.strokeStyle = shade(col, -0.12); c.lineWidth = 0.28 * px;
          c.beginPath(); q.forEach((v, i) => i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1])); c.closePath(); c.fill(); c.stroke();
          const hd = P(sk.head); c.strokeStyle = shade(col, 0.2); c.lineWidth = 0.18 * px; c.beginPath(); c.moveTo(neckS[0], neckS[1]); c.lineTo(hd[0], hd[1]); c.stroke();
          return;
        }
        c.strokeStyle = s.s === far ? shade(col, -0.32) : col; c.lineWidth = s.w * px; c.beginPath(); c.moveTo(s.A[0], s.A[1]); c.lineTo(s.B[0], s.B[1]); c.stroke();
      });
      const head = P(sk.head), hr = 0.36 * px, hw = W(sk.head), front = [F[0], 0, F[1]];
      const toCam = a.cam ? [a.cam.C[0] - hw[0], a.cam.C[1] - hw[1], a.cam.C[2] - hw[2]] : [0, 0, -1];
      const facing = front[0] * toCam[0] + front[2] * toCam[2];
      const hair = P(add(add(sk.head, [0, 0.07, 0]), [0, 0, -0.12]));
      const drawHair = () => { c.fillStyle = shade(col, -0.58); c.beginPath(); c.arc(hair[0], hair[1], hr * 1.02, 0, Math.PI * 2); c.fill(); };
      if (facing > 0) drawHair();
      c.fillStyle = shade(col, 0.55); c.beginPath(); c.arc(head[0], head[1], hr, 0, Math.PI * 2); c.fill();
      if (facing <= 0) drawHair();
      return [head[0], head[1], hr];
    };
  }
  // on/off switch, remembered on this device. The apps check SMotion.on before drawing moving dancers.
  let on = true; try { on = root.localStorage && root.localStorage.getItem('motion3d') !== 'off'; } catch (_) {}
  function setOn(v) { on = !!v; try { root.localStorage.setItem('motion3d', on ? 'on' : 'off'); } catch (_) {}
    if (root.document) root.document.querySelectorAll('.mo-btn').forEach(b => b.setAttribute('aria-pressed', String(on))); }
  // a "Moves in 3D" button on top of a 3D canvas, shown while the canvas is
  function toggle(cv, redraw) {
    const doc = root.document; if (!doc || !cv || cv.__mo) return null;
    if (!doc.getElementById('mo-css')) { const st = doc.createElement('style'); st.id = 'mo-css';
      st.textContent = '.mo-wrap{position:relative}.mo-btn{position:absolute;left:8px;top:8px;z-index:2;font-family:inherit;font-weight:600;font-size:12px;line-height:1;padding:6px 10px;border-radius:999px;border:1px solid rgba(255,255,255,.25);background:rgba(10,12,24,.7);color:#fff;cursor:pointer}'
        + '.mo-btn::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:#777;vertical-align:0}.mo-btn[aria-pressed="true"]::before{background:#f5b83d;box-shadow:0 0 6px #f5b83d}.mo-btn[hidden]{display:none}';
      doc.head.appendChild(st); }
    const wrap = doc.createElement('div'); wrap.className = 'mo-wrap'; cv.parentNode.insertBefore(wrap, cv); wrap.appendChild(cv);
    const b = doc.createElement('button'); b.type = 'button'; b.className = 'mo-btn'; b.textContent = 'Moves in 3D';
    b.title = 'Dancers act out the moves named in the 8-count notes'; b.setAttribute('aria-pressed', String(on)); wrap.appendChild(b);
    b.addEventListener('click', e => { e.stopPropagation(); setOn(!on); redraw && redraw(); });
    ['pointerdown', 'mousedown', 'touchstart', 'dblclick'].forEach(t => b.addEventListener(t, e => e.stopPropagation()));
    const sync = () => { b.hidden = cv.style.display === 'none'; }; sync();
    new MutationObserver(sync).observe(cv, { attributes: true, attributeFilter: ['style'] });
    cv.__mo = b; return b;
  }
  root.SMotion = { BASE, MOVES, NAMES, plan, at, poseOf, figure, skeleton, toggle, setOn, get on() { return on; } };
})(typeof window !== 'undefined' ? window : globalThis);
