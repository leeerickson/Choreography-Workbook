// Exact beats from an SI Music Editor .dance file: a song that changes tempo keeps its counts.
const SC = require('../app/songcore.js');
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c && process.env.CI) console.log('::error::' + String(m).replace(/\r?\n/g, ' ')); if (!c) fail++; };
// 16 beats at 120 BPM, then 16 at 90 BPM, starting 1.0 s in; a pickup beat at 0.5 s before count 1.
const beats = [0.5]; let t = 1.0;
for (let i = 0; i < 16; i++) { beats.push(t); t += 0.5; }
for (let i = 0; i < 16; i++) { beats.push(t); t += 60/90; }
const data = { project: { bpm: 120, offset: 1.0 }, si: { beats } };
const B = SC.beatsFromShare(data);
ok(B && B.length === 32 && B[0] === 1.0, 'beats start at count 1 (pickup dropped)');
const g = SC.beatGrid(B);
ok(Math.abs(g.timeOfBeat(16) - 9.0) < 1e-9, 'beat 16 (count 1 of the third 8) lands on the tempo change');
ok(Math.abs(g.timeOfBeat(24) - (9 + 8*60/90)) < 1e-9, 'counts follow the slower tempo');
ok(Math.abs(g.beatAt(g.timeOfBeat(20.25)) - 20.25) < 1e-9, 'beatAt and timeOfBeat agree');
ok(Math.abs(g.timeOfBeat(-1) - 0.5) < 1e-9 && Math.abs(g.timeOfBeat(33) - (B[31] + 2*60/90)) < 1e-9, 'spacing carries on past both ends');
ok(SC.beatsFromShare({ project: { offset: 0 } }) === null, 'no si block: no exact beats');
ok(SC.beatsFromShare({ project: { offset: 0 }, si: { beats: [0,1,2,3,3,5,6,7,8] } }) === null, 'beats that do not rise are refused');
if (fail) { console.log(fail + ' failed'); process.exit(1); }
