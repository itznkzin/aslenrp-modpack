// Interface do launcher: login por nick, botão Jogar e configurações.
const $ = (id) => document.getElementById(id);

const screens = { login: $('screen-login'), home: $('screen-home') };
let info = null;
let busy = false;

function show(name) {
  Object.entries(screens).forEach(([key, el]) => { el.hidden = key !== name; });
}

const FALLBACK_AVATAR = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="#6b4a2b"/><rect y="0" width="8" height="2" fill="#3b2614"/><rect x="1" y="3" width="2" height="1" fill="#fff"/><rect x="5" y="3" width="2" height="1" fill="#fff"/><rect x="2" y="3" width="1" height="1" fill="#2a3f8f"/><rect x="5" y="3" width="1" height="1" fill="#2a3f8f"/><rect x="3" y="5" width="2" height="1" fill="#4a2e1a"/></svg>'
);

let currentSkin = null;

// Desenha o rosto da skin (8x8 + camada de cima) num tamanho maior.
function drawHead(canvas, img) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 8, 8, 8, 8, 0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 40, 8, 8, 8, 0, 0, canvas.width, canvas.height);
}

function withSkinImage(cb) {
  if (!currentSkin) return cb(null);
  const img = new Image();
  img.onload = () => cb(img);
  img.onerror = () => cb(null);
  img.src = currentSkin.dataUrl;
}

function setNick(nick) {
  $('player-nick').textContent = nick;
  const avatar = $('avatar');
  withSkinImage((img) => {
    if (img) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      drawHead(c, img);
      avatar.onerror = null;
      avatar.src = c.toDataURL();
      return;
    }
    avatar.onerror = () => { avatar.onerror = null; avatar.src = FALLBACK_AVATAR; };
    avatar.src = `https://mc-heads.net/avatar/${encodeURIComponent(nick)}/64`;
  });
}

function refreshSkinUi() {
  const canvas = $('skin-preview');
  withSkinImage((img) => {
    if (img) drawHead(canvas, img);
    else canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
  });
  $('skin-slim').checked = !!(currentSkin && currentSkin.slim);
  $('skin-slim').disabled = !currentSkin;
  $('btn-skin-remove').disabled = !currentSkin;
  const nick = $('player-nick').textContent;
  if (nick) setNick(nick);
}

function skinHint(text, isError) {
  const h = $('skin-hint');
  h.textContent = text;
  h.classList.toggle('error', !!isError);
}

async function atualizarVersoes() {
  const el = $('versoes');
  if (!el) return;
  el.textContent = `Launcher v${info.version}`;
  try {
    const { instalada, nova } = await window.launcher.modpackInfo();
    let t = `Launcher v${info.version}  ·  Aslen Core v${instalada || nova || '?'}`;
    if (nova && instalada && nova !== instalada) t += `  ·  nova versão v${nova}: clique em Jogar`;
    el.textContent = t;
  } catch { /* mostra só o launcher */ }
}

function setStatus({ phase, text, progress }) {
  if (phase === 'running' || phase === 'idle') atualizarVersoes();
  const status = $('status-text');
  const fill = $('bar-fill');
  status.textContent = text || '';
  status.classList.toggle('error', phase === 'error');

  busy = !['idle', 'error', 'running'].includes(phase);
  $('btn-play').disabled = busy || phase === 'running';
  $('btn-play').textContent = phase === 'running' ? 'JOGANDO' : busy ? 'AGUARDE...' : 'JOGAR';
  $('btn-logout').disabled = busy;

  if (phase === 'idle' || phase === 'error') {
    fill.classList.remove('indeterminate');
    fill.style.width = '0%';
  } else if (phase === 'running') {
    fill.classList.remove('indeterminate');
    fill.style.width = '100%';
  } else if (typeof progress === 'number') {
    fill.classList.remove('indeterminate');
    fill.style.width = `${Math.round(progress * 100)}%`;
  } else {
    fill.classList.add('indeterminate');
    fill.style.width = '';
  }
}

function formatGb(mb) {
  return `${(mb / 1024).toFixed(1).replace('.0', '')} GB`;
}

async function init() {
  info = await window.launcher.info();
  document.title = info.serverName;
  $('app-version').textContent = `Launcher v${info.version}`;
  atualizarVersoes();

  const settings = await window.launcher.getSettings();
  currentSkin = await window.launcher.getSkin();
  if (settings.nick && settings.senha) {
    setNick(settings.nick);
    show('home');
  } else {
    show('login');
    if (settings.nick) { $('nick-input').value = settings.nick; $('senha-input').focus(); }
    else $('nick-input').focus();
  }

  window.launcher.onStatus(setStatus);
}

// ---------- Login ----------
$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const result = await window.launcher.login($('nick-input').value, $('senha-input').value);
  $('senha-input').value = '';
  const err = $('login-error');
  if (!result.ok) {
    err.textContent = result.error;
    err.hidden = false;
    return;
  }
  err.hidden = true;
  setNick(result.nick);
  show('home');
});

$('btn-logout').addEventListener('click', async () => {
  if (busy) return;
  await window.launcher.logout();
  $('nick-input').value = '';
  show('login');
  $('nick-input').focus();
});

// ---------- Jogar ----------
$('btn-play').addEventListener('click', async () => {
  if (busy) return;
  setStatus({ phase: 'checking', text: 'Preparando...', progress: null });
  const result = await window.launcher.play();
  if (!result.ok) setStatus({ phase: 'error', text: result.error });
});

// ---------- Configurações ----------
async function openSettings() {
  const settings = await window.launcher.getSettings();
  const slider = $('ram-slider');
  const maxMb = Math.max(4096, Math.floor((info.totalRamMb - 2048) / 512) * 512);
  slider.max = Math.min(16384, maxMb);
  slider.value = settings.ramMb;
  $('ram-value').textContent = formatGb(settings.ramMb);
  $('ram-hint').textContent = `Seu PC tem ${formatGb(info.totalRamMb)}. Recomendado: 6 a 8 GB.`;
  refreshSkinUi();
  skinHint('Arquivo PNG de skin do Minecraft, 64x64. Vale para todos no servidor.');
  $('settings-modal').hidden = false;
}

$('btn-skin-choose').addEventListener('click', async () => {
  const res = await window.launcher.chooseSkin();
  if (!res.ok) { if (res.error) skinHint(res.error, true); return; }
  currentSkin = res.skin;
  refreshSkinUi();
  skinHint('Skin salva! Se o jogo estiver aberto, ela troca em poucos segundos.');
});
$('btn-skin-remove').addEventListener('click', async () => {
  currentSkin = await window.launcher.removeSkin();
  refreshSkinUi();
  skinHint('Skin removida.');
});
$('skin-slim').addEventListener('change', async (e) => {
  currentSkin = await window.launcher.setSkinSlim(e.target.checked);
  refreshSkinUi();
});

$('ram-slider').addEventListener('input', (e) => {
  $('ram-value').textContent = formatGb(Number(e.target.value));
});
$('btn-settings').addEventListener('click', openSettings);
$('btn-close-settings').addEventListener('click', async () => {
  await window.launcher.saveSettings({ ramMb: Number($('ram-slider').value) });
  $('settings-modal').hidden = true;
});
$('settings-modal').addEventListener('click', (e) => {
  if (e.target.id === 'settings-modal') $('settings-modal').hidden = true;
});
$('btn-open-game').addEventListener('click', () => window.launcher.openFolder('game'));
$('btn-open-logs').addEventListener('click', () => window.launcher.openFolder('logs'));

init();
