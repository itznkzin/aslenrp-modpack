// Sincroniza o modpack com a "lista oficial" (manifest.json) publicada no GitHub.
//
// Formato do manifest.json (gerado pelo tools/publicar.js):
// {
//   "name": "Aslen RP", "version": "1.0.0",
//   "strictFolders": ["mods"],             // pastas onde só ficam os arquivos oficiais
//   "files": [
//     { "path": "mods/x.jar", "url": "https://...", "sha1": "...", "size": 123, "mode": "always" },
//     { "path": "options.txt", "url": "https://...", "sha1": "...", "size": 10, "mode": "once" }
//   ]
// }
// mode "always" = sempre igual ao oficial; mode "once" = só na primeira instalação.
const fs = require('node:fs');
const path = require('node:path');
const { fetchJson, downloadFile, sha1OfFile, runPool } = require('./download');

function statePath(gameRoot) {
  return path.join(gameRoot, '.launcher', 'installed.json');
}

function readState(gameRoot) {
  try {
    return JSON.parse(fs.readFileSync(statePath(gameRoot), 'utf8'));
  } catch {
    return { version: null, files: {} };
  }
}

function writeState(gameRoot, state) {
  fs.mkdirSync(path.dirname(statePath(gameRoot)), { recursive: true });
  fs.writeFileSync(statePath(gameRoot), JSON.stringify(state, null, 2));
}

// Impede que um caminho do manifest saia da pasta do jogo (ex.: "../../Windows").
function safeResolve(gameRoot, relPath) {
  const normalized = String(relPath).replace(/\\/g, '/');
  if (!normalized || normalized.startsWith('/') || normalized.split('/').includes('..') || /^[a-zA-Z]:/.test(normalized)) {
    throw new Error(`Caminho inválido no modpack: ${relPath}`);
  }
  const full = path.resolve(gameRoot, normalized);
  const root = path.resolve(gameRoot) + path.sep;
  if (!full.startsWith(root)) throw new Error(`Caminho inválido no modpack: ${relPath}`);
  return full;
}

async function isUpToDate(full, entry, cachedSha1) {
  if (!fs.existsSync(full)) return false;
  const stat = fs.statSync(full);
  if (entry.size && stat.size !== entry.size) return false;
  return (await sha1OfFile(full)) === entry.sha1;
}

async function syncModpack(gameRoot, manifestUrl, onStatus) {
  onStatus({ phase: 'modpack', text: 'Verificando atualizações do modpack...', progress: null });
  const manifest = await fetchJson(`${manifestUrl}${manifestUrl.includes('?') ? '&' : '?'}t=${Date.now()}`);
  if (!manifest || !Array.isArray(manifest.files)) throw new Error('A lista do modpack (manifest.json) está inválida.');

  const state = readState(gameRoot);
  const nextState = { version: manifest.version || null, files: {} };

  // 1) Descobre o que precisa baixar.
  const toDownload = [];
  const entries = manifest.files.map((entry) => ({ entry, full: safeResolve(gameRoot, entry.path) }));
  let checked = 0;
  for (const { entry, full } of entries) {
    checked++;
    if (checked % 25 === 0) {
      onStatus({ phase: 'modpack', text: `Verificando arquivos (${checked}/${entries.length})...`, progress: checked / entries.length });
    }
    if (entry.mode === 'once' && fs.existsSync(full)) {
      nextState.files[entry.path] = state.files[entry.path] || entry.sha1;
      continue;
    }
    if (await isUpToDate(full, entry, state.files[entry.path])) {
      nextState.files[entry.path] = entry.sha1;
      continue;
    }
    toDownload.push({ entry, full });
  }

  // 2) Baixa o que mudou.
  if (toDownload.length) {
    const totalBytes = toDownload.reduce((sum, d) => sum + (d.entry.size || 0), 0) || 1;
    let doneBytes = 0;
    let doneFiles = 0;
    await runPool(toDownload, 6, async ({ entry, full }) => {
      await downloadFile(entry.url, full, {
        sha1: entry.sha1,
        onBytes: (n) => {
          doneBytes += n;
          onStatus({
            phase: 'modpack',
            text: `Atualizando modpack (${doneFiles}/${toDownload.length} arquivos)...`,
            progress: Math.min(1, doneBytes / totalBytes)
          });
        }
      });
      doneFiles++;
      nextState.files[entry.path] = entry.sha1;
    });
  }

  // 3) Remove arquivos que saíram do modpack (só os que o launcher instalou).
  const official = new Set(manifest.files.map((f) => String(f.path).replace(/\\/g, '/')));
  for (const oldPath of Object.keys(state.files || {})) {
    if (!official.has(oldPath)) {
      try { fs.rmSync(safeResolve(gameRoot, oldPath), { force: true }); } catch { /* ignora */ }
    }
  }

  // 4) Nas pastas "estritas" (ex.: mods), só ficam os arquivos oficiais.
  for (const folder of manifest.strictFolders || []) {
    const dir = safeResolve(gameRoot, folder);
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir)) {
      const rel = `${String(folder).replace(/\\/g, '/').replace(/\/$/, '')}/${name}`;
      const full = path.join(dir, name);
      if (!official.has(rel) && fs.statSync(full).isFile()) fs.rmSync(full, { force: true });
    }
  }

  writeState(gameRoot, nextState);
  return manifest;
}

module.exports = { syncModpack };
