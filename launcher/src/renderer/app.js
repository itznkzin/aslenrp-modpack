// Interface do launcher (v0.7): login, andar atual, status do servidor, atualizações, LINK START e ajustes.
const $ = (id) => document.getElementById(id);

const screens = { login: $('screen-login'), home: $('screen-home') };
let info = null;
let busy = false;

// ---------- sons da interface ----------
const SONS = {};
for (const n of ['hover', 'clique', 'abrir', 'linkstart']) {
  const a = new Audio(`sons/${n}.ogg`);
  a.preload = 'auto';
  SONS[n] = a;
}
let somLigado = localStorage.getItem('aslen-som') !== '0';
let ultimoHover = 0;
function som(n, vol = 1) {
  if (!somLigado || !SONS[n]) return;
  if (n === 'hover') { const t = performance.now(); if (t - ultimoHover < 70) return; ultimoHover = t; }
  try { const a = SONS[n].cloneNode(); a.volume = Math.min(1, vol * (n === 'hover' ? 0.05 : 0.11)); a.play().catch(() => {}); } catch { /* sem som */ }
}
document.addEventListener('mouseover', (e) => {
  const b = e.target.closest('button');
  if (b && !b.disabled && !b.contains(e.relatedTarget)) som('hover');
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b && !b.disabled && b.id !== 'btn-play' && b.id !== 'btn-play-leve') som('clique');
});

function show(name) {
  Object.entries(screens).forEach(([key, el]) => { el.hidden = key !== name; });
  document.body.classList.toggle('na-home', name === 'home');
}

const FALLBACK_AVATAR = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="#6b4a2b"/><rect y="0" width="8" height="2" fill="#3b2614"/><rect x="1" y="3" width="2" height="1" fill="#fff"/><rect x="5" y="3" width="2" height="1" fill="#fff"/><rect x="2" y="3" width="1" height="1" fill="#2a3f8f"/><rect x="5" y="3" width="1" height="1" fill="#2a3f8f"/><rect x="3" y="5" width="2" height="1" fill="#4a2e1a"/></svg>'
);

let currentSkin = null;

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
  $('hud-nick').textContent = nick;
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
  h.classList.toggle('erro', !!isError);
}

async function atualizarVersoes() {
  const el = $('versoes');
  if (!el) return;
  el.textContent = `Launcher v${info.version}`;
  try {
    const { instalada, nova } = await window.launcher.modpackInfo();
    let t = `Launcher v${info.version} · Aslen Core v${instalada || nova || '?'}`;
    if (nova && instalada && nova !== instalada) t += `\nNova versão v${nova}: entre no jogo para baixar`;
    el.textContent = t;
  } catch { /* mostra só o launcher */ }
}

// ---------- status do servidor ----------
function hora() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
async function atualizarStatus() {
  let st = { online: false };
  try { st = await window.launcher.serverStatus(); } catch { /* offline */ }
  $('st-online').textContent = st.online ? 'Online' : 'Offline';
  $('chip-luz').className = 'luz ' + (st.online ? 'ok' : 'off');
  $('st-players').textContent = st.online ? `${st.players}/${st.max}` : '-';
  $('st-ping').textContent = st.online && typeof st.ping === 'number' ? `${st.ping} ms` : '-';
}

// ---------- andares ----------
const ANDARES = {
  1: ['Planícies do Despertar', 'A Vila Inicial. Derrote o Grik no topo da torre para abrir o Andar 2.'],
  2: ['Deserto de Urbus', 'Areia, tumbas e o Escorpião-Rei esperando no topo da torre.'],
  3: ['Floresta dos Ventos', 'Pinheiros e neve em volta de Zumfut. Frostwatch, o Lobo-Rei, guarda a torre.'],
  4: ['Savana Dourada', 'Platôs e savana em volta de Rovia. Vencer a Couraça de Ocre abre o 5 e o 6.'],
  5: ['Cidadela de Aslen', 'A grande capital murada, no meio do disco.'],
  6: ['Brejo das Lanternas', 'As palafitas de Candeia. O Barqueiro espera na Torre Afogada.'],
  7: ['Campos de Cerejeira', 'As cerejeiras de Karluin. A Anciã da Última Florada guarda a torre.'],
  8: ['Caldeira Rubra', 'Os terraços de Fornax, no vulcão. O Titã da Caldeira mora na cratera.'],
  9: ['Necrópole das Cinzas', 'Vigília e os mausoléus. O Sepultador de Cinzas guarda o Ossário.'],
  10: ['Arquipélago dos Ventos', 'As ilhas no céu de Zéfira. O Grifo das Escarpas é o último chefe.']
};
let andarAtual = 1, andarMax = 1;

