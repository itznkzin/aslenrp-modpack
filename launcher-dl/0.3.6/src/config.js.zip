// Lê o launcher.config.json (nome do servidor, IP, versões, link do modpack).
const path = require('node:path');
const fs = require('node:fs');

// No launcher instalado, o arquivo fica fora do pacote (resources/launcher.config.json)
// para dar pra editar com o Bloco de Notas sem precisar gerar o launcher de novo.
const candidates = [
  process.resourcesPath && path.join(process.resourcesPath, 'launcher.config.json'),
  path.join(__dirname, '..', 'launcher.config.json')
].filter(Boolean);
const file = candidates.find((f) => fs.existsSync(f));
const raw = JSON.parse(fs.readFileSync(file, 'utf8'));

module.exports = {
  serverName: raw.serverName || 'Aslen RP',
  serverHost: raw.serverHost || 'localhost',
  serverPort: Number(raw.serverPort) || 25565,
  minecraftVersion: raw.minecraftVersion || '1.20.1',
  fabricLoaderVersion: raw.fabricLoaderVersion || '0.18.6',
  javaMajorVersion: Number(raw.javaMajorVersion) || 17,
  manifestUrl: (raw.manifestUrl && !raw.manifestUrl.includes('SEU_USUARIO')) ? raw.manifestUrl : '',
  gameFolderName: raw.gameFolderName || '.aslenrp',
  defaultRamMb: Number(raw.defaultRamMb) || 6144
};
