// Spanish test: switches the desktop app to Español, walks through the main screens and checks the interface is
// in Spanish, the menu follows, and your own words (names, notes) are left alone.
// Run: node test/i18n-test.js   (on Linux put xvfb-run in front). With --missing it lists text still in English.
const { _electron: electron } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os');

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'workbook-es-'));
  const app = await electron.launch({ executablePath: require('electron'), args: [path.join(__dirname, '..'), '--no-sandbox', `--user-data-dir=${path.join(tmp, 'profile')}`] });
  const win = await require('./main-window')(app);
  const errors = []; win.on('pageerror', e => errors.push(e.message));
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c && process.env.CI) console.log('::error::' + String(m).replace(/\r?\n/g, ' ')); if (!c) process.exitCode = 1; };
  try {
    await win.waitForSelector('.card');
    await win.selectOption('select[data-lang-picker]', 'es');
    await win.waitForLoadState('load'); await win.waitForSelector('.card'); await win.waitForTimeout(400);
    ok((await win.textContent('h1')).includes('Tus canciones'), 'choosing Español shows the library in Spanish');
    ok(await win.evaluate(() => document.documentElement.lang) === 'es', 'the page says it is in Spanish');
    await win.click('.card [data-a="open"]');
    await win.waitForFunction(() => document.getElementById('tDur').textContent === '1:07', null, { timeout: 20000 });
    for (let i = 0; i < 4; i++) await win.click('#nextBtn');
    await win.waitForTimeout(300);
    ok((await win.textContent('[data-tab="rehearse"]')).includes('Ensayar') && (await win.textContent('#coBtn')).includes('Cuenta previa'), 'tabs and buttons are in Spanish');
    ok((await win.textContent('#noteNow')).includes('pirouette'), 'your own notes stay as you wrote them');
    const menu = await app.evaluate(({ Menu }) => Menu.getApplicationMenu().items.map(i => i.label));
    ok(menu.includes('Archivo') && menu.includes('Ayuda'), `the menu follows the language (${menu.join(', ')})`);
    for (const tab of ['counts', 'forms', 'share', 'rehearse']) { await win.click(`[data-tab="${tab}"]`); await win.waitForTimeout(400); }
    await win.click('[data-tab="forms"]'); await win.click('.fchip:has-text("Bridge rows")').catch(() => {}); await win.waitForTimeout(300);
    ok((await win.textContent('#tab-forms')).includes('Figura') && (await win.textContent('#fStage')).includes('PÚBLICO'), 'formation tools and the stage labels are in Spanish');
    await win.click('[data-tab="share"]'); await win.waitForTimeout(300);
    ok((await win.textContent('#tab-share')).includes('Ponlo en tu sitio web'), 'the Share tab is in Spanish');
    await win.click('[data-tab="rehearse"]'); await win.click('#voiceSetBtn'); await win.waitForTimeout(200);
    ok(await win.$eval('#vcWhich', s => s.value) === 'es', 'spoken counts use the Spanish voice');
    const missing = await win.evaluate(() => SI18N.missing());
    if (process.argv.includes('--missing')) console.log(JSON.stringify(missing, null, 1));
    console.log(`  (${missing.length} bits of text without a translation, mostly names and notes)`);
    await win.selectOption('select[data-lang-picker]', 'en').catch(() => {});
    ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  } catch (e) { console.log('FAIL ' + e.message); if (process.env.CI) console.log('::error::' + e.message.replace(/\r?\n/g, ' ')); process.exitCode = 1; }
  await app.close();
})();
