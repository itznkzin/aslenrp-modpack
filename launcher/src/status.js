// Consulta o servidor (lista de servidores do Minecraft): online, jogadores e ping.
const net = require('node:net');
const dns = require('node:dns').promises;

function varint(n) {
  const out = [];
  do { let b = n & 0x7f; n >>>= 7; if (n) b |= 0x80; out.push(b); } while (n);
  return Buffer.from(out);
}
function packet(id, payload) {
  const body = Buffer.concat([varint(id), payload]);
  return Buffer.concat([varint(body.length), body]);
}
function readVarint(buf, off) {
  let n = 0, shift = 0, b;
  do {
    if (off >= buf.length) return null;
    b = buf[off++]; n |= (b & 0x7f) << shift; shift += 7;
  } while (b & 0x80);
  return { value: n, off };
}

async function resolver(address) {
  let [host, port] = String(address).split(':');
  if (port) return { host, port: Number(port) };
  try {
    const srv = await dns.resolveSrv(`_minecraft._tcp.${host}`);
    if (srv && srv.length) return { host: srv[0].name, port: srv[0].port };
  } catch { /* sem SRV */ }
  return { host, port: 25565 };
}

/** @returns {Promise<{online:boolean, players?:number, max?:number, ping?:number}>} */
async function consultar(address, timeoutMs = 5000) {
  const { host, port } = await resolver(address);
  return new Promise((resolve) => {
    const sock = net.createConnection({ host, port });
    let data = Buffer.alloc(0), inicio = 0, status = null, feito = false;
    const fim = (r) => { if (feito) return; feito = true; sock.destroy(); resolve(r); };
    sock.setTimeout(timeoutMs, () => fim({ online: false }));
    sock.on('error', () => fim({ online: false }));
    sock.on('connect', () => {
      const h = Buffer.from(host, 'utf8');
      const portBuf = Buffer.alloc(2); portBuf.writeUInt16BE(port);
      sock.write(packet(0x00, Buffer.concat([varint(763), varint(h.length), h, portBuf, varint(1)])));
      sock.write(packet(0x00, Buffer.alloc(0)));
    });
    sock.on('data', (chunk) => {
      data = Buffer.concat([data, chunk]);
      const len = readVarint(data, 0);
      if (!len || data.length < len.off + len.value) return;
      const pkt = data.subarray(len.off, len.off + len.value);
      data = data.subarray(len.off + len.value);
      const id = readVarint(pkt, 0);
      if (!id) return;
      if (id.value === 0x00 && !status) {
        const sl = readVarint(pkt, id.off);
        try { status = JSON.parse(pkt.subarray(sl.off, sl.off + sl.value).toString('utf8')); } catch { status = {}; }
        const t = Buffer.alloc(8); t.writeBigInt64BE(BigInt(Date.now()));
        inicio = Date.now();
        sock.write(packet(0x01, t));
      } else if (id.value === 0x01) {
        const p = status && status.players ? status.players : {};
        fim({ online: true, players: p.online || 0, max: p.max || 0, ping: Date.now() - inicio });
      }
    });
  });
}

module.exports = { consultar, resolver };