function desenharAndares() {
  const box = $('andares');
  box.replaceChildren();
  for (let n = 1; n <= 10; n++) {
    const d = el('div', 'andar', String(n));
    if (n === andarAtual) d.classList.add('atual');
    else if (n <= andarMax) d.classList.add('aberto');
    d.title = `Andar ${n}: ${ANDARES[n][0]}`;
    box.appendChild(d);
  }
  $('banner-numero').textContent = String(andarAtual);
  $('banner-titulo').textContent = 'Andar ' + andarAtual;
  const a = ANDARES[andarAtual];
  if (a) { $('banner-sub').textContent = a[0]; $('banner-texto').textContent = a[1]; }
}

/** Andar em que o jogador estava da última vez que jogou (o jogo grava na pasta do jogo). */
async function aplicarAndar() {
  let a = null;
  try { if (window.launcher.andar) a = await window.launcher.andar(); } catch { /* ainda não jogou */ }
  if (a && a.atual) {
    andarAtual = Math.max(1, Math.min(10, Number(a.atual)));
    andarMax = Math.max(andarAtual, Math.min(10, Number(a.max) || andarAtual));
  }
  desenharAndares();
}

// ---------- novidades, atualizações e comunidade ----------
const ICONES = {
  discord: 'M20 5.5A17 17 0 0 0 15.8 4l-.5 1a15.6 15.6 0 0 0-6.6 0l-.5-1A17 17 0 0 0 4 5.5C1.4 9.4.7 13.2 1 17a17 17 0 0 0 5.2 2.6l1.1-1.8a11 11 0 0 1-1.7-.8l.4-.3a12.2 12.2 0 0 0 12 0l.4.3a11 11 0 0 1-1.7.8l1.1 1.8A17 17 0 0 0 23 17c.4-4.4-.7-8.2-3-11.5zM8.5 14.6c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2zm7 0c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2z',
  whatsapp: 'M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.2-.8a11 11 0 0 1-4.4-4c-.6-.8-1.1-1.9-1.1-2.9s.6-1.6.8-1.8c.2-.2.5-.3.6-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6a8 8 0 0 0 3.8 3.3c.3.1.5.1.6-.1l.8-1c.2-.3.4-.2.6-.1l2 1c.3.1.4.2.5.3 0 .1 0 .7-.2 1.4z',
  instagram: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 8.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4zM17.3 5.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zM21.9 8c-.1-1.6-.4-3-1.6-4.2S17.6 2.2 16 2.1C14.4 2 9.6 2 8 2.1c-1.6.1-3 .4-4.2 1.6S2.2 6.4 2.1 8C2 9.6 2 14.4 2.1 16c.1 1.6.4 3 1.6 4.2s2.6 1.5 4.2 1.6c1.6.1 6.4.1 8 0 1.6-.1 3-.4 4.2-1.6s1.5-2.6 1.6-4.2c.1-1.6.1-6.4 0-8z',
  youtube: 'M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.7 15V9l5.8 3z',
  tiktok: 'M16.6 2h-3.3v13.2a2.9 2.9 0 1 1-2-2.8V9a6.3 6.3 0 1 0 5.3 6.2V8.6a7.9 7.9 0 0 0 4.4 1.4V6.7a4.5 4.5 0 0 1-4.4-4.7z'
};
const NOMES = { discord: 'Discord', whatsapp: 'WhatsApp', instagram: 'Instagram', youtube: 'YouTube', tiktok: 'TikTok' };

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

