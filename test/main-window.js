// The app opens a small startup window first; tests want the main window (app/index.html).
module.exports = async function mainWindow(app) {
  for (let i = 0; i < 400; i++) {
    const w = app.windows().find(p => /\/index\.html/.test(p.url()));
    if (w) return w;
    await new Promise(r => setTimeout(r, 50));
  }
  throw new Error('the main window never opened');
};
