const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('orbitUpdater', {
  isDesktop: true,
  getInfo: () => ipcRenderer.invoke('updater:getInfo'),
  setRepo: (repo) => ipcRenderer.invoke('updater:setRepo', repo),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  applyUpdates: () => ipcRenderer.invoke('updater:apply'),
  reloadGame: () => ipcRenderer.invoke('updater:reload'),
  onProgress: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('updater:progress', handler);
    return () => ipcRenderer.removeListener('updater:progress', handler);
  },
});

contextBridge.exposeInMainWorld('orbitApp', {
  quit: () => ipcRenderer.invoke('app:quit'),
});
