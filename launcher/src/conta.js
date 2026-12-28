// Conta do jogador: conversa criptografada (TLS) com o servidor do Aslen, pela mesma porta do Minecraft.
// O launcher só aceita o certificado do próprio Aslen, que vem no manifesto. A senha nunca vai em texto aberto.
const tls = require('node:tls');
const http = require('node:http');
const crypto = require('node:crypto');
const { resolver } = require('./status');

const TEMPO = 20000;
let dados = { cert: '', discord: '', endereco: '', politica: '' };

/** @param {{cert?:string, discord?:string, politica?:string}} conta  parte "conta" do manifesto */
function configurar(conta, endereco) {
  dados = { cert: '', discord: '', politica: '', ...(conta || {}), endereco };
}
const pronta = () => !!(dados.cert && dados.endereco);
const temDiscord = () => pronta() && /^\d{15,22}$/.test(dados.discord);

/** Manda um pedido e devolve a resposta. Nunca lança: sem servidor, volta { ok:false, codigo:'fora' }. */
async function pedir(pedido) {
  if (!pronta()) return { ok: false, codigo: 'fora', erro: 'O servidor ainda não está com o sistema de contas.' };
  let alvo;
  try { alvo = await resolver(dados.endereco); } catch { return { ok: false, codigo: 'fora', erro: 'Não achei o servidor. Confira a sua internet.' }; }
  return new Promise((resolve) => {
    let feito = false, txt = '';
    const fim = (r) => { if (feito) return; feito = true; sock.destroy(); resolve(r); };
    const sock = tls.connect({ host: alvo.host, port: alvo.port, ca: [dados.cert], servername: 'aslenrp', minVersion: 'TLSv1.2' }, () => sock.write(JSON.stringify(pedido) + '\n'));
    sock.setEncoding('utf8');
    sock.setTimeout(TEMPO, () => fim({ ok: false, codigo: 'fora', erro: 'O servidor demorou para responder. Tente de novo.' }));
    sock.on('data', (d) => {
      txt += d;
      if (txt.length > 40e6) return fim({ ok: false, codigo: 'erro', erro: 'Resposta grande demais.' });
      const n = txt.indexOf('\n');
      if (n >= 0) { try { fim(JSON.parse(txt.slice(0, n))); } catch { fim({ ok: false, codigo: 'erro', erro: 'O servidor respondeu errado. Tente de novo.' }); } }
    });
    sock.on('error', (e) => {
      const troca = /CERT|SELF_SIGNED|ALTNAME|certificate/i.test(`${e.code} ${e.message}`);
      fim(troca
        ? { ok: false, codigo: 'certificado', erro: 'Este servidor não provou que é o Aslen. Não mandei a sua senha. Avise a equipe.' }
        : { ok: false, codigo: 'fora', erro: 'O servidor está fora do ar agora.' });
    });
    sock.on('close', () => fim({ ok: false, codigo: 'fora', erro: 'O servidor está fora do ar agora.' }));
  });
}

// ---------- Discord ----------
// O navegador abre a página de autorização do Discord e devolve para este endereço, que só existe neste PC e só por 3 minutos.
const API = process.env.ASLEN_DISCORD || 'https://discord.com/api/v10';   // trocado só no teste
const PORTA = 53682;
const VOLTA = `http://127.0.0.1:${PORTA}/aslen`;
const pagina = (titulo, texto) => `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Aslen RP</title>
<style>body{margin:0;height:100vh;display:grid;place-items:center;background:#0b1220;color:#e8eefb;font:18px/1.6 system-ui,sans-serif;text-align:center}h1{font-weight:600;margin:0 0 8px}p{margin:0;color:#a9b8d6}</style>
<div><h1>${titulo}</h1><p>${texto}</p></div></html>`;
let aberta = null;

/** Troca o código que voltou pela autorização. O aplicativo é "público" (sem segredo): quem prova que somos nós é o PKCE. */
async function trocarCodigo(codigo, verificador) {
  const r = await fetch(`${API}/oauth2/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(15000),
    body: new URLSearchParams({ client_id: dados.discord, grant_type: 'authorization_code', code: codigo, redirect_uri: VOLTA, code_verifier: verificador }) });
  const o = await r.json().catch(() => ({}));
  return r.ok && o.access_token ? o.access_token : '';
}
/** Depois de usar, a autorização é cancelada: não fica nada valendo. */
function esquecerToken(token) {
  fetch(`${API}/oauth2/token/revoke`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({ client_id: dados.discord, token, token_type_hint: 'access_token' }) }).catch(() => {});
}

/** Abre o Discord no navegador e devolve a autorização (só dá direito a ver o número e o nome da conta). */
function autorizarDiscord(abrirUrl) {
  if (!temDiscord()) return Promise.resolve({ ok: false, erro: 'A conexão com o Discord ainda não foi ligada pela equipe.' });
  if (aberta) aberta({ ok: false, erro: 'Cancelado.' });
  const estado = crypto.randomBytes(16).toString('hex'), verificador = crypto.randomBytes(48).toString('base64url');
  const desafio = crypto.createHash('sha256').update(verificador).digest('base64url');
  return new Promise((resolve) => {
    let relogio, terminou = false;
    const fim = (r) => { if (terminou) return; terminou = true; if (aberta === fim) aberta = null; clearTimeout(relogio); srv.close(); resolve(r); };
    const srv = http.createServer(async (req, res) => {
      const u = new URL(req.url, VOLTA);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Connection', 'close');
      if (req.method !== 'GET' || u.pathname !== '/aslen' || u.searchParams.get('state') !== estado) { res.statusCode = 404; return res.end(''); }
      const codigo = u.searchParams.get('code') || '';
      let token = '';
      if (codigo) { try { token = await trocarCodigo(codigo, verificador); } catch { /* sem resposta */ } }
      res.end(token ? pagina('Discord confirmado', 'Pode fechar esta aba e voltar para o launcher.') : pagina('Não deu certo', 'Volte para o launcher e tente de novo.'),
        () => fim(token ? { ok: true, token } : { ok: false, erro: u.searchParams.get('error') === 'access_denied' ? 'Você cancelou no Discord.' : 'O Discord não confirmou. Tente de novo.' }));
      return undefined;
    });
    aberta = fim;
    relogio = setTimeout(() => fim({ ok: false, erro: 'Passaram 3 minutos sem resposta do Discord. Tente de novo.' }), 180000);
    srv.on('error', () => fim({ ok: false, erro: 'Outro programa está usando a porta de retorno do Discord. Feche-o e tente de novo.' }));
    srv.listen(PORTA, '127.0.0.1', () => {
      const q = new URLSearchParams({ client_id: dados.discord, response_type: 'code', scope: 'identify', redirect_uri: VOLTA, state: estado, code_challenge: desafio, code_challenge_method: 'S256', prompt: 'consent' });
      abrirUrl(`https://discord.com/oauth2/authorize?${q}`);
    });
  });
}
const cancelarDiscord = () => { if (aberta) aberta({ ok: false, erro: 'Cancelado.' }); };

module.exports = { esquecerToken, configurar, pronta, temDiscord, pedir, autorizarDiscord, cancelarDiscord, VOLTA, politica: () => dados.politica, links: () => ({ regras: '', privacidade: '', termos: '', ...(dados.links || {}) }) };
