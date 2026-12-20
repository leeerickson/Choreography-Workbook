// "Choreograph for me" test: opens the demo, lets the app write the whole dance and one section, checks the notes
// follow the song (choruses match, a final pose on the last count, every move acted out in 3D), formations are
// planned for a number with no formations, and Undo takes it all back. Also checks the engine on its own.
// Run: node test/choreo-test.js   (on Linux put xvfb-run in front). Set SHOTS=folder to save screenshots.
const { _electron: electron } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os');
require('../app/moves.js'); require('../app/motion.js'); require('../app/choreo.js');
const { SChoreo, SMotion } = globalThis;

(async () => {
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c && process.env.CI) console.log('::error::' + String(m).replace(/\r?\n/g, ' ')); if (!c) process.exitCode = 1; };
  // the engine on its own
  const names = new Set(SMotion.NAMES), bad = [];
  Object.entries(SChoreo.POOLS).forEach(([k, v]) => v.concat(SChoreo.COMMON).forEach(m => { if (!names.has(m.n)) bad.push(`${k}: ${m.n}`); }));
  ok(!bad.length, 'every move the app can write is one the 3D view acts out' + (bad.length ? ': ' + bad.join(', ') : ''));
  const secs = [{ name: 'Intro', start: 1 }, { name: 'Verse', start: 2 }, { name: 'Chorus', start: 6 }, { name: 'Verse 2', start: 10 }, { name: 'Chorus 2', start: 14 }, { name: 'Bridge', start: 18 }, { name: 'Final chorus', start: 20 }];
  const SIX = ['Maya', 'Ava', 'Zoe', 'Lily', 'Sofia', 'Nora'];
  for (const style of ['Jazz', 'Hip-hop', 'Ballet', 'Tap', 'Contemporary', 'Musical theatre', 'Ballroom', 'Other']) for (const level of [1, 2, 3]) for (const per of [8, 6, 4]) {
    const P = SChoreo.plan({ sections: secs, total: 24, per, bpm: 120, style, notes: {}, energy: null, dancers: 6, names: SIX }, { level, forms: true, seed: 11 });
    const full = P.rows.every(r => SIX.every(nm => { const pl = SMotion.plan(SMotion.forDancer(r.text, nm), per); return pl.length && pl.reduce((a, m) => a + m.len, 0) === per; }));
    if (!full) { ok(false, `${style} level ${level}, ${per}-counts: every note fills its counts with moves`); break; }
  }
  ok(true, 'all styles, levels and 4/6/8-count phrases fill every count with moves the 3D view knows, for every dancer');
  const P = SChoreo.plan({ sections: secs, total: 24, per: 8, bpm: 120, style: 'Jazz', notes: {}, energy: null, dancers: 6 }, { level: 2, forms: true, seed: 5 });
  ok(P.notes[6] === P.notes[14] && P.notes[7] === P.notes[15], 'the second chorus has the same steps as the first (music visualisation)');
  ok(/^Bigger:/.test(P.notes[20]), 'the last chorus is the same steps made bigger');
  ok(/^Final pose:/.test(P.notes[24]) && /Hold \d-8$/.test(P.notes[24]), 'the dance ends in a held final pose');
  ok(/^Repeat on the left:/.test(P.notes[7]), 'the second 8-count of a section is the first on the other side');
  ok(P.formations.length >= 7 && P.formations.find(f => /Bridge/.test(f.name)).stagger, 'a formation for each section, with the bridge in canon by rows');
  const mine = SChoreo.plan({ sections: secs, total: 24, per: 8, style: 'Jazz', notes: { 6: 'My chorus step 1', 7: 'My chorus step 2' } }, { keep: true, seed: 5 });
  ok(mine.notes[14] === 'My chorus step 1' && mine.notes[15] === 'My chorus step 2' && !mine.notes[6], 'with your notes kept, a later chorus copies the chorus you wrote');
  const seg = SChoreo.plan({ sections: secs, total: 24, per: 8, style: 'Jazz', notes: {} }, { from: 14, to: 17, level: 2, seed: 5 });
  ok(Object.keys(seg.notes).length === 4 && seg.notes[14] === P.notes[14], 'filling one section writes only that section, the same as the whole-song plan');

  // groups: everyone together at Beginner; above it some 8-counts give groups their own moves
  const byLevel = [1, 2, 3].map(level => SChoreo.plan({ sections: secs, total: 24, per: 8, bpm: 120, style: 'Jazz', notes: {}, energy: null, dancers: 6, names: SIX }, { level, forms: true, seed: 5 }));
  ok(!Object.values(byLevel[0].notes).some(t => /Group/.test(t)), 'Beginner: all dancers dance the same steps');
  const split2 = byLevel[1].rows.filter(r => r.device === 'split'), call3 = byLevel[2].rows.filter(r => r.device === 'call');
  ok(split2.length >= 2 && /^Group A \(Maya, Ava, Zoe\): .+ Group B \(Lily, Sofia, Nora\): /.test(split2[0].text), `Intermediate: some 8-counts split front and back groups (${split2.length}): ${split2[0] && split2[0].text}`);
  ok(split2.every(r => SMotion.forDancer(r.text, 'Maya') !== SMotion.forDancer(r.text, 'Nora')), 'the groups get different moves');
  ok(call3.length >= 1 && byLevel[2].rows.some(r => /Group C/.test(r.text)), `Advanced: call and response, and three groups for six dancers (${call3.length})`);
  const nf = byLevel.map(P => P.formations.length);
  ok(nf[0] < nf[1] && nf[1] < nf[2], `more formations as the level goes up (${nf.join(', ')})`);
  const gnote = { 1: 'Group A (Maya): Pirouette 1-2, Hold 3-8. Group B (Lily): Lunge 1-2, Hold 3-8.' };
  const pm = SMotion.at(gnote, 1, 1.6, 8, 'Maya'), pl = SMotion.at(gnote, 1, 1.6, 8, 'Lily');
  ok(Math.abs(pm.spin) > 30 && Math.abs(pl.spin) < 1, `in 3D each dancer does their own group's moves (Maya spins ${Math.round(pm.spin)}, Lily ${Math.round(pl.spin)})`);

  // in the app
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'workbook-auto-')), shots = process.env.SHOTS;
  const app = await electron.launch({ executablePath: require('electron'), args: [path.join(__dirname, '..'), '--no-sandbox', `--user-data-dir=${path.join(tmp, 'profile')}`] });
  const win = await require('./main-window')(app);
  const errors = []; win.on('pageerror', e => errors.push(e.message));
  try {
    await win.setViewportSize({ width: 1440, height: 900 }).catch(() => {});
    await win.waitForSelector('.card');
    await win.click('.card [data-a="open"]');
    await win.waitForFunction(() => document.getElementById('tDur').textContent === '1:07', null, { timeout: 20000 });
    await win.click('[data-tab="counts"]'); await win.waitForTimeout(300);
    const before = await win.evaluate(() => JSON.stringify(wbCur.notes));
    await win.click('#autoBtn'); await win.waitForSelector('#autoOut > *');
    ok((await win.textContent('#autoOut')).includes('already has a note'), 'keeping your notes, it says when every 8-count there is written');
    ok(await win.$eval('#autoScope', s => s.value) !== 'all', 'with notes already written, it offers the section you are in');
    await win.selectOption('#autoScope', 'all'); await win.uncheck('#autoKeep'); await win.waitForTimeout(200);
    ok(await win.$$eval('#autoOut .auto-row', r => r.length) === 16, 'the preview shows a new note for every 8-count of the demo');
    ok(await win.evaluate(() => JSON.stringify(wbCur.notes)) === before, 'nothing changes until you choose Use these');
    if (shots) { await win.$eval('#autoBox', e => e.closest('.panel').scrollIntoView({ block: 'start' })); await win.waitForTimeout(200); await win.screenshot({ path: path.join(shots, 'choreograph-preview.png') }); }
    await win.click('#autoUse'); await win.waitForTimeout(600);
    const notes = await win.evaluate(() => wbCur.notes);
    ok(Object.keys(notes).length === 16 && /^Final pose:/.test(notes[16]), 'Use these writes every 8-count, ending in a final pose');
    ok(await win.evaluate(() => Object.values(wbCur.notes).every(t => SMotion.plan(t, 8).length > 0)), 'the 3D view acts out every new note');
    await win.click('#undoBtn'); await win.waitForTimeout(500);
    ok(await win.evaluate(() => JSON.stringify(wbCur.notes)) === before, 'Undo puts your notes back');
    await win.click('#clearChoreoBtn'); await win.waitForTimeout(500);
    ok(await win.evaluate(() => Object.keys(wbCur.notes).length === 0 && wbCur.formations.length <= 1), 'Clear all choreo empties the notes and keeps only the first formation');
    await win.click('#undoBtn'); await win.waitForTimeout(500);
    ok(await win.evaluate(() => JSON.stringify(wbCur.notes)) === before, 'Undo brings the cleared choreo back');

    // a real song with no notes or formations: formations get planned too
    const song = process.env.SONG || '/mnt/project-files/JrTeenLargeGroup_FunkyTown.mp3';
    if (fs.existsSync(song)) {
      await win.click('#backBtn').catch(() => {}); await win.waitForSelector('.card');
      await win.setInputFiles('#newFile', song);
      await win.waitForFunction(() => window.wbCur && window.wbCur.audio && window.wbCur.audio.duration > 0 && document.getElementById('projView') && !document.getElementById('projView').hidden, null, { timeout: 60000 });
      await win.waitForTimeout(800);
      // eight dancers, from the formations tab
      await win.click('[data-tab="forms"]'); for (let i = 0; i < 8; i++) await win.click('#addDancer');
      await win.selectOption('#pStyle', 'Jazz'); await win.click('[data-tab="counts"]'); await win.waitForTimeout(300);
      await win.click('#autoBtn'); await win.waitForSelector('#autoOut .auto-row');
      const secs = await win.evaluate(() => wbCur.sections.map(s => s.name).join(', '));
      ok(await win.$eval('#autoScope', s => s.value) === 'all', `a song with no notes offers the whole song (sections: ${secs})`);
      await win.selectOption('#autoLevel', '3'); await win.waitForTimeout(400);   // Advanced: groups and more formations
      ok(await win.$$eval('#autoOut .auto-txt', x => x.some(e => /^Group A \(/.test(e.textContent))), 'Advanced on a real song gives some 8-counts to groups');
      if (shots) { await win.$eval('#autoBox', e => e.closest('.panel').scrollIntoView({ block: 'start' })); await win.$eval('#autoOut .auto-list', e => { e.scrollTop = e.querySelector('.auto-row:nth-of-type(6)') ? 380 : 0; }); await win.waitForTimeout(200); await win.screenshot({ path: path.join(shots, 'choreograph-real-song.png') }); }
      await win.click('#autoUse'); await win.waitForTimeout(800);
      const r = await win.evaluate(() => ({ n: Object.keys(wbCur.notes).length, total: document.querySelectorAll('#grid .chip').length, f: wbCur.formations.length, secs: wbCur.sections.length }));
      ok(r.n === r.total && r.f >= r.secs, `every 8-count gets a note (${r.n} of ${r.total}) and each section a formation (${r.f})`);
      if (shots) { const p = await win.evaluate(() => wbCur.sections[Math.min(2, wbCur.sections.length - 1)].start);
        await win.click(`#grid .chip[data-p="${p}"]`); await win.waitForTimeout(300);
        await win.screenshot({ path: path.join(shots, 'choreograph-sheet.png') });
        await win.click('[data-tab="forms"]'); await win.waitForTimeout(600);
        await win.screenshot({ path: path.join(shots, 'choreograph-formations.png') });
        await win.click('[data-tab="rehearse"]'); await win.waitForTimeout(300); await win.click('#tab-rehearse [data-view="3d"]').catch(() => {});
        await win.evaluate(() => { wbAud.currentTime += 60 / wbCur.bpm * 2.5; }); await win.waitForTimeout(800);
        await win.$eval('#tab-rehearse', e => e.scrollIntoView({ block: 'start' })); await win.waitForTimeout(300);
        await win.screenshot({ path: path.join(shots, 'choreograph-3d.png') }); }
    } else console.log('  (no test song found; skipped the real-song part)');
    ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  } catch (e) { console.log('FAIL ' + e.message); if (process.env.CI) console.log('::error::' + e.message.replace(/\r?\n/g, ' ')); process.exitCode = 1; }
  await app.close();
})();
