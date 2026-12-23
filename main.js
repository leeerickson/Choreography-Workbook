// Choreographers Workbook: Electron main process.
// Owns the window, the menu, file dialogs, printing and the .dance share-file format.
const { app, BrowserWindow, Menu, ipcMain, dialog, shell, net, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const AdmZip = require('adm-zip');
const SIDance = require('./si-dance-folder');   // the SI Dance Files folder every studio app shares

const SHARE_EXT = 'dance';
const FORMAT = 1;
let win = null;

// The app was called "Choreography Workbook" before 0.6.0. Keep using that data folder so everyone's saved
// projects, music and videos are still there after the rename. (Tests pass their own --user-data-dir.)
if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', path.join(app.getPath('appData'), 'Choreography Workbook'));
let pendingOpen = null; // a .dance path passed on the command line before the page was ready

/* ---------- single instance + file association ---------- */
const findDanceArg = argv => argv.find(a => typeof a === 'string' && a.toLowerCase().endsWith('.' + SHARE_EXT) && fs.existsSync(a));

// macOS hands files over with an 'open-file' event (double-click, drag onto the Dock icon).
app.on('open-file', (e, filePath) => {
  e.preventDefault();
  if (win && !win.webContents.isLoading()) sendOpen(filePath); else pendingOpen = filePath;
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => {
    const f = findDanceArg(argv);
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); if (f) sendOpen(f); }
  });
  app.whenReady().then(() => {
    pendingOpen = pendingOpen || findDanceArg(process.argv);
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}

/* ---------- startup window ---------- */
// A small window that opens straight away and shows what's loading. The page reports its steps with
// startup:step; startup:ready (or a 20-second safety net) shows the main window and closes this one.
let splash = null, splashAt = 0, shown = false;
function splashCall(fn, ...args) {
  if (!splash || splash.isDestroyed()) return;
  splash.webContents.executeJavaScript(`window.splash && splash.${fn}(${args.map(a => JSON.stringify(a == null ? null : a)).join(',')})`).catch(() => {});
}
function openSplash() {
  global.splashOpened = true;   // the tests check this
  splash = new BrowserWindow({
    width: 480, height: 400, frame: false, resizable: false, movable: true, minimizable: false, maximizable: false,
    fullscreenable: false, skipTaskbar: false, center: true, show: false, backgroundColor: '#1C1D33',
    title: 'Choreographers Workbook', webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  splash.once('ready-to-show', () => { if (!shown && splash && !splash.isDestroyed()) { splash.show(); splashAt = Date.now(); splashCall('done', 'start'); splashCall('step', 'ui'); } });
  splash.on('closed', () => { splash = null; });
  splash.loadFile(path.join(__dirname, 'app', 'splash.html'), { query: { v: app.getVersion() } });
  setTimeout(() => showMain(), 20000);
}
async function showMain() {
  if (shown) return; shown = true;
  splashCall('finish');
  // keep it up long enough to be read, not so long it slows anyone down
  const wait = splashAt ? Math.max(0, 900 - (Date.now() - splashAt)) : 0;
  await new Promise(r => setTimeout(r, wait));
  if (win && !win.isDestroyed()) { win.show(); win.focus(); }
  if (splash && !splash.isDestroyed()) splash.destroy();
}
ipcMain.on('startup:step', (_e, id, detail) => splashCall('step', id, detail));
ipcMain.on('startup:done', (_e, id, detail) => splashCall('done', id, detail));
ipcMain.on('startup:ready', () => showMain());

function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 900, minWidth: 900, minHeight: 640,
    title: 'Choreographers Workbook',
    backgroundColor: '#EDF0F5',
    show: false,
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true
    }
  });
  // The main window stays hidden until the page says it's ready; meanwhile the startup window shows the progress.
  openSplash();
  // Tests shorten the wait before the first update check with CW_UPDATE_DELAY (milliseconds).
  win.loadFile(path.join(__dirname, 'app', 'index.html'), process.env.CW_UPDATE_DELAY ? { query: { upd: process.env.CW_UPDATE_DELAY } } : undefined);
  // Links to websites open in the user's browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  buildMenu();
}

