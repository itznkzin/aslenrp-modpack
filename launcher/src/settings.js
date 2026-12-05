// Configurações do jogador (nick e RAM), salvas na pasta de dados do launcher.
const { app } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const config = require('./config');

const file = () => path.join(app.getPath('userData'), 'settings.json');

const defaults = () => ({
  nick: '',
  ramMb: config.defaultRamMb
});

function get() {
  try {
    return { ...defaults(), ...JSON.parse(fs.readFileSync(file(), 'utf8')) };
  } catch {
    return defaults();
  }
}

function save(partial) {
  const next = { ...get(), ...partial };
  if (next.ramMb) next.ramMb = Math.max(2048, Math.min(16384, Math.round(Number(next.ramMb))));
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(next, null, 2));
  return next;
}

module.exports = { get, save };
