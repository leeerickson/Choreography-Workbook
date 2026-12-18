// Makes the desktop app icon (build/icon.png 512 px, build/icon.ico 16-256 px, build/icon.svg) from the studio icon
// family in build/studio-icons.js (pink lead strip, four dancers, step 2 of 4).   node build/app-icon.js
// The phone icons and splash screens: cd mobile && node scripts/make-icons.js && node scripts/make-ios-icons.js
const fs = require('fs'), os = require('os'), path = require('path');
const { build } = require('./studio-icons.js');
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-icon-'));
  await build('workbook', tmp);
  for (const [from, to] of [['icon-512.png', 'icon.png'], ['icon.ico', 'icon.ico'], ['icon.svg', 'icon.svg']]) fs.copyFileSync(path.join(tmp, from), path.join(__dirname, to));
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('wrote build/icon.png, build/icon.ico and build/icon.svg');
})();
