// Prepara o perfil do Fabric para a versão do Minecraft escolhida.
const fs = require('node:fs');
const path = require('node:path');
const { fetchJson } = require('./download');

async function ensureFabricProfile(gameRoot, mcVersion, loaderVersion) {
  const id = `fabric-loader-${loaderVersion}-${mcVersion}`;
  const dir = path.join(gameRoot, 'versions', id);
  const file = path.join(dir, `${id}.json`);

  if (!fs.existsSync(file)) {
    const url = `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}/${encodeURIComponent(loaderVersion)}/profile/json`;
    const profile = await fetchJson(url);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(profile, null, 2));
  }
  return id;
}

module.exports = { ensureFabricProfile };
