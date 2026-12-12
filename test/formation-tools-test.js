// Formation tools: moving a group, snap, guides, lock, partners and skipping a formation, in the real Electron app.
// Run: node test/formation-tools-test.js   (on Linux put xvfb-run in front)
const { _electron: electron } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os');
const AdmZip = require('adm-zip');

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'workbook-tools-'));
  const sharePath = path.join(tmp, 'Tools.dance');
  const app = await electron.launch({ executablePath: require('electron'), args: [path.join(__dirname, '..'), '--no-sandbox', `--user-data-dir=${path.join(tmp, 'profile')}`] });
  const win = await require('./main-window')(app);
  const errors = []; win.on('pageerror', e => errors.push(e.message));
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
  const posIn = (name) => win.evaluate(n => JSON.parse(JSON.stringify(wbCur.formations.find(f => f.name === n).pos)), name);
  const center = async id => { const b = await (await win.$(`#fStage [data-id="${id}"] circle[r="10"]`)).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const dragBy = async (id, dx, dy) => { const [x, y] = await center(id); await win.mouse.move(x, y); await win.mouse.down(); await win.mouse.move(x + dx, y + dy, { steps: 8 }); await win.mouse.up(); await win.waitForTimeout(250); };
  try {
    await win.waitForSelector('.card');
    await win.click('.card [data-a="open"]');
    await win.waitForFunction(() => document.getElementById('tDur').textContent === '1:07', null, { timeout: 20000 });
    await win.evaluate(() => wbAud.pause());
    await win.click('[data-tab="forms"]'); await win.click('.fchip:has-text("Two lines")'); await win.waitForTimeout(400);
    const P0 = await posIn('Two lines'), ids = Object.keys(P0);
    const front = ids.filter(id => P0[id][1] === 7).sort((a, b) => P0[a][0] - P0[b][0]);

    // move a group: shift-click two dancers, drag one, both move and keep their spacing
    await win.click(`#fStage [data-id="${front[0]}"]`); await win.click(`#fStage [data-id="${front[1]}"]`, { modifiers: ['Shift'] }); await win.waitForTimeout(200);
    ok((await win.evaluate(() => wbCur && document.getElementById('fPanel').textContent)).includes('2 dancers selected'), 'shift-click selects two dancers');
    const kx = await win.evaluate(() => { const r = document.getElementById('fStage').getBoundingClientRect(); return r.width / 400; });
    await dragBy(front[0], 0, -30 * kx);
    let P1 = await posIn('Two lines');
    const d0 = [P1[front[0]][0] - P0[front[0]][0], P1[front[0]][1] - P0[front[0]][1]], d1 = [P1[front[1]][0] - P0[front[1]][0], P1[front[1]][1] - P0[front[1]][1]];
    ok(d0[1] > 0 && d0[0] === d1[0] && d0[1] === d1[1] && P1[front[2]][1] === 7, `dragging one of the group moves both by the same amount (${d0}, ${d1}) and nobody else`);
    await win.keyboard.press('Escape'); await win.waitForTimeout(150);

    // box select: drag a box around the two front-right dancers
    const a = await (await win.$(`#fStage [data-id="${front[2]}"]`)).boundingBox(), b = await (await win.$(`#fStage [data-id="${front[3]}"]`)).boundingBox();
    const x0 = Math.min(a.x, b.x) - 10, y0 = Math.min(a.y, b.y) - 10, x1 = Math.max(a.x + a.width, b.x + b.width) + 10, y1 = Math.max(a.y + a.height, b.y + b.height) + 10;
    await win.mouse.move(x0, y0); await win.mouse.down(); await win.mouse.move(x1, y1, { steps: 8 }); await win.mouse.up(); await win.waitForTimeout(200);
    const multi = await win.evaluate(() => document.getElementById('fPanel').textContent);
    ok(multi.includes('2 dancers selected'), 'dragging a box on the floor selects the dancers inside it');
    await win.click('#gClear'); await win.waitForTimeout(150);

    // snap to half a foot
    await win.selectOption('#snapSel', '0.5');
    await dragBy(front[3], -7 * kx, 0);
    P1 = await posIn('Two lines');
    ok(P1[front[3]].every(v => Math.abs(v * 2 - Math.round(v * 2)) < 1e-9), `with snap ½ ft the spot lands on half feet (${P1[front[3]]})`);
    ok(await win.evaluate(() => JSON.parse(localStorage.getItem('formTools')).snap) === 0.5, 'the snap choice is remembered');
    await win.selectOption('#snapSel', '1');

    // guides
    await win.check('#guideChk'); await win.waitForTimeout(200);
    const gtxt = await win.$$eval('#fStage .st-dyn text', t => t.map(x => x.textContent));
    ok(gtxt.some(t => / (SL|SR)$/.test(t)) && gtxt.some(t => / ft$/.test(t)), 'Guides show each spot from centre and from the front');
    await win.uncheck('#guideChk');

    // lock: dragging does nothing
    await win.check('#lockChk'); await win.waitForTimeout(100);
    const before = JSON.stringify(await posIn('Two lines'));
    await dragBy(front[2], 0, -40 * kx);
    ok(JSON.stringify(await posIn('Two lines')) === before && (await win.textContent('#fHint')).includes('locked'), 'with Lock stage on, dragging a dancer moves nothing');
    await win.uncheck('#lockChk'); await win.waitForTimeout(100);

    // partners: pair two dancers, drag one, the other comes too; they can stand close
    const back = ids.filter(id => P0[id][1] === 14).sort((a, b) => P0[a][0] - P0[b][0]);
    await win.click(`#fStage [data-id="${back[0]}"]`); await win.waitForTimeout(200);
    await win.selectOption('#dPartner', back[1]); await win.waitForTimeout(200);
    ok(await win.evaluate(([x, y]) => StageCore.partnerOf(wbCur, x) === y, [back[0], back[1]]), 'choosing a partner links the two dancers');
    const Q0 = await posIn('Two lines');
    await dragBy(back[0], 0, -20 * kx);
    const Q1 = await posIn('Two lines');
    ok(Q1[back[0]][1] !== Q0[back[0]][1] && Q1[back[1]][1] - Q0[back[1]][1] === Q1[back[0]][1] - Q0[back[0]][1], 'dragging one partner moves the other the same way');
    await win.click('#faceR'); await win.waitForTimeout(150);
    ok(await win.evaluate(([x, y]) => { const f = wbCur.formations.find(f => f.name === 'Two lines'); return f.face[x] === 45 && f.face[y] === 45; }, [back[0], back[1]]), 'turning one partner turns the other too');
    const close = await win.evaluate(([x, y]) => { const p = JSON.parse(JSON.stringify(wbCur)), f = p.formations.find(f => f.name === 'Two lines'); f.pos[y] = [f.pos[x][0] + 1, f.pos[x][1]]; const names = [x, y].map(id => p.dancers.find(d => d.id === id).name); return StageCore.checkSpacing(p, 2).filter(w => w.text.includes(names[0]) && w.text.includes(names[1]) && w.text.includes('Two lines') && w.text.includes('ft apart')).length; }, [back[0], back[1]]);
    ok(close === 0, 'partners 1 ft apart are not flagged by the spacing check');

    // skip a formation, save, then put it back
    await win.click('.fchip:has-text("Walk into V")'); await win.waitForTimeout(300);
    await win.click('#skipF'); await win.waitForTimeout(300);
    ok(await win.evaluate(() => !wbCur.formations.some(f => f.name === 'Walk into V') && wbCur.skipped.length === 1), 'Skip formation sets it aside');
    ok(await win.isVisible('.fchip.skipped:has-text("Walk into V")'), 'the skipped formation stays in the list, marked skipped');
    await app.evaluate(({ dialog }, p) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: p }); }, sharePath);
    await win.click('[data-tab="share"]'); await win.click('#makeShare');
    await win.waitForFunction(() => !document.getElementById('shareOut').hidden, null, { timeout: 10000 });
    const data = JSON.parse(new AdmZip(sharePath).readAsText('project.json'));
    ok(data.project.formations.length === 7 && data.project.skipped.length === 1 && data.project.skipped[0].name === 'Walk into V', 'the .dance file keeps the skipped formation apart from the ones that play');
    ok(data.project.dancers.find(d => d.id === back[0]).partner === back[1], 'the .dance file keeps the partners');
    await win.click('[data-tab="forms"]'); await win.click('.fchip.skipped'); await win.waitForTimeout(300);
    ok(await win.evaluate(() => wbCur.formations.some(f => f.name === 'Walk into V') && !(wbCur.skipped || []).length && wbCur.formations.length === 8), 'clicking a skipped formation puts it back');
    ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  } catch (e) { console.log('FAIL ' + e.message); process.exitCode = 1; }
  await app.close();
})();
