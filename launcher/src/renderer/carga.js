// Tela de carregamento do launcher: a mesma cena do visor que aparece quando o jogo abre (anéis, arco e logo).
// Aparece ao clicar em JOGAR e fica até o Minecraft abrir; se der erro, sai e o aviso aparece embaixo.
const Carga = (() => {
  const $c = (id) => document.getElementById(id);
  const tela = $c('carga'), cv = $c('carga-aneis'), cx = cv.getContext('2d');
  const parado = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TITULOS = {
    checking: 'PREPARANDO', java: 'PREPARANDO O JAVA', fabric: 'PREPARANDO O FABRIC', modpack: 'ATUALIZANDO O ASLEN', minecraft: 'ABRINDO O MINECRAFT'
  };
  let aberta = false, alvo = -1, suave = 0, etapa = '', antes = 0;

  const arco = (r, esp, a0, a1, cor) => {
    cx.beginPath(); cx.lineWidth = esp; cx.strokeStyle = cor;
    cx.arc(0, 0, r, (a0 - 90) * Math.PI / 180, (a1 - 90) * Math.PI / 180); cx.stroke();
  };

  function desenhar(t) {
    if (!aberta) return;
    const dt = Math.min(0.1, (t - antes) / 1000); antes = t;
    if (alvo >= 0) suave = Math.max(suave, suave + (alvo - suave) * Math.min(1, dt * 6));
    const k = window.devicePixelRatio || 1, lado = cv.clientWidth;
    if (cv.width !== Math.round(lado * k)) { cv.width = cv.height = Math.round(lado * k); }
    cx.setTransform(k, 0, 0, k, lado * k / 2, lado * k / 2);
    cx.clearRect(-lado / 2, -lado / 2, lado, lado);
    const s = parado ? 0 : t / 1000, r = lado * 0.33;
    arco(r * 1.46, 0.8, 0, 360, 'rgba(255,255,255,.08)');
    arco(r * 1.46, 1.4, s * 5, s * 5 + 46, 'rgba(127,214,255,.35)'); arco(r * 1.46, 1.4, s * 5 + 180, s * 5 + 226, 'rgba(127,214,255,.35)');
    // marcas do medidor
    for (let i = 0; i < 90; i++) {
      const a = i * 4 * Math.PI / 180 - Math.PI / 2, on = alvo >= 0 && i < suave * 90;
      cx.beginPath(); cx.lineWidth = 1.5; cx.strokeStyle = on ? 'rgba(127,214,255,.95)' : 'rgba(255,255,255,.17)';
      cx.moveTo(Math.cos(a) * r * 1.13, Math.sin(a) * r * 1.13); cx.lineTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2); cx.stroke();
    }
    for (let i = 0; i < 3; i++) {
      const g = s * 24 + i * 120;
      arco(r * 1.3, 1.4, g, g + 74, 'rgba(255,255,255,.55)'); arco(r * 1.3, 3.4, g + 60, g + 74, 'rgba(127,214,255,.9)');
    }
    const esp = r * 0.055;
    arco(r, esp, 0, 360, 'rgba(255,255,255,.08)');
    const a1 = alvo >= 0 ? suave * 360 : s * 200 % 360 + 360, a0 = alvo >= 0 ? 0 : a1 - 110;
    if (a1 > a0) {   // do azul para o branco
      const g = cx.createConicGradient((a0 - 91) * Math.PI / 180, 0, 0), q = Math.min(1, (a1 - a0 + 1) / 360);
      g.addColorStop(0, `rgba(46,134,222,${alvo >= 0 ? 0.95 : 0})`); g.addColorStop(q, 'rgba(221,245,255,1)');
      arco(r, esp, a0, a1, g);
    }
    if (a1 > a0) {
      const a = (a1 - 90) * Math.PI / 180, x = Math.cos(a) * r, y = Math.sin(a) * r, g = cx.createRadialGradient(x, y, 0, x, y, esp * 3.4);
      g.addColorStop(0, 'rgba(200,240,255,.95)'); g.addColorStop(1, 'rgba(127,214,255,0)'); cx.fillStyle = g;
      cx.beginPath(); cx.arc(x, y, esp * 3.4, 0, Math.PI * 2); cx.fill();
    }
    arco(r * 0.9, 0.9, 0, 360, 'rgba(255,255,255,.22)');
    for (let i = 0; i < 4; i++) arco(r * 0.9, 2.4, -s * 36 + i * 90, -s * 36 + i * 90 + 10, 'rgba(255,255,255,.7)');
    $c('carga-pct').textContent = alvo >= 0 ? Math.round(suave * 100) + '%' : '';
    requestAnimationFrame(desenhar);
  }

  function abrir() {
    if (aberta) return;
    aberta = true; alvo = -1; suave = 0; etapa = ''; antes = performance.now();
    tela.hidden = false; tela.classList.remove('pronta', 'saindo');
    requestAnimationFrame(desenhar);
  }
  function fechar() {
    if (!aberta) return;
    tela.classList.add('saindo');
    setTimeout(() => { aberta = false; tela.hidden = true; }, 350);
  }

  /** Recebe o mesmo aviso que a barra de baixo. */
  function status({ phase, text, progress }) {
    if (phase === 'idle' || phase === 'error') { fechar(); return; }
    abrir();
    if (phase === 'running') { tela.classList.add('pronta'); alvo = 1; $c('carga-titulo').textContent = 'LINK START'; $c('carga-texto').textContent = 'Bom jogo!'; return; }
    if (phase !== etapa) { etapa = phase; suave = 0; }
    const n = typeof progress === 'number' ? Math.max(0, Math.min(1, progress)) : -1;
    if (n >= 0 && n < suave - 0.25) suave = n;     // outra lista de arquivos começou
    alvo = n;
    $c('carga-titulo').textContent = TITULOS[phase] || 'PREPARANDO';
    $c('carga-texto').textContent = phase === 'checking' ? 'Só um instante...' : text || '';
  }
  function hora() { const d = new Date(); $c('carga-hora').textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }
  hora(); setInterval(hora, 10000);
  return { status, fechar };
})();
