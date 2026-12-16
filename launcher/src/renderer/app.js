// Interface do launcher: login, status do servidor, novidades, botão Jogar e ajustes.
const $ = (id) => document.getElementById(id);

const screens = { login: $('screen-login'), home: $('screen-home') };
let info = null;
let busy = false;

function show(name) {
  Object.entries(screens).forEach(([key, el]) => { el.hidden = key !== name; });
  document.body.classList.toggle('na-home', name === 'home');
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
    let t = `Launcher v${info.version}\nAslen Core v${instalada || nova || '?'}`;
    if (nova && instalada && nova !== instalada) t += `\nNova versão v${nova}: clique em Jogar`;
    el.textContent = t;
  } catch { /* mostra só o launcher */ }
}

// ---------- Status do servidor ----------
function hora() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
async function atualizarStatus() {
  let st = { online: false };
  try { st = await window.launcher.serverStatus(); } catch { /* offline */ }
  const sub = $('st-online-sub');
  $('st-online').textContent = st.online ? 'Online' : 'Offline';
  sub.textContent = st.online ? 'ATIVO' : 'FORA DO AR';
  sub.className = st.online ? 'ok' : 'off';
  const luz = $('chip-luz');
  if (luz) luz.className = 'chip-luz ' + (st.online ? 'ok' : 'off');
  $('st-players').textContent = st.online ? `${st.players} / ${st.max}` : '-';
  $('st-ping').textContent = st.online && typeof st.ping === 'number' ? `${st.ping} ms` : '-';
  $('st-ping-sub').textContent = `ATUALIZADO ${hora()}`;
}

// ---------- Novidades e comunidade ----------
const ICONES = {
  discord: 'M20 5.5A17 17 0 0 0 15.8 4l-.5 1a15.6 15.6 0 0 0-6.6 0l-.5-1A17 17 0 0 0 4 5.5C1.4 9.4.7 13.2 1 17a17 17 0 0 0 5.2 2.6l1.1-1.8a11 11 0 0 1-1.7-.8l.4-.3a12.2 12.2 0 0 0 12 0l.4.3a11 11 0 0 1-1.7.8l1.1 1.8A17 17 0 0 0 23 17c.4-4.4-.7-8.2-3-11.5zM8.5 14.6c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2zm7 0c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2z',
  whatsapp: 'M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.2-.8a11 11 0 0 1-4.4-4c-.6-.8-1.1-1.9-1.1-2.9s.6-1.6.8-1.8c.2-.2.5-.3.6-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6a8 8 0 0 0 3.8 3.3c.3.1.5.1.6-.1l.8-1c.2-.3.4-.2.6-.1l2 1c.3.1.4.2.5.3 0 .1 0 .7-.2 1.4z',
  instagram: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 8.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4zM17.3 5.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zM21.9 8c-.1-1.6-.4-3-1.6-4.2S17.6 2.2 16 2.1C14.4 2 9.6 2 8 2.1c-1.6.1-3 .4-4.2 1.6S2.2 6.4 2.1 8C2 9.6 2 14.4 2.1 16c.1 1.6.4 3 1.6 4.2s2.6 1.5 4.2 1.6c1.6.1 6.4.1 8 0 1.6-.1 3-.4 4.2-1.6s1.5-2.6 1.6-4.2c.1-1.6.1-6.4 0-8zm-2 9.8a3.2 3.2 0 0 1-1.8 1.8c-1.3.5-4.3.4-5.7.4s-4.4.1-5.7-.4A3.2 3.2 0 0 1 4.9 17.8c-.5-1.3-.4-4.3-.4-5.7s-.1-4.4.4-5.7A3.2 3.2 0 0 1 6.7 4.6c1.3-.5 4.3-.4 5.7-.4s4.4-.1 5.7.4a3.2 3.2 0 0 1 1.8 1.8c.5 1.3.4 4.3.4 5.7s.1 4.4-.4 5.7z',
  youtube: 'M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.7 15V9l5.8 3z',
  tiktok: 'M16.6 2h-3.3v13.2a2.9 2.9 0 1 1-2-2.8V9a6.3 6.3 0 1 0 5.3 6.2V8.6a7.9 7.9 0 0 0 4.4 1.4V6.7a4.5 4.5 0 0 1-4.4-4.7z'
};
const NOMES = { discord: ['Discord', 'SUPORTE'], whatsapp: ['WhatsApp', 'COMUNIDADE'], instagram: ['Instagram', 'NOVIDADES'], youtube: ['YouTube', 'VÍDEOS'], tiktok: ['TikTok', 'CLIPES'] };

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function svgIcon(d) {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 24 24');
  const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); s.appendChild(p);
  return s;
}

