// Processo principal do launcher Aslen RP (Electron).
const { app, BrowserWindow, ipcMain, shell, dialog, safeStorage } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

let win = null;

// Abre sem aceleração gráfica: em algumas placas de vídeo/drivers a janela nem aparecia.
app.disableHardwareAcceleration();

// Registro de erros: launcher-log.txt ao lado do Aslen RP.exe (ou em %APPDATA%\\Aslen RP se a pasta não aceitar escrita).
function log(...partes) {
  const linha = `[${new Date().toISOString()}] ${partes.map(String).join(' ')}\n`;
  const pastas = [path.dirname(process.execPath)];
  try { pastas.push(app.getPath('userData')); } catch { /* ignora */ }
  for (const pasta of pastas) {
    try {
      fs.mkdirSync(pasta, { recursive: true });
      fs.appendFileSync(path.join(pasta, 'launcher-log.txt'), linha);
      return;
    } catch { /* tenta a próxima */ }
  }
}
log('INICIO', process.versions.electron, process.platform, process.getSystemVersion ? process.getSystemVersion() : '');
process.on('uncaughtException', (e) => {
  log('ERRO', e && e.stack || e);
  try { dialog.showErrorBox('Aslen RP - erro', String(e && e.stack || e)); } catch { /* ignora */ }
});
process.on('unhandledRejection', (e) => log('PROMESSA', e && e.stack || e));
app.on('child-process-gone', (_e, d) => log('PROCESSO', d.type, d.reason, d.exitCode));

let config, settings, game;
try {
  config = require('./config');
  settings = require('./settings');
  game = require('./game');
  log('MODULOS OK');
} catch (e) {
  log('MODULOS ERRO', e && e.stack || e);
  throw e;
}

const ICO = path.join(__dirname, '..', 'assets', 'icon2.ico');
const PNG = path.join(__dirname, '..', 'assets', 'icon.png');

function iconeDaJanela() {
  if (process.platform === 'win32' && fs.existsSync(ICO)) return ICO;
  return fs.existsSync(PNG) ? PNG : undefined;
}

