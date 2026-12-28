// Conta do jogador (v0.9): criar, entrar, recuperar pelo Discord, trocar a senha, ver os dados, excluir; e a lista para a administração.
(() => {
  const L = window.launcher;
  let info = null, contas = [], alvo = null;
  const quando = (ms) => (ms > 0 ? new Date(ms).toLocaleDateString('pt-BR') : '');
  const erroEm = (id, texto) => { const e = $(id); e.textContent = texto || ''; e.hidden = !texto; };
  function aviso(id, texto, ruim) { const e = $(id); e.textContent = texto || ''; e.classList.toggle('erro', !!ruim); e.hidden = !texto; if (texto) e.scrollIntoView({ block: 'nearest' }); }
  /** Desliga o botão e troca o texto enquanto espera a resposta. */
  async function ocupado(botao, texto, f) {
    const alvoTexto = botao.querySelector('span') || botao, antes = alvoTexto.textContent;
    botao.disabled = true; alvoTexto.textContent = texto;
    try { return await f(); } finally { botao.disabled = false; alvoTexto.textContent = antes; }
  }

  // ---------- links dos documentos ----------
  document.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-link]');
    if (!a) return;
    e.preventDefault();
    if (!info) info = await L.contaInfo();
    const url = info.links && info.links[a.dataset.link];
    if (url) L.openUrl(url);
  });

  // ---------- entrada: entrar / criar / recuperar ----------
  const TELAS = { login: ['login-form', 'ENTRAR NO SISTEMA', 'nick-input'], criar: ['criar-form', 'CRIAR CONTA', 'criar-nick'], recuperar: ['recuperar-form', 'RECUPERAR A SENHA', 'rec-nick'] };
  function tela(qual) {
    for (const [k, [form]] of Object.entries(TELAS)) $(form).hidden = k !== qual;
    $('login-titulo').textContent = TELAS[qual][1];
    ['login-error', 'criar-erro', 'rec-erro'].forEach((i) => erroEm(i, ''));
    $(TELAS[qual][2]).focus();
  }
  window.mostrarEntrada = tela;
  $('ir-criar').addEventListener('click', () => { $('criar-nick').value = $('nick-input').value; tela('criar'); });
  $('ir-recuperar').addEventListener('click', () => { $('rec-nick').value = $('nick-input').value; tela('recuperar'); });
  document.querySelectorAll('.voltar-login').forEach((b) => b.addEventListener('click', () => { L.contaCancelarDiscord(); tela('login'); }));
  function entrou(nick) {
    info = null;
    ['senha-input', 'criar-senha', 'criar-senha2', 'rec-senha', 'rec-senha2'].forEach((i) => { $(i).value = ''; });
    setNick(nick); som('abrir'); show('home'); tela('login');
  }

  $('criar-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const s = $('criar-senha').value;
    if (s !== $('criar-senha2').value) return erroEm('criar-erro', 'As duas senhas estão diferentes.');
    if (!$('criar-idade').checked) return erroEm('criar-erro', 'O Aslen RP é para maiores de 16 anos.');
    if (!$('criar-aceite').checked) return erroEm('criar-erro', 'Para criar a conta, aceite as regras, os termos e a política.');
    erroEm('criar-erro', '');
    const r = await ocupado(e.submitter || $('criar-form').querySelector('.btn-principal'), 'CRIANDO...', () => L.contaCriar($('criar-nick').value, s, { idade: true, regras: true }));
    if (!r.ok) return erroEm('criar-erro', r.erro);
    return entrou(r.nick);
  });

  $('recuperar-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const s = $('rec-senha').value;
    if (!$('rec-nick').value.trim()) return erroEm('rec-erro', 'Escreva o nick da conta.');
    if (s.length < 8) return erroEm('rec-erro', 'A senha nova precisa ter 8 caracteres ou mais.');
    if (s !== $('rec-senha2').value) return erroEm('rec-erro', 'As duas senhas estão diferentes.');
    erroEm('rec-erro', '');
    const r = await ocupado($('rec-botao'), 'Esperando você confirmar no navegador...', () => L.contaRecuperar($('rec-nick').value, s));
    if (!r.ok) return erroEm('rec-erro', r.erro);
    return entrou(r.nick);
  });

  // ---------- minha conta ----------
  function pintar() {
    $('conta-nick').textContent = info.nick || $('player-nick').textContent;
    $('conta-criada').textContent = info.criada ? `Conta criada em ${quando(info.criada)}` : '';
    $('conta-discord').textContent = info.discord ? `Conectado: ${info.discord}` : info.discordLigado ? 'Conecte para recuperar a senha se você esquecer.' : 'A conexão ainda vai ser ligada pela equipe.';
    $('conta-discord-botao').textContent = info.discord ? 'Desconectar' : 'Conectar';
    $('conta-discord-botao').disabled = !info.ok || (!info.discord && !info.discordLigado);
    $('conta-abas').hidden = !info.admin;
    ['conta-senha-botao', 'conta-dados-botao', 'conta-excluir-botao'].forEach((i) => { $(i).disabled = !info.ok; });
  }
  function aba(todas) {
    $('conta-minha').hidden = todas; $('conta-todas').hidden = !todas;
    $('aba-minha').classList.toggle('ativa', !todas); $('aba-todas').classList.toggle('ativa', todas);
  }
  const gavetas = () => { ['conta-senha-form', 'conta-excluir-form', 'todas-form'].forEach((i) => { $(i).hidden = true; $(i).reset(); }); };
  async function abrir() {
    gavetas(); aba(false); aviso('conta-aviso', ''); aviso('todas-aviso', '');
    info = { ok: false, discordLigado: true };
    pintar();
    $('conta-discord').textContent = 'Consultando o servidor...';
    $('conta-modal').hidden = false;
    info = await L.contaInfo();
    pintar();
    if (!info.ok) aviso('conta-aviso', info.sistema ? info.erro : 'O servidor está fora do ar. Tente de novo quando ele abrir.', true);
  }
  const fechar = () => { $('conta-modal').hidden = true; gavetas(); L.contaCancelarDiscord(); };
  $('btn-conta').addEventListener('click', abrir);
  $('conta-fechar').addEventListener('click', fechar);
  $('conta-modal').addEventListener('mousedown', (e) => { if (e.target.id === 'conta-modal') fechar(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('conta-modal').hidden) fechar(); });

  $('conta-discord-botao').addEventListener('click', async (e) => {
    const ligar = !info.discord;
    const r = await ocupado(e.currentTarget, ligar ? 'Confirme no navegador' : 'Um instante...', () => L.contaDiscord(ligar));
    if (!r.ok) { pintar(); return aviso('conta-aviso', r.erro, true); }
    info = { ...info, ...r };
    pintar();
    return aviso('conta-aviso', ligar ? 'Discord conectado. Se esquecer a senha, use "Esqueci a senha" na tela de entrada.' : 'Discord desconectado. Sem ele, não dá para recuperar a senha pelo launcher.');
  });

  $('conta-senha-botao').addEventListener('click', () => { const f = $('conta-senha-form'); f.hidden = !f.hidden; $('conta-excluir-form').hidden = true; if (!f.hidden) $('ts-atual').focus(); });
  $('conta-senha-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const nova = $('ts-nova').value;
    if (nova !== $('ts-nova2').value) return aviso('conta-aviso', 'As duas senhas novas estão diferentes.', true);
    const r = await ocupado(e.submitter, 'Salvando...', () => L.contaTrocar($('ts-atual').value, nova));
    if (!r.ok) return aviso('conta-aviso', r.erro, true);
    gavetas();
    return aviso('conta-aviso', 'Senha trocada. A antiga não vale mais.');
  });

  $('conta-dados-botao').addEventListener('click', async (e) => {
    const r = await ocupado(e.currentTarget, 'Juntando...', () => L.contaDados());
    if (r.ok) aviso('conta-aviso', 'Arquivo salvo. Abri a pasta para você.');
    else if (r.codigo !== 'cancelado') aviso('conta-aviso', r.erro, true);
  });

  $('conta-excluir-botao').addEventListener('click', () => { const f = $('conta-excluir-form'); f.hidden = !f.hidden; $('conta-senha-form').hidden = true; if (!f.hidden) { f.scrollIntoView({ block: 'nearest' }); $('ex-nick').focus(); } });
  $('ex-cancelar').addEventListener('click', gavetas);
  $('conta-excluir-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await ocupado(e.submitter, 'Excluindo...', () => L.contaExcluir($('ex-senha').value, $('ex-nick').value.trim()));
    if (!r.ok) return aviso('conta-aviso', r.erro, true);
    fechar(); info = null;
    show('login'); tela('login');
    return erroEm('login-error', 'Conta excluída. Seus dados saíram do servidor.');
  });

  // ---------- administração ----------
  function linha(c) {
    const d = document.createElement('div'); d.className = 'conta-item';
    const t = document.createElement('div'), b = document.createElement('b'), s = document.createElement('small');
    b.textContent = c.nick; t.append(b);
    for (const [liga, texto, classe] of [[c.online, 'online', 'etiqueta'], [c.admin, 'administração', 'etiqueta evento']]) if (liga) { const x = document.createElement('span'); x.className = classe; x.textContent = texto; t.append(x); }
    s.textContent = [c.personagem ? `${c.personagem}, nível ${c.nivel}, andar ${c.andar}` : 'sem personagem', c.ultimo ? `último acesso ${quando(c.ultimo)}` : '', c.criada ? `criada ${quando(c.criada)}` : '', c.discord ? 'Discord conectado' : ''].filter(Boolean).join(' · ');
    t.append(s); d.append(t);
    if (!c.admin) {
      const x = document.createElement('button'); x.className = 'btn vermelho'; x.textContent = 'Excluir'; x.setAttribute('aria-label', `Excluir a conta ${c.nick}`);
      x.addEventListener('click', () => { alvo = c.nick; $('todas-form').reset(); $('todas-alvo').textContent = c.nick; $('todas-form').hidden = false; $('todas-form').scrollIntoView({ block: 'nearest' }); $('todas-motivo').focus(); });
      d.append(x);
    }
    return d;
  }
  function filtrar() {
    const q = $('todas-busca').value.trim().toLowerCase(), l = contas.filter((c) => !q || c.nick.toLowerCase().includes(q) || (c.personagem || '').toLowerCase().includes(q));
    $('todas-lista').replaceChildren(...l.map(linha));
    if (!l.length) { const p = document.createElement('p'); p.className = 'vazio'; p.style.padding = '14px'; p.textContent = contas.length ? 'Ninguém com esse nome.' : 'Nenhuma conta ainda.'; $('todas-lista').append(p); }
    $('todas-total').textContent = `${contas.length} ${contas.length === 1 ? 'conta' : 'contas'}`;
  }
  async function carregar() {
    const r = await L.contas();
    if (!r.ok) return aviso('todas-aviso', r.erro, true);
    contas = r.contas;
    return filtrar();
  }
  $('aba-minha').addEventListener('click', () => aba(false));
  $('aba-todas').addEventListener('click', () => { aba(true); carregar(); });
  $('todas-busca').addEventListener('input', filtrar);
  $('todas-cancelar').addEventListener('click', gavetas);
  $('todas-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await ocupado(e.submitter, 'Excluindo...', () => L.contasExcluir(alvo, $('todas-confirma').value.trim(), $('todas-motivo').value));
    if (!r.ok) return aviso('todas-aviso', r.erro, true);
    gavetas();
    aviso('todas-aviso', `A conta ${alvo} foi excluída.`);
    return carregar();
  });
})();