const ANDARES = {
  1: ['Planícies do Despertar', 'Derrote o Frostwatch no topo da torre para liberar o próximo andar.'],
  2: ['Deserto de Urbus', 'Derrote o Escorpião-Rei no topo da torre para liberar o próximo andar.'],
  3: ['Floresta dos Ventos', 'Explore a floresta e as montanhas de Zumfut. O chefe da torre chega em breve.'],
  4: ['Savana Dourada', 'Explore os platôs e a savana de Rovia. O chefe da torre chega em breve.'],
  5: ['Campos de Cerejeira', 'Explore as cerejeiras e os campos de Karluin. O chefe da torre chega em breve.'],
};
/** Andar em que o jogador estava da última vez que jogou (o jogo grava isso na pasta do jogo). */
async function aplicarAndar() {
  let a = null;
  try { if (window.launcher.andar) a = await window.launcher.andar(); } catch { /* ainda não jogou */ }
  if (!a || !a.atual) return;
  const atual = Number(a.atual), max = Math.max(atual, Number(a.max) || atual);
  $('banner-titulo').textContent = 'Andar ' + atual;
  const info = ANDARES[atual];
  if (info) { $('banner-sub').textContent = info[0]; $('banner-texto').textContent = info[1]; }
  document.querySelectorAll('.degrau').forEach((d, i) => {
    if (d.classList.contains('topo-torre')) return;
    const n = i + 1;
    d.classList.toggle('atual', n === atual);
    d.classList.toggle('aberto', n !== atual && n <= max);
  });
}

