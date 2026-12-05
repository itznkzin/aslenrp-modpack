// Atualiza o próprio launcher (os arquivos de resources/app) pela lista oficial no GitHub.
// O .exe nunca muda, então o Windows não volta a bloquear.
const path = require('node:path');
const fs = require('node:fs');
const { fetchJson, downloadFile, sha1OfFile } = require('./download');

const APP_ROOT = path.join(__dirname, '..');

function safe(rel) {
  const n = String(rel).replace(/\\/g, '/');
  if (!n || n.startsWith('/') || n.split('/').includes('..') || /^[a-zA-Z]:/.test(n)) return null;
  const full = path.resolve(APP_ROOT, n);
  return full.startsWith(path.resolve(APP_ROOT) + path.sep) ? full : null;
}

/** @returns true se baixou algo novo (é preciso reiniciar o launcher). */
async function checkLauncherUpdate(manifestUrl, currentVersion) {
  if (!manifestUrl) return false;
  const manifest = await Promise.race([
    fetchJson(`${manifestUrl}${manifestUrl.includes('?') ? '&' : '?'}t=${Date.now()}`),
    new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000))
  ]);
  const info = manifest && manifest.launcher;
  if (!info || !Array.isArray(info.files) || !info.version || info.version === currentVersion) return false;

  let changed = false;
  for (const f of info.files) {
    const full = safe(f.path);
    if (!full || !f.url || !f.sha1) continue;
    if (fs.existsSync(full) && (await sha1OfFile(full)) === f.sha1) continue;
    await downloadFile(f.url, full + '.novo', { sha1: f.sha1 });
    fs.renameSync(full + '.novo', full);
    changed = true;
  }
  // Marca a versão nova no package.json (para não checar de novo à toa).
  const pkgFile = path.join(APP_ROOT, 'package.json');
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
    if (pkg.version !== info.version) {
      pkg.version = info.version;
      fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2));
      changed = true;
    }
  } catch { /* ignora */ }
  return changed;
}

module.exports = { checkLauncherUpdate };
