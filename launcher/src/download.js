// Downloads com verificação de hash, novas tentativas e limite de downloads simultâneos.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { Readable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const USER_AGENT = 'AslenRP-Launcher/0.1 (+https://aslenrp.com.br)';

async function sha1OfFile(file) {
  const hash = crypto.createHash('sha1');
  await pipeline(fs.createReadStream(file), hash);
  return hash.digest('hex');
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, 'Cache-Control': 'no-cache' } });
  if (!res.ok) throw new Error(`Falha ao acessar ${url} (HTTP ${res.status})`);
  return res.json();
}

async function downloadOnce(url, dest, expectedSha1, onBytes) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status} ao baixar ${url}`);

  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tmp = `${dest}.part`;
  const hash = crypto.createHash('sha1');
  let total = 0;
  // Conta e calcula o hash DENTRO do pipeline (antes os bytes podiam se perder no caminho).
  const meter = new Transform({
    transform(chunk, _enc, cb) {
      hash.update(chunk);
      total += chunk.length;
      if (onBytes) onBytes(chunk.length);
      cb(null, chunk);
    }
  });
  await pipeline(Readable.fromWeb(res.body), meter, fs.createWriteStream(tmp));

  const expectedLen = Number(res.headers.get('content-length')) || 0;
  const onDisk = fs.statSync(tmp).size;
  if ((expectedLen && total !== expectedLen) || onDisk !== total) {
    fs.rmSync(tmp, { force: true });
    throw new Error(`Download incompleto: ${path.basename(dest)}`);
  }
  if (expectedSha1 && hash.digest('hex').toLowerCase() !== expectedSha1.toLowerCase()) {
    fs.rmSync(tmp, { force: true });
    throw new Error(`Arquivo corrompido: ${path.basename(dest)}`);
  }
  // Confere de novo lendo o que realmente ficou gravado no disco.
  if (expectedSha1 && (await sha1OfFile(tmp)) !== expectedSha1.toLowerCase()) {
    fs.rmSync(tmp, { force: true });
    throw new Error(`Arquivo gravado com erro: ${path.basename(dest)}`);
  }
  fs.renameSync(tmp, dest);
}

async function downloadFile(url, dest, { sha1, onBytes, retries = 3 } = {}) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await downloadOnce(url, dest, sha1, onBytes);
      return;
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
  throw lastErr;
}

// Executa tarefas com no máximo `limit` ao mesmo tempo.
async function runPool(items, limit, worker) {
  let index = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = items[index++];
      await worker(current);
    }
  });
  await Promise.all(runners);
}

module.exports = { fetchJson, downloadFile, sha1OfFile, runPool };
