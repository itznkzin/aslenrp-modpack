// Prepara tudo (Java, Fabric, modpack) e abre o Minecraft conectando no servidor.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const childProcess = require('node:child_process');
const { Client, Authenticator } = require('minecraft-launcher-core');

const config = require('./config');
const { ensureJava } = require('./java');
const { ensureFabricProfile } = require('./fabric');
const { syncModpack } = require('./modpack');

let running = null;

// Esconde a janela preta do console quando o Java é aberto no Windows.
(function hideConsoleWindows() {
  const originalSpawn = childProcess.spawn;
  childProcess.spawn = function (command, args, options) {
    if (Array.isArray(args)) return originalSpawn.call(this, command, args, { ...(options || {}), windowsHide: true });
    return originalSpawn.call(this, command, { ...(args || {}), windowsHide: true });
  };
  const originalExec = childProcess.exec;
  childProcess.exec = function (command, options, callback) {
    if (typeof options === 'function') return originalExec.call(this, command, { windowsHide: true }, options);
    return originalExec.call(this, command, { ...(options || {}), windowsHide: true }, callback);
  };
})();

function gameDir() {
  const base = process.platform === 'win32'
    ? (process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'))
    : os.homedir();
  return path.join(base, config.gameFolderName);
}

function logsDir() {
  return path.join(gameDir(), 'logs');
}

function isRunning() {
  return running !== null;
}

// Grava o servers.dat (NBT sem compressão) com o servidor do Aslen na lista de Multijogador.
function writeServersDat(root, name, address) {
  const parts = [];
  const u8 = (n) => parts.push(Buffer.from([n]));
  const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16BE(n); parts.push(b); };
  const i32 = (n) => { const b = Buffer.alloc(4); b.writeInt32BE(n); parts.push(b); };
  const str = (t) => { const b = Buffer.from(t, 'utf8'); u16(b.length); parts.push(b); };
  u8(10); str('');                 // compound raiz
  u8(9); str('servers'); u8(10); i32(1); // lista com 1 compound
  u8(8); str('name'); str(name);
  u8(8); str('ip'); str(address);
  u8(1); str('acceptTextures'); u8(1);
  u8(0);                           // fim do servidor
  u8(0);                           // fim da raiz
  fs.writeFileSync(path.join(root, 'servers.dat'), Buffer.concat(parts));
}

async function play({ nick, ramMb, onStatus, onStarted, onClosed }) {
  const root = gameDir();
  fs.mkdirSync(root, { recursive: true });
  fs.mkdirSync(logsDir(), { recursive: true });

  // 1) Java
  onStatus({ phase: 'java', text: 'Verificando Java...', progress: null });
  const javaPath = await ensureJava(path.join(root, 'runtime'), config.javaMajorVersion, onStatus);

  // 2) Fabric
  onStatus({ phase: 'fabric', text: 'Preparando Fabric...', progress: null });
  const customVersion = await ensureFabricProfile(root, config.minecraftVersion, config.fabricLoaderVersion);

  // 3) Modpack (se o link já estiver configurado)
  let serverAddress = `${config.serverHost}:${config.serverPort}`;
  if (config.manifestUrl) {
    const manifest = await syncModpack(root, config.manifestUrl, onStatus);
    // O endereço do servidor vem da lista oficial: dá pra trocar sem gerar outro launcher.
    if (manifest && typeof manifest.server === 'string' && manifest.server.trim()) {
      serverAddress = manifest.server.trim();
      if (!serverAddress.includes(':')) serverAddress += ':25565';
    }
  }

  try { writeServersDat(root, config.serverName || 'Aslen RP', serverAddress.replace(/:25565$/, '')); } catch { /* ignora */ }

  // 4) Minecraft
  onStatus({ phase: 'minecraft', text: 'Baixando arquivos do Minecraft (a primeira vez demora)...', progress: null });

  const launcherLog = fs.createWriteStream(path.join(logsDir(), 'launcher-ultima-execucao.log'), { flags: 'w' });
  const client = new Client();
  const auth = await Authenticator.getAuth(nick);
  const ram = Math.max(2048, Number(ramMb) || config.defaultRamMb);

  const progressByType = {};
  client.on('progress', (p) => {
    if (!p || !p.total) return;
    progressByType[p.type] = p;
    const labels = {
      assets: 'Baixando sons e texturas',
      natives: 'Baixando bibliotecas nativas',
      'classes-custom': 'Baixando bibliotecas do Fabric',
      classes: 'Baixando bibliotecas do Minecraft'
    };
    onStatus({
      phase: 'minecraft',
      text: `${labels[p.type] || 'Baixando arquivos'} (${p.task}/${p.total})...`,
      progress: p.task / p.total
    });
  });
  client.on('debug', (line) => launcherLog.write(`[debug] ${line}\n`));
  client.on('data', (line) => launcherLog.write(line));
  client.on('close', (code) => {
    launcherLog.end(`\n[launcher] Minecraft fechou com código ${code}\n`);
    running = null;
    onClosed(code);
  });

  running = { started: false };
  const proc = await client.launch({
    root,
    authorization: auth,
    javaPath,
    version: { number: config.minecraftVersion, type: 'release', custom: customVersion },
    memory: { max: `${ram}M`, min: '1024M' },
    quickPlay: { type: 'multiplayer', identifier: serverAddress },
    overrides: { maxSockets: 8 }
  });

  if (!proc) {
    running = null;
    throw new Error('Não foi possível abrir o Minecraft. Veja o arquivo launcher-ultima-execucao.log na pasta de logs.');
  }
  if (running) {
    running.started = true;
    onStarted();
  }
}

module.exports = { play, isRunning, gameDir, logsDir };
