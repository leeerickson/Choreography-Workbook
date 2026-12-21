/* Dancers acting out moves in the 3D view, shared by the desktop app (app/motion.js) and the phone app
   (mobile/www/motion.js; npm run sync-core). The moves come from the 8-count notes: "Step touch 1-2, Pirouette 3-4,
   Sauté 5" makes everyone do those moves on those counts. A move with no counts follows the one before it.
   Each move is a few hand-made poses (joint angles) timed in counts, so it follows the tempo and speed.

   SMotion.plan(text, per)              the moves found in one note: [{name, start, len}] (start 0-based, in counts)
   SMotion.forDancer(text, name)        the part of a note that one dancer dances: shared sentences plus their group's
                                        ("Group A (Maya, Ava): … Group B (Lily, Zoe): …"; "All:" is everyone)
   SMotion.at(notes, phrase, within, per, name)   the pose at that moment (for that dancer, when a note has groups) (within = counts into the 8-count, may be
                                        fractional), BASE when the number uses moves but none is on, or null when
                                        no note in the number names a move (the 3D view then draws its usual figure)
   SMotion.figure(pose, look)           a drawing function for stagecore's render3D (o.figure); look is one of SMotion.STYLES
                                        (default "costume": skin, hair in a bun, leotard in the dancer's colour, tights, ballet shoes)
   SMotion.NAMES                        every move name it can act out (English) */
