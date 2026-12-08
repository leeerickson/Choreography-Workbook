// Film-yourself test with a stand-in webcam: record a run, watch it in time with the music, make a 50% video
// with the counts drawn on it and save it; 25% speed is offered for playback and for the video maker.
// Run: node test/film-test.js   (on Linux put xvfb-run in front)
const { _electron: electron } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os');

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'workbook-film-'));
  const out = path.join(tmp, 'My run.mp4');
  const app = await electron.launch({ executablePath: require('electron'), args: [path.join(__dirname, '..'), '--no-sandbox', `--user-data-dir=${path.join(tmp, 'profile')}`, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const win = await app.firstWindow();
  const errors = []; win.on('pageerror', e => errors.push(e.message));
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

  await win.waitForSelector('.card'); await win.click('.card [data-a="open"]');
  await win.waitForFunction(() => document.getElementById('tDur').textContent === '1:07', null, { timeout: 20000 });
  ok(await win.isVisible('label[for="sp25"]') && (await win.$$eval('#vSpeed option', o => o.map(x => x.value))).includes('0.25'), '25% speed is offered for playback and in the video maker');
  await win.click('label[for="sp25"]'); await win.waitForTimeout(100);
  ok((await win.textContent('#speedBadge')) === '25% speed', 'choosing 25% slows playback to a quarter');
  await win.click('label[for="sp100"]');
  for (let i = 0; i < 4; i++) await win.click('#nextBtn');

  await win.click('#recBtn');
  await win.waitForSelector('#recBadge:not([hidden])', { timeout: 15000 });
  ok(await win.isVisible('#takeVid'), 'the webcam shows in the stage area while filming');
  await win.waitForTimeout(3000);
  await win.click('#recBtn');
  await win.waitForSelector('.take', { timeout: 10000 });
  ok((await win.textContent('#takes')).includes('Run 1'), 'the filmed run is saved');
  await win.click('.take [data-w]'); await win.waitForTimeout(400);
  await win.click('#playBtn'); await win.waitForTimeout(4200);
  const vt = await win.$eval('#takeVid', v => v.currentTime);
  ok(vt > 0.5, `the run plays in time with the music (${vt.toFixed(1)} s in)`);
  await win.click('#playBtn'); await win.waitForTimeout(200);
  await win.click('.take [data-w]');

  await app.evaluate(({ dialog }, p) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: p }); }, out);
  await app.evaluate(({ shell }) => { shell.showItemInFolder = () => {}; });
  await win.click('.take [data-x]');
  ok(await win.isVisible('#xSheet'), 'Save opens the video options');
  await win.click('label[for="xs50"]'); await win.click('#xGo');
  await win.waitForSelector('#xDone:not([hidden])', { timeout: 60000 });
  await win.click('#xSave');
  await win.waitForFunction(() => document.getElementById('toast').textContent.startsWith('Saved'), null, { timeout: 15000 });
  const saved = fs.readdirSync(tmp).find(f => /^My run\.(mp4|webm)$/.test(f));
  const size = saved ? fs.statSync(path.join(tmp, saved)).size : 0;
  ok(saved && size > 20000, `the 50% video with counts is saved (${saved}, ${Math.round(size/1024)} KB)`);
  ok(await win.isDisabled('#saveRefBtn'), 'Save video with counts for the choreography video waits until a video is added');
  // ghost overlay: with a choreography video showing, your run can sit see-through on top of it
  await win.evaluate(() => { const x = document.getElementById('xSheet'); if (x) x.hidden = true; });
  await win.evaluate(() => { wbCur.video = {name:'teacher.mp4', offset:0}; document.getElementById('vid').setAttribute('src', 'data:video/mp4;base64,'); });
  await win.click('.take [data-w]'); await win.waitForTimeout(300);
  ok(await win.isVisible('#ghostRow') && await win.$eval('#stage', s => s.classList.contains('split')), 'watching a run with the choreography video shows them side by side, with Compare options');
  await win.click('#ghostRow [data-g="over"]'); await win.waitForTimeout(200);
  ok(await win.$eval('#stage', s => s.classList.contains('ghost') && !s.classList.contains('split')) && Math.abs(await win.$eval('#takeVid', v => +getComputedStyle(v).opacity) - 0.5) < 0.01, 'Overlay puts your run see-through on top of the video');
  await win.fill('#ghostOp', '30'); await win.dispatchEvent('#ghostOp', 'input'); await win.waitForTimeout(100);
  ok(Math.abs(await win.$eval('#takeVid', v => +getComputedStyle(v).opacity) - 0.3) < 0.01, 'the See-through slider changes how faint your run is');
  await win.click('#ghostRow [data-g="side"]'); await win.click('.take [data-w]');
  await win.evaluate(() => { wbCur.video = null; document.getElementById('vid').removeAttribute('src'); });
  // personal cue sheet in the printout
  await win.click('[data-tab="share"]'); await win.waitForTimeout(300);
  const who = await win.$eval('#prCue', s => s.options[2] && s.options[2].text);
  await win.selectOption('#prCue', {index:2}); await win.waitForTimeout(200);
  ok(who && (await win.$$('#paper .pcue')).length === 1 && (await win.$$('#paper .pcue-item svg')).length > 0, `the printout can add a personal cue sheet (${who})`);
  await win.selectOption('#prCue', 'all'); await win.waitForTimeout(200);
  ok((await win.$$('#paper .pcue')).length === await win.evaluate(() => wbCur.dancers.length), 'Cue sheet for every dancer adds one page each');
  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await app.close();
})().catch(e => { console.error(e); process.exit(1); });
