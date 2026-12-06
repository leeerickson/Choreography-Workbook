// Android update check: with a pretend Android app (Capacitor) and a pretend GitHub, the player should offer the
// newer APK and send the phone to it; on the web (no Capacitor) it shouldn't check at all.
// Usage: node test/update-test.js
const { chromium, devices } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs');
const www = path.join(__dirname, '..', 'www');
const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.woff2':'font/woff2' };
(async () => {
  const server = http.createServer((req, res) => {
    const f = path.join(www, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
    if (!f.startsWith(www) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  }).listen(0);
  const url = `http://127.0.0.1:${server.address().port}/?upd=300`;
  const browser = await chromium.launch();
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
  const apk = 'https://example.com/dl/Workbook-Player-9.9.9.apk';
  const releases = [
    { tag_name: 'android-v9.9.9-build12', html_url: 'x', assets: [{ name: 'Workbook-Player-9.9.9.apk', browser_download_url: apk }] },
    { tag_name: 'android-v0.6.0-build4', html_url: 'x', assets: [{ name: 'Workbook-Player-0.6.0.apk', browser_download_url: 'old' }] },
    { tag_name: 'v99.0.0-build1', html_url: 'x', assets: [] }];
  async function phone(android){
    const ctx = await browser.newContext({ ...devices['Pixel 7'] });
    if (android) await ctx.addInitScript(() => { window.Capacitor = { getPlatform: () => 'android', isNativePlatform: () => true, Plugins: {} }; });
    const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
    const asked = { gh: 0, apk: 0 };
    await page.route('**/build-info.json', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ version: '0.6.0', build: 4, platform: 'android' }) }));
    await page.route('https://api.github.com/**', r => { asked.gh++; r.fulfill({ contentType: 'application/json', body: JSON.stringify(releases) }); });
    await page.route('https://example.com/**', r => { asked.apk++; r.fulfill({ status: 200, contentType: 'application/vnd.android.package-archive', body: 'APK' }); });
    await page.goto(url); await page.waitForSelector('#songs');
    return { ctx, page, errors, asked };
  }
  const a = await phone(true);
  await a.page.waitForSelector('#appUpd:not([hidden])', { timeout: 8000 });
  ok((await a.page.textContent('#appUpdText')).includes('9.9.9 (build 12)'), 'the Android app offers the newer version: ' + (await a.page.textContent('#appUpdText')));
  ok(await a.page.isVisible('#updRow') && await a.page.isChecked('#updChk'), 'the Android app shows "Check for new versions", switched on');
  await Promise.all([a.page.waitForRequest(apk).catch(() => null), a.page.click('#appUpdGo')]); await a.page.waitForTimeout(300);
  ok(a.asked.apk >= 1, 'Download sends the phone to the new APK');
  ok(a.errors.length === 0, 'no page errors on Android' + (a.errors.length ? ': ' + a.errors.join(' | ') : ''));
  const w = await phone(false); await w.page.waitForTimeout(1200);
  ok(w.asked.gh === 0 && await w.page.isHidden('#updRow'), 'on the web (WordPress) it does not check');
  ok(w.errors.length === 0, 'no page errors on the web');
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
