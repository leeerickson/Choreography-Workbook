// Publish-to-WordPress test: a stand-in for a WordPress site's REST API (users/me, media, pages). The app signs in
// with an application password, uploads the .dance file, makes a page with the [dance_player] shortcode, then
// updates the same page and removes the old file. Run: node test/wp-test.js   (on Linux put xvfb-run in front)
const { _electron: electron } = require('playwright');
const http = require('http'), path = require('path'), fs = require('fs'), os = require('os');

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'workbook-wp-'));
  const PASS = 'abcd EFGH ijkl MNOP qrst UVWX', good = 'Basic ' + Buffer.from('teacher:' + PASS.replace(/\s+/g, '')).toString('base64');
  const log = [], pages = {}; let nextMedia = 41;
  const server = http.createServer((req, res) => {
    const chunks = []; req.on('data', c => chunks.push(c)); req.on('end', () => {
      const body = Buffer.concat(chunks), send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
      log.push({ method: req.method, url: req.url, type: req.headers['content-type'], disp: req.headers['content-disposition'], body });
      if (req.headers.authorization !== good) return send(401, { code: 'incorrect_password', message: 'The provided password is an invalid application password.' });
      const u = req.url.replace(/\?.*$/, '');
      if (u === '/wp-json/wp/v2/users/me') return send(200, { id: 1, name: 'Ms Teacher', capabilities: { upload_files: true, publish_pages: true, edit_pages: true } });
      if (u === '/wp-json/wp/v2/media' && req.method === 'POST') return send(201, { id: nextMedia++, source_url: 'http://x/f.dance' });
      if (/^\/wp-json\/wp\/v2\/media\/\d+$/.test(u) && req.method === 'DELETE') return send(200, { deleted: true });
      if (u === '/wp-json/wp/v2/pages' && req.method === 'POST') { const j = JSON.parse(body); pages[7] = j; return send(201, { id: 7, link: 'http://site/dance-page/', status: j.status }); }
      const m = /^\/wp-json\/wp\/v2\/pages\/(\d+)$/.exec(u);
      if (m && req.method === 'POST') { if (!pages[m[1]]) return send(404, { code: 'rest_post_invalid_id' }); const j = JSON.parse(body); pages[m[1]] = j; return send(200, { id: +m[1], link: 'http://site/dance-page/', status: j.status }); }
      send(404, { code: 'rest_no_route', message: 'No route' });
    });
  }).listen(0, '127.0.0.1');
  await new Promise(r => server.on('listening', r));
  const site = `http://127.0.0.1:${server.address().port}`;

  const app = await electron.launch({ executablePath: require('electron'), args: [path.join(__dirname, '..'), '--no-sandbox', `--user-data-dir=${path.join(tmp, 'profile')}`] });
  const win = await require('./main-window')(app);
  const errors = []; win.on('pageerror', e => errors.push(e.message));
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c && process.env.CI) console.log('::error::' + String(m).replace(/\r?\n/g, ' ')); if (!c) process.exitCode = 1; };
  try {
    await win.waitForSelector('.card'); await win.click('.card [data-a="open"]');
    await win.waitForFunction(() => document.getElementById('tDur').textContent === '1:07', null, { timeout: 20000 });
    await win.click('[data-tab="share"]'); await win.waitForTimeout(300);
    ok(await win.isVisible('#wpSignIn'), 'the Share tab offers to put the number on your website');
    await win.fill('#wpSite', site); await win.fill('#wpUser', 'teacher'); await win.fill('#wpPass', 'wrong pass');
    await win.click('#wpSaveBtn'); await win.waitForFunction(() => !/Checking/.test(document.getElementById('wpMsg').textContent), null, { timeout: 10000 });
    ok((await win.textContent('#wpMsg')).includes("didn't accept"), 'a wrong application password is refused with a clear message');
    await win.fill('#wpPass', PASS); await win.click('#wpSaveBtn'); await win.waitForSelector('#wpPub:not([hidden])', { timeout: 10000 });
    ok((await win.textContent('#wpWho')).includes('teacher'), 'signing in with the application password works');
    const saved = fs.readFileSync(path.join(tmp, 'profile', 'wordpress.json'), 'utf8');
    ok(!saved.includes(PASS.replace(/\s+/g, '')) && !saved.includes(PASS), 'the application password is not stored as plain text');

    await win.selectOption('#wpStatus', 'draft'); await win.click('#wpGo'); await win.waitForSelector('#wpDone:not([hidden])', { timeout: 15000 });
    const up = log.find(l => l.method === 'POST' && l.url.endsWith('/wp/v2/media'));
    ok(up && up.type === 'application/zip' && /filename="Spotlight.*\.dance"/.test(up.disp) && up.body.slice(0, 2).toString() === 'PK', 'the .dance file is uploaded to the Media Library');
    ok(pages[7] && pages[7].status === 'draft' && pages[7].content.includes('[dance_player file="41"'), 'a draft page is made with the Dance Player on it');
    ok((await win.textContent('#wpGo')) === 'Update my page', 'the button now updates the same page');
    await win.selectOption('#wpStatus', 'publish'); await win.click('#wpGo'); await win.waitForTimeout(1500);
    ok(log.some(l => l.method === 'POST' && /\/pages\/7$/.test(l.url)) && pages[7].content.includes('file="42"') && pages[7].status === 'publish', 'Update my page publishes the same page with the new file');
    ok(log.some(l => l.method === 'DELETE' && /\/media\/41/.test(l.url)), 'the old file is removed from the Media Library');
    await win.click('#wpOut'); await win.waitForTimeout(300);
    ok(await win.isVisible('#wpSignIn') && !fs.existsSync(path.join(tmp, 'profile', 'wordpress.json')), 'Sign out forgets the site and password');
    ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  } catch (e) { console.log('FAIL ' + e.message); if (process.env.CI) console.log('::error::' + e.message.replace(/\r?\n/g, ' ')); process.exitCode = 1; }
  await app.close(); server.close();
})();
