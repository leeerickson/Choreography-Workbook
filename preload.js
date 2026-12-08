// The only bridge between the page and Windows. The page gets these functions and nothing else.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('workbook', {
  isDesktop: true,
  startupStep: (id, detail) => ipcRenderer.send('startup:step', id, detail),
  startupDone: (id, detail) => ipcRenderer.send('startup:done', id, detail),
  startupReady: () => ipcRenderer.send('startup:ready'),
  saveShare: payload => ipcRenderer.invoke('share:save', payload),
  openShare: () => ipcRenderer.invoke('share:open'),
  pendingShare: () => ipcRenderer.invoke('share:pending'),
  saveBackup: payload => ipcRenderer.invoke('backup:save', payload),
  openBackup: () => ipcRenderer.invoke('backup:open'),
  print: () => ipcRenderer.invoke('print'),
  savePdf: title => ipcRenderer.invoke('pdf:save', { title }),
  reveal: p => ipcRenderer.invoke('reveal', p),
  version: () => ipcRenderer.invoke('app:version'),
  updateCheck: () => ipcRenderer.invoke('update:check'),
  updateDownload: () => ipcRenderer.invoke('update:download'),
  updateInstall: () => ipcRenderer.invoke('update:install'),
  updatePage: () => ipcRenderer.invoke('update:page'),
  onUpdateProgress: fn => ipcRenderer.on('update:progress', (_e, p) => fn(p)),
  chooseVideoPath: (name, ext) => ipcRenderer.invoke('video:choose', { name, ext }),
  writeVideo: (filePath, data) => ipcRenderer.invoke('video:write', { filePath, data }),
  setLang: l => ipcRenderer.invoke('lang:set', l),
  wpGet: () => ipcRenderer.invoke('wp:get'),
  wpSave: creds => ipcRenderer.invoke('wp:save', creds),
  wpForget: () => ipcRenderer.invoke('wp:forget'),
  wpPublish: payload => ipcRenderer.invoke('wp:publish', payload),
  wpOpen: link => ipcRenderer.invoke('wp:open', link),
  onIncomingShare: fn => ipcRenderer.on('share:incoming', (_e, share) => fn(share)),
  onMenu: fn => ipcRenderer.on('menu', (_e, name) => fn(name))
});
