// Smoke test: launches the real Electron app, opens the demo, saves a .dance file,
// opens it again, and saves the printout as a PDF. Native dialogs are stubbed.
// Run: npm test   (needs the `playwright` package; on Linux run under xvfb-run)
const { _electron: electron } = require('playwright');
const path = require('path');
const fs = require('fs');
const os = require('os');
const AdmZip = require('adm-zip');

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'workbook-'));
  const danceDir = path.join(tmp, 'SI Dance Files');   // the shared folder every studio app saves .dance files to (SI_DANCE_DIR stands in for Documents/SI Dance Files)
  const sharePath = path.join(danceDir, 'Spotlight.dance'), pdfPath = path.join(tmp, 'Spotlight.pdf');
  const app = await electron.launch({ executablePath: require('electron'), args: [path.join(__dirname, '..'), '--no-sandbox', `--user-data-dir=${path.join(tmp, 'profile')}`], env: { ...process.env, SI_DANCE_DIR: danceDir } });
  const win = await require('./main-window')(app);
  const errors = []; win.on('pageerror', e => errors.push(e.message));
  const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond && process.env.CI) console.log('::error::' + String(msg).replace(/\r?\n/g, ' ')); if (!cond) process.exitCode = 1; };

  await win.waitForSelector('.card');
  let wins = [];
  for (let i = 0; i < 80; i++) {   // up to 20 s on a slow machine
    wins = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map(w => ({ url: w.webContents.getURL(), shown: w.isVisible() })));
    if (wins.length === 1 && wins[0].shown) break;
    await new Promise(r => setTimeout(r, 250));
  }
  const sawSplash = await app.evaluate(() => !!global.splashOpened);
  ok(sawSplash && wins.length === 1 && wins[0].shown && /index\.html/.test(wins[0].url), `a startup window shows the progress, then closes when the main window opens (${JSON.stringify(wins)})`);
  ok((await win.textContent('#libCount')).includes('1 project'), 'library starts with the demo project');
  const bar = await win.evaluate(() => { const n = document.querySelector('#stepSlot .si-steps'); return n && [...n.querySelectorAll('button')].map(b => b.textContent + (b.classList.contains('here') ? '*' : '')).join(); });
  ok(bar === 'Music,Dance*,Practise,Show', `the studio step bar shows the Workbook as step 2, Dance (${bar})`);
  await win.click('#stepSlot [data-step=practise]'); await win.waitForTimeout(150);
  ok(/Open a song first/.test(await win.textContent('.si-step-card')), 'with no song open, Practise says to open a song first');
  await win.keyboard.press('Escape');
  await win.click('.card [data-a="open"]');
  await win.waitForFunction(() => document.getElementById('tDur').textContent === '1:07', null, { timeout: 20000 });
  ok(true, 'demo project opens with its 1:07 track');
  { // the time ruler along the bottom of the timeline, like the Music Editor's: a dark strip with light time marks
    const r = await win.evaluate(() => { const c = document.getElementById('timeline'), g = c.getContext('2d'), d = devicePixelRatio || 1, h = Math.round(16 * d);
      const px = g.getImageData(0, c.height - h, c.width, h).data; let light = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 140 && px[i + 1] > 140) light++; return { light, h: c.getBoundingClientRect().height }; });
    ok(r.h >= 86 && r.light > 30, `a time ruler runs along the bottom of the timeline (${r.light} light pixels in its strip)`);
  }
  { // click and hold the timeline: the Music Editor's magnifying glass shows; dragging moves the playhead; letting go hides it
    const b = await win.locator('#timeline').boundingBox();
    await win.mouse.move(b.x + b.width * 0.3, b.y + b.height / 2); await win.mouse.down(); await win.waitForTimeout(150);
    await win.mouse.move(b.x + b.width * 0.5, b.y + b.height / 2, { steps: 4 }); await win.waitForTimeout(150);
    const held = await win.evaluate(() => { const l = document.querySelector('.si-loupe'); return { shown: !!l && l.style.display === 'block' }; });
    const tNow = await win.evaluate(() => document.getElementById('tCur') && document.getElementById('tCur').textContent);
    await win.mouse.move(b.x + 0.5, b.y + b.height / 2, { steps: 3 }); await win.mouse.up(); await win.waitForTimeout(150);
    const gone = await win.evaluate(() => document.querySelector('.si-loupe').style.display === 'none');
    ok(held.shown && gone && /^0:3/.test(tNow), `holding the timeline shows the magnifying glass, letting go hides it (at ${tNow})`);
  }

  for (let i = 0; i < 4; i++) await win.click('#nextBtn');
  await win.waitForTimeout(300);
  ok((await win.textContent('#noteNow')).includes('pirouette'), 'rehearse view shows the note for Verse 2');
  ok((await win.textContent('#rFormName')) === 'Walk into V', 'rehearse view shows the live formation');

  // Repeat sections: Verse through Chorus, 2 times
  await win.selectOption('#repFrom', '1'); await win.selectOption('#repTo', '2'); await win.selectOption('#repTimes', '2');
  await win.uncheck('#repCountIn'); await win.click('#repGo'); await win.waitForTimeout(300);
  ok((await win.textContent('#loopChip')).includes('Repeat: Verse to Chorus (1 of 2)'), 'repeat Verse through Chorus 2 times is set');
  ok((await win.textContent('#repGo')) === 'Stop repeating', 'repeat button switches to Stop repeating');
  await win.click('#repGo'); await win.waitForTimeout(200);
  ok(await win.$eval('#loopChip', e => e.hidden), 'Stop repeating clears the repeat');
  await win.click('#playBtn').catch(() => {}); await win.waitForTimeout(100); await win.click('#playBtn').catch(() => {});

  // Props: the demo brings two chairs on for the Bridge
  await win.click('[data-tab="forms"]');
  await win.click('.fchip:has-text("Bridge rows")'); await win.waitForTimeout(400);
  ok((await win.$$('#plist .prow')).length === 2, 'demo has two props');
  ok((await win.$$('#fStage [data-prop]')).length === 2, 'both chairs are drawn on the stage in Bridge rows');
  const movers = await win.$$eval('#plist select[data-a="who"]', s => s.map(x => x.options[x.selectedIndex].text));
  ok(movers.length === 2 && movers.every(m => m && m !== 'Nobody chosen'), `each chair has a dancer moving it (${movers.join(', ')})`);
  ok((await win.textContent('#wCount')) === 'All clear', 'spacing and prop checks are all clear');
  await win.selectOption('#propKind', 'box'); await win.click('#addProp'); await win.waitForTimeout(300);
  ok((await win.$$('#plist .prow')).length === 3, 'adding a prop works');
  ok((await win.textContent('#wlist')).includes('Nobody is set to move Box 1'), 'a new prop with no mover is flagged');
  await win.selectOption('#plist .prow.sel select[data-a="who"]', 'crew'); await win.waitForTimeout(200);
  ok(!(await win.textContent('#wlist')).includes('Nobody is set to move Box 1'), 'choosing stage crew clears the flag');
  await win.click('#plist .prow.sel [data-a="del"]'); await win.waitForTimeout(200);
  ok((await win.$$('#plist .prow')).length === 2, 'removing a prop works');
  await win.click('[data-tab="share"]'); await win.waitForTimeout(300);
  ok((await win.textContent('#paper')).includes('Bring Chair A on from stage right'), 'printout lists who moves which prop');

  // 0.10: shapes, fewest crossings, mirror view, undo/redo
  await win.click('[data-tab="forms"]'); await win.click('.fchip:has-text("Bridge rows")'); await win.waitForTimeout(400);
  const posNow = () => win.evaluate(() => JSON.stringify(wbCur.formations.find(f => f.name === 'Bridge rows').pos));
  const before = await posNow();
  await win.selectOption('#fShape', 'circle'); await win.click('#fShapeGo'); await win.waitForTimeout(600);
  const circ = await posNow();
  ok(circ !== before && (await win.evaluate(() => { const p = Object.values(wbCur.formations.find(f => f.name === 'Bridge rows').pos); let m = 99; for (let i = 0; i < p.length; i++) for (let j = i+1; j < p.length; j++) m = Math.min(m, Math.hypot(p[i][0]-p[j][0], p[i][1]-p[j][1])); return m; })) >= 2, 'Apply shape puts everyone in a circle, at least 2 ft apart');
  await win.click('#fUncross'); await win.waitForTimeout(600);
  ok(await win.evaluate(() => { const F = wbCur.formations, i = F.findIndex(f => f.name === 'Bridge rows'), a = F[i-1].pos, b = F[i].pos, ids = Object.keys(b), d = (x, y) => (x[0]-y[0])**2 + (x[1]-y[1])**2;
    for (const x of ids) for (const y of ids) if (x < y && a[x] && a[y] && d(a[x], b[y]) + d(a[y], b[x]) < d(a[x], b[x]) + d(a[y], b[y]) - 1e-6) return false; return true; }), 'Fewest crossings leaves no pair that would travel less by swapping');
  await win.click('#fStageWrap [data-view="mir"], .view-toggle [data-view="mir"] >> nth=-1').catch(async () => win.click('.view-toggle [data-view="mir"] >> nth=-1'));
  await win.waitForTimeout(300);
  ok((await win.textContent('#fStage')).includes('MIRROR (FRONT)'), 'Mirror view labels the front as the mirror');
  await win.click('.view-toggle [data-view="aud"] >> nth=-1');
  let undos = 0;
  while (undos < 4 && await posNow() !== before && !(await win.$eval('#undoBtn', b => b.disabled))){ await win.click('#undoBtn'); await win.waitForTimeout(300); undos++; }
  ok(await posNow() === before, 'Undo puts Bridge rows back as it was');
  await win.click('#redoBtn'); await win.waitForTimeout(300);
  ok(await posNow() === circ, 'Redo brings the circle back');
  await win.click('#undoBtn'); await win.waitForTimeout(300);
  // spoken counts
  await win.click('[data-tab="rehearse"]'); await win.click('#voiceSetBtn'); await win.waitForTimeout(200);
  ok(await win.isVisible('#voicePanel #vcWhich') && await win.evaluate(async () => SVoice.load(new AudioContext(), 'es')), 'Voice… opens the spoken-count settings and the Spanish voice loads');
  await win.click('#voiceSetBtn');
  // 0.4: shared stage engine is the same file in both apps
  ok(fs.readFileSync(path.join(__dirname, '..', 'app', 'stagecore.js'), 'utf8') === fs.readFileSync(path.join(__dirname, '..', 'mobile', 'www', 'stagecore.js'), 'utf8'), 'app/stagecore.js and mobile/www/stagecore.js are identical (npm run sync-core)');
  // sections suggested from the music
  await win.click('[data-tab="counts"]'); await win.click('#suggestBtn');
  await win.waitForFunction(() => !document.getElementById('secSuggest').textContent.includes('Listening'), null, { timeout: 30000 });
  const sug = (await win.textContent('#secSuggest')).replace(/\s+/g, ' ');
  ok(['Intro from 8-count 1', 'Verse from 8-count 3', 'Chorus from 8-count 7', 'Bridge from 8-count 11', 'Final chorus from 8-count 13'].every(t => sug.includes(t)), `sections suggested from the demo music match its real sections (${sug.slice(0, 160)})`);
  await win.click('#sugNo');
  // dance moves: tap moves to add them to the note you were writing in
  const nb = await win.$eval('#sheet textarea', t => t.id);
  await win.fill('#' + nb, 'Walk in'); await win.click('#' + nb); await win.click('#movesBtn'); await win.waitForSelector('.mv-sheet');
  await win.click('.mv-cats [data-cat="2"]'); await win.click('.mv-list [data-m="Pirouette"]'); await win.click('.mv-cats [data-cat="0"]'); await win.click('.mv-list [data-m="5-6"]');
  const nv = await win.$eval('#' + nb, t => t.value);
  ok(nv === 'Walk in, Pirouette, 5-6' && await win.evaluate(id => wbCur.notes[+id.slice(4)], nb) === nv, `Dance moves adds moves to the note and saves it ("${nv}")`);
  await win.click('.mv-head [data-mv="done"]'); ok(!(await win.$('.mv-sheet')), 'Done closes the moves list');
  // curve a path, turn a dancer, stagger the move
  // make sure nothing is playing (the stage redraws while the music moves, which slower machines can catch mid-click)
  await win.evaluate(() => { if (!wbAud.paused) document.getElementById('playBtn').click(); wbAud.pause(); });
  await win.waitForFunction(() => wbAud.paused, null, { timeout: 5000 });
  await win.click('[data-tab="forms"]'); await win.click('.fchip:has-text("Two lines")'); await win.waitForTimeout(300);
  await win.click('#fStage [data-id="d0"]'); await win.waitForTimeout(200);
  const hb = await (await win.$('#fStage [data-handle]')).boundingBox();
  await win.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await win.mouse.down(); await win.mouse.move(hb.x + 70, hb.y - 40, { steps: 6 }); await win.mouse.up(); await win.waitForTimeout(200);
  ok(!!(await win.$('#straightBtn')), 'dragging the path handle curves the path');
  await win.click('#faceR'); await win.click('#faceR'); await win.waitForTimeout(150);
  ok((await win.textContent('.face-txt')) === 'Facing stage left', 'turning a dancer twice to the right faces stage left');
  await win.selectOption('#stagOrder', 'front'); await win.waitForTimeout(200);
  ok((await win.textContent('#fPanel')).includes('Staggered:'), 'front row first staggers the move');
  // stage settings
  await win.selectOption('#stPreset', 'studio'); await win.selectOption('#stSpike', '2'); await win.selectOption('#stLabels', 'ones'); await win.waitForTimeout(200);
  const marks = await win.$$eval('#fStage .st-static text', t => t.map(x => x.textContent));
  ok(marks.includes('7') && !marks.includes('8') && (await win.textContent('#stSizeTxt')) === '30 × 20 ft', 'a 30 × 20 ft studio with marks every 2 ft is numbered 1 to 7');
  ok((await win.textContent('#wlist')).includes('off the stage'), 'dancers outside a smaller stage are flagged');
  await win.selectOption('#stPreset', 'standard'); await win.selectOption('#stSpike', '4'); await win.selectOption('#stLabels', 'pairs'); await win.waitForTimeout(200);
  // 3D view
  await win.click('#tab-forms [data-view="3d"]'); await win.waitForTimeout(400);
  const lit = await win.$eval('#tab-forms canvas.stage3d', c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 400) if (d[i] + d[i+1] + d[i+2] > 60) n++; return n; });
  ok(lit > 50 && !(await win.isVisible('#fStage')), '3D view draws the stage from the audience');
  ok(await win.isVisible('#tab-forms .mo-btn'), 'a Moves in 3D button shows on the 3D view');
  await win.click('#tab-forms .mo-btn');
  ok(await win.evaluate(() => !SMotion.on && localStorage.getItem('motion3d') === 'off'), 'the Moves in 3D button turns moves off');
  await win.click('#tab-forms .mo-btn');
  ok(await win.evaluate(() => SMotion.on), 'and back on');
  // 3D options (try-outs): every view, camera and switch draws without errors
  ok(await win.isVisible('#tab-forms .v3-btn'), 'a 3D options button shows on the 3D view');
  await win.click('#tab-forms .v3-btn'); await win.waitForSelector('#tab-forms .v3-panel:not([hidden])');
  for (const sel of ['[data-k="view"] [data-v="mirror"]', '[data-k="view"] [data-v="back"]', '[data-k="view"] [data-v="front"]', '[data-k="preset"] [data-v="top"]', '[data-k="preset"] [data-v="wings"]', '[data-k="preset"] [data-v="follow"]', '[data-k="preset"] [data-v="aud"]']) {
    await win.click('#tab-forms .v3-panel ' + sel); await win.waitForTimeout(150); }
  for (const k of ['counts', 'trails', 'warn', 'fancy']) { await win.click(`#tab-forms .v3-panel input[data-k="${k}"]`); await win.waitForTimeout(120); await win.click(`#tab-forms .v3-panel input[data-k="${k}"]`); }
  const v3 = await win.evaluate(() => JSON.parse(localStorage.getItem('view3d')));
  const lit2 = await win.$eval('#tab-forms canvas.stage3d', c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 400) if (d[i] + d[i+1] + d[i+2] > 60) n++; return n; });
  ok(v3 && v3.preset === 'aud' && !v3.mirror && !v3.back && v3.counts && v3.fancy && lit2 > 50, 'mirror, from behind, overhead, wings, follow and the show switches all draw and are remembered');
  await win.click('#tab-forms .v3-panel [data-a="slow"]'); await win.waitForTimeout(200);
  ok(await win.evaluate(() => wbAud.playbackRate === 0.5) && (await win.textContent('#speedBadge')).includes('50%'), 'Slow loop plays this 8-count at half speed');
  await win.evaluate(() => document.getElementById('repGo').click());   // clear the loop
  await win.evaluate(() => { const r = document.querySelector('input[name="speed"][value="1"]'); if (r) { r.checked = true; r.dispatchEvent(new Event('change')); } });
  await win.click('#tab-forms .v3-btn'); await win.waitForTimeout(100);
  await win.click('#tab-forms .v3-btn'); await win.click('#tab-forms .v3-panel [data-a="video"]'); await win.waitForTimeout(300);
  ok(await win.isVisible('#vMake') && await win.$eval('#vView', s => s.value) === '3d', 'Save 3D video opens the video maker set to 3D');
  await win.click('[data-tab="forms"]'); await win.waitForTimeout(200);
  // a dancer's 3D look
  await win.click('#dlist .drow .dot'); await win.waitForTimeout(200); if (!(await win.isVisible('.look3d'))) { await win.click('#dlist .drow .dot'); } await win.waitForSelector('.look3d');
  await win.selectOption('.look3d select[data-look="outfit"]', 'tutu'); await win.waitForTimeout(150);
  await win.click('.look3d [data-look="hair"] button:nth-child(7)'); await win.waitForTimeout(150);
  ok(await win.evaluate(() => wbCur.dancers[0].look && wbCur.dancers[0].look.outfit === 'tutu' && /^#/.test(wbCur.dancers[0].look.hair)), 'a dancer can get a tutu and a hair colour for 3D');
  if (await win.isVisible('.look3d')) await win.click('#dlist .drow .dot'); await win.waitForTimeout(100);
  await win.click('#tab-forms [data-view="aud"]');
  // saved class
  await win.selectOption('#rosterSel', 'save'); await win.fill('#rosterName', 'Jazz Tuesday'); await win.click('#rosterOk'); await win.waitForTimeout(300);
  ok((await win.$$eval('#rosterSel option', o => o.map(x => x.textContent))).includes('Add Jazz Tuesday (8)'), 'dancers can be saved as a class');
  await win.click('[data-tab="share"]'); await win.waitForTimeout(300);

  await app.evaluate(({ dialog }, p) => { dialog.showSaveDialog = async (_w, o) => { global.lastSaveAt = o.defaultPath; return { canceled: false, filePath: p }; }; }, sharePath);
  await win.click('[data-tab="share"]');
  await win.click('#makeShare');
  await win.waitForFunction(() => !document.getElementById('shareOut').hidden, null, { timeout: 10000 });
  const saveAt = await app.evaluate(() => global.lastSaveAt);
  ok(path.dirname(saveAt) === danceDir && fs.existsSync(danceDir), `saving a .dance starts in the shared SI Dance Files folder (${saveAt})`);
  await win.waitForFunction(() => !document.getElementById('shareOut').hidden, null, { timeout: 10000 });
  const zip = new AdmZip(sharePath), data = JSON.parse(zip.readAsText('project.json'));
  ok(data.app === 'choreo-workbook' && data.format === 1, '.dance file is a zip with project.json');
  ok(data.project.formations.length === 8 && Object.keys(data.project.notes).length === 16, '.dance file holds 8 formations and 16 notes');
  ok(Array.isArray(data.project.props) && data.project.props.length === 2, '.dance file holds the props');
  const tl = data.project.formations.find(f => f.name === 'Two lines');
  ok(tl.paths && tl.paths.d0 && tl.face && tl.face.d0 === 90 && tl.timing && data.project.stage && data.project.stage.w === 36, '.dance file holds curved paths, facing, timing and the stage');
  ok(data.studio && data.studio.kind === 'teacher' && /Workbook/.test(await win.textContent('#shareMsg')), 'a teacher copy says so and what to do next');
  await win.click('#stepSlot [data-step=show]'); await win.waitForTimeout(150);
  await win.click('.si-step-card .si-step-go'); await win.waitForTimeout(200);
  ok(await win.evaluate(() => document.getElementById('shareFor').value === 'show' && !document.getElementById('tab-share').hidden && !document.querySelector('.si-step-card')), 'the step bar\'s Show button gets a show copy ready on Share & print');
  // a practice copy for one dancer, for SI Class Player
  await win.selectOption('#shareFor', 'student');
  const firstDancer = await win.$eval('#shareDancer', s => s.options[1] && s.options[1].value);
  await win.selectOption('#shareDancer', firstDancer); await win.click('#makeShare'); await win.waitForTimeout(800);
  const st = JSON.parse(new AdmZip(sharePath).readAsText('project.json')).studio;
  ok(st && st.kind === 'student' && st.dancer === firstDancer && /Class Player/.test(await win.textContent('#shareMsg')), `a practice copy for one dancer (${st && st.dancer}) points to SI Class Player`);
  await win.selectOption('#shareFor', 'teacher');

  await app.evaluate(({ dialog }, p) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: p }); }, pdfPath);
  await win.click('#pdfBtn');
  await win.waitForFunction(() => document.getElementById('printMsg').textContent.startsWith('Saved'), null, { timeout: 20000 });
  const pdf = fs.readFileSync(pdfPath);
  ok(pdf.slice(0, 4).toString() === '%PDF' && pdf.length > 20000, `printout saved as a PDF (${Math.round(pdf.length / 1024)} KB)`);

  // Video: 9:16 of the Intro
  const videoPath = path.join(tmp, 'Intro.mp4');
  await app.evaluate(({ dialog }, p) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: p }); }, videoPath);
  await win.click('label[for=vs916]'); await win.selectOption('#vFrom', '0'); await win.selectOption('#vTo', '0');
  await win.click('#vMake');
  await win.waitForFunction(() => !document.getElementById('vDone').hidden, null, { timeout: 120000 });
  const mp4 = fs.readFileSync(videoPath);
  ok(mp4.slice(4, 8).toString() === 'ftyp' && mp4.length > 100000, `video saved as an MP4 (${Math.round(mp4.length / 1024)} KB)`);
  const audioFmt = mp4.includes(Buffer.from('mp4a')) ? 'AAC (plays everywhere)' : mp4.includes(Buffer.from('Opus')) ? 'Opus (VLC, browsers, most players)' : 'none';
  console.log(`INFO video sound format on ${process.platform}: ${audioFmt}`);

  // Sync by file: the same number (same uid) is recognised, updated in place, or asked about
  await win.click('#backBtn');
  await win.waitForSelector('.card');
  await win.click('#importBtn');
  await win.waitForSelector('dialog.si-files .si-files-row', { timeout: 10000 });
  const listed = await win.$$eval('dialog.si-files .si-files-row .si-files-name', r => r.map(x => x.textContent));
  ok(listed.length === 1 && listed[0] === 'Spotlight' && /SI Dance Files/.test(await win.textContent('dialog.si-files .si-files-head')), `opening lists the SI Dance Files folder first (${listed.join(', ')})`);
  ok(await win.isVisible('dialog.si-files [data-a="browse"]'), 'the open window has "Look elsewhere…" for files in other places');
  await win.dblclick('dialog.si-files .si-files-row');
  await win.waitForFunction(() => document.getElementById('toast').textContent.includes('already have this version'), null, { timeout: 10000 });
  ok((await win.$$('.card')).length === 1, 'opening your own unchanged file is recognised, not added twice');
  ok(typeof data.project.uid === 'string' && data.project.updated > 0, '.dance file carries the number\'s id and version');
  const edited = path.join(tmp, 'Spotlight-edited.dance');
  const writeVersion = (file, patch) => { const z = new AdmZip(); z.addFile('project.json', Buffer.from(JSON.stringify({ ...data, project: { ...data.project, ...patch } }))); z.writeZip(file); };
  writeVersion(edited, { title: 'Spotlight (edited on phone)', updated: data.project.updated + 60000, base: data.project.updated });
  await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async (_w, o) => { global.lastOpenAt = o.defaultPath; return { canceled: false, filePaths: [p] }; }; }, edited);
  await win.click('#importBtn'); await win.click('dialog.si-files [data-a="browse"]');
  await win.waitForFunction(() => document.getElementById('toast').textContent.startsWith('Updated'), null, { timeout: 10000 });
  ok((await win.$$('.card')).length === 1 && (await win.textContent('#cards')).includes('Spotlight (edited on phone)'), 'a file edited elsewhere updates the number in place');
  ok(await app.evaluate(() => global.lastOpenAt) === danceDir, '"Look elsewhere…" opens the usual file picker, starting in SI Dance Files');
  // change it here too, then open another edited copy: both changed, so the app asks
  await win.click('.card [data-a="open"]'); await win.waitForSelector('#projView:not([hidden])');
  await win.fill('#pTitle', 'Spotlight (edited here)'); await win.waitForTimeout(400);
  await win.click('#backBtn'); await win.waitForSelector('.card');
  const other = path.join(tmp, 'Spotlight-other.dance');
  writeVersion(other, { title: 'Spotlight (edited by another teacher)', updated: data.project.updated + 120000, base: data.project.updated + 60000 });
  await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async (_w, o) => { global.lastOpenAt = o.defaultPath; return { canceled: false, filePaths: [p] }; }; }, other);
  await win.click('#importBtn'); await win.click('dialog.si-files [data-a="browse"]');
  await win.waitForSelector('#importAsk:not([hidden])', { timeout: 10000 });
  ok((await win.textContent('#importAskText')).includes('was changed on this PC and in the file'), 'when both copies changed, the app asks what to do');
  await win.click('#iaBoth');
  await win.waitForFunction(() => document.querySelectorAll('.card').length === 2, null, { timeout: 10000 });
  ok((await win.textContent('#cards')).includes('(from file)') && (await win.textContent('#cards')).includes('Received from a share file'), 'Keep both adds the file as a separate number');

  // library backup and restore
  const libPath = path.join(tmp, 'library.dancelib');
  await app.evaluate(({ dialog }, p) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: p }); dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }); }, libPath);
  await win.click('#backupBtn');
  await win.waitForFunction(() => document.getElementById('toast').textContent.startsWith('Backed up'), null, { timeout: 20000 });
  const lib = JSON.parse(new AdmZip(libPath).readAsText('library.json'));
  ok(lib.kind === 'library' && lib.projects.length === 2 && lib.rosters.length === 1, 'Back up library saves every song and saved class');
  const del = await win.$('.card:has-text("Received from a share file") [data-a="del"]'); await del.click(); await del.click();
  await win.waitForFunction(() => document.querySelectorAll('.card').length === 1);
  await win.click('#restoreBtn');
  await win.waitForFunction(() => document.querySelectorAll('.card').length === 2, null, { timeout: 10000 });
  ok((await win.textContent('#toast')).includes('1 new'), 'Restore brings back a deleted song');
  await win.selectOption('#libSort', 'az'); await win.waitForTimeout(300);
  const titles = await win.$$eval('.card h3', x => x.map(e => e.textContent));
  ok(titles.join('|') === [...titles].sort((a, b) => a.localeCompare(b)).join('|'), 'the library can be sorted A to Z');

  await win.screenshot({ path: path.join(tmp, 'library.png') });
  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log('Artifacts in ' + tmp);
  await app.close();
})().catch(e => { console.error(e); if (process.env.CI) console.log('::error::' + String(e && e.stack || e).replace(/\r?\n/g, ' ').slice(0, 900)); process.exit(1); });