function sendOpen(filePath) {
  try { win.webContents.send('share:incoming', readShare(filePath)); }
  catch (err) { dialog.showErrorBox('Could not open the file', friendly(err)); }
}

/* ---------- menu ---------- */
// The menu follows the language chosen in the app (it tells us with lang:set).
let menuLang = 'en';
const MENU_ES = {"File": "Archivo", "New project from a song…": "Proyecto nuevo desde una canción…", "Open share file…": "Abrir archivo compartido…", "Save share file…": "Guardar archivo compartido…", "Print…": "Imprimir…", "Save printout as PDF…": "Guardar impresión como PDF…", "Make video…": "Crear video…", "Back to library": "Volver a la biblioteca", "Exit": "Salir", "Edit": "Editar", "Undo": "Deshacer", "Redo": "Rehacer", "View": "Ver", "Help": "Ayuda", "Keyboard shortcuts": "Atajos de teclado", "Check for updates…": "Buscar actualizaciones…", "About Choreographers Workbook": "Acerca de Choreographers Workbook", "About": "Acerca de"};
const L = s => (menuLang === 'es' && MENU_ES[s]) || s;
ipcMain.handle('lang:set', (_e, l) => { l = l === 'es' ? 'es' : 'en'; if (l !== menuLang) { menuLang = l; buildMenu(); } });
function buildMenu() {
  const cmd = name => () => win && win.webContents.send('menu', name);
  const mac = process.platform === 'darwin';
  const template = [
    ...(mac ? [{ label: app.name, submenu: [
      { role: 'about' }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { role: 'quit' }
    ]}] : []),
    { label: L('File'), submenu: [
      { label: L('New project from a song…'), accelerator: 'CmdOrCtrl+N', click: cmd('new') },
      { label: L('Open share file…'), accelerator: 'CmdOrCtrl+O', click: cmd('open') },
      { type: 'separator' },
      { label: L('Save share file…'), accelerator: 'CmdOrCtrl+S', click: cmd('share') },
      { label: L('Print…'), accelerator: 'CmdOrCtrl+P', click: cmd('print') },
      { label: L('Save printout as PDF…'), accelerator: 'CmdOrCtrl+Shift+P', click: cmd('pdf') },
      { label: L('Make video…'), accelerator: 'CmdOrCtrl+Shift+V', click: cmd('video') },
      { type: 'separator' },
      { label: L('Back to library'), accelerator: 'CmdOrCtrl+L', click: cmd('library') },
      ...(mac ? [] : [{ type: 'separator' }, { role: 'quit', label: L('Exit') }])
    ]},
    { label: L('Edit'), submenu: [
      // Undo/Redo go to the page: in a text box they undo typing, elsewhere they undo changes to the number.
      { label: L('Undo'), accelerator: 'CmdOrCtrl+Z', click: cmd('undo') },
      { label: L('Redo'), accelerator: mac ? 'Shift+Cmd+Z' : 'Ctrl+Y', click: cmd('redo') },
      ...(mac ? [] : [{ label: L('Redo'), accelerator: 'Ctrl+Shift+Z', click: cmd('redo'), visible: false }]),
      { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' } ] },
    { label: L('View'), submenu: [
      { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' },
      ...(app.isPackaged ? [] : [{ type: 'separator' }, { role: 'reload' }, { role: 'toggleDevTools' }])
    ]},
    { label: L('Help'), submenu: [
      { label: L('Keyboard shortcuts'), click: () => dialog.showMessageBox(win, { type: 'info', title: L('Keyboard shortcuts'), message: L('Keyboard shortcuts'),
          detail: menuLang === 'es' ? 'Espacio: reproducir o pausar\n← →: atrás o adelante 8 tiempos\nL: repetir estos 8 tiempos\nM: video en espejo\nCtrl+N: proyecto nuevo\nCtrl+O: abrir archivo compartido\nCtrl+S: guardar archivo compartido\nCtrl+P: imprimir'
            : 'Space: play or pause\n← →: back or forward one 8-count\nL: loop this 8-count\nM: mirror video\nCtrl+N: new project\nCtrl+O: open share file\nCtrl+S: save share file\nCtrl+P: print' }) },
      { label: L('Check for updates…'), click: cmd('updates') },
      { type: 'separator' },
      { label: L('About Choreographers Workbook'), click: () => dialog.showMessageBox(win, { type: 'info', title: L('About'), message: `Choreographers Workbook ${versionText()}`,
          detail: menuLang === 'es' ? 'Crea, ensaya, imprime y comparte coreografías. Sin cuentas: tus proyectos se quedan en esta PC.' : 'Build, rehearse, print and share choreography. No account needed: your projects stay on this PC.' }) }
    ]}
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ---------- .dance share files ----------
   A .dance file is a zip:
     project.json        counts, sections, notes, dancers, formations (+ format version)
     media/audio.<ext>   optional: the song
     media/video.<ext>   optional: the choreography video
*/
const safeName = s => String(s || 'project').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'project';
const extOf = (name, fallback) => { const m = /\.([a-z0-9]{1,5})$/i.exec(name || ''); return m ? m[1].toLowerCase() : fallback; };
const friendly = err => (err && err.message) ? err.message : String(err);

function readShare(filePath) {
  const zip = new AdmZip(filePath);
  const entry = zip.getEntry('project.json');
  if (!entry) throw new Error("This file wasn't made by Choreographers Workbook (no project.json inside).");
  const data = JSON.parse(entry.getData().toString('utf8'));
  if (data.app !== 'choreo-workbook' || !data.project) throw new Error("This file wasn't made by Choreographers Workbook.");
  if ((data.format || 1) > FORMAT) throw new Error('This file was made by a newer version of Choreographers Workbook. Update the app to open it.');
  const media = {};
  zip.getEntries().forEach(e => {
    const m = /^media\/(audio|video)\.([a-z0-9]+)$/i.exec(e.entryName);
    if (m) { const buf = e.getData(); media[m[1]] = { ext: m[2].toLowerCase(), data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) }; }
  });
  return { fileName: path.basename(filePath), data, media };
}

ipcMain.handle('share:save', async (_e, { title, data, media }) => {
  const res = await dialog.showSaveDialog(win, {
    title: 'Save share file',
    defaultPath: path.join(SIDance.dir(app), safeName(title) + '.' + SHARE_EXT),
    filters: [{ name: 'Choreographers Workbook share file', extensions: [SHARE_EXT] }]
  });
  if (res.canceled || !res.filePath) return { ok: false, canceled: true };
  try {
    fs.writeFileSync(res.filePath, shareZip(data, media));
    return { ok: true, path: res.filePath, size: fs.statSync(res.filePath).size };
  } catch (err) { return { ok: false, error: friendly(err) }; }
});
function shareZip(data, media) {
  const zip = new AdmZip();
  zip.addFile('project.json', Buffer.from(JSON.stringify({ ...data, format: FORMAT }, null, 1), 'utf8'));
  for (const kind of ['audio', 'video']) {
    const m = media && media[kind];
    if (m && m.data) zip.addFile(`media/${kind}.${extOf(m.name, kind === 'audio' ? 'mp3' : 'mp4')}`, Buffer.from(m.data));
  }
  return zip.toBuffer();
}

/* ---------- publish to your WordPress site ----------
   Uploads the .dance file to the site's Media Library and puts it on a page with the Dance Player plugin's
   [dance_player] shortcode, through WordPress's own REST API. Signing in uses an Application Password
   (Users > Profile > Application Passwords), never the real password. It's kept on this computer, encrypted
   by Windows or macOS (Electron safeStorage). */
const wpFile = () => path.join(app.getPath('userData'), 'wordpress.json');
function wpLoad() { try { return JSON.parse(fs.readFileSync(wpFile(), 'utf8')); } catch (_) { return null; } }
function wpCreds() {
  const c = wpLoad(); if (!c || !c.pass) return null;
  try { return { ...c, pass: c.enc ? safeStorage.decryptString(Buffer.from(c.pass, 'base64')) : Buffer.from(c.pass, 'base64').toString('utf8') }; } catch (_) { return null; }
}
function wpSite(s) {
  let u = String(s || '').trim(); if (!u) throw new Error('Type your website address.');
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  const url = new URL(u);
  if (url.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error("Use your site's https:// address. WordPress only allows app passwords over https.");
  return url.origin + url.pathname.replace(/\/+$/, '').replace(/\/wp-admin.*$/, '');
}
const wpUrl = (c, route) => c.qs ? `${c.site}/?rest_route=${encodeURIComponent(route).replace(/%2F/g, '/')}` : `${c.site}/wp-json${route}`;
async function wpCall(c, method, route, body, headers) {
  const res = await fetch(wpUrl(c, route), { method, body, headers: { Authorization: 'Basic ' + Buffer.from(`${c.user}:${c.pass}`).toString('base64'), Accept: 'application/json', ...(headers || {}) } });
  const txt = await res.text(); let j = null; try { j = JSON.parse(txt); } catch (_) {}
  if (!res.ok || j === null) {
    const code = j && j.code, msg = j && j.message ? String(j.message).replace(/<[^>]+>/g, '') : '';
    let e;
    if (res.status === 401 || code === 'incorrect_password' || code === 'invalid_username') e = "WordPress didn't accept that username and application password.";
    else if (/file type|sniff|not permitted/i.test(msg) || code === 'rest_upload_sniff_error') e = "Your site won't take .dance files yet. Install and turn on the Dance Player plugin (Plugins > Add New > Upload), then try again.";
    else if (res.status === 403) e = `That WordPress user isn't allowed to do this${msg ? ': ' + msg : '.'} Use an Editor or Administrator.`;
    else if (j === null) e = `That address didn't answer like a WordPress site (${res.status}).`;
    else e = msg || `Your site answered ${res.status}.`;
    const err = new Error(e); err.status = res.status; err.code = code; throw err;
  }
  return j;
}
async function wpWhoAmI(c) {
  try { return { c, me: await wpCall(c, 'GET', '/wp/v2/users/me?context=edit') }; }
  catch (err) { if (c.qs || (err.status !== 404 && err.status !== 200 && err.status)) throw err; const c2 = { ...c, qs: true }; return { c: c2, me: await wpCall(c2, 'GET', '/wp/v2/users/me?context=edit') }; }
}
ipcMain.handle('wp:get', () => { const c = wpLoad(); return c ? { site: c.site, user: c.user, hasPass: !!c.pass } : { site: '', user: '', hasPass: false }; });
ipcMain.handle('wp:forget', () => { try { fs.unlinkSync(wpFile()); } catch (_) {} return { ok: true }; });
ipcMain.handle('wp:save', async (_e, { site, user, pass }) => {
  try {
    const old = wpCreds(), c = { site: wpSite(site), user: String(user || '').trim(), pass: String(pass || '').replace(/\s+/g, '') || (old && old.pass) || '' };
    if (!c.user || !c.pass) throw new Error('Type the username and the application password.');
    const { c: ok, me } = await wpWhoAmI(c), caps = (me && me.capabilities) || {};
    const enc = safeStorage.isEncryptionAvailable();
    fs.writeFileSync(wpFile(), JSON.stringify({ site: ok.site, user: ok.user, qs: !!ok.qs, enc, pass: (enc ? safeStorage.encryptString(ok.pass) : Buffer.from(ok.pass, 'utf8')).toString('base64') }));
    return { ok: true, name: me.name || ok.user, canPublish: !!(caps.upload_files && (caps.publish_pages || caps.edit_pages)) };
  } catch (err) { return { ok: false, error: friendly(err) }; }
});
ipcMain.handle('wp:publish', async (_e, { title, data, media, pageId, mediaId, status }) => {
  const c = wpCreds(); if (!c) return { ok: false, error: 'Sign in to your site first.' };
  try {
    const name = (safeName(title) || 'number').replace(/\s+/g, '-') + '.' + SHARE_EXT;
    const up = await wpCall(c, 'POST', '/wp/v2/media', shareZip(data, media), { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${name}"` });
    const content = `<!-- wp:shortcode -->\n[dance_player file="${up.id}" title="${String(title || '').replace(/["\]\[]/g, '')}"]\n<!-- /wp:shortcode -->`;
    const body = JSON.stringify({ title, content, status: status === 'publish' ? 'publish' : 'draft' }), json = { 'Content-Type': 'application/json' };
    let page = null;
    if (pageId) { try { page = await wpCall(c, 'POST', `/wp/v2/pages/${+pageId}`, body, json); } catch (err) { if (err.status !== 404 && err.status !== 410) throw err; } }
    if (!page) page = await wpCall(c, 'POST', '/wp/v2/pages', body, json);
    if (mediaId && +mediaId !== up.id) { try { await wpCall(c, 'DELETE', `/wp/v2/media/${+mediaId}?force=true`); } catch (_) {} }
    return { ok: true, pageId: page.id, mediaId: up.id, link: page.link, status: page.status, site: c.site };
  } catch (err) { return { ok: false, error: friendly(err) }; }
});
ipcMain.handle('wp:open', (_e, link) => { if (/^https?:\/\//i.test(String(link))) shell.openExternal(link); });

ipcMain.handle('share:open', async () => {
  const res = await dialog.showOpenDialog(win, {
    title: 'Open share file', properties: ['openFile'], defaultPath: SIDance.dir(app),
    filters: [{ name: 'Choreographers Workbook share file', extensions: [SHARE_EXT] }, { name: 'All files', extensions: ['*'] }]
  });
  if (res.canceled || !res.filePaths.length) return { ok: false, canceled: true };
  try { return { ok: true, ...readShare(res.filePaths[0]) }; }
  catch (err) { return { ok: false, error: friendly(err) }; }
});

// The SI Dance Files folder: listed first when opening, with "Look elsewhere…" for the usual file picker.
ipcMain.handle('dance:list', () => { const dir = SIDance.dir(app); return { dir, files: SIDance.list(dir) }; });
ipcMain.handle('dance:openPath', (_e, file) => {
  if (!SIDance.inside(SIDance.dir(app), file)) return { ok: false, error: "That file isn't in the SI Dance Files folder." };
  try { return { ok: true, ...readShare(file) }; } catch (err) { return { ok: false, error: friendly(err) }; }
});
ipcMain.handle('dance:reveal', () => shell.openPath(SIDance.dir(app)));

ipcMain.handle('share:pending', () => {
  if (!pendingOpen) return null;
  const f = pendingOpen; pendingOpen = null;
  try { return { ok: true, ...readShare(f) }; } catch (err) { return { ok: false, error: friendly(err) }; }
});

/* ---------- printing ---------- */
ipcMain.handle('print', () => new Promise(resolve => {
  win.webContents.print({ printBackground: true }, (ok, reason) => resolve({ ok, reason }));
}));

ipcMain.handle('pdf:save', async (_e, { title }) => {
  const res = await dialog.showSaveDialog(win, {
    title: 'Save printout as PDF',
    defaultPath: path.join(app.getPath('documents'), safeName(title) + ' - count sheet.pdf'),
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (res.canceled || !res.filePath) return { ok: false, canceled: true };
  try {
    const pdf = await win.webContents.printToPDF({ printBackground: true, pageSize: 'Letter', margins: { marginType: 'default' } });
    fs.writeFileSync(res.filePath, pdf);
    return { ok: true, path: res.filePath };
  } catch (err) { return { ok: false, error: friendly(err) }; }
});

/* ---------- library backup ----------
   A .dancelib file is a zip of the whole library:
     library.json                      {app, kind:'library', format, exported, projects:[...], rosters:[...]}
     media/<projectId>/audio.<ext>     each song's music (not the built-in demo track)
     media/<projectId>/video.<ext>     each song's choreography video */
const LIB_EXT = 'dancelib';
ipcMain.handle('backup:save', async (_e, { data, media }) => {
  const day = new Date().toISOString().slice(0, 10);
  const res = await dialog.showSaveDialog(win, {
    title: 'Back up your library',
    defaultPath: path.join(app.getPath('documents'), `Choreographers Workbook backup ${day}.${LIB_EXT}`),
    filters: [{ name: 'Choreographers Workbook library backup', extensions: [LIB_EXT] }]
  });
  if (res.canceled || !res.filePath) return { ok: false, canceled: true };
  try {
    const zip = new AdmZip();
    zip.addFile('library.json', Buffer.from(JSON.stringify({ ...data, app: 'choreo-workbook', kind: 'library', format: FORMAT }), 'utf8'));
    for (const m of media || []) {
      if (!m || !m.data || !/^[\w.-]+$/.test(m.project) || !['audio', 'video'].includes(m.kind)) continue;
      zip.addFile(`media/${m.project}/${m.kind}.${extOf(m.name, m.kind === 'audio' ? 'mp3' : 'mp4')}`, Buffer.from(m.data));
    }
    zip.writeZip(res.filePath);
    return { ok: true, path: res.filePath, size: fs.statSync(res.filePath).size };
  } catch (err) { return { ok: false, error: friendly(err) }; }
});
ipcMain.handle('backup:open', async () => {
  const res = await dialog.showOpenDialog(win, {
    title: 'Restore a library backup', properties: ['openFile'],
    filters: [{ name: 'Choreographers Workbook library backup', extensions: [LIB_EXT] }, { name: 'All files', extensions: ['*'] }]
  });
  if (res.canceled || !res.filePaths.length) return { ok: false, canceled: true };
  try {
    const zip = new AdmZip(res.filePaths[0]), entry = zip.getEntry('library.json');
    if (!entry) throw new Error("This isn't a Choreographers Workbook library backup.");
    const data = JSON.parse(entry.getData().toString('utf8'));
    if (data.app !== 'choreo-workbook' || data.kind !== 'library' || !Array.isArray(data.projects)) throw new Error("This isn't a Choreographers Workbook library backup.");
    if ((data.format || 1) > FORMAT) throw new Error('This backup was made by a newer version of Choreographers Workbook. Update the app to restore it.');
    const media = [];
    zip.getEntries().forEach(e => {
      const m = /^media\/([\w.-]+)\/(audio|video)\.([a-z0-9]+)$/i.exec(e.entryName);
      if (m) { const buf = e.getData(); media.push({ project: m[1], kind: m[2], ext: m[3].toLowerCase(), data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) }); }
    });
    return { ok: true, fileName: path.basename(res.filePaths[0]), data, media };
  } catch (err) { return { ok: false, error: friendly(err) }; }
});

/* ---------- updates ----------
   Like the Recital Show Player: looks at the GitHub releases for a newer build of this app for this computer
   (Windows: v<version>-build<n>, Mac: mac-v<version>-build<n>), downloads it when asked, and opens it when asked.
   The build machine writes app/build-info.json with the build number. */
const UPD = (() => { try { return require('./package.json').updates || {}; } catch (_) { return {}; } })();
let buildInfo = null;
function versionText() {
  if (buildInfo === null) { try { buildInfo = JSON.parse(fs.readFileSync(path.join(__dirname, 'app', 'build-info.json'), 'utf8')); } catch (_) { buildInfo = {}; } }
  return `${app.getVersion()}${buildInfo.build ? ` (build ${buildInfo.build})` : ''}`;
}
const verNum = v => String(v || '').split('.').map(n => +n || 0).reduce((a, n) => a * 1000 + n, 0);
const isPortable = () => !!process.env.PORTABLE_EXECUTABLE_FILE;
const update = { found: null, file: '', downloading: false };
ipcMain.handle('update:check', async () => {
  const prefix = process.env.CW_UPDATE_PREFIX /* tests on Linux */ || (UPD.tagPrefix || {})[process.platform];
  if (!UPD.github || !prefix) return { ok: false, error: 'Updates are checked on Windows and Mac.' };
  versionText();
  const mine = { v: verNum(app.getVersion()), b: +(buildInfo.build || 0) };
  try {
    const res = await net.fetch(process.env.CW_UPDATE_URL /* the test's stand-in */ || `https://api.github.com/repos/${UPD.github}/releases?per_page=30`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Choreographers-Workbook' } });
    if (res.status === 404 || res.status === 401) return { ok: false, error: "The releases page is private, so this computer can't see new versions." };
    if (res.status === 403 || res.status === 429) return { ok: false, error: 'GitHub is limiting checks right now; it tries again later.' };
    if (!res.ok) return { ok: false, error: `GitHub answered ${res.status}.` };
    const list = await res.json();
    const pick = process.platform === 'darwin' ? /\.dmg$/i : isPortable() ? /Portable.*\.exe$/i : /Setup.*\.exe$/i;
    const tagRe = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([\\d.]+)-build(\\d+)$`);
    let best = null;
    for (const r of Array.isArray(list) ? list : []) {
      const m = tagRe.exec(r.tag_name || ''); if (!m || r.draft) continue;
      const cand = { v: verNum(m[1]), b: +m[2], version: m[1], build: +m[2], page: r.html_url, asset: (r.assets || []).find(a => pick.test(a.name)) };
      if (!best || cand.v > best.v || (cand.v === best.v && cand.b > best.b)) best = cand;
    }
    if (!best) return { ok: true, available: false, current: versionText() };
    const newer = best.v > mine.v || (best.v === mine.v && mine.b > 0 && best.b > mine.b);
    update.found = newer ? best : null;
    return { ok: true, available: newer, version: best.version, build: best.build, page: best.page, canDownload: !!(newer && best.asset), current: versionText(), portable: isPortable() };
  } catch (err) { return { ok: false, error: `Couldn't reach GitHub (${friendly(err)}).` }; }
});
ipcMain.handle('update:download', async () => {
  const f = update.found; if (!f || !f.asset) return { ok: false, error: 'There is nothing to download.' };
  if (update.downloading) return { ok: false, error: 'Already downloading.' };
  update.downloading = true;
  const dir = process.env.CW_UPDATE_DIR || app.getPath('downloads'), file = path.join(dir, f.asset.name.replace(/[\\/:*?"<>|]+/g, '_'));
  try {
    const res = await net.fetch(f.asset.browser_download_url, { headers: { 'User-Agent': 'Choreographers-Workbook' } });
    if (!res.ok || !res.body) throw new Error(`download failed (${res.status})`);
    const total = +res.headers.get('content-length') || f.asset.size || 0;
    const tmp = file + '.part', out = fs.createWriteStream(tmp);
    let got = 0, last = 0;
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      got += value.length; if (!out.write(Buffer.from(value))) await new Promise(r => out.once('drain', r));
      if (Date.now() - last > 300 && win && !win.isDestroyed()) { last = Date.now(); win.webContents.send('update:progress', total ? got / total : 0); }
    }
    await new Promise((r, j) => { out.on('error', j); out.end(r); });
    if (total && got !== total) throw new Error('the download was cut short');
    await fs.promises.rename(tmp, file);
    update.file = file;
    return { ok: true, file, portable: isPortable() };
  } catch (err) { return { ok: false, error: friendly(err) }; }
  finally { update.downloading = false; }
});
ipcMain.handle('update:install', async () => {
  if (!update.file) return { ok: false, error: 'Download it first.' };
  if (isPortable()) { shell.showItemInFolder(update.file); return { ok: true, shown: true }; }   // a portable copy: use the new file from now on
  const err = await shell.openPath(update.file);
  if (err) return { ok: false, error: err };
  if (process.platform === 'win32') setTimeout(() => app.quit(), 1500);   // the installer replaces the app
  return { ok: true };
});
ipcMain.handle('update:page', () => update.found && shell.openExternal(update.found.page));
ipcMain.handle('app:version', () => versionText());

ipcMain.handle('reveal', (_e, p) => { if (p && fs.existsSync(p)) shell.showItemInFolder(p); });

/* ---------- video export ----------
   The page renders the MP4 itself (WebCodecs); main only asks where to save it
   and writes the bytes, and only to the path the user just chose. */
let videoPath = null;
ipcMain.handle('video:choose', async (_e, { name, ext }) => {
  ext = ext === 'webm' ? 'webm' : 'mp4';
  const res = await dialog.showSaveDialog(win, {
    title: 'Save video',
    defaultPath: path.join(app.getPath('videos'), safeName(name) + '.' + ext),
    filters: [{ name: ext === 'webm' ? 'WebM video' : 'MP4 video', extensions: [ext] }]
  });
  videoPath = res.canceled || !res.filePath ? null : res.filePath;
  return videoPath;
});
ipcMain.handle('video:write', async (_e, { filePath, data }) => {
  if (!filePath || filePath !== videoPath) return { ok: false, error: 'Choose where to save the video first.' };
  try { fs.writeFileSync(filePath, Buffer.from(data)); videoPath = null; return { ok: true, path: filePath, size: fs.statSync(filePath).size }; }
  catch (err) { return { ok: false, error: friendly(err) }; }
});