async function carregarNovidades() {
  let dados = { news: [], changelog: [], links: {}, banner: null };
  try { dados = await window.launcher.news(); } catch { /* sem internet */ }

  if (dados.banner) {
    if (dados.banner.tag) document.querySelector('.banner-tag').textContent = dados.banner.tag;
    const m = /(\d+)/.exec(dados.banner.titulo || '');
    if (m) document.querySelectorAll('.degrau').forEach((d, i) => {
      const n = i + 1, atual = Number(m[1]);
      if (d.classList.contains('topo-torre')) return;
      d.classList.toggle('atual', n === atual);
      d.classList.toggle('aberto', n < atual || n === atual + 1);
    });
    if (dados.banner.titulo) $('banner-titulo').textContent = dados.banner.titulo;
    if (dados.banner.subtitulo) $('banner-sub').textContent = dados.banner.subtitulo;
    if (dados.banner.texto) $('banner-texto').textContent = dados.banner.texto;
  }

  const box = $('community-links');
  const links = Object.entries(dados.links || {}).filter(([k, v]) => ICONES[k] && /^https:\/\//.test(v));
  if (links.length) {
    box.replaceChildren();
    for (const [k, url] of links) {
      const b = el('button', 'comm-btn');
      b.appendChild(svgIcon(ICONES[k]));
      b.appendChild(el('span', null, NOMES[k][0]));
      b.appendChild(el('small', null, NOMES[k][1]));
      b.addEventListener('click', () => window.launcher.openUrl(url));
      box.appendChild(b);
    }
  }

  mostrarChangelog(dados.changelog || []);

  const list = $('news-list');
  list.replaceChildren();
  const news = (dados.news || []).slice(0, 12);
  if (!news.length) {
    const c = el('div', 'card news');
    c.appendChild(el('p', 'muted small', 'Nenhuma novidade por enquanto.'));
    list.appendChild(c);
    return;
  }
  for (const n of news) {
    const c = el('div', 'card news');
    const top = el('div', 'news-top');
    const tipo = String(n.tag || 'ATUALIZAÇÃO');
    const tag = el('span', 'news-tag', tipo.toUpperCase());
    if (/evento/i.test(tipo)) tag.classList.add('evento');
    if (/aviso/i.test(tipo)) tag.classList.add('aviso');
    top.appendChild(tag);
    top.appendChild(el('span', 'news-date', n.data || ''));
    c.appendChild(top);
    if (n.titulo) c.appendChild(el('h3', null, n.titulo));
    if (n.texto) c.appendChild(el('p', null, n.texto));
    list.appendChild(c);
  }
}

/** Changelog: um cartão por versão, com um resumo curtinho em tópicos (o mais novo em cima). */
function mostrarChangelog(lista) {
  const box = $('changelog-list');
  box.replaceChildren();
  const itens = lista.slice(0, 20);
  if (!itens.length) {
    const c = el('div', 'card news');
    c.appendChild(el('p', 'muted small', 'Nenhuma atualização registrada ainda.'));
    box.appendChild(c);
    return;
  }
  itens.forEach((v, i) => {
    const c = el('div', 'card news changelog');
    const top = el('div', 'news-top');
    const tag = el('span', 'news-tag', 'VERSÃO ' + String(v.versao || ''));
    if (i === 0) tag.appendChild(el('b', 'cl-novo', 'NOVO'));
    top.appendChild(tag);
    top.appendChild(el('span', 'news-date', v.data || ''));
    c.appendChild(top);
    if (v.titulo) c.appendChild(el('h3', null, v.titulo));
    const ul = el('ul', 'cl-itens');
    for (const it of (Array.isArray(v.itens) ? v.itens : [])) ul.appendChild(el('li', null, String(it)));
    c.appendChild(ul);
    box.appendChild(c);
  });
}

function setStatus({ phase, text, progress }) {
  if (phase === 'running' || phase === 'idle') atualizarVersoes();
  const status = $('status-text');
  const fill = $('bar-fill');
  status.textContent = text || '';
  status.classList.toggle('error', phase === 'error');

  busy = !['idle', 'error', 'running'].includes(phase);
  $('btn-play').disabled = busy || phase === 'running';
  const txt = document.querySelector('#btn-play .btn-start-txt');
  const sub = document.querySelector('#btn-play small');
  if (txt) txt.textContent = phase === 'running' ? 'EM JOGO' : busy ? 'AGUARDE' : 'LINK START';
  if (sub) sub.textContent = phase === 'running' ? 'bom jogo!' : busy ? 'preparando' : 'entrar no Aslen';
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
  atualizarStatus();
  setInterval(atualizarStatus, 30000);
  carregarNovidades().finally(aplicarAndar);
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
function ativar(id) { document.querySelectorAll('.anel').forEach((a) => a.classList.toggle('ativo', a.id === id)); }
// a janela de mensagens abre junto com o launcher; a casinha (Início) esconde, o balão (Novidades) mostra de novo
$('nav-inicio').addEventListener('click', () => { ativar('nav-inicio'); document.body.classList.add('sem-mensagens'); });
// a janela mostra o Changelog (padrão ao abrir) ou as Novidades
function abrirAba(qual) {
  ativar(qual === 'changelog' ? 'nav-changelog' : 'nav-novidades');
  document.body.classList.remove('sem-mensagens');
  $('mensagens-titulo').textContent = qual === 'changelog' ? 'CHANGELOG' : 'MENSAGENS DO SISTEMA';
  $('changelog-list').hidden = qual !== 'changelog';
  $('news-list').hidden = qual === 'changelog';
  const lista = $(qual === 'changelog' ? 'changelog-list' : 'news-list');
  lista.scrollTop = 0;
  lista.classList.remove('pulse'); void lista.offsetWidth; lista.classList.add('pulse');
}
$('nav-novidades').addEventListener('click', () => abrirAba('novidades'));
$('nav-changelog').addEventListener('click', () => abrirAba('changelog'));
$('btn-close-settings').addEventListener('click', async () => {
  await window.launcher.saveSettings({ ramMb: Number($('ram-slider').value) });
  $('settings-modal').hidden = true;
});
$('settings-modal').addEventListener('click', (e) => {
  if (e.target.id === 'settings-modal') $('settings-modal').hidden = true;
});
$('btn-open-game').addEventListener('click', () => window.launcher.openFolder('game'));
$('btn-open-logs').addEventListener('click', () => window.launcher.openFolder('logs'));

// ---------- relógio do topo ----------
function relogio() { const r = $('relogio'); if (r) r.textContent = hora(); }
relogio(); setInterval(relogio, 15000);

// ---------- Tema de Natal: liga sozinho de 1 de dezembro a 6 de janeiro ----------
(function natal() {
  const d = new Date(), m = d.getMonth() + 1, dia = d.getDate();
  if (!((m === 12) || (m === 1 && dia <= 6))) return;
  document.body.classList.add('natal');
  // luzinhas
  const pisca = $('pisca');
  const n = Math.max(18, Math.round(window.innerWidth / 46));
  for (let i = 0; i < n; i++) {
    const b = document.createElement('span');
    b.className = `lampada c${i % 4}`;
    b.style.animationDelay = `${(i % 4) * 0.4 + Math.random() * 0.3}s`;
    pisca.appendChild(b);
  }
  // neve caindo (flocos em pixel, combinando com o fundo)
  const cv = $('neve'), ctx = cv.getContext('2d');
  let W = 0, H = 0;
  const flocos = [];
  function tamanho() { W = cv.width = window.innerWidth; H = cv.height = window.innerHeight; }
  tamanho(); window.addEventListener('resize', tamanho);
  for (let i = 0; i < 140; i++) {
    flocos.push({ x: Math.random() * W, y: Math.random() * H, s: 1 + Math.floor(Math.random() * 3), v: 0.35 + Math.random() * 0.9, f: Math.random() * Math.PI * 2 });
  }
  let ultimo = performance.now();
  function passo(t) {
    const dt = Math.min(50, t - ultimo) / 16.7; ultimo = t;
    ctx.clearRect(0, 0, W, H);
    for (const p of flocos) {
      p.y += p.v * dt; p.f += 0.01 * dt; p.x += Math.sin(p.f) * 0.35 * dt;
      if (p.y > H + 4) { p.y = -4; p.x = Math.random() * W; }
      ctx.fillStyle = `rgba(255,255,255,${0.45 + p.s * 0.15})`;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s * 2, p.s * 2);
    }
    requestAnimationFrame(passo);
  }
  requestAnimationFrame(passo);
})();

init();