(function (root) {
  'use strict';
  const D2R = Math.PI / 180;
  // legs [forward, out to the side, knee, turnout], feet lf/rf (0 flat, 58 on relevé, 70 pointed), arms [forward, out to the side, elbow].
  // The body always stands on its lowest point (a foot, a knee or the hips), so pliés, lunges, kneels and sits sit on the
  // floor by themselves; dy only lifts the dancer off the floor when it is more than 0.3 ft (jumps).
  const BASE = { dx: 0, dy: 0, spin: 0, face: 0, fw: 0, lean: 0, tilt: 0, lh: [0, 4, 0, 0], rh: [0, 4, 0, 0], lf: 0, rf: 0, la: [0, 12, 12], ra: [0, 12, 12] };
  const TO = 45, PT = 70, RL = 58;   // ballet turnout, a pointed foot, a foot on relevé (demi-pointe)
  const AR = { low: [0, 12, 12], first: [65, 22, 75], second: [0, 88, 12], fifth: [8, 165, -22], V: [10, 150, 12], jazz: [0, 95, 0], punch: [90, 0, 0],
    clap: [80, 10, 70], reach: [150, 10, 0], hips: [-15, 45, 115], front: [85, 8, 8], up: [10, 172, 0] };
  const both = a => ({ la: a, ra: a });
  // passé (retiré) on relevé: working foot pointed at the supporting knee, knee out to the side, arms in first
  const PASSE = { rh: [30, 60, 135, 90], rf: PT, lh: [0, 2, 0, TO], lf: RL, ...both(AR.first) };
  const PLIE = { lh: [20, 5, 40, 0], rh: [20, 5, 40, 0] };
  const PLIE_T = { lh: [22, 20, 60, TO], rh: [22, 20, 60, TO] };   // demi-plié, turned out (knees over the toes)
  const KNEEL = { dy: -1.5, lh: [0, 6, 90], rh: [0, 6, 90], lf: 90, rf: 90, lean: 4, ...both(AR.low) };
  const SIT = { dy: -2.45, lh: [88, 8, 10], rh: [88, 8, 10], lean: -14, la: [-30, 25, 0], ra: [-30, 25, 0] };

  // move shapes
  const hold = (p, len) => ({ len: len || 1, keys: [[0, {}], [Math.min(0.4, (len || 1) * 0.35), p], [len || 1, p]] });
  const pulse = (p, len) => ({ len: len || 1, keys: [[0, {}], [(len || 1) * 0.5, p], [len || 1, {}]] });
  const jump = (air, len) => ({ len: len || 1, keys: [[0, {}], [0.3, { lh: [22, 4, 44, 0], rh: [22, 4, 44, 0], ...both([10, 15, 15]) }], [0.6, { dy: 1.25, lh: [0, 3, 0, 0], rh: [0, 3, 0, 0], lf: PT, rf: PT, ...both(AR.V), ...air }],
    [0.88, { lh: [18, 4, 36, 0], rh: [18, 4, 36, 0], ...both([10, 60, 15]) }], [1, {}]].map(([t, p]) => [t * (len || 1), p]) });
  const PREP4 = { lh: [22, 20, 56, TO], rh: [-20, 15, 30, TO], la: AR.first, ra: [10, 85, 12] };   // fourth position in plié, ready to turn
  const turn = (p, turns, len) => { len = len || 2; turns = turns || 1; return { len, keys: [[0, {}], [len * 0.28, PREP4], [len * 0.5, { ...p, spin: 0 }], [len * 0.93, { ...p, spin: -360 * turns }], [len, { spin: -360 * turns }]] }; };
  const walk = (len, o) => { o = o || {}; const lift = o.run ? 60 : 25, k = o.run ? 70 : 20, dy = o.dy || 0, arm = o.arms; const ks = [[0, { dy }]];
    for (let i = 0; i < (len || 1); i++) ks.push([i + 0.25, { dy: dy + (o.run ? 0.12 : 0.03), rh: [lift, 4, k], lh: [-12, 4, 6], la: arm || [30, 14, 30], ra: arm || [-20, 14, 20] }], [i + 0.5, { dy: dy - 0.06, lh: [4, 4, 14], rh: [4, 4, 14] }],
      [i + 0.75, { dy: dy + (o.run ? 0.12 : 0.03), lh: [lift, 4, k], rh: [-12, 4, 6], ra: arm || [30, 14, 30], la: arm || [-20, 14, 20] }], [i + 1, { dy }]);
    return { len: len || 1, keys: ks }; };
  const stepTouch = (w, arms) => ({ len: 2, keys: [[0, {}], [0.5, { dx: w, lh: [0, 20, 8], rh: [0, 4, 6], ...both(arms || [20, 35, 40]), tilt: 4 }], [1, { dy: -0.12, lh: [0, 4, 18], rh: [0, 4, 18] }],
    [1.5, { dx: -w, rh: [0, 20, 8], lh: [0, 4, 6], ...both(arms || [20, 35, 40]), tilt: -4 }], [2, {}]] });
  const ballChange = { len: 1, keys: [[0, {}], [0.3, { rh: [-18, 6, 35], dy: -0.04, lean: 4 }], [0.6, { dy: -0.12, lh: [4, 4, 18], rh: [4, 4, 18] }], [1, {}]] };
  const bodyRoll = t => ({ len: 2, keys: [[0, {}], [0.5, { lean: 16, tilt: t, dy: -0.2, lh: [6, 6, 25], rh: [6, 6, 25], ...both([30, 30, 60]) }], [1, { lean: -12, tilt: -t, dy: -0.05, lh: [0, 6, 10], rh: [0, 6, 10], ...both([10, 40, 30]) }],
    [1.5, { lean: 6, dy: -0.12, lh: [0, 6, 15], rh: [0, 6, 15] }], [2, {}]] });
  const kick = (h, o) => ({ len: 1, keys: [[0, {}], [0.25, { rh: [20, 4, 30, 0], rf: 30, ...both(AR.second) }], [0.5, { rh: [h, 4, 0, 0], rf: PT, lean: -6, ...both(AR.second), ...(o || {}) }], [1, {}]] });
  const fanKick = { len: 1, keys: [[0, {}], [0.22, { rh: [45, -38, 0], ...both(AR.second) }], [0.55, { rh: [115, 15, 0], lean: -8, dy: 0.05, ...both(AR.second) }], [0.8, { rh: [55, 62, 0], ...both(AR.second) }], [1, {}]] };
  const keys = (len, list) => ({ len, keys: list });
  // the same move with the knees bent (a jazz walk is a walk in plié)
  const bend = (mv, b) => ({ len: mv.len, keys: mv.keys.map(([t, p]) => [t, { ...p, lh: legOf(p.lh, b), rh: legOf(p.rh, b) }]) });
  const legOf = (l, b) => { const a = (l || BASE.lh).concat([0, 0, 0, 0]).slice(0, 4); return [a[0] + b / 2, a[1], a[2] + b, a[3]]; };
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
    'Pivot turn': keys(2, [[0, {}], [0.4, { rh: [25, 4, 8, 0], lf: 35, ...both([15, 25, 25]) }], [0.9, { spin: -180, lf: 35, rf: 35 }], [1.4, { spin: -180, rh: [25, 4, 8, 0], lf: 35 }], [1.9, { spin: -360, lf: 35, rf: 35 }], [2, { spin: -360 }]]), 'Jazz square': walk(2, { dy: -0.12 }), 'Body roll': bodyRoll(0), 'Hip roll': bodyRoll(10),
    'Clap': pulse({ ...both(AR.clap) }), 'Snap': pulse({ ...both([20, 35, 100]), dy: -0.08 }), 'Hop': jump({ dy: 0.6, lh: [20, 4, 70], rh: [0, 3, 0], ...both(AR.second) }),
    'Jump': jump({}), 'Slide': stepTouch(1.1, AR.second), 'Lunge': hold({ rh: [48, 4, 80, 0], lh: [-30, 4, 0, 0], lf: 40, lean: 6, ...both(AR.second) }), 'Point': hold({ rh: [28, 6, 0], ...both(AR.second) }), 'Kick': kick(95),
    'Pirouette': turn(PASSE, 1), 'Double pirouette': turn(PASSE, 2), 'Chaîné turns': turn({ lh: [0, 1, 0, 20], rh: [0, 1, 0, 20], lf: RL, rf: RL, ...both(AR.first) }, 2), 'Piqué turn': keys(2, [[0, {}], [0.45, { ...PASSE, dx: 0.5, spin: 0 }], [1.8, { ...PASSE, dx: 0.5, spin: -360 }], [2, { dx: 0.5, spin: -360 }]]),
    'Soutenu': turn({ lh: [0, -3, 0, TO], rh: [0, -3, 0, TO], lf: RL, rf: RL, ...both(AR.fifth) }, 1), 'Pencil turn': turn({ lh: [0, 0, 0, 0], rh: [0, 0, 0, 0], lf: RL, rf: RL, ...both(AR.up) }, 1),
    'Attitude turn': turn({ lh: [0, 2, 0, TO], lf: RL, rh: [-65, 10, 85, 50], rf: PT, la: AR.fifth, ra: AR.second, lean: 8 }, 1), 'Fouetté': keys(2, [[0, {}], [0.5, { ...PLIE_T, rh: [10, 55, 0, TO], rf: PT, ...both(AR.second) }], [0.95, { ...PASSE, spin: 0 }], [1.85, { ...PASSE, spin: -360 }], [2, { spin: -360 }]]),
    'Barrel turn': turn({ lean: 45, lh: [18, 6, 36, 0], rh: [18, 6, 36, 0], ...both(AR.second) }, 1), 'Inside turn': turn(PASSE, 1), 'Outside turn': turn(PASSE, 1), 'Spin': turn({ dy: 0.1, ...both(AR.first) }, 1),
    'Sauté': jump({ lh: [0, 6, 0, TO], rh: [0, 6, 0, TO], ...both(AR.low) }), 'Changement': jump({ lh: [10, -4, 0, TO], rh: [-10, -4, 0, TO], ...both(AR.low) }), 'Tuck jump': jump({ lh: [105, 8, 140, 0], rh: [105, 8, 140, 0], lean: 8, ...both(AR.front) }),
    'Straddle jump': jump({ lh: [75, 60, 0, 30], rh: [75, 60, 0, 30], lean: 12, ...both([70, 55, 0]) }), 'Toe touch': jump({ lh: [25, 85, 0, 70], rh: [25, 85, 0, 70], lean: -6, ...both(AR.second) }),
    'Grand jeté': jump({ rh: [95, 4, 0, 10], lh: [-60, 4, 0, 10], la: [95, 10, 0], ra: [0, 95, 0], lean: 4 }), 'Switch leap': jump({ rh: [95, 4, 0, 10], lh: [-65, 4, 0, 10], ...both(AR.V) }),
    'Stag leap': jump({ rh: [75, 4, 105, 10], lh: [-60, 4, 0, 10], la: AR.fifth, ra: AR.second }), 'Calypso': jump({ rh: [70, 10, 100, 10], lh: [-55, 4, 0, 10], lean: -20, tilt: 10, ...both(AR.V) }),
    'Sissonne': jump({ dy: 0.8, rh: [0, 3, 0, TO], lh: [-55, 4, 0, TO], la: AR.front, ra: AR.second }), 'Assemblé': keys(1, [[0, {}], [0.3, { ...PLIE_T, rh: [10, 45, 0, TO], rf: PT, ...both(AR.second) }], [0.6, { dy: 0.8, lh: [0, -3, 0, TO], rh: [0, -3, 0, TO], lf: PT, rf: PT, ...both(AR.second) }], [0.88, PLIE_T], [1, {}]]), 'Russian': jump({ lh: [80, 50, 0, 20], rh: [80, 50, 0, 20], lean: 15, ...both([90, 45, 0]) }),
    'Plié': pulse({ ...PLIE_T, ...both(AR.second) }, 2), 'Relevé': pulse({ lh: [0, 3, 0, TO], rh: [0, 3, 0, TO], lf: RL, rf: RL, ...both(AR.fifth) }, 2), 'Tendu': pulse({ rh: [31, 0, 0, TO], rf: PT, lh: [0, 3, 0, TO], ...both(AR.second) }),
    'Dégagé': pulse({ rh: [40, 0, 0, TO], rf: PT, lh: [0, 3, 0, TO], ...both(AR.second) }), 'Rond de jambe': keys(2, [[0, {}], [0.5, { rh: [31, 0, 0, TO], rf: PT, lh: [0, 3, 0, TO], ...both(AR.second) }], [1, { rh: [0, 31, 0, TO], rf: PT, lh: [0, 3, 0, TO], ...both(AR.second) }], [1.5, { rh: [-31, 0, 0, TO], rf: PT, lh: [0, 3, 0, TO], ...both(AR.second) }], [2, {}]]),
    'Passé': hold({ ...PASSE, lf: 0 }, 2), 'Développé': keys(2, [[0, {}], [0.7, { ...PASSE, lf: 0 }], [1.5, { rh: [90, 0, 0, TO], rf: PT, lh: [0, 2, 0, TO], la: AR.fifth, ra: AR.second }], [2, { rh: [90, 0, 0, TO], rf: PT, lh: [0, 2, 0, TO], la: AR.fifth, ra: AR.second }]]),
    'Arabesque': hold({ lh: [0, 4, 0, TO], rh: [-85, 4, 0, TO], rf: PT, lean: 16, la: [85, 8, 0], ra: [0, 80, 6] }, 2), 'Attitude': hold({ lh: [0, 4, 0, TO], rh: [-70, 10, 90, 50], rf: PT, lean: 8, la: AR.fifth, ra: AR.second }, 2), 'Glissade': keys(2, [[0, {}], [0.5, { ...PLIE_T, ...both(AR.second) }], [0.9, { lh: [0, 3, 0, TO], rh: [0, 40, 0, TO], rf: PT, dx: 0.3, ...both(AR.second) }], [1.4, { lh: [0, 35, 0, TO], lf: PT, dx: 0.8, ...both(AR.second) }], [1.8, { ...PLIE_T, dx: 1, ...both(AR.second) }], [2, { dx: 1 }]]),
    'Pas de bourrée': keys(1, [[0, {}], [0.33, { rh: [-15, 6, 35, TO], rf: 40, lf: RL }], [0.66, { lh: [0, 14, 10, TO], lf: RL, rf: RL, dx: 0.3 }], [1, { ...PLIE_T, dx: 0.3 }]]), 'Balancé': keys(2, [[0, {}], [0.5, { ...PLIE_T, dx: 0.4, ...both(AR.second) }], [1, { lh: [0, 3, 0, TO], rh: [0, 3, 0, TO], lf: RL, rf: RL, dx: 0.3, ...both(AR.second) }], [1.5, { ...PLIE_T, dx: 0.2, ...both(AR.second) }], [2, {}]]),
    'Port de bras': keys(2, [[0, {}], [0.5, both(AR.first)], [1, both(AR.fifth)], [1.5, both(AR.second)], [2, {}]]), 'Révérence': keys(2, [[0, {}], [0.8, { lean: 32, dy: -0.25, lh: [8, 6, 30], rh: [-20, 6, 10], ...both(AR.second) }], [1.4, { lean: 32, dy: -0.25, lh: [8, 6, 30], rh: [-20, 6, 10], ...both(AR.second) }], [2, {}]]),
    'Jazz walk': bend(walk(1), 24), 'Jazz run': bend(walk(1, { run: true }), 20), 'Jazz hands': hold({ ...both(AR.jazz), dy: -0.1, lh: [4, 10, 18], rh: [4, 10, 18] }), 'Fan kick': keys(1, [[0, {}], [0.22, { rh: [45, -38, 0, 0], rf: PT, ...both(AR.second) }], [0.55, { rh: [115, 15, 0, 0], rf: PT, lean: -8, ...both(AR.second) }], [0.8, { rh: [55, 62, 0, 0], rf: PT, ...both(AR.second) }], [1, {}]]),
    'Hitch kick': jump({ rh: [95, 4, 0, 0], lh: [60, 4, 90, 0], ...both(AR.V) }), 'Battement': kick(125), 'Layout': hold({ lean: -32, rh: [80, 4, 0, 0], rf: PT, lh: [10, 2, 20, 0], ...both(AR.V) }),
    'Fall': hold({ lean: 38, dy: -0.7, rh: [60, 4, 90], lh: [-30, 4, 10], ...both(AR.front) }), 'Contraction': hold({ lean: 26, dy: -0.3, lh: [10, 8, 30], rh: [10, 8, 30], ...both(AR.front) }),
    'Isolations': keys(2, [[0, {}], [0.5, { tilt: 9 }], [1, { tilt: -9 }], [1.5, { lean: 8 }], [2, {}]]), 'Shoulder roll': keys(1, [[0, {}], [0.5, { tilt: 6, lean: 6, ...both([20, 30, 40]) }], [1, {}]]),
    'Stag': hold({ rh: [70, 4, 110], dy: 0.15, la: AR.fifth, ra: AR.second }), 'Fan': keys(1, [[0, {}], [0.22, { rh: [45, -38, 0, 0], rf: PT, ...both(AR.second) }], [0.55, { rh: [115, 15, 0, 0], rf: PT, lean: -8, ...both(AR.second) }], [0.8, { rh: [55, 62, 0, 0], rf: PT, ...both(AR.second) }], [1, {}]]),
    'Bounce': pulse({ dy: -0.18, lh: [6, 8, 24], rh: [6, 8, 24], lean: 9, ...both([35, 25, 85]) }), 'Rock': keys(2, [[0, {}], [0.5, { lean: -12, dy: -0.08, ...both([30, 25, 90]) }], [1, { lean: 12, dy: -0.15 }], [1.5, { lean: -12, dy: -0.08 }], [2, {}]]),
    'Groove': keys(2, [[0, {}], [0.5, { dx: 0.3, dy: -0.16, tilt: 6, lh: [6, 8, 22], rh: [6, 8, 22], ...both([35, 25, 85]) }], [1, {}], [1.5, { dx: -0.3, dy: -0.16, tilt: -6, lh: [6, 8, 22], rh: [6, 8, 22], ...both([35, 25, 85]) }], [2, {}]]),
    'Two-step': stepTouch(0.45, [35, 25, 85]), 'Running man': keys(2, [[0, {}], [0.5, { dy: 0.06, rh: [62, 4, 95], lh: [-22, 4, 12], la: [45, 15, 70], ra: [-25, 15, 30] }], [1, { dy: -0.1, lh: [4, 4, 18], rh: [4, 4, 18] }],
      [1.5, { dy: 0.06, lh: [62, 4, 95], rh: [-22, 4, 12], ra: [45, 15, 70], la: [-25, 15, 30] }], [2, {}]]),
    'Body wave': bodyRoll(0), 'Arm wave': keys(2, [[0, {}], [0.5, { la: [0, 100, -20], ra: [0, 80, 20] }], [1, { la: [0, 80, 20], ra: [0, 100, -20] }], [1.5, { la: [0, 100, -20], ra: [0, 80, 20] }], [2, {}]]),
    'Pop': pulse({ lean: -6, dy: -0.06, ...both([30, 40, 90]) }), 'Lock': keys(1, [[0, {}], [0.3, { ...both(AR.punch), dy: -0.12 }], [0.6, { ...both([0, 90, 90]) }], [1, {}]]), 'Dougie': keys(2, [[0, {}], [0.5, { tilt: 10, dx: 0.25, dy: -0.12, ...both([20, 30, 70]) }], [1, {}], [1.5, { tilt: -10, dx: -0.25, dy: -0.12, ...both([20, 30, 70]) }], [2, {}]]),
    'Footwork': bend(walk(1, { run: true }), 26), 'Toprock': stepTouch(0.5, [40, 20, 90]), 'Hit': hold({ dy: -0.16, lh: [0, 20, 22], rh: [0, 20, 22], la: [0, 92, 0], ra: [0, 168, -5], tilt: -6 }, 1),
    'Shuffle': keys(1, [[0, {}], [0.25, { rh: [28, 4, 30, 0], rf: -12 }], [0.5, { rh: [-8, 4, 30, 0], rf: 35 }], [0.75, { rh: [4, 4, 10, 0], rf: 20 }], [1, {}]]), 'Flap': keys(1, [[0, {}], [0.4, { rh: [28, 4, 30, 0], rf: -12 }], [0.75, { rh: [10, 4, 5, 0], rf: 15, fw: 0, dx: 0.15 }], [1, { dx: 0.2 }]]), 'Stamp': stomp, 'Stomp': stomp, 'Heel drop': pulse({ lf: 35, rf: 35 }), 'Toe tap': pulse({ rh: [-20, 4, 30, 0], rf: PT }), 'Riff': keys(1, [[0, {}], [0.35, { rh: [22, 4, 25, 0], rf: -10 }], [0.7, { rh: [10, 4, 15, 0], rf: -20 }], [1, {}]]), 'Paddle and roll': bend(walk(1), 16),
    'Cramp roll': keys(1, [[0, { ...PLIE }], [0.25, { ...PLIE, rf: 40 }], [0.5, { ...PLIE, rf: 40, lf: 40 }], [0.75, { ...PLIE, lf: 40 }], [1, PLIE]]), 'Time step': bend(walk(2), 14), 'Buffalo': keys(1, [[0, {}], [0.4, { dy: 0.4, rh: [40, 4, 60], ...both(AR.second) }], [1, {}]]),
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

  // groups in a note: "Group A (Maya, Ava): Pirouette 1-2. Group B (Lily): Walk 1-4." Text before the first label, and
  // after "All:", is everyone's; a group's sentences are only for the dancers named in its brackets.
  const GROUP = /(^|[.;!?]\s*|\n\s*)(all|everyone|todos|(?:group|grupo)\s+[\p{L}\d]+)\s*(?:\(([^)]*)\))?\s*:/giu;
  const partCache = new Map();
  function forDancer(text, name) {
    text = String(text || ''); GROUP.lastIndex = 0; if (!GROUP.test(text)) return text;
    const ck = name + '\u0001' + text; if (partCache.has(ck)) return partCache.get(ck);
    const me = String(name || '').trim().toLowerCase(), out = []; let m, at = 0, mine = true; GROUP.lastIndex = 0;
    while ((m = GROUP.exec(text))) {
      if (mine) out.push(text.slice(at, m.index + m[1].length));
      const who = m[2].toLowerCase(); mine = /^(all|everyone|todos)$/.test(who) || (m[3] || '').split(',').some(n => n.trim().toLowerCase() === me && me);
      at = m.index + m[0].length;
    }
    if (mine) out.push(text.slice(at));
    const r = out.join(' ').replace(/\s+/g, ' ').trim(); if (partCache.size > 2000) partCache.clear(); partCache.set(ck, r); return r;
  }

  // poses
  const full = o => { const p = { ...BASE, ...o }; ['lh', 'rh'].forEach(k => { if (p[k].length < 4) p[k] = [...p[k], 0, 0, 0, 0].slice(0, 4); }); return p; };
  const ease = x => x * x * (3 - 2 * x);
  function mix(a, b, k) { const o = {}; for (const key in BASE) { const A = a[key], B = b[key]; o[key] = Array.isArray(A) ? A.map((v, i) => v + (B[i] - v) * k) : A + (B - A) * k; } return o; }
  // smooth curves through a move's poses (no stop at each pose), the other way round for "other side"
  const TENSION = 0.75;
  function mirrorPose(p) { return { ...p, lh: p.rh, rh: p.lh, lf: p.rf, rf: p.lf, la: p.ra, ra: p.la, dx: -p.dx, tilt: -p.tilt, spin: -p.spin, face: -p.face }; }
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
    const k = 7 * amt * (1 - Math.cos(ph)) / 2; b.lh = [BASE.lh[0], BASE.lh[1], k, 0]; b.rh = [BASE.rh[0], BASE.rh[1], k, 0];
    b.la = [BASE.la[0] + 6 * amt * Math.sin(ph / 2), BASE.la[1], BASE.la[2] + 8 * amt]; b.ra = [BASE.ra[0] - 6 * amt * Math.sin(ph / 2), BASE.ra[1], BASE.ra[2] + 8 * amt];
    return b;
  }
  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  // arms in the style of the dance (3D try-out, easy to drop): ballet arms stay rounded, jazz arms reach long and straight,
  // hip-hop arms stay bent and loose and the body sits a little lower
  let danceStyle = '';
  function setDanceStyle(s) { s = String(s || '').toLowerCase(); danceStyle = /ballet|lyrical/.test(s) ? 'ballet' : /hip|street|break/.test(s) ? 'hiphop' : /jazz|musical|tap|contemp/.test(s) ? 'jazz' : ''; }
  function armStyle(p) {
    if (!p || !danceStyle) return p; p = { ...p };
    const arm = a => { a = a.slice();
      if (danceStyle === 'ballet') { a[2] = Math.max(a[2], 22); a[0] += 4; }
      else if (danceStyle === 'jazz') { if (a[1] > 55 || a[0] > 55) a[2] = Math.min(a[2], 6); }
      else if (danceStyle === 'hiphop') { a[2] = Math.max(a[2], 38); a[1] *= 0.85; }
      return a; };
    p.la = arm(p.la); p.ra = arm(p.ra);
    if (danceStyle === 'hiphop') { p.lh = p.lh.slice(); p.rh = p.rh.slice(); p.lh[2] = Math.max(p.lh[2], 14); p.rh[2] = Math.max(p.rh[2], 14); p.lh[0] = Math.max(p.lh[0], 7); p.rh[0] = Math.max(p.rh[0], 7); p.lean += 4; }
    return p;
  }
  function at(notes, phrase, within, per, name) { return armStyle(atRaw(notes, phrase, within, per, name)); }
  // the move a dancer is doing at that moment ('' between moves), for the names shown over the dancers
  function nameAt(notes, phrase, within, per, name) {
    per = per || 8; if (!notes || notes[phrase] == null) return '';
    const P = plan(name == null ? notes[phrase] : forDancer(notes[phrase], name), per), it = P.find(x => within >= x.start && within < x.start + x.len);
    if (!it) return ''; const n = it.name; return (root.SMoves && root.SI18N && root.SI18N.lang === 'es' && root.SMoves.ES && root.SMoves.ES[n]) || n;
  }
  function atRaw(notes, phrase, within, per, name) {
    per = per || 8; if (!notes || !uses(notes)) return null;
    const N = p => name == null || notes[p] == null ? notes[p] : forDancer(notes[p], name);
    const P = plan(N(phrase), per), nextP = plan(N(phrase + 1), per);
    const prevP = plan(N(phrase - 1), per), prevLast = prevP.length ? prevP[prevP.length - 1] : null;
    let carry = prevLast && prevLast.start + prevLast.len >= per ? endPose(prevLast) : null;   // a move that ran to the end of the last 8-count
    let lastEnd = carry ? 0 : -9, lastPose = carry;
    for (let i = 0; i < P.length; i++) {
      const it = P[i], mv = MOVES[it.name];
      if (within < it.start) {
        // between moves: flow from the last move's end pose into the next move's first pose, grooving on the way
        const gap = it.start - Math.max(lastEnd, 0), into = within - Math.max(lastEnd, 0), to = startPose(it) || full({});
        if (lastPose && gap <= 1.01) return mix(lastPose, to, smooth(into / gap));
        const idle = groove(within, 1);
        if (lastPose && into < 0.9) return mix(lastPose, idle, smooth(into / 0.9));
        const left = it.start - within; return left < 0.8 ? mix(idle, to, smooth(1 - left / 0.8)) : idle;
      }
      if (within < it.start + it.len) {
        if (mv.freeze) return lastPose || groove(within, 1);
        const reps = mv.keys && cyclic(it.name) && it.len >= mv.len * 2 ? Math.round(it.len / mv.len) : 1, span = it.len / reps, into = (within - it.start) % span;
        let p = poseOf(it.name, into * (mv.len / span), it.mirror);
        // blend out of what came before over the first part of the move
        const from = lastEnd >= it.start - 0.01 ? lastPose : null, win = Math.min(0.75, it.len * 0.5), k = (within - it.start) / win;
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
  // A dancer about 5 ft 6 in tall, in their own frame: +z their front, +y up, +x their left. Lengths in feet.
  const LEN = { thigh: 1.45, shin: 1.4, foot: 0.62, heel: 0.12, upper: 0.95, fore: 0.85, hand: 0.3, pelvis: 0.3, sh: 0.5 };
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const rx = (v, a) => { a *= D2R; const c = Math.cos(a), s = Math.sin(a); return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]; };
    const rz = (v, a) => { a *= D2R; const c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; };
  const about = (v, k, a) => { a *= D2R; const c = Math.cos(a), s = Math.sin(a), d = (k[0] * v[0] + k[1] * v[1] + k[2] * v[2]) * (1 - c);   // v turned a° about the unit axis k
    return [v[0] * c + (k[1] * v[2] - k[2] * v[1]) * s + k[0] * d, v[1] * c + (k[2] * v[0] - k[0] * v[2]) * s + k[1] * d, v[2] * c + (k[0] * v[1] - k[1] * v[0]) * s + k[2] * d]; };
  const fwd = (v, a) => rx(v, -a), DOWN = [0, -1, 0], STAND = LEN.thigh + LEN.shin;
  // joints in 3D. The legs turn out from the hip; the foot points (lf/rf) from flat to the line of the shin.
  // The body then stands on its lowest point (toes, heels, a knee or the seat); dy above 0.25 ft lifts it into the air.
  function skeleton(p) {
    p = full(p);
    const up = rz(rx([0, 1, 0], p.lean), -p.tilt), side = rz(rx([1, 0, 0], p.lean), -p.tilt);
    // turnout turns the leg about the thigh bone, as the hip does: the knee and foot face out, the thigh stays put
    // (a turned-out plié or passé opens the knees by taking the thigh out to the side, a[1])
    const leg = (s, a, pf) => { const hj = [s * LEN.pelvis, 0, 0], td = rz(fwd(DOWN, a[0]), s * a[1]), tw = v => about(v, td, -s * a[3]);
      const k = add(hj, mul(td, LEN.thigh)), an = add(k, mul(tw(rz(fwd(DOWN, a[0] - a[2]), s * a[1])), LEN.shin));
      const fd = tw(rz(fwd(DOWN, a[0] - a[2] + 90 - pf), s * a[1]));
      return { hj, k, an, toe: add(an, mul(fd, LEN.foot)), heel: add(an, mul(fd, -LEN.heel)) }; };
    const l = leg(1, p.lh, p.lf), r = leg(-1, p.rh, p.rf), seat = mul(up, -0.25)[1];
    const ground = Math.min(l.toe[1], l.heel[1], l.k[1] - 0.12, r.toe[1], r.heel[1], r.k[1] - 0.12, seat);
    // in the air the hips rise from standing height, whatever shape the legs make (a tuck or a straddle does not sink)
    const air = Math.max(0, p.dy - 0.25) * 1.25, lift = -ground, k = Math.min(1, air / 0.5);
    const hy = lift + (Math.max(lift, STAND) - lift) * k + air, H = v => [v[0], v[1] + hy, v[2]];
    const LG = g => ({ hj: H(g.hj), k: H(g.k), an: H(g.an), toe: H(g.toe), heel: H(g.heel) });
    const hip = [0, hy, 0], waist = add(hip, mul(up, 0.6)), chest = add(hip, mul(up, 1.15)), neck = add(hip, mul(up, 1.55)), head = add(neck, mul(up, 0.5));
    const arm = (s, a) => { const sh = add(add(neck, mul(side, s * LEN.sh)), mul(up, -0.18)), e = add(sh, mul(fwd(rz(DOWN, s * a[1]), a[0]), LEN.upper));
      const fd = fwd(rz(DOWN, s * (a[1] - a[2])), a[0] + a[2] * 0.3), w = add(e, mul(fd, LEN.fore)); return { sh, e, w, h: add(w, mul(fd, LEN.hand)) }; };
    return { p, up, side, air, hip, waist, chest, neck, head, legs: { l: LG(l), r: LG(r) }, arms: { l: arm(1, p.la), r: arm(-1, p.ra) } };
  }
  function shade(hex, f) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return hex; const n = parseInt(m[1], 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  }
  // a tapered limb from screen point A (radius ra) to B (rb), lit from the upper left
  function limb(c, A, B, ra, rb, col, o) {
    const dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy) || 1e-6, nx = -dy / d, ny = dx / d, a0 = Math.atan2(ny, nx);
    c.beginPath(); c.arc(A[0], A[1], ra, a0, a0 + Math.PI); c.arc(B[0], B[1], rb, a0 + Math.PI, a0 + 2 * Math.PI); c.closePath();
    if (o.flat) c.fillStyle = col;
    else { const r = Math.max(ra, rb), g = c.createLinearGradient(A[0] + nx * r, A[1] + ny * r, A[0] - nx * r, A[1] - ny * r), lit = -0.6 * nx - 0.8 * ny > 0;
      g.addColorStop(0, shade(col, lit ? 0.28 : -0.35)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, lit ? -0.35 : 0.28)); c.fillStyle = g; }
    c.fill(); if (o.line) { c.strokeStyle = o.line; c.lineWidth = o.lw; c.stroke(); }
  }
  function oval(c, P, rx, ry, rot, col, o) {
    c.beginPath(); c.ellipse(P[0], P[1], rx, ry, rot, 0, Math.PI * 2);
    if (o.flat) c.fillStyle = col;
    else { const r = Math.max(rx, ry), g = c.createRadialGradient(P[0] - r * 0.3, P[1] - r * 0.35, r * 0.1, P[0], P[1], r * 1.05); g.addColorStop(0, shade(col, 0.28)); g.addColorStop(1, shade(col, -0.32)); c.fillStyle = g; }
    c.fill(); if (o.line) { c.strokeStyle = o.line; c.lineWidth = o.lw; c.stroke(); }
  }
  // looks: costume (skin, hair in a bun, leotard in the dancer's colour, tights, shoes), mannequin, toon, silhouette, stick
  const STYLES = ['costume', 'mannequin', 'toon', 'silhouette', 'stick'], OUTFITS = ['leotard', 'tutu', 'jazz', 'hiphop'];
  const SKINS = ['#f1c7a5', '#d9a27a', '#b07650', '#7a4b2e', '#e8b896', '#c68a62'], HAIRS = ['#2b1a12', '#5a3a22', '#141010', '#a8743d', '#3a2416', '#6b4226', '#d9b36a', '#9a3d1e'];
  const pick = (id, n) => { let h = 7; String(id == null ? '' : id).split('').forEach(ch => { h = (h * 31 + ch.charCodeAt(0)) | 0; }); return Math.abs(h) % n; };
  // a: {d, q:[x, y] on stage, deg facing, pr(x, h, y) → screen, px (pixels per foot here), cam:{C}}; returns the head [x, y, r]
  function figure(pose, look) {
    return (c, a) => {
      const p = full(pose), st = STYLES.includes(look) ? look : style, col = a.d.color || '#E8528A', px = a.px, ink = '#151826';
      const r0 = a.deg * D2R, F0 = [Math.sin(r0), -Math.cos(r0)], L0 = [-F0[1], F0[0]];
      const turnTo = ((a.deg - p.face) % 360 + 540) % 360 - 180, r = (a.deg - p.spin - p.fw * turnTo) * D2R, F = [Math.sin(r), -Math.cos(r)], L = [-F[1], F[0]];
      const bx = a.q[0] + p.dx * L0[0], by = a.q[1] + p.dx * L0[1];
      const W = v => [bx + v[0] * L[0] + v[2] * F[0], v[1], by + v[0] * L[1] + v[2] * F[1]], P = v => { const w = W(v); return a.pr(w[0], w[1], w[2]); };
      const lk = a.d.look || {}, sk = skeleton(p), skin = lk.skin || SKINS[pick(a.d.id, SKINS.length)], hairC = lk.hair || HAIRS[pick(a.d.id + 'h', HAIRS.length)];
      // the outfit (per dancer, or from the dance style): leotard and tights, tutu, jazz pants, or hip-hop hoodie and baggy pants
      const outfit = st !== 'costume' ? '' : OUTFITS.includes(lk.outfit) ? lk.outfit : danceStyle === 'hiphop' ? 'hiphop' : danceStyle === 'jazz' ? 'jazz' : danceStyle === 'ballet' ? 'tutu' : 'leotard';
      const flat = st === 'silhouette' || st === 'toon', line = st === 'toon' ? ink : null, lw = Math.max(1, px * 0.06), o = { flat, line, lw };
      const base = st === 'silhouette' ? ink : col, armC = st === 'costume' ? skin : base;
      const legC = outfit === 'jazz' ? '#1c1c26' : outfit === 'hiphop' ? '#4a5b7c' : st === 'costume' ? shade(col, -0.45) : base;
      const shoe = outfit === 'jazz' ? '#0e0e14' : outfit === 'hiphop' ? '#f2f2f2' : st === 'costume' ? '#f3c4c4' : st === 'silhouette' ? ink : st === 'stick' ? col : shade(legC, -0.15);
      const legW = outfit === 'hiphop' ? [0.36, 0.3, 0.28, 0.25] : outfit === 'jazz' ? [0.31, 0.21, 0.2, 0.17] : [0.3, 0.19, 0.19, 0.11];
      const sleeve = outfit === 'hiphop' ? col : armC, shoeW = outfit === 'hiphop' ? [0.15, 0.12] : [0.11, 0.075];
      // shadow on the floor, smaller in the air
      const fl = P([0, 0, 0]), sh = 1 / (1 + sk.air * 0.6); c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(fl[0], fl[1], 0.9 * px * sh, 0.28 * px * sh, 0, 0, Math.PI * 2); c.fill();
      const items = [], push = (z, fn) => items.push({ z, fn });
      const seg = (u, v, ra, rb, cc, bias) => { const A = P(u), B = P(v); push((A[2] + B[2]) / 2 + (bias || 0), () => {
        if (st === 'stick') { c.strokeStyle = cc; c.lineCap = 'round'; c.lineWidth = (ra + rb) * px; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke(); return; }
        limb(c, A, B, ra * px, rb * px, cc, o);
        if (st === 'mannequin') { c.fillStyle = shade(cc, -0.2); c.beginPath(); c.arc(A[0], A[1], ra * px * 0.8, 0, Math.PI * 2); c.fill(); } }); };
      ['l', 'r'].forEach(k => { const g = sk.legs[k]; seg(g.hj, g.k, legW[0], legW[1], legC); seg(g.k, g.an, legW[2], legW[3], legC); seg(g.heel, g.toe, shoeW[0], shoeW[1], shoe, -0.01); });
      ['l', 'r'].forEach(k => { const m = sk.arms[k]; seg(m.sh, m.e, outfit === 'hiphop' ? 0.2 : 0.16, outfit === 'hiphop' ? 0.16 : 0.12, sleeve); seg(m.e, m.w, outfit === 'hiphop' ? 0.15 : 0.12, outfit === 'hiphop' ? 0.12 : 0.08, sleeve); seg(m.w, m.h, 0.09, 0.065, armC); });
      if (outfit === 'tutu') {   // a flat tutu round the hips, seen in perspective
        const ring = []; for (let i = 0; i < 18; i++) { const t = i / 18 * Math.PI * 2; ring.push(add(add(sk.hip, mul(sk.up, -0.12)), add(mul(sk.side, Math.cos(t) * 0.95), mul(rx([0, 0, 1], p.lean), Math.sin(t) * 0.95)))); }
        const Rg = ring.map(P), hz = P(sk.hip)[2];
        push(hz - 0.02, () => { c.beginPath(); Rg.forEach((v, i) => i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1])); c.closePath(); c.fillStyle = shade(col, 0.45); c.globalAlpha *= 0.88; c.fill(); c.globalAlpha /= 0.88;
          c.strokeStyle = shade(col, 0.7); c.lineWidth = Math.max(1, px * 0.05); c.stroke(); });
      }
      // the torso: shoulders, chest, waist and hips as one smooth shape
      const T = (b, x, y) => add(add(b, mul(sk.side, x)), mul(sk.up, y));
      const tor = [T(sk.neck, 0.48, -0.2), T(sk.chest, 0.42, 0), T(sk.waist, 0.3, 0), T(sk.hip, 0.4, 0), T(sk.hip, 0.36, -0.25), T(sk.hip, -0.36, -0.25), T(sk.hip, -0.4, 0), T(sk.waist, -0.3, 0), T(sk.chest, -0.42, 0), T(sk.neck, -0.48, -0.2)];
      push((P(sk.hip)[2] + P(sk.neck)[2]) / 2, () => {
        const Q = tor.map(P);
        if (st === 'stick') { c.fillStyle = c.strokeStyle = shade(col, -0.12); c.lineWidth = 0.28 * px; c.beginPath(); [Q[0], Q[9], Q[5], Q[4]].forEach((v, i) => i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1])); c.closePath(); c.fill(); c.stroke(); return; }
        c.beginPath(); c.moveTo(Q[0][0], Q[0][1]); for (let i = 1; i < Q.length; i++) { const u = Q[i - 1], v = Q[i]; c.quadraticCurveTo(u[0], u[1], (u[0] + v[0]) / 2, (u[1] + v[1]) / 2); } c.lineTo(Q[9][0], Q[9][1]); c.closePath();
        if (flat) c.fillStyle = base;
        else { const u = P(sk.neck), v = P(sk.hip), mx = (u[0] + v[0]) / 2, my = (u[1] + v[1]) / 2, rr = Math.hypot(u[0] - v[0], u[1] - v[1]) || 1;
          const g = c.createRadialGradient(mx - rr * 0.25, my - rr * 0.3, rr * 0.05, mx, my, rr * 0.75); g.addColorStop(0, shade(base, 0.25)); g.addColorStop(1, shade(base, -0.3)); c.fillStyle = g; }
        c.fill(); if (line) { c.strokeStyle = line; c.lineWidth = lw; c.stroke(); }
      });
      // neck, head and hair (a bun at the back), drawn on the right side of the face for where the camera is
      const hc = P(sk.head), nb = P(sk.neck), hw = W(sk.head), hr = 0.36 * px, top = P(add(sk.head, sk.up)), ang = Math.atan2(top[1] - hc[1], top[0] - hc[0]) + Math.PI / 2;
      const toCam = a.cam && a.cam.C ? [a.cam.C[0] - hw[0], a.cam.C[2] - hw[2]] : [0, 1], facing = F[0] * toCam[0] + F[1] * toCam[1];
      push(hc[2] - 0.01, () => {
        const headC = st === 'costume' ? skin : st === 'silhouette' ? ink : st === 'stick' ? shade(col, 0.55) : col, hairCol = st === 'toon' ? shade(col, -0.6) : hairC, hairy = st === 'costume' || st === 'toon';
        if (st !== 'stick') limb(c, nb, P(add(sk.neck, mul(sk.up, 0.28))), 0.11 * px, 0.1 * px, headC, o);
        const hair = () => { if (!hairy) return; oval(c, P(add(add(sk.head, mul(sk.up, 0.06)), [0, 0, -0.1])), hr * 1.04, hr * 1.08, ang, hairCol, o);
          oval(c, P(add(add(sk.head, mul(sk.up, 0.3)), [0, 0, -0.28])), hr * 0.45, hr * 0.45, 0, hairCol, o); };
        if (facing > 0) hair();
        if (st === 'stick') { c.fillStyle = headC; c.beginPath(); c.arc(hc[0], hc[1], hr, 0, Math.PI * 2); c.fill(); } else oval(c, hc, hr * 0.86, hr * 1.05, ang, headC, o);
        if (st === 'mannequin' && facing > 0) { const n = P(add(sk.head, [0, -0.02, 0.34])); c.fillStyle = shade(headC, -0.25); c.beginPath(); c.arc(n[0], n[1], hr * 0.12, 0, Math.PI * 2); c.fill(); }
        if (facing <= 0) hair();
        if (hairy && facing > 0) oval(c, P(add(add(sk.head, mul(sk.up, 0.22)), [0, 0, 0.12])), hr * 0.8, hr * 0.42, ang, hairCol, { flat: true });
      });
      const glow = st === 'silhouette'; if (glow) { c.save(); c.shadowColor = col; c.shadowBlur = px * 0.9; }
      items.sort((u, v) => v.z - u.z).forEach(t => t.fn());
      if (glow) c.restore();
      return [hc[0], hc[1], hr];
    };
  }
  // the look, remembered on this device
  let style = 'costume'; try { const s = root.localStorage && root.localStorage.getItem('dancer3d'); if (STYLES.includes(s)) style = s; } catch (_) {}
  function setStyle(s) { if (!STYLES.includes(s)) return; style = s; try { root.localStorage.setItem('dancer3d', s); } catch (_) {} }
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
  root.SMotion = { BASE, MOVES, NAMES, STYLES, OUTFITS, SKINS, HAIRS, plan, at, nameAt, forDancer, setDanceStyle, poseOf, figure, skeleton, toggle, setOn, setStyle, get on() { return on; }, get style() { return style; } };
})(typeof window !== 'undefined' ? window : globalThis);
