// Tests the Android player's web layer in a phone-sized Chromium.
// Usage: node test/player-test.js path/to/file.dance [screenshot-dir]
const playwright = require('playwright'), { devices } = playwright;
// ENGINE=webkit DEVICE='iPhone 15' tests the way an iPhone renders it; default is Chromium on a Pixel 7 (Android).
const ENGINE = process.env.ENGINE || 'chromium', DEVICE = process.env.DEVICE || 'Pixel 7';
const path = require('path');
const http = require('http');
const fs = require('fs');

const www = path.join(__dirname, '..', 'www');
const dance = process.argv[2] || path.join(__dirname, 'fixtures', 'spotlight.dance');
const shots = process.argv[3];
const types = { '.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.woff2':'font/woff2', '.txt':'text/plain' };

(async () => {
  // Serve www/ over http, as the Android WebView does (IndexedDB needs a real origin).
  const server = http.createServer((req, res) => {
    const f = path.join(www, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
    if (!f.startsWith(www) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  }).listen(0);
  const url = `http://127.0.0.1:${server.address().port}/`;
  // Chromium gets a fake front camera so "Film yourself" can be tested.
  const browser = await playwright[ENGINE].launch(ENGINE === 'chromium' ? { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } : {});
  const ctx = await browser.newContext({ ...devices[DEVICE], ...(ENGINE === 'chromium' ? { permissions: ['camera'] } : {}) });
  console.log(`Testing with ${ENGINE} as ${DEVICE}`);
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

  await page.goto(url);
  const spl = await page.evaluate(() => !!document.querySelector('.spl .spl-steps li'));
  await page.waitForSelector('.spl', { state: 'detached', timeout: 10000 });
  ok(spl && await page.evaluate(() => document.documentElement.style.overflow === ''), 'a startup screen shows the progress, then goes away');
  await page.waitForSelector('#songs');
  ok((await page.textContent('#songs')).includes('No numbers yet'), 'empty library explains what to do');
  const bar = await page.evaluate(() => { const n = document.querySelector('#stepSlot .si-steps'); return n && [...n.querySelectorAll('button')].map(b => b.textContent + (b.classList.contains('here') ? '*' : '')).join(); });
  ok(bar === 'Music,Dance*,Practise,Show', `the studio step bar shows step 2, Dance (${bar})`);
  await page.click('#stepSlot [data-step=practise]'); await page.waitForTimeout(150);
  ok(/SI Class Player/.test(await page.textContent('.si-step-card')), 'Practise points to SI Class Player');
  await page.keyboard.press('Escape');

  await page.setInputFiles('#openFile', dance);
  await page.waitForSelector('.song');
  const card = await page.textContent('.song');
  ok(card.includes('Spotlight') && card.includes('8 formations') && card.includes('2 props'), 'opening a .dance file adds it to the list');

  await page.click('.song [data-a="open"]');
  await page.waitForFunction(() => document.getElementById('tDur').textContent === '1:07', null, { timeout: 20000 });
  ok(true, 'the demo track plays for a file made from the demo');
  { // hold the timeline: the magnifying glass shows above the finger, and goes when you let go
    await page.waitForFunction(() => document.getElementById('timeline').getBoundingClientRect().width > 0, null, { timeout: 5000 }).catch(() => {});
    const b = await page.locator('#timeline').boundingBox();
    await page.mouse.move(b.x + b.width * 0.4, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(150);
    const l = await page.evaluate(() => { const e = document.querySelector('.si-loupe'); return e && e.style.display === 'block' && e.getBoundingClientRect().bottom; });
    await page.mouse.move(b.x + 0.5, b.y + b.height / 2, { steps: 3 }); await page.mouse.up(); await page.waitForTimeout(150);
    const gone = await page.evaluate(() => document.querySelector('.si-loupe').style.display === 'none');
    ok(l && l <= b.y && gone, `holding the timeline shows the magnifying glass above it (bottom ${Math.round(l)} vs ${Math.round(b.y)}), letting go hides it`);
  }
  for (let i = 0; i < 4; i++) await page.click('#nextBtn');
  await page.waitForTimeout(300);
  ok((await page.textContent('#noteNow')).includes('pirouette'), 'note for Verse 2 shows');
  ok((await page.textContent('#formName')) === 'Walk into V', 'formation for Verse 2 shows');
  ok(await page.$('#stage.has-floor #stageFloorSlot #stageSvg') !== null, 'with no video, the formation fills the top area');
  ok(await page.isVisible('#noteNow'), 'the note is still shown under it');
  // Layout must not move as counts, notes and formation names change.
  {
    await page.evaluate(() => window.scrollTo(0, 0));
    const spots = new Set(), toggles = new Set();
    for (let i = 0; i < 20; i++){
      await page.click('#nextBtn'); await page.waitForTimeout(60);
      const b = await page.$eval('#playBtn', e => Math.round(e.getBoundingClientRect().top + window.scrollY));
      const t = await page.$eval('#floorBox .view-toggle', e => Math.round(e.getBoundingClientRect().top + window.scrollY));
      spots.add(b); toggles.add(t);
    }
    // mid-travel moments too (long formation names like "Travelling into Pinwheel circle")
    for (const x of [0.22, 0.27, 0.4, 0.71, 0.86, 0.93]){
      const box = await page.$eval('#timeline', e => { const r = e.getBoundingClientRect(); return {x:r.left, y:r.top + r.height/2, w:r.width}; });
      await page.mouse.click(box.x + box.w * x, box.y); await page.waitForTimeout(60);
      spots.add(await page.$eval('#playBtn', e => Math.round(e.getBoundingClientRect().top + window.scrollY)));
      toggles.add(await page.$eval('#floorBox .view-toggle', e => Math.round(e.getBoundingClientRect().top + window.scrollY)));
    }
    ok(spots.size === 1, `play controls stay put while the song moves (${[...spots].join(', ')})`);
    ok(toggles.size === 1, `Audience/Dancer switch stays on its line (${[...toggles].join(', ')})`);
    for (let i = 0; i < 26; i++) await page.click('#prevBtn');
    for (let i = 0; i < 4; i++) await page.click('#nextBtn');
    await page.waitForTimeout(200);
  }
  await page.selectOption('#followSel', 'd4'); await page.waitForTimeout(200);
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(150);
  if (shots) await page.screenshot({ path: path.join(shots, `player-top-${ENGINE}.png`) });

  // Jump to the Bridge: chairs on stage, and Zoe's view
  await page.selectOption('#repFrom', '3'); await page.selectOption('#repTo', '3'); await page.selectOption('#repTimes', '2');
  await page.uncheck('#repCountIn');
  await page.click('#repGo'); await page.waitForTimeout(400);
  ok((await page.textContent('#repStatus')).includes('Bridge'), 'repeat the Bridge is set');
  await page.click('#playBtn'); await page.waitForTimeout(150); // pause (repeat started playback)
  ok((await page.$$('#stageSvg .st-dyn ellipse, #stageSvg .st-dyn rect')).length >= 2, 'chairs are on stage in the Bridge');
  ok((await page.textContent('#cue')).includes('Zoe'), 'follow a dancer shows their spot');
  await page.click('#repGo');
  ok(await page.isVisible('#cueSheetBtn'), 'following a dancer offers My cue sheet');
  await page.click('#cueSheetBtn'); await page.waitForTimeout(200);
  ok((await page.textContent('#eTitle')).includes("Zoe's cue sheet") && (await page.$$('#eBody .cs-item svg')).length >= 3, 'the cue sheet lists every formation with a small stage picture');
  if (shots) await page.screenshot({ path: path.join(shots, `cuesheet-${ENGINE}.png`) });
  await page.click('#eBody .cs-item >> nth=2'); await page.waitForTimeout(200);
  ok(await page.$eval('#eSheet', e => e.hidden), 'tapping a formation on the cue sheet jumps there');
  await page.selectOption('#followSel', 'crew'); await page.waitForTimeout(200);
  ok(!(await page.isVisible('#cueSheetBtn')), 'no cue sheet button for stage crew');
  ok((await page.textContent('#cue')).includes('take Chair A off'), 'stage crew view lists the next prop job');
  await page.evaluate(() => window.scrollTo(0, 99999)); await page.waitForTimeout(150);
  if (shots) await page.screenshot({ path: path.join(shots, `player-bottom-${ENGINE}.png`), fullPage: false });

  await page.goBack(); await page.waitForSelector('#libView:not([hidden])');
  ok(true, 'Back returns to the list');

  // New in 0.2: stage size and spike numbers, facing, staggered timing, curved paths, formation notes, 3D view
  await page.setInputFiles('#openFile', path.join(__dirname, 'fixtures', 'spotlight-features.dance'));
  await page.waitForFunction(() => document.querySelectorAll('.song').length === 2);
  await page.click('.song:has-text("new features") [data-a="open"]');
  await page.waitForFunction(() => document.getElementById('tDur').textContent === '1:07', null, { timeout: 20000 });
  await page.selectOption('#followSel', 'd0');
  for (let i = 0; i < 3; i++) await page.click('#nextBtn');
  await page.waitForTimeout(250);
  const cue1 = (await page.textContent('#cue')).replace(/\s+/g, ' ');
  ok(cue1.includes('start moving on Verse 2, count 7') && cue1.includes('curved path'), `staggered timing and curved path show in the cue (${cue1.slice(0, 160)})`);
  const marks = await page.$$eval('#stageSvg .st-static text', t => t.map(x => x.textContent));
  ok(marks.includes('7') && !marks.includes('8'), 'a 30 ft stage with marks every 2 ft is numbered 1 to 7');
  ok((await page.$$('#stageSvg .st-dyn path[stroke-dasharray]')).length >= 1, "the dancer's next path is drawn");
  await page.click('#nextBtn'); await page.click('#nextBtn'); await page.waitForTimeout(250);   // Verse 3: Two lines
  const cue2 = await page.textContent('#cue');
  ok(cue2.includes('facing stage left') && cue2.includes('Front row stays low'), `facing and the formation note show (${cue2.replace(/\s+/g, ' ').slice(0, 200)})`);
  const top0 = await page.$eval('#floorBox', e => Math.round(e.getBoundingClientRect().height));   // the controls are pinned to the screen, so check the stage keeps its size
  await page.click('#floorBox [data-view="3d"]'); await page.waitForTimeout(400);
  ok(await page.isVisible('#stage3d') && !(await page.isVisible('#stageSvg')), '3D view replaces the flat stage');
  const painted = await page.$eval('#stage3d', c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 400) if (d[i] + d[i+1] + d[i+2] > 60) n++; return n; });
  ok(painted > 50, '3D view draws the stage and dancers');
  {
    // dancers act out the moves named in the notes ("single pirouette R from 4th on 5-6")
    const m = await page.evaluate(() => {
      const plan = SMotion.plan('Step touch 1-2, Pirouette 3-4, Sauté 5, Fan kick 6, Arms up 7-8').map(x => x.name + '@' + x.start + '+' + x.len).join(' ');
      const p = SMotion.at({ 1: 'Pirouette 1-2' }, 1, 1.5, 8), none = SMotion.at({ 1: 'Smile and breathe' }, 1, 1, 8);
      return { plan, spin: p && p.spin, none, es: SMotion.plan('Giro 1-2').length };
    });
    ok(m.plan === 'Step touch@0+2 Pirouette@2+2 Sauté@4+1 Fan kick@5+1 Arms up@6+2', `moves and counts are read from a note (${m.plan})`);
    const cov = await page.evaluate(() => {
      const counts = new Set(['on 1', '1-2', '3-4', '5-6', '7-8', '&', 'a', 'and hold', 'x2', 'x4']);
      const known = new Set(SMotion.NAMES.map(n => n.toLowerCase())), missing = SMoves.CATS.flatMap(c => c.moves).filter(n => !counts.has(n) && !known.has(n.toLowerCase()));
      const back = SMotion.at({ 1: 'Face back 1-2' }, 1, 1.9, 8), side = SMotion.plan('Step touch 1-2, other side 3-4')[1];
      // no sudden jumps anywhere in a busy 8-count
      let worst = 0, prev = null; const note = 'Walk 1, Pirouette, Sit 4, Get up 5, Face back 6, Arms up 7, Hold 8';
      for (let w = 0; w < 8; w += 0.02) { const q = SMotion.at({ 1: note }, 1, w, 8); if (prev) worst = Math.max(worst, Math.abs(q.dy - prev.dy) * 40, ...['lh', 'rh', 'la', 'ra'].flatMap(k => q[k].map((x, i) => Math.abs(x - prev[k][i]) / 6))); prev = q; }
      return { missing, face: back.face, fw: back.fw, side: side && side.name + (side.mirror ? ' mirrored' : ''), worst: Math.round(worst) };
    });
    ok(cov.missing.length === 0, `every move in the Dance moves list can be acted out (${cov.missing.join(', ')})`);
    ok(cov.face === 180 && cov.fw > 0.9 && cov.side === 'Step touch mirrored', `facings and "other side" work (${cov.face}, ${cov.side})`);
    ok(cov.worst <= 12, `moves flow into each other without jumps (${cov.worst})`);
    ok(m.spin < -100 && m.none === null && m.es === 1, `a pirouette turns the dancer, notes with no moves leave the figure alone (${m.spin})`);
  }
  {
    // the "Moves in 3D" button turns the acting out off and on, and is remembered
    ok(await page.isVisible('#floorBox .mo-btn'), 'a Moves in 3D button shows on the 3D view');
    await page.click('#floorBox .mo-btn');
    const off = await page.evaluate(() => [SMotion.on, localStorage.getItem('motion3d'), document.querySelector('.mo-btn').getAttribute('aria-pressed')].join());
    await page.click('#floorBox .mo-btn');
    ok(off === 'false,off,false' && await page.evaluate(() => SMotion.on), `the Moves in 3D button turns moves off and back on (${off})`);
    // 3D options (try-outs)
    await page.click('#floorBox .v3-btn'); await page.waitForSelector('#floorBox .v3-panel:not([hidden])');
    for (const sel of ['[data-k="view"] [data-v="mirror"]', '[data-k="preset"] [data-v="follow"]', '[data-k="preset"] [data-v="top"]', '[data-k="preset"] [data-v="aud"]', '[data-k="view"] [data-v="front"]']) { await page.click('#floorBox .v3-panel ' + sel); await page.waitForTimeout(120); }
    await page.click('#floorBox .v3-panel [data-a="slow"]'); await page.waitForTimeout(200);
    ok((await page.textContent('#speedBadge')).includes('50') && await page.evaluate(() => JSON.parse(localStorage.getItem('view3d')).preset === 'aud'), '3D options: views and cameras switch, and Slow loop plays this 8-count at half speed');
    await page.evaluate(() => { const r = document.querySelector('input[name="speed"][value="1"]'); r.checked = true; r.dispatchEvent(new Event('change')); });
    await page.click('#floorBox .v3-btn'); await page.waitForTimeout(100);
  }
  ok(top0 === await page.$eval('#floorBox', e => Math.round(e.getBoundingClientRect().height)) && await page.isVisible('#playBtn'), 'switching to 3D does not move the controls');
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(150);
  if (shots) await page.screenshot({ path: path.join(shots, `player-3d-${ENGINE}.png`) });
  await page.click('#floorBox [data-view="aud"]');
  ok(!(await page.isVisible('#floorBox .mo-btn')), 'the Moves in 3D button hides with the flat stage');

  // Film yourself (Chromium's fake camera)
  if (ENGINE === 'chromium'){
    ok(await page.isChecked('#camFront'), 'the front camera is the default');
    await page.click('#recBtn'); await page.waitForTimeout(300);
    ok(await page.$eval('#takeVid', v => v.classList.contains('mirror')), 'the front camera preview is mirrored, like a mirror');
    await page.click('label[for="camBack"]'); await page.waitForTimeout(600);
    ok(!(await page.$eval('#takeVid', v => v.classList.contains('mirror'))) && !!(await page.$eval('#takeVid', v => v.srcObject && v.srcObject.active)), 'switching to the back camera while getting in place swaps the preview (not mirrored)');
    await page.waitForSelector('#recBadge:not([hidden])', { timeout: 15000 });
    ok(await page.isVisible('#takeVid'), 'the camera shows in the top area while filming');
    ok(await page.isDisabled('#camFront'), 'the camera can\'t be switched mid-recording');
    await page.waitForTimeout(3000);
    await page.click('#recBtn');
    await page.waitForSelector('.take', { timeout: 10000 });
    ok((await page.textContent('#takes')).includes('Run 1'), 'the filmed run is saved');
    await page.click('.take [data-w]'); await page.waitForTimeout(500);
    ok(await page.isVisible('#takeVid') && (await page.textContent('.take [data-w]')) === 'Stop watching', 'Watch shows your run next to the counts');
    ok(!(await page.$eval('#takeVid', v => v.classList.contains('mirror'))), 'a back-camera run plays back unmirrored');
    await page.click('#playBtn'); await page.waitForTimeout(4200);
    const vt = await page.$eval('#takeVid', v => v.currentTime);
    ok(vt > 0.5, `your run plays in time with the music (${vt.toFixed(1)} s in)`);
    await page.click('#playBtn'); await page.waitForTimeout(200);
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(150);
    if (shots) await page.screenshot({ path: path.join(shots, `player-compare-${ENGINE}.png`) });
    // a note on the run: draw and type on the paused picture
    await page.click('.take [data-mk]'); await page.waitForSelector('.mk-editor');
    const nb = await page.$eval('.mk-canvas', c => { const r = c.getBoundingClientRect(); return {x:r.left, y:r.top, w:r.width, h:r.height}; });
    await page.mouse.move(nb.x + nb.w*0.3, nb.y + nb.h*0.25); await page.mouse.down(); await page.mouse.move(nb.x + nb.w*0.6, nb.y + nb.h*0.4, {steps:8}); await page.mouse.up();
    await page.fill('.mk-text', 'Turn out more'); await page.click('.mk-bar [data-a="save"]'); await page.waitForTimeout(300);
    ok((await page.textContent('#takes')).includes('Turn out more') && !(await page.$eval('#markLayer', c => c.hidden)), 'a note drawn on the run is saved and shows on the picture');
    if (shots) await page.screenshot({ path: path.join(shots, `run-note-${ENGINE}.png`) });
    ok(await page.isVisible('#drawBtn'), 'a Draw button sits on the picture while watching your run');
    await page.click('.take [data-w]');
    // Save the run as a video with the counts on it, in slow motion
    await page.click('.take [data-x]'); await page.waitForTimeout(200);
    ok(await page.isVisible('#xSheet'), 'Save opens the video options');
    ok(!(await page.isChecked('#xMirror')), 'saving a back-camera run starts unmirrored');
    await page.click('label[for="xs50"]'); await page.click('#xGo');
    await page.waitForSelector('#xDone:not([hidden])', { timeout: 60000 });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#xSave')]);
    const out = path.join(require('os').tmpdir(), dl.suggestedFilename()); await dl.saveAs(out);
    const vb = fs.readFileSync(out);
    ok(vb.length > 20000 && /50pct\.(mp4|webm)$/.test(dl.suggestedFilename()), `the run saves as a 50% speed video with counts (${dl.suggestedFilename()}, ${Math.round(vb.length/1024)} KB)`);
    if (shots) fs.copyFileSync(out, path.join(shots, dl.suggestedFilename().replace(/^.*(\.\w+)$/, 'exported-run$1')));
    await page.click('#xDoneClose');
  }

  // Persistence
  await page.goBack(); await page.waitForSelector('#libView:not([hidden])');
  await page.reload(); await page.waitForSelector('.song');
  ok((await page.$$('.song')).length === 2, 'the numbers are still there after restarting');
  // spoken counts: both built-in voices load, and a recording of someone saying the counts is cut into words
  const vc = await page.evaluate(async () => {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const man = await SVoice.load(ac, 'enM') && await SVoice.load(ac, 'esM');
    const en = await SVoice.load(ac, 'en'), es = await SVoice.load(ac, 'es');
    // at a fast tempo the faster copy of the word is used, never a pitch change
    await SVoice.load(ac, 'en'); const quick = SVoice.say(ac, 7, ac.currentTime + 0.05, 0.3), slow = SVoice.say(ac, 7, ac.currentTime + 0.5, 2);
    const natural = quick.playbackRate.value === 1 && quick.buffer.duration < slow.buffer.duration;
    // a pretend recording: the eight English words with half a second of quiet between them
    await SVoice.load(ac, 'en'); const words = await Promise.all(SVoiceData.en.slice(0, 8).map(b => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return SVoice.decode(ac, u.buffer); }));
    const sr = words[0].sampleRate, gap = Math.round(sr * 0.5), len = words.reduce((a, w) => a + w.length + gap, gap), buf = new AudioBuffer({length:len, sampleRate:sr, numberOfChannels:1}), d = buf.getChannelData(0);
    let at = gap; words.forEach(w => { d.set(w.getChannelData(0), at); at += w.length + gap; });
    const parts = SVoice.split(buf, 8), wrong = SVoice.split(buf, 6);
    let found = 0; for (let n = 2; n <= 16 && !found; n++) if (SVoice.split(buf, n)) found = n;   // for the failure message
    const lens = words.map(w => Math.round(w.duration * 1000));
    const back = parts && SVoice.unpack(SVoice.pack(parts[0]));
    return {man, natural, en, es, parts: parts ? parts.length : 0, wrong, back: back ? back.length > 1000 : false, found, sr, ctx: ac.sampleRate, lens};
  });
  ok(vc.en && vc.es, 'the built-in English and Spanish counting voices load');
  ok(vc.man, "the man's voice loads in English and Spanish");
  ok(vc.natural, 'at fast tempos a word switches to its faster copy and keeps its natural pitch');
  ok(vc.parts === 8 && vc.wrong === null && vc.back, 'a recording of "one … eight" is cut into 8 counts (and a wrong number is refused)' + (vc.parts === 8 ? '' : ` [${JSON.stringify(vc)}]`));
  await page.click('.song [data-a="open"] >> nth=0'); await page.waitForTimeout(600);
  await page.evaluate(() => { window.__said = []; const s = SVoice.say; SVoice.say = (ac, n, w) => { window.__said.push(n); return s(ac, n, w); }; });
  await page.click('#voiceBtn'); await page.click('#playBtn'); await page.waitForTimeout(7000); await page.click('#playBtn');
  const said = await page.evaluate(() => window.__said);
  ok(said.length >= 6 && said.slice(0, 6).join(',') === '5,6,7,8,1,2', `Spoken counts says the count-off and keeps counting (${said.join(',')})`);
  await page.click('#voiceBtn');
  await page.click('#voiceSetBtn'); await page.waitForTimeout(150);
  ok((await page.textContent('#eTitle')) === 'Spoken counts' && (await page.$$('#vcWhich option')).length === 5, 'Voice… lets you choose the voice or record your own');
  await page.click('#eClose');

  // Español: the library, player and sheets switch over; dancer names and notes stay as written
  await page.click('#backBtn').catch(() => {}); await page.waitForTimeout(300);
  await page.selectOption('select[data-lang-picker]', 'es'); await page.waitForLoadState('load'); await page.waitForSelector('.song'); await page.waitForTimeout(400);
  const libEs = await page.textContent('body');
  ok(await page.evaluate(() => document.documentElement.lang) === 'es' && /Abrir|canciones/i.test(libEs), 'choosing Español switches the phone app to Spanish');
  await page.click('.song [data-a="open"] >> nth=0'); await page.waitForTimeout(800);
  await page.click('#voiceSetBtn'); await page.waitForTimeout(150);
  ok((await page.textContent('#eTitle')) === 'Tiempos en voz alta' && await page.$eval('#vcWhich', s => s.value) === 'es', 'sheets are in Spanish and counts use the Spanish voice');
  await page.click('#eClose');
  if (process.env.MISSING) console.log(JSON.stringify(await page.evaluate(() => SI18N.missing()), null, 1));
  await page.evaluate(() => localStorage.setItem('lang', 'en'));
  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
