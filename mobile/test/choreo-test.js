// "Choreograph for me" on the phone: a new number from a song, four dancers, then the app writes the steps and
// formations from the Edit screen; Undo takes them back. Usage: node test/choreo-test.js [screenshot-dir]
const playwright = require('playwright'), { devices } = playwright;
const ENGINE = process.env.ENGINE || 'chromium', DEVICE = process.env.DEVICE || 'Pixel 7';
const path = require('path'), http = require('http'), fs = require('fs'), os = require('os');
const www = path.join(__dirname, '..', 'www'), shots = process.argv[2];
const types = { '.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.woff2':'font/woff2', '.txt':'text/plain' };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wbauto-'));

// 48 seconds at 120 BPM: quiet 8-counts, then loud ones, then quiet again, so there are sections to fill
function makeSong(file){
  const sr = 22050, secs = 48, n = sr*secs, d = new Int16Array(n), bl = 0.5, start = 1.0;
  for (let b = 0; start + b*bl < secs - 0.3; b++){
    const loud = b >= 24 && b < 64, t0 = Math.floor((start + b*bl)*sr), amp = loud ? (b % 8 === 0 ? 0.95 : 0.75) : 0.3, f = b % 8 === 0 ? 880 : 440;
    for (let i = 0; i < sr*0.12; i++){ const e = Math.exp(-i/(sr*0.03)); d[t0+i] += Math.round(32767*amp*e*Math.sin(2*Math.PI*f*i/sr)); }
    if (loud) for (let i = 0; i < sr*0.05; i++) d[t0 + Math.floor(sr*bl/2) + i] += Math.round(9000*(Math.random()*2-1)*Math.exp(-i/(sr*0.01)));
  }
  const buf = Buffer.alloc(44 + n*2); buf.write('RIFF', 0); buf.writeUInt32LE(36 + n*2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr*2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n*2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(d[i], 44 + i*2);
  fs.writeFileSync(file, buf);
}

(async () => {
  const server = http.createServer((req, res) => {
    const f = path.join(www, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
    if (!f.startsWith(www) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  }).listen(0);
  const browser = await playwright[ENGINE].launch();
  const ctx = await browser.newContext({ ...devices[DEVICE] });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
  try {
    const song = path.join(tmp, 'Practice Song.wav'); makeSong(song);
    await page.goto(`http://127.0.0.1:${server.address().port}/`); await page.waitForSelector('#songs');
    await page.setInputFiles('#newSong', song);
    await page.waitForSelector('body.editing #editBar:not([hidden])', { timeout: 30000 });
    await page.click('#editBar [data-sheet="dancers"]');
    for (const n of ['Maya', 'Ava', 'Zoe', 'Lily']){ await page.fill('#dnNew', n); await page.click('#dnAdd'); await page.waitForTimeout(60); }
    await page.click('#eClose');
    ok(await page.isVisible('#autoBtn'), 'Edit shows a Choreograph for me button by the note');
    await page.click('#autoBtn'); await page.waitForSelector('#eSheet:not([hidden]) .auto-row');
    ok(await page.$eval('#aScope', s => s.value) === 'all', 'a number with no notes offers the whole song');
    await page.selectOption('#aStyle', 'Hip-hop'); await page.waitForTimeout(150);
    const rows = await page.$$eval('.auto-row .auto-txt', x => x.map(e => e.textContent));
    const total = await page.$$eval('#aScope option', o => o.length);
    ok(rows.length > 4 && /^Final pose:/.test(rows[rows.length - 1]), `the preview has a note for every 8-count, ending in a final pose (${rows.length})`);
    ok(rows.some(t => /Bounce|Groove|Two-step|Running man|Body wave|Dougie|Toprock|Rock|Footwork/.test(t)), 'choosing Hip-hop picks hip-hop moves');
    if (shots) await page.screenshot({ path: path.join(shots, 'phone-choreograph.png') });
    const before = await page.$$eval('.auto-row .auto-txt', x => x.map(e => e.textContent).join('|'));
    await page.click('#aAgain'); await page.waitForTimeout(150);
    ok(await page.$$eval('.auto-row .auto-txt', x => x.map(e => e.textContent).join('|')) !== before, 'Try another gives a different dance');
    await page.click('#aUse'); await page.waitForTimeout(400);
    ok(await page.isHidden('#eSheet'), 'Use these closes the sheet');
    await page.click('#nextBtn'); await page.click('#nextBtn'); await page.waitForTimeout(300);
    const note = await page.inputValue('#noteEdit');
    ok(/\d/.test(note) && note.length > 10, `the note for this 8-count is written ("${note.slice(0, 60)}…")`);
    if (shots) { await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: path.join(shots, 'phone-choreograph-done.png') }); }
    await page.click('#ebUndo'); await page.waitForTimeout(300);
    ok(await page.inputValue('#noteEdit') === '', 'Undo takes the notes back');
    await page.click('#ebRedo'); await page.waitForTimeout(300);
    await page.click('#autoBtn'); await page.waitForSelector('#eSheet:not([hidden]) #aClear');
    await page.click('#aClear'); await page.waitForTimeout(400);
    ok(await page.isHidden('#eSheet') && await page.inputValue('#noteEdit') === '' && await page.evaluate(() => !Object.values(window.cur ? window.cur.notes : {}).some(Boolean)), 'Clear all choreo empties the notes');
    await page.click('#ebUndo'); await page.waitForTimeout(300);
    ok(await page.inputValue('#noteEdit') !== '', 'Undo brings the cleared notes back');
    ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  } catch (e) { console.log('FAIL ' + e.message); process.exitCode = 1; }
  await browser.close(); server.close();
})();