// O .exe continua o mesmo (para o Windows não bloquear); quem mostra o ícone certo são os atalhos.
// Histórico: shell.readShortcutLink em qualquer .lnk derrubava o processo em alguns PCs; depois passou para um
// PowerShell separado, mas em PC com o Controle Inteligente de Aplicativos o PowerShell não pode criar o objeto
// de atalhos e o ícone nunca mudava. Agora é aqui dentro, só nos atalhos com "aslen" no nome, e com uma marca:
// se o launcher cair no meio da tentativa, na próxima abertura ele não tenta de novo.
function consertarAtalhos() {
  if (process.platform !== 'win32' || !fs.existsSync(ICO)) return;
  const dados = app.getPath('userData');
  const marca = path.join(dados, 'atalho-tentando.txt');
  const feito = path.join(dados, 'atalho-feito.txt');
  const chave = path.basename(ICO) + '|' + path.resolve(process.execPath);
  try { if (fs.existsSync(marca)) { log('ATALHOS pulado (caiu na última tentativa)'); return; } } catch { return; }
  try { if (fs.readFileSync(feito, 'utf8') === chave) return; } catch { /* ainda não fez */ }
  const appData = app.getPath('appData');
  const pastas = [...new Set([
    app.getPath('desktop'),
    path.join(app.getPath('home'), 'Desktop'),
    path.join(app.getPath('home'), 'OneDrive', 'Desktop'),
    path.join(app.getPath('home'), 'OneDrive', 'Área de Trabalho'),
    path.join(appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    path.join(appData, 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned', 'TaskBar')
  ])];
  const exe = path.resolve(process.execPath).toLowerCase();
  let trocados = 0, vistos = 0;
  try {
    fs.mkdirSync(dados, { recursive: true });
    fs.writeFileSync(marca, new Date().toISOString());
    for (const pasta of pastas) {
      let nomes = [];
      try { nomes = fs.readdirSync(pasta); } catch { continue; }
      for (const nome of nomes) {
        if (!/\.lnk$/i.test(nome) || !/aslen/i.test(nome)) continue;
        const lnk = path.join(pasta, nome);
        try {
          const l = shell.readShortcutLink(lnk);
          vistos++;
          if (path.resolve(l.target || '').toLowerCase() !== exe) continue;
          if (path.resolve(l.icon || '').toLowerCase() === ICO.toLowerCase()) continue;
          if (shell.writeShortcutLink(lnk, 'update', { target: l.target, icon: ICO, iconIndex: 0 })) { trocados++; log('ATALHO', lnk); }
        } catch (e) { log('ATALHO ERRO', lnk, e && e.message); }
      }
    }
    fs.writeFileSync(feito, chave);
  } finally {
    try { fs.unlinkSync(marca); } catch { /* ignora */ }
  }
  log('ATALHOS', 'vistos=' + vistos, 'trocados=' + trocados);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 760,
    minWidth: 1100,
    minHeight: 680,
    resizable: true,
    backgroundColor: '#070b18',
    title: config.serverName,
    autoHideMenuBar: true,
    icon: iconeDaJanela(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.setMenu(null);
  win.webContents.on('render-process-gone', (_e, d) => log('JANELA', d.reason, d.exitCode));
  win.webContents.on('did-fail-load', (_e, c, d) => log('CARREGAR', c, d));
  win.center();
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // Links externos abrem no navegador, nunca dentro do launcher.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
}

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

// Só uma cópia do launcher aberta por vez.
let travaOk = true;
try { travaOk = app.requestSingleInstanceLock(); } catch (e) { log('TRAVA ERRO', e && e.stack || e); }
log('TRAVA', travaOk, 'userData=', (() => { try { return app.getPath('userData'); } catch (e) { return 'ERRO ' + e.message; } })());
if (!travaOk) {
  app.whenReady().then(() => {
    dialog.showErrorBox('Aslen RP', 'O launcher já parece estar aberto (ou travado em segundo plano).\n\nFeche o "Aslen RP" no Gerenciador de Tarefas e tente de novo.');
    app.quit();
  });
} else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.on('will-quit', () => log('SAINDO'));
  app.whenReady().then(async () => {
    log('PRONTO');
    log('VERIFICANDO ATUALIZACAO');
    try {
      const { checkLauncherUpdate } = require('./selfupdate');
      if (await checkLauncherUpdate(config.manifestUrl, app.getVersion())) {
        log('ATUALIZOU, reiniciando');
        app.relaunch();
        app.exit(0);
        return;
      }
    } catch (e) { log('UPDATE', e && e.message); /* sem internet ou GitHub fora: abre a versão atual */ }
    try {
      createWindow();
      log('JANELA OK', app.getVersion());
      setTimeout(() => { try { consertarAtalhos(); } catch (e) { log('ATALHOS', e && e.message); } }, 3000);
    } catch (e) {
      log('JANELA ERRO', e && e.stack || e);
      dialog.showErrorBox('Aslen RP - erro ao abrir', String(e && e.stack || e));
    }
  });
  app.on('window-all-closed', () => app.quit());
}

// ---------- IPC ----------
ipcMain.handle('app:info', () => ({
  serverName: config.serverName,
  version: app.getVersion(),
  totalRamMb: Math.floor(require('node:os').totalmem() / 1024 / 1024)
}));

// Versão do mod Aslen Core instalada e a mais nova publicada
// Status do servidor (online, jogadores, ping) e novidades do manifest.
let manifestCache = null, manifestCacheEm = 0;
async function manifestRecente() {
  if (manifestCache && Date.now() - manifestCacheEm < 60_000) return manifestCache;
  const { fetchManifest } = require('./download');
  manifestCache = await fetchManifest(config.manifestUrl);
  manifestCacheEm = Date.now();
  return manifestCache;
}
ipcMain.handle('server:status', async () => {
  let endereco = `${config.serverHost}:${config.serverPort}`;
  try { const m = await manifestRecente(); if (m && typeof m.server === 'string' && m.server.trim()) endereco = m.server.trim(); } catch { /* usa o config */ }
  try { return await require('./status').consultar(endereco); } catch { return { online: false }; }
});
ipcMain.handle('news:get', async () => {
  try {
    const m = await manifestRecente();
    return { news: Array.isArray(m.news) ? m.news : [], changelog: Array.isArray(m.changelog) ? m.changelog : [], links: m.links || {}, banner: m.banner || null };
  } catch { return { news: [], changelog: [], links: {}, banner: null }; }
});
ipcMain.handle('open:url', (_e, url) => {
  if (typeof url === 'string' && /^https:\/\//.test(url)) shell.openExternal(url);
});

ipcMain.handle('modpack:info', async () => {
  const achar = (paths) => {
    for (const p of paths) { const m = /aslen-core-([^/\\]+)\.jar$/.exec(p); if (m) return m[1]; }
    return null;
  };
  let instalada = null, nova = null;
  try {
    const inst = JSON.parse(fs.readFileSync(path.join(game.gameDir(), '.launcher', 'installed.json'), 'utf8'));
    instalada = achar(Object.keys(inst.files || {}));
  } catch { /* ainda não instalou */ }
  try {
    const { fetchManifest } = require('./download');
    const man = await fetchManifest(config.manifestUrl);
    const lista = man.files || man.mods || [];
    nova = achar(lista.map((f) => f.path || ''));
  } catch { /* sem internet */ }
  return { instalada, nova };
});

ipcMain.handle('andar:get', () => {
  // o jogo grava aqui o andar em que o jogador está (mod aslen-core)
  try { return JSON.parse(fs.readFileSync(path.join(game.gameDir(), '.launcher', 'andar.json'), 'utf8')); } catch { return null; }
});
ipcMain.handle('settings:get', () => { const s = settings.get(); return { ...s, senha: s.senha ? true : false }; });
ipcMain.handle('settings:save', (_e, partial) => { const { senha, nick, ...rest } = partial || {}; const s = settings.save(rest); return { ...s, senha: !!s.senha }; });

// A senha fica guardada criptografada pelo Windows (só esse usuário do PC consegue ler).
function encryptPassword(pw) {
  if (safeStorage.isEncryptionAvailable()) return 'enc:' + safeStorage.encryptString(pw).toString('base64');
  return 'b64:' + Buffer.from(pw, 'utf8').toString('base64');
}

function decryptPassword(stored) {
  if (!stored) return '';
  try {
    if (stored.startsWith('enc:')) return safeStorage.decryptString(Buffer.from(stored.slice(4), 'base64'));
    if (stored.startsWith('b64:')) return Buffer.from(stored.slice(4), 'base64').toString('utf8');
  } catch { /* senha ilegível: pede de novo */ }
  return '';
}

ipcMain.handle('auth:login', (_e, nick, senha) => {
  const clean = String(nick || '').trim();
  if (!/^[A-Za-z0-9_]{3,16}$/.test(clean)) {
    return { ok: false, error: 'O nick precisa ter de 3 a 16 caracteres: letras, números ou _' };
  }
  const pw = String(senha || '');
  if (pw.length < 4 || pw.length > 32 || /\s/.test(pw)) {
    return { ok: false, error: 'A senha precisa ter de 4 a 32 caracteres, sem espaços.' };
  }
  settings.save({ nick: clean, senha: encryptPassword(pw) });
  return { ok: true, nick: clean };
});

ipcMain.handle('auth:logout', () => {
  settings.save({ nick: '', senha: '' });
  return { ok: true };
});

ipcMain.handle('game:play', async () => {
  if (game.isRunning()) return { ok: false, error: 'O jogo já está aberto.' };
  const s = settings.get();
  if (!s.nick) return { ok: false, error: 'Faça login primeiro.' };
  const senha = decryptPassword(s.senha);
  if (!senha) return { ok: false, error: 'Entre de novo com seu nick e senha (clique em "Sair da conta").' };

  // Entrega a senha pro jogo num arquivo que o mod lê e apaga assim que o Minecraft abre.
  try {
    fs.mkdirSync(game.gameDir(), { recursive: true });
    fs.writeFileSync(path.join(game.gameDir(), '.aslen-login'), Buffer.from(senha, 'utf8').toString('base64'));
  } catch { /* sem o arquivo, o jogador digita /login no jogo */ }

  try {
    await game.play({
      nick: s.nick,
      ramMb: s.ramMb,
      leve: !!s.leve,
      tela: (() => { try { return require('electron').screen.getPrimaryDisplay().size; } catch { return null; } })(),
      onStatus: (status) => send('game:status', status),
      onStarted: () => {
        send('game:status', { phase: 'running', text: 'Minecraft aberto. Bom jogo!' });
        // o launcher some enquanto o jogo está aberto (some da barra de tarefas também)
        setTimeout(() => { if (win && !win.isDestroyed() && game.isRunning()) win.hide(); }, 2500);
      },
      onClosed: (code) => {
        // fechou o jogo: o launcher volta
        if (win && !win.isDestroyed()) {
          if (win.isMinimized()) win.restore();
          win.show();
          win.focus();
        }
        if (code !== 0 && code !== null) {
          send('game:status', {
            phase: 'error',
            text: `O jogo fechou com erro (código ${code}). Clique em "Abrir logs" e mande o arquivo pra equipe.`
          });
        } else {
          send('game:status', { phase: 'idle', text: 'Pronto para jogar' });
        }
      }
    });
    return { ok: true };
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    send('game:status', { phase: 'error', text: msg });
    return { ok: false, error: msg };
  }
});

// ---------- Skin (arquivo PNG 64x64) ----------
function skinPaths() {
  const dir = game.gameDir();
  return { png: path.join(dir, 'aslen-skin.png'), meta: path.join(dir, 'aslen-skin.json') };
}

function readSkin() {
  const { png, meta } = skinPaths();
  if (!fs.existsSync(png)) return null;
  let slim = false;
  try { slim = !!JSON.parse(fs.readFileSync(meta, 'utf8')).slim; } catch { /* clássico */ }
  return { dataUrl: 'data:image/png;base64,' + fs.readFileSync(png).toString('base64'), slim };
}

function pngSize(buf) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 33 || !sig.every((b, i) => buf[i] === b) || buf.toString('ascii', 12, 16) !== 'IHDR') return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

ipcMain.handle('skin:get', () => readSkin());

ipcMain.handle('skin:choose', async () => {
  const res = await dialog.showOpenDialog(win, {
    title: 'Escolha sua skin (PNG 64x64)',
    filters: [{ name: 'Skin do Minecraft', extensions: ['png'] }],
    properties: ['openFile']
  });
  if (res.canceled || !res.filePaths.length) return { ok: false };
  const buf = fs.readFileSync(res.filePaths[0]);
  const size = pngSize(buf);
  if (!size) return { ok: false, error: 'Esse arquivo não é um PNG válido.' };
  if (size.w !== 64 || size.h !== 64) return { ok: false, error: `A skin precisa ter 64x64 pixels (essa tem ${size.w}x${size.h}).` };
  if (buf.length > 30000) return { ok: false, error: 'Arquivo grande demais (máximo 30 KB).' };
  const { png, meta } = skinPaths();
  fs.mkdirSync(path.dirname(png), { recursive: true });
  fs.writeFileSync(png, buf);
  if (!fs.existsSync(meta)) fs.writeFileSync(meta, JSON.stringify({ slim: false }));
  return { ok: true, skin: readSkin() };
});

ipcMain.handle('skin:slim', (_e, slim) => {
  const { meta } = skinPaths();
  fs.mkdirSync(path.dirname(meta), { recursive: true });
  fs.writeFileSync(meta, JSON.stringify({ slim: !!slim }));
  return readSkin();
});

ipcMain.handle('skin:remove', () => {
  const { png, meta } = skinPaths();
  fs.rmSync(png, { force: true });
  fs.rmSync(meta, { force: true });
  return null;
});

ipcMain.handle('folders:open', (_e, which) => {
  const target = which === 'logs' ? game.logsDir() : game.gameDir();
  fs.mkdirSync(target, { recursive: true });
  shell.openPath(target);
});
