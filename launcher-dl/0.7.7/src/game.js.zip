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

// ---------- Modo leve ----------
// Abre o jogo sem shaders, sem a paisagem distante (Distant Horizons) e com os gráficos no mínimo, para PCs fracos.
// Os valores que o jogador tinha ficam guardados em .launcher/modo-leve.json e voltam quando ele abre no modo normal.
const LEVE_OPCOES = {
  renderDistance: '4', simulationDistance: '5', graphicsMode: '0', renderClouds: '"false"', particles: '2',
  entityShadows: 'false', biomeBlendRadius: '0', ao: 'false', mipmapLevels: '0', entityDistanceScaling: '0.5',
  fullscreen: 'false', bobView: 'false'
};
// Em placa de vídeo integrada o que mais pesa é o tamanho da imagem: no modo leve o jogo abre numa janela de
// 1024x576 quando o monitor é maior que isso (o jogador ainda pode maximizar se quiser).
const LEVE_JANELA = { width: 1024, height: 576 };

// Mods só de aparência que pesam em PC fraco mesmo "desligados": no modo leve eles saem da pasta mods e ficam
// guardados em .launcher/desligados; no modo normal voltam antes de o modpack ser conferido (sem baixar de novo).
const LEVE_SEM_MODS = [/^DistantHorizons-.*\.jar$/i, /^iris-.*\.jar$/i, /^continuity-.*\.jar$/i];

function devolverMods(root) {
  const guarda = path.join(root, '.launcher', 'desligados');
  let nomes = [];
  try { nomes = fs.readdirSync(guarda); } catch { return; }
  for (const n of nomes) {
    const destino = path.join(root, 'mods', n);
    try {
      if (fs.existsSync(destino)) fs.unlinkSync(path.join(guarda, n));
      else { fs.mkdirSync(path.dirname(destino), { recursive: true }); fs.renameSync(path.join(guarda, n), destino); }
    } catch { /* fica para a próxima; o modpack baixa de novo se precisar */ }
  }
}

function guardarMods(root) {
  const mods = path.join(root, 'mods');
  const guarda = path.join(root, '.launcher', 'desligados');
  let nomes = [];
  try { nomes = fs.readdirSync(mods); } catch { return; }
  fs.mkdirSync(guarda, { recursive: true });
  for (const n of nomes) {
    if (!LEVE_SEM_MODS.some((r) => r.test(n))) continue;
    try { fs.rmSync(path.join(guarda, n), { force: true }); fs.renameSync(path.join(mods, n), path.join(guarda, n)); } catch { /* arquivo em uso: fica */ }
  }
}

function lerLinhas(arq) { try { return fs.readFileSync(arq, 'utf8').split(/\r?\n/); } catch { return null; } }

// Troca "chave<sep>valor" num arquivo de texto; devolve o valor antigo (null se a linha não existia).
function trocarLinha(linhas, chave, sep, valor) {
  const i = linhas.findIndex((l) => l.startsWith(chave + sep));
  const antigo = i >= 0 ? linhas[i].slice(chave.length + sep.length) : null;
  if (valor === null) { if (i >= 0) linhas.splice(i, 1); }
  else if (i >= 0) linhas[i] = chave + sep + valor;
  else linhas.push(chave + sep + valor);
  return antigo;
}

function aplicarModo(root, leve) {
  const marca = path.join(root, '.launcher', 'modo-leve.json');
  const opcoes = path.join(root, 'options.txt');
  const iris = path.join(root, 'config', 'iris.properties');
  const dh = path.join(root, 'config', 'DistantHorizons.toml');
  let guardado = null;
  try { guardado = JSON.parse(fs.readFileSync(marca, 'utf8')); } catch { /* não está no modo leve */ }

  if (leve) {
    const novo = guardado || { opcoes: {}, iris: null, dh: null };
    // options.txt
    const lo = (lerLinhas(opcoes) || []).filter((l) => l.length);
    for (const [k, v] of Object.entries(LEVE_OPCOES)) {
      const antigo = trocarLinha(lo, k, ':', v);
      if (!guardado || !(k in novo.opcoes)) novo.opcoes[k] = antigo;   // opção que entrou no modo leve depois: guarda também
    }
    fs.writeFileSync(opcoes, lo.join('\n') + '\n');
    // shaders (Iris)
    fs.mkdirSync(path.join(root, 'config'), { recursive: true });
    const li = (lerLinhas(iris) || []).filter((l) => l.length);
    const antigoIris = trocarLinha(li, 'enableShaders', '=', 'false');
    if (!guardado) novo.iris = antigoIris;
    fs.writeFileSync(iris, li.join('\n') + '\n');
    // paisagem distante (Distant Horizons): só mexe se o arquivo já existir
    const txt = (() => { try { return fs.readFileSync(dh, 'utf8'); } catch { return null; } })();
    if (txt !== null) {
      const m = txt.match(/(quickEnableRendering\s*=\s*)(true|false)/);
      if (m) {
        if (!guardado) novo.dh = m[2];
        fs.writeFileSync(dh, txt.replace(/(quickEnableRendering\s*=\s*)(true|false)/, '$1false'));
      }
    }
    fs.mkdirSync(path.dirname(marca), { recursive: true });
    fs.writeFileSync(marca, JSON.stringify(novo, null, 2));
    return;
  }

  if (!guardado) return;   // modo normal e nada para devolver
  const lo = lerLinhas(opcoes);
  if (lo) {
    const limpo = lo.filter((l) => l.length);
    for (const [k, v] of Object.entries(guardado.opcoes || {})) trocarLinha(limpo, k, ':', v);
    fs.writeFileSync(opcoes, limpo.join('\n') + '\n');
  }
  const li = lerLinhas(iris);
  if (li) {
    const limpo = li.filter((l) => l.length);
    trocarLinha(limpo, 'enableShaders', '=', guardado.iris === null || guardado.iris === undefined ? 'true' : guardado.iris);
    fs.writeFileSync(iris, limpo.join('\n') + '\n');
  }
  if (guardado.dh) {
    try {
      const txt = fs.readFileSync(dh, 'utf8');
      fs.writeFileSync(dh, txt.replace(/(quickEnableRendering\s*=\s*)(true|false)/, '$1' + guardado.dh));
    } catch { /* sem o arquivo */ }
  }
  try { fs.unlinkSync(marca); } catch { /* ignora */ }
}

async function play({ nick, ramMb, leve, tela, onStatus, onStarted, onClosed }) {
  const root = gameDir();
  fs.mkdirSync(root, { recursive: true });
  fs.mkdirSync(logsDir(), { recursive: true });

  // mods guardados pelo modo leve voltam para a pasta antes da conferência (nos dois modos, para não baixar de novo)
  try { devolverMods(root); } catch { /* ignora */ }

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

  // Modo leve ou normal: ajusta as opções do jogo antes de abrir (um erro aqui não impede de jogar)
  if (leve) { try { guardarMods(root); } catch { /* ignora */ } }
  try { aplicarModo(root, !!leve); } catch (e) { onStatus({ phase: 'minecraft', text: 'Não consegui ajustar os gráficos; abrindo mesmo assim...', progress: null }); }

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
    ...(leve && tela && tela.height > 800 ? { window: LEVE_JANELA } : {}),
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

module.exports = { play, isRunning, gameDir, logsDir, aplicarModo };
