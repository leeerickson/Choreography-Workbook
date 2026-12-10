// Formation tools on the phone: pick several and move them together, snap, guides, lock, partners and skipping a
// formation. Usage: node test/tools-test.js
const playwright = require('playwright'), { devices } = playwright;
const ENGINE = process.env.ENGINE || 'chromium', DEVICE = process.env.DEVICE || 'Pixel 7';
const path = require('path'), http = require('http'), fs = require('fs'), os = require('os');

const www = path.join(__dirname, '..', 'www');
const types = { '.html':'text/html', '.js':'text/javascript', '.woff2':'font/woff2', '.txt':'text/plain' };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wbtools-'));
function makeSong(file){   // 30 seconds of clicks at 120 BPM
  const sr = 22050, secs = 30, n = sr*secs, d = new Int16Array(n);
  for (let b = 0; 1 + b*0.5 < secs - 0.3; b++){ const t0 = Math.floor((1 + b*0.5)*sr), f = b % 8 ? 440 : 880; for (let i = 0; i < sr*0.1; i++) d[t0+i] += Math.round(26000*Math.exp(-i/(sr*0.03))*Math.sin(2*Math.PI*f*i/sr)); }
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
  console.log(`Testing formation tools with ${ENGINE} as ${DEVICE}`);
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
  const pos = () => page.evaluate(() => JSON.parse(JSON.stringify(wbCur.formations[0].pos)));
  const mid = id => page.$eval(`#stageSvg [data-id="${id}"] circle[fill="transparent"]`, c => { const r = c.getBoundingClientRect(); return [r.left + r.width/2, r.top + r.height/2]; });
  const drag = async (id, dx, dy) => { const [x, y] = await mid(id); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(200); };
  try {
    const song = path.join(tmp, 'Tools Song.wav'); makeSong(song);
    await page.goto(`http://127.0.0.1:${server.address().port}/`); await page.waitForSelector('#songs');
    await page.setInputFiles('#newSong', song);
    await page.waitForSelector('body.editing #editBar:not([hidden])', { timeout: 30000 });
    await page.click('#editBar [data-sheet="dancers"]');
    for (const n of ['Maya', 'Ava', 'Zoe', 'Nora']){ await page.fill('#dnNew', n); await page.click('#dnAdd'); await page.waitForTimeout(80); }
    await page.click('#eClose');
    await page.click('#eStrip [data-add]'); await page.waitForTimeout(200);
    await page.$eval('#stageSvg', s => s.scrollIntoView({ block: 'start' })); await page.waitForTimeout(100);
    const ids = await page.evaluate(() => wbCur.dancers.map(d => d.id));
    const kx = await page.$eval('#stageSvg', s => s.getBoundingClientRect().width / 400);

    // pick several, drag one: the group moves together
    await page.click('#eQuick [data-q="pick"]');
    await page.click(`#stageSvg [data-id="${ids[0]}"]`); await page.click(`#stageSvg [data-id="${ids[1]}"]`); await page.waitForTimeout(100);
    ok((await page.textContent('#eQuick [data-q="pick"]')).includes('(2)'), 'Pick several picks two dancers');
    const P0 = await pos();
    await drag(ids[0], 0, -60 * kx);
    let P1 = await pos();
    const dy0 = P1[ids[0]][1] - P0[ids[0]][1], dy1 = P1[ids[1]][1] - P0[ids[1]][1];
    ok(dy0 > 0 && dy0 === dy1 && P1[ids[2]][1] === P0[ids[2]][1], `dragging one picked dancer moves both the same way (${dy0}, ${dy1})`);
    await page.click('#eQuick [data-q="pick"]'); await page.waitForTimeout(100);

    // snap and guides from the Stage sheet
    await page.click('#editBar [data-sheet="stage"]');
    await page.selectOption('#tSnap', '0.5'); await page.check('#tGuides'); await page.click('#eClose'); await page.waitForTimeout(150);
    await drag(ids[3], 27 * kx, 0);
    P1 = await pos();
    ok(P1[ids[3]].every(v => Math.abs(v*2 - Math.round(v*2)) < 1e-9), `with snap ½ ft the spot lands on half feet (${P1[ids[3]]})`);
    const gt = await page.$$eval('#stageSvg text', t => t.map(x => x.textContent));
    ok(gt.some(t => / (SL|SR)$/.test(t)) || gt.includes('C'), 'Guides show distances from centre');

    // lock
    await page.click('#eQuick [data-q="lock"]'); await page.waitForTimeout(100);
    const before = JSON.stringify(await pos());
    await drag(ids[2], 0, -60 * kx);
    ok(JSON.stringify(await pos()) === before, 'with the stage locked, dragging moves nothing');
    await page.click('#eQuick [data-q="lock"]'); await page.waitForTimeout(100);

    // partners
    await page.click(`#stageSvg [data-id="${ids[2]}"]`); await page.waitForTimeout(150); 
    await page.click("#eQuick [data-q=\"dancer\"]");
    await page.selectOption('#dPartner', ids[3]); await page.waitForTimeout(150); await page.click('#eClose');
    ok(await page.evaluate(([a, b]) => StageCore.partnerOf(wbCur, a) === b, [ids[2], ids[3]]), 'a partner can be chosen on the phone');
    await page.waitForTimeout(300);   // let the sheet finish closing before dragging
    const Q0 = await pos(); await drag(ids[2], 0, -40 * kx); const Q1 = await pos();
    ok(Q1[ids[2]][1] !== Q0[ids[2]][1] && Q1[ids[3]][1] - Q0[ids[3]][1] === Q1[ids[2]][1] - Q0[ids[2]][1], `dragging one partner brings the other (${JSON.stringify([Q0[ids[2]], Q1[ids[2]], Q0[ids[3]], Q1[ids[3]]])})`);

    // skip and put back
    await page.click('#editBar [data-sheet="formation"]'); await page.click('#fSkip'); await page.waitForTimeout(200);
    ok(await page.evaluate(() => wbCur.formations.length === 0 && wbCur.skipped.length === 1), 'Skip this formation sets it aside');
    await page.click('#eStrip [data-skip]'); await page.waitForTimeout(200);
    ok(await page.evaluate(() => wbCur.formations.length === 1 && !(wbCur.skipped || []).length), 'tapping a skipped formation puts it back');
    ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  } catch (e) { console.log('FAIL ' + e.message); process.exitCode = 1; }
  await browser.close(); server.close();
})();
