// Baixa o Java oficial da Mojang (o mesmo que o launcher original usa), arquivo por arquivo,
// com verificação de hash. Sem zip, sem instalar nada no PC do jogador.
const fs = require('node:fs');
const path = require('node:path');
const { fetchJson, downloadFile, sha1OfFile, runPool } = require('./download');

const RUNTIME_INDEX = 'https://launchermeta.mojang.com/v1/products/java-runtime/2ec0cc96c44e5a76b9c8b7c39df7210883d12871/all.json';
const COMPONENT_BY_MAJOR = { 17: 'java-runtime-gamma', 21: 'java-runtime-delta', 8: 'jre-legacy' };

function platformKey() {
  if (process.platform === 'win32') return process.arch === 'arm64' ? 'windows-arm64' : process.arch === 'ia32' ? 'windows-x86' : 'windows-x64';
  if (process.platform === 'darwin') return process.arch === 'arm64' ? 'mac-os-arm64' : 'mac-os';
  return process.arch === 'ia32' ? 'linux-i386' : 'linux';
}

function javaExePath(dir) {
  return path.join(dir, 'bin', process.platform === 'win32' ? 'java.exe' : 'java');
}

async function ensureJava(runtimeRoot, major, onStatus) {
  const component = COMPONENT_BY_MAJOR[major] || 'java-runtime-gamma';
  const dir = path.join(runtimeRoot, component);
  const doneMarker = path.join(dir, '.aslen-ok2');
  if (fs.existsSync(doneMarker) && fs.existsSync(javaExePath(dir))) return javaExePath(dir);

  onStatus({ phase: 'java', text: `Preparando Java ${major} (só na primeira vez)...`, progress: null });
  const index = await fetchJson(RUNTIME_INDEX);
  const list = (index[platformKey()] || {})[component];
  if (!list || !list.length) throw new Error(`Java ${major} não disponível para este sistema.`);
  const manifest = await fetchJson(list[0].manifest.url);

  const entries = Object.entries(manifest.files || {});
  for (const [rel, info] of entries) {
    if (info.type === 'directory') fs.mkdirSync(path.join(dir, rel), { recursive: true });
  }

  const files = entries.filter(([, info]) => info.type === 'file' && info.downloads && info.downloads.raw);
  let done = 0;
  await runPool(files, 8, async ([rel, info]) => {
    const dest = path.join(dir, rel);
    const raw = info.downloads.raw;
    const ok = fs.existsSync(dest) && fs.statSync(dest).size === raw.size && (await sha1OfFile(dest)) === raw.sha1;
    if (!ok) await downloadFile(raw.url, dest, { sha1: raw.sha1 });
    if (info.executable && process.platform !== 'win32') fs.chmodSync(dest, 0o755);
    done++;
    onStatus({ phase: 'java', text: `Baixando Java ${major} (${done}/${files.length})...`, progress: done / files.length });
  });

  if (!fs.existsSync(javaExePath(dir))) throw new Error('Não foi possível instalar o Java. Tente novamente.');
  fs.writeFileSync(doneMarker, new Date().toISOString());
  return javaExePath(dir);
}

module.exports = { ensureJava };
