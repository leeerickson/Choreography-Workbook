// Tests the shared SI Dance Files folder on Android, with a stand-in for the SIDanceFolder plugin
// (android/.../SIDanceFolderPlugin.java): allow the folder once, list it, open a .dance from it, and keep saved files in it.
// Usage: node test/folder-test.js
const playwright = require('playwright'), { devices } = playwright;
const path = require('path'), http = require('http'), fs = require('fs');
const www = path.join(__dirname, '..', 'www');
const dance = fs.readFileSync(path.join(__dirname, 'fixtures', 'spotlight.dance')).toString('base64');
const types = { '.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.woff2':'font/woff2', '.txt':'text/plain' };

(async () => {
  const server = http.createServer((req, res) => {
    const f = path.join(www, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
    if (!f.startsWith(www) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  }).listen(0);
  const browser = await playwright.chromium.launch();
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(b64 => {
    const folder = { 'Spotlight from the Editor.dance': b64 }; let allowed = false; window.__folder = folder; window.__asked = 0;
    const SIDanceFolder = {
      status: async () => ({ allowed, name: 'SI Dance Files' }),
      allow: async () => { window.__asked++; allowed = true; return { allowed, name: 'SI Dance Files' }; },
      list: async () => { if (!allowed) throw new Error('not allowed'); return { name: 'SI Dance Files', files: Object.keys(folder).map(n => ({ name: n.replace(/\.dance$/, ''), uri: 'content://x/tree/d/document/' + encodeURIComponent(n), folder: '', size: atob(folder[n]).length, mtime: Date.now() })) }; },
      read: async ({ uri, offset, length }) => { const n = decodeURIComponent(uri.split('/').pop()), t = atob(folder[n]).slice(offset, offset + length); return { data: btoa(t), done: offset + t.length >= atob(folder[n]).length }; },
      write: async ({ name, data, append }) => { folder[name] = append ? btoa(atob(folder[name]) + atob(data)) : data; return { uri: 'content://x/' + name }; }
    };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', registerPlugin: n => n === 'SIDanceFolder' ? SIDanceFolder : new Proxy({}, { get: () => async () => ({}) }),
      Plugins: { Filesystem: { writeFile: async o => ({ uri: 'file:///cache/' + o.path }) }, Share: { share: async () => { window.__shared = (window.__shared || 0) + 1; } } } };
  }, dance);
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForSelector('.spl', { state: 'detached', timeout: 10000 });
  await page.click('label[for="openFile"]');
  await page.waitForSelector('dialog.si-files [data-a="allow"]', { timeout: 5000 });
  ok(/once/.test(await page.textContent('dialog.si-files')), 'the first time, the open window asks to allow the SI Dance Files folder once');
  await page.click('dialog.si-files [data-a="allow"]');
  await page.waitForSelector('dialog.si-files .si-files-row', { timeout: 5000 });
  ok(await page.evaluate(() => window.__asked) === 1 && (await page.textContent('dialog.si-files .si-files-row')).includes('Spotlight from the Editor'), 'after that it lists the .dance files in the folder');
  await page.click('dialog.si-files .si-files-row'); await page.click('dialog.si-files [data-a="open"]');
  await page.waitForFunction(() => /Spotlight/.test(document.getElementById('songs').textContent), null, { timeout: 10000 });
  ok(true, 'a .dance from the folder opens as a number');
  await page.click('label[for="openFile"]');
  await page.waitForSelector('dialog.si-files .si-files-row', { timeout: 5000 });
  ok(await page.evaluate(() => window.__asked) === 1, 'the folder is only asked for once');
  const picker = page.waitForEvent('filechooser', { timeout: 5000 }).then(() => true).catch(() => false);
  await page.click('dialog.si-files [data-a="browse"]');
  ok(await picker, '"Look elsewhere…" opens the phone\'s own file picker');
  await page.click('.song [data-a="open"] >> nth=0'); await page.waitForTimeout(600);
  await page.click('#editBtn'); await page.click('#editBar [data-sheet="send"]'); await page.click('#sendGo');
  await page.waitForFunction(() => window.__shared === 1, null, { timeout: 10000 });
  const kept = await page.evaluate(() => Object.keys(window.__folder).filter(n => n !== 'Spotlight from the Editor.dance'));
  ok(kept.length === 1 && /\.dance$/.test(kept[0]) && /SI Dance Files/.test(await page.textContent('#toast')), `Send keeps the .dance in SI Dance Files too (${kept}), then offers the share sheet`);
  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
