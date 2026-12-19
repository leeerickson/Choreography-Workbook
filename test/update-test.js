// Update test: a stand-in for GitHub's releases list offers a newer build; the app should show the banner,
// download the installer for this computer and say it's ready to install. Nothing is installed.
// Run: node test/update-test.js   (on Linux put xvfb-run in front)
const { _electron: electron } = require('playwright');
const http = require('http'), path = require('path'), fs = require('fs'), os = require('os');

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'workbook-upd-'));
  const payload = Buffer.alloc(300000, 7);   // a pretend installer
  const server = http.createServer((req, res) => {
    const base = `http://127.0.0.1:${server.address().port}`;
    if (req.url.startsWith('/releases')){
      const assets = ['Choreographers-Workbook-Setup-9.9.9.exe', 'Choreographers-Workbook-Portable-9.9.9.exe', 'Choreographers-Workbook-9.9.9-mac.dmg']
        .map(name => ({ name, size: payload.length, browser_download_url: `${base}/dl/${name}` }));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify([
        { tag_name: 'mac-v9.9.9-build3', html_url: `${base}/page`, assets },
        { tag_name: 'v9.9.9-build7', html_url: `${base}/page`, assets },
        { tag_name: 'v0.0.1-build1', html_url: `${base}/old`, assets: [] },
        { tag_name: 'android-v9.9.9-build9', html_url: `${base}/android`, assets: [] }]));
    }
    if (req.url.startsWith('/dl/')){ res.writeHead(200, { 'Content-Length': payload.length }); return res.end(payload); }
    res.writeHead(404); res.end();
  }).listen(0);
  const port = server.address().port;
  const env = { ...process.env, CW_UPDATE_URL: `http://127.0.0.1:${port}/releases`, CW_UPDATE_DELAY: '1500', CW_UPDATE_DIR: tmp,
    CW_UPDATE_PREFIX: process.platform === 'darwin' ? 'mac-v' : 'v' };
  const app = await electron.launch({ executablePath: require('electron'), args: [path.join(__dirname, '..'), '--no-sandbox', `--user-data-dir=${path.join(tmp, 'profile')}`], env });
  const win = await require('./main-window')(app);
  const errors = []; win.on('pageerror', e => errors.push(e.message));
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c && process.env.CI) console.log('::error::' + String(m).replace(/\r?\n/g, ' ')); if (!c) process.exitCode = 1; };

  await win.waitForSelector('#updBanner:not([hidden])', { timeout: 20000 });
  const text = await win.textContent('#updText');
  ok(text.includes('9.9.9 (build ' + (process.platform === 'darwin' ? '3' : '7') + ')'), `a newer build is offered: "${text}"`);
  await win.click('#updActs .btn.primary');
  await win.waitForFunction(() => document.getElementById('updText').textContent.includes('is downloaded'), null, { timeout: 20000 });
  const want = process.platform === 'darwin' ? 'Choreographers-Workbook-9.9.9-mac.dmg' : 'Choreographers-Workbook-Setup-9.9.9.exe';
  const got = path.join(tmp, want);
  ok(fs.existsSync(got) && fs.statSync(got).size === payload.length, `the ${process.platform === 'darwin' ? 'Mac' : 'Windows'} download is saved in full (${want})`);
  ok((await win.textContent('#updActs')).includes(process.platform === 'darwin' ? 'Install' : 'Install'), 'Install is offered once it has downloaded');
  await win.click('#updNow'); await win.waitForTimeout(800);
  ok((await win.textContent('#updMsg')).includes('9.9.9'), 'Check now in the library says which version is available');
  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await app.close(); server.close();
})().catch(e => { console.error(e); if (process.env.CI) console.log('::error::' + String(e && e.stack || e).replace(/\r?\n/g, ' ').slice(0, 900)); process.exit(1); });