async function carregarNovidades() {
  let dados = { news: [], changelog: [], links: {}, banner: null };
  try { dados = await window.launcher.news(); } catch { /* sem internet */ }

  if (dados.banner) {
    if (dados.banner.tag) document.querySelector('.banner-tag').textContent = String(dados.banner.tag).toUpperCase();
    if (dados.banner.subtitulo) $('banner-sub').textContent = dados.banner.subtitulo;
    if (dados.banner.texto) $('banner-texto').textContent = dados.banner.texto;
  }

  const box = $('community-links');
  box.replaceChildren();
  for (const [k, url] of Object.entries(dados.links || {})) {
    if (!ICONES[k] || !/^https:\/\//.test(url)) continue;
    const b = el('button', 'social');
    b.appendChild(svgIcon(ICONES[k]));
    b.appendChild(el('span', null, NOMES[k]));
    b.addEventListener('click', () => window.launcher.openUrl(url));
    box.appendChild(b);
  }

  mostrarChangelog(dados.changelog || []);

  const list = $('news-list');
  list.replaceChildren();
  const news = (dados.news || []).slice(0, 12);
  if (!news.length) { list.appendChild(el('p', 'vazio', 'Nenhuma novidade por enquanto.')); return; }
  for (const n of news) {
    const c = el('div', 'cartao');
    const top = el('div', 'cartao-topo');
    const tipo = String(n.tag || 'Atualização');
    const tag = el('span', 'etiqueta', tipo.toUpperCase());
    if (/evento/i.test(tipo)) tag.classList.add('evento');
    if (/aviso/i.test(tipo)) tag.classList.add('aviso');
    top.appendChild(tag);
    top.appendChild(el('span', 'data', n.data || ''));
    c.appendChild(top);
    if (n.titulo) c.appendChild(el('h3', null, n.titulo));
    if (n.texto) c.appendChild(el('p', null, n.texto));
    list.appendChild(c);
  }
}

/** Atualizações: um cartão por versão (a mais nova em cima). */
function mostrarChangelog(lista) {
  const box = $('changelog-list');
  box.replaceChildren();
  const itens = lista.slice(0, 20);
  if (!itens.length) { box.appendChild(el('p', 'vazio', 'Nenhuma atualização registrada ainda.')); return; }
  itens.forEach((v, i) => {
    const c = el('div', 'cartao');
    const top = el('div', 'cartao-topo');
    top.appendChild(el('span', 'etiqueta', 'VERSÃO ' + String(v.versao || '')));
    if (i === 0) top.appendChild(el('span', 'novo', 'NOVO'));
    top.appendChild(el('span', 'data', v.data || ''));
    c.appendChild(top);
    if (v.titulo) c.appendChild(el('h3', null, v.titulo));
    const ul = el('ul');
    for (const it of (Array.isArray(v.itens) ? v.itens : [])) ul.appendChild(el('li', null, String(it)));
    c.appendChild(ul);
    box.appendChild(c);
  });
}

// ---------- status do jogo ----------
function setStatus({ phase, text, progress }) {
  if (phase === 'running' || phase === 'idle') atualizarVersoes();
  const status = $('status-text');
  const fill = $('bar-fill');
  status.textContent = text || '';
  status.classList.toggle('erro', phase === 'error');

  busy = !['idle', 'error', 'running'].includes(phase);
  $('btn-play').disabled = busy || phase === 'running';
  $('btn-play-leve').disabled = busy || phase === 'running';
  document.body.classList.toggle('jogando', phase === 'running');
  const txt = document.querySelector('#btn-play .ls-txt');
  const sub = document.querySelector('#btn-play small');
  if (txt) txt.textContent = phase === 'running' ? 'EM JOGO' : busy ? 'AGUARDE' : 'JOGAR';
  $('btn-logout').disabled = busy;

  if (phase === 'idle' || phase === 'error') {
    fill.classList.remove('indeterminate');
    fill.style.width = phase === 'idle' ? '100%' : '0%';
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

function formatGb(mb) { return `${(mb / 1024).toFixed(1).replace('.0', '')} GB`; }

async function init() {
  info = await window.launcher.info();
  document.title = info.serverName;
  $('app-version').textContent = `LAUNCHER v${info.version}`;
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
  setStatus({ phase: 'idle', text: 'Pronto para jogar' });
  atualizarStatus();
  setInterval(atualizarStatus, 30000);
  desenharAndares();
  carregarNovidades().finally(aplicarAndar);
}

// ---------- login ----------
$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const result = await window.launcher.login($('nick-input').value, $('senha-input').value);
  $('senha-input').value = '';
  const err = $('login-error');
  if (!result.ok) { err.textContent = result.error; err.hidden = false; return; }
  err.hidden = true;
  setNick(result.nick);
  som('abrir');
  show('home');
});

$('btn-logout').addEventListener('click', async () => {
  if (busy) return;
  await window.launcher.logout();
  $('nick-input').value = '';
  show('login');
  $('nick-input').focus();
});

// ---------- jogar ----------
async function jogar(leve) {
  if (busy) return;
  som('linkstart', 0.5);
  if (!leve) flashLinkStart();
  setStatus({ phase: 'checking', text: leve ? 'Preparando o modo leve...' : 'Preparando...', progress: null });
  // o modo vai junto com as preferências: o processo principal lê na hora de abrir o jogo
  try { await window.launcher.saveSettings({ leve: !!leve }); } catch { /* abre no modo que estava */ }
  const result = await window.launcher.play();
  if (!result.ok) setStatus({ phase: 'error', text: result.error });
}
$('btn-play').addEventListener('click', () => jogar(false));
$('btn-play-leve').addEventListener('click', () => jogar(true));

// ---------- menu e abas ----------
function ativar(id) { document.querySelectorAll('.anel').forEach((a) => a.classList.toggle('ativo', a.id === id)); }
function abrirAba(qual) {
  document.querySelector('.mensagens').hidden = false;
  ativar(qual === 'changelog' ? 'nav-changelog' : 'nav-novidades');
  $('lista-titulo').textContent = qual === 'changelog' ? 'ATUALIZAÇÕES' : 'NOVIDADES';
  $('changelog-list').hidden = qual !== 'changelog';
  $('news-list').hidden = qual === 'changelog';
  const lista = $(qual === 'changelog' ? 'changelog-list' : 'news-list');
  lista.scrollTop = 0;
  lista.classList.remove('pulso'); void lista.offsetWidth; lista.classList.add('pulso');
}
$('nav-inicio').addEventListener('click', () => { ativar('nav-inicio'); document.querySelector('.mensagens').hidden = true; });
$('nav-novidades').addEventListener('click', () => abrirAba('novidades'));
$('nav-changelog').addEventListener('click', () => abrirAba('changelog'));

// ---------- ajustes ----------
async function openSettings() {
  const settings = await window.launcher.getSettings();
  const slider = $('ram-slider');
  const maxMb = Math.max(4096, Math.floor((info.totalRamMb - 2048) / 512) * 512);
  slider.max = Math.min(16384, maxMb);
  slider.value = settings.ramMb;
  $('ram-value').textContent = formatGb(settings.ramMb);
  $('ram-hint').textContent = `Seu PC tem ${formatGb(info.totalRamMb)}. Recomendado: 6 a 8 GB (deixe pelo menos 2 GB para o Windows).`;
  $('som-ligado').checked = somLigado;
  refreshSkinUi();
  skinHint('Skin do Minecraft em PNG, 64x64. Todos no servidor veem.');
  $('settings-modal').hidden = false;
}
$('btn-settings').addEventListener('click', openSettings);
$('btn-skin-choose').addEventListener('click', async () => {
  const res = await window.launcher.chooseSkin();
  if (!res.ok) { if (res.error) skinHint(res.error, true); return; }
  currentSkin = res.skin;
  refreshSkinUi();
  skinHint('Skin salva! Com o jogo aberto, ela troca em poucos segundos.');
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
$('ram-slider').addEventListener('input', (e) => { $('ram-value').textContent = formatGb(Number(e.target.value)); });
$('som-ligado').addEventListener('change', (e) => { somLigado = e.target.checked; localStorage.setItem('aslen-som', somLigado ? '1' : '0'); });
$('btn-close-settings').addEventListener('click', async () => {
  await window.launcher.saveSettings({ ramMb: Number($('ram-slider').value) });
  $('settings-modal').hidden = true;
});
$('settings-modal').addEventListener('click', (e) => { if (e.target.id === 'settings-modal') $('settings-modal').hidden = true; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('settings-modal').hidden = true; });
$('btn-open-game').addEventListener('click', () => window.launcher.openFolder('game'));
$('btn-open-logs').addEventListener('click', () => window.launcher.openFolder('logs'));

// ---------- relógio ----------
function relogio() { const r = $('relogio'); if (r) r.textContent = hora(); }
relogio(); setInterval(relogio, 15000);

// ---------- cenário: o céu acompanha o mouse devagar ----------
const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!quieto) {
  window.addEventListener('mousemove', (e) => {
    const x = (e.clientX / window.innerWidth - 0.5) * -14, y = (e.clientY / window.innerHeight - 0.5) * -10;
    $('bg').style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.03)`;
  });
}

// ---------- luzinhas subindo (como as partículas do menu do jogo) ----------
const cv = $('particulas'), cx = cv.getContext('2d');
let W = 0, H = 0;
const luzes = [];
function tamanho() {
  const r = window.devicePixelRatio || 1;
  W = window.innerWidth; H = window.innerHeight;
  cv.width = W * r; cv.height = H * r; cx.setTransform(r, 0, 0, r, 0, 0);
  const n = $('neve'); n.width = W; n.height = H;
}
tamanho(); window.addEventListener('resize', tamanho);
for (let i = 0; i < 70; i++) luzes.push(novaLuz(true));
function novaLuz(qualquer) {
  return { x: Math.random() * W, y: qualquer ? Math.random() * H : H + 10, r: 0.6 + Math.random() * 2.2, v: 0.15 + Math.random() * 0.45,
    f: Math.random() * Math.PI * 2, a: 0.25 + Math.random() * 0.6, quente: Math.random() < 0.6 };
}
let flash = 0;
function flashLinkStart() { flash = 1; }
let ultimo = performance.now();
function quadro(t) {
  const dt = Math.min(50, t - ultimo) / 16.7; ultimo = t;
  cx.clearRect(0, 0, W, H);
  if (!quieto) {
    for (const p of luzes) {
      p.y -= p.v * dt; p.f += 0.015 * dt; p.x += Math.sin(p.f) * 0.25 * dt;
      if (p.y < -10) Object.assign(p, novaLuz(false));
      const g = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
      const c = p.quente ? '255,200,140' : '170,215,255';
      g.addColorStop(0, `rgba(${c},${p.a})`); g.addColorStop(1, `rgba(${c},0)`);
      cx.fillStyle = g; cx.beginPath(); cx.arc(p.x, p.y, p.r * 4, 0, Math.PI * 2); cx.fill();
    }
  }
  if (flash > 0) {
    // clarão branco que sai do botão (o "Link Start")
    const b = $('btn-play').getBoundingClientRect();
    const ox = b.left + b.width / 2, oy = b.top + b.height / 2;
    const rr = (1 - flash) * Math.hypot(W, H) * 1.2;
    const g = cx.createRadialGradient(ox, oy, 0, ox, oy, Math.max(1, rr));
    g.addColorStop(0, `rgba(255,255,255,${0.75 * flash})`); g.addColorStop(0.6, `rgba(255,220,170,${0.35 * flash})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    flash = Math.max(0, flash - 0.018 * dt);
  }
  requestAnimationFrame(quadro);
}
requestAnimationFrame(quadro);

// ---------- Natal: liga sozinho de 1 de dezembro a 6 de janeiro ----------
(function natal() {
  const d = new Date(), m = d.getMonth() + 1, dia = d.getDate();
  if (!((m === 12) || (m === 1 && dia <= 6))) return;
  document.body.classList.add('natal');
  $('evento').hidden = false;
  if (quieto) return;
  const nv = $('neve'), ctx = nv.getContext('2d');
  const flocos = [];
  for (let i = 0; i < 110; i++) flocos.push({ x: Math.random() * W, y: Math.random() * H, s: 0.8 + Math.random() * 2, v: 0.3 + Math.random() * 0.8, f: Math.random() * 6 });
  let u = performance.now();
  function passo(t) {
    const dt = Math.min(50, t - u) / 16.7; u = t;
    ctx.clearRect(0, 0, nv.width, nv.height);
    for (const p of flocos) {
      p.y += p.v * dt; p.f += 0.01 * dt; p.x += Math.sin(p.f) * 0.3 * dt;
      if (p.y > nv.height + 4) { p.y = -4; p.x = Math.random() * nv.width; }
      ctx.fillStyle = `rgba(255,255,255,${0.35 + p.s * 0.15})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(passo);
  }
  requestAnimationFrame(passo);
})();

init();
