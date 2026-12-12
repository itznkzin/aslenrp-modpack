// Ponte segura entre a interface (HTML) e o processo principal.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('launcher', {
  info: () => ipcRenderer.invoke('app:info'),
  modpackInfo: () => ipcRenderer.invoke('modpack:info'),
  andar: () => ipcRenderer.invoke('andar:get'),
  serverStatus: () => ipcRenderer.invoke('server:status'),
  news: () => ipcRenderer.invoke('news:get'),
  openUrl: (url) => ipcRenderer.invoke('open:url', url),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (partial) => ipcRenderer.invoke('settings:save', partial),
  login: (nick, senha) => ipcRenderer.invoke('auth:login', nick, senha),
  logout: () => ipcRenderer.invoke('auth:logout'),
  play: () => ipcRenderer.invoke('game:play'),
  openFolder: (which) => ipcRenderer.invoke('folders:open', which),
  getSkin: () => ipcRenderer.invoke('skin:get'),
  chooseSkin: () => ipcRenderer.invoke('skin:choose'),
  setSkinSlim: (slim) => ipcRenderer.invoke('skin:slim', slim),
  removeSkin: () => ipcRenderer.invoke('skin:remove'),
  onStatus: (cb) => {
    const listener = (_e, status) => cb(status);
    ipcRenderer.on('game:status', listener);
    return () => ipcRenderer.removeListener('game:status', listener);
  }
});
