// Ponte segura entre a interface (HTML) e o processo principal.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('launcher', {
  info: () => ipcRenderer.invoke('app:info'),
  modpackInfo: () => ipcRenderer.invoke('modpack:info'),
  andar: () => ipcRenderer.invoke('andar:get'),
  rosto: (nick) => ipcRenderer.invoke('rosto:get', nick),
  serverStatus: () => ipcRenderer.invoke('server:status'),
  news: () => ipcRenderer.invoke('news:get'),
  openUrl: (url) => ipcRenderer.invoke('open:url', url),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (partial) => ipcRenderer.invoke('settings:save', partial),
  login: (nick, senha) => ipcRenderer.invoke('auth:login', nick, senha),
  logout: () => ipcRenderer.invoke('auth:logout'),
  // conta: a senha guardada nunca vem para a tela; o processo principal usa e responde só o resultado
  contaInfo: () => ipcRenderer.invoke('conta:info'),
  contaCriar: (nick, senha, aceite) => ipcRenderer.invoke('conta:criar', nick, senha, aceite),
  contaTrocar: (atual, nova) => ipcRenderer.invoke('conta:trocar', atual, nova),
  contaDiscord: (ligar) => ipcRenderer.invoke('conta:discord', !!ligar),
  contaRecuperar: (nick, nova) => ipcRenderer.invoke('conta:recuperar', nick, nova),
  contaCancelarDiscord: () => ipcRenderer.invoke('conta:cancelar-discord'),
  contaDados: () => ipcRenderer.invoke('conta:dados'),
  contaExcluir: (senha, confirma) => ipcRenderer.invoke('conta:excluir', senha, confirma),
  contas: () => ipcRenderer.invoke('conta:lista'),
  contasExcluir: (alvo, confirma, motivo) => ipcRenderer.invoke('conta:excluir-outro', alvo, confirma, motivo),
  play: () => ipcRenderer.invoke('game:play'),
  openFolder: (which) => ipcRenderer.invoke('folders:open', which),
  onStatus: (cb) => {
    const listener = (_e, status) => cb(status);
    ipcRenderer.on('game:status', listener);
    return () => ipcRenderer.removeListener('game:status', listener);
  }
});
