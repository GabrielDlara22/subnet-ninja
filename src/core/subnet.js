// Cálculos de sub-rede, divisão, VLSM e o gerador de exercícios com explicação passo a passo.
import { parseIp, ipStr, maskPrefix, prefixMask, isPrivate } from './ip.js';

const size = (p) => 2 ** (32 - p);
export const usable = (p) => (p >= 31 ? (p === 31 ? 2 : 1) : size(p) - 2);
export const bin = (n) => n.toString(2).padStart(32, '0').replace(/(.{8})(?!$)/g, '$1.');

/** Lê "192.168.1.10/24", "192.168.1.10 255.255.255.0" ou "192.168.1.10/255.255.255.0". */
export function parseCidr(text) {
  const m = String(text).trim().match(/^(\d+\.\d+\.\d+\.\d+)\s*(?:\/\s*(\d{1,2}|\d+\.\d+\.\d+\.\d+)|\s+(\d+\.\d+\.\d+\.\d+))?$/);
  if (!m) return { error: 'Use o formato 192.168.1.10/24 ou 192.168.1.10 255.255.255.0' };
  const ip = parseIp(m[1]);
  if (ip === null) return { error: `"${m[1]}" não é um IP válido.` };
  const pm = m[2] ?? m[3] ?? '24';
  const prefix = /^\d{1,2}$/.test(pm) ? Number(pm) : maskPrefix(pm);
  if (prefix === null || prefix > 32) return { error: `"${pm}" não é uma máscara válida (os bits 1 precisam ser contínuos).` };
  return { ip, prefix };
}

export function calc(ip, prefix) {
  const s = size(prefix);
  const net = Math.floor(ip / s) * s;
  const bc = net + s - 1;
  const first = prefix >= 31 ? net : net + 1, last = prefix >= 31 ? bc : bc - 1;
  const o1 = Math.floor(ip / 2 ** 24);
  const cls = o1 < 128 ? 'A' : o1 < 192 ? 'B' : o1 < 224 ? 'C' : o1 < 240 ? 'D (multicast)' : 'E (reservada)';
  return {
    ip: ipStr(ip), prefix, mask: ipStr(prefixMask(prefix)), wildcard: ipStr(2 ** 32 - 1 - prefixMask(prefix)),
    network: ipStr(net), broadcast: ipStr(bc), first: ipStr(first), last: ipStr(last),
    total: s, hosts: usable(prefix), cls, private: isPrivate(ipStr(ip)),
    special: o1 === 127 ? 'loopback' : ipStr(ip).startsWith('169.254.') ? 'APIPA (sem DHCP)' : null,
    bits: { ip: bin(ip), mask: bin(prefixMask(prefix)), net: bin(net) }, netNum: net, bcNum: bc,
  };
}

/** Divide uma rede em sub-redes de um prefixo maior. */
export function split(netIp, prefix, newPrefix, max = 256) {
  if (newPrefix < prefix || newPrefix > 32) return { error: `O novo prefixo precisa estar entre /${prefix} e /32.` };
  const base = Math.floor(netIp / size(prefix)) * size(prefix);
  const count = 2 ** (newPrefix - prefix);
  const list = [];
  for (let i = 0; i < Math.min(count, max); i++) list.push(calc(base + i * size(newPrefix), newPrefix));
  return { count, list, truncated: count > max };
}

/** Menor prefixo que comporta N hosts utilizáveis. */
export function prefixFor(hosts) {
  for (let p = 30; p >= 1; p--) if (usable(p) >= hosts) return p;
  return null;
}

/** VLSM: aloca as redes da maior para a menor dentro da rede base. */
export function vlsm(baseIp, basePrefix, needs) {
  const base = Math.floor(baseIp / size(basePrefix)) * size(basePrefix), end = base + size(basePrefix);
  const order = needs.map((n, i) => ({ ...n, i })).sort((a, b) => b.hosts - a.hosts);
  let cur = base;
  const out = [];
  for (const n of order) {
    const p = prefixFor(n.hosts);
    if (p === null || p < basePrefix) return { error: `"${n.name}" precisa de ${n.hosts} hosts: não cabe numa /${basePrefix}.` };
    const s = size(p);
    cur = Math.ceil(cur / s) * s; // alinha no tamanho do bloco
    if (cur + s > end) return { error: `Acabou o espaço em ${ipStr(base)}/${basePrefix} ao alocar "${n.name}" (${n.hosts} hosts). Use uma rede base maior.`, partial: out };
    out.push({ ...n, ...calc(cur, p), waste: usable(p) - n.hosts });
    cur += s;
  }
  const used = out.reduce((s, x) => s + x.total, 0);
  return { list: out, used, free: size(basePrefix) - used, total: size(basePrefix) };
}

// ------------------------------------------------------------------ exercícios
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

const LEVELS = {
  facil: { prefixes: [24, 25, 26, 27, 28, 29, 30], nets: () => [192, 168] },
  medio: { prefixes: [16, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30], nets: (r) => [[10, Math.floor(r() * 256)], [172, 16 + Math.floor(r() * 16)], [192, 168]][Math.floor(r() * 3)] },
  dificil: { prefixes: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 25, 26, 27, 28, 29, 30], nets: (r) => [[10, Math.floor(r() * 256)], [172, 16 + Math.floor(r() * 16)], [100 + Math.floor(r() * 100), Math.floor(r() * 256)]][Math.floor(r() * 3)] },
};

function blockExplain(c) {
  const p = c.prefix;
  const oct = p >= 24 ? 4 : p >= 16 ? 3 : p >= 8 ? 2 : 1;
  const bitsInOct = p - (oct - 1) * 8;
  const block = 2 ** (8 - bitsInOct);
  const val = Number(c.ip.split('.')[oct - 1]);
  const start = Math.floor(val / block) * block;
  if (bitsInOct === 8) return `/${p} termina certinho no ${oct - 1}º octeto: a rede é o IP com os octetos seguintes zerados.`;
  return `/${p} = ${bitsInOct} bit(s) de rede no ${oct}º octeto, então o "salto" (tamanho do bloco) é 256 − ${256 - block} = ${block}. As redes começam em 0, ${block}, ${block * 2}, ${block * 3}... O ${oct}º octeto do IP é ${val}, que cai no bloco que começa em ${start} e vai até ${start + block - 1}.`;
}

const TYPES = ['rede', 'broadcast', 'hosts', 'mascara', 'cidr', 'primeiro', 'ultimo', 'mesma', 'paraHosts', 'wildcard'];

/** Gera uma pergunta: { type, text, answer, check(input), explain } */
export function question(r, level = 'facil') {
  const L = LEVELS[level];
  const prefix = L.prefixes[Math.floor(r() * L.prefixes.length)];
  const [a, b] = L.nets(r);
  const ip = parseIp(`${a}.${b}.${Math.floor(r() * 256)}.${1 + Math.floor(r() * 254)}`);
  const c = calc(ip, prefix);
  const type = TYPES[Math.floor(r() * TYPES.length)];
  const eqIp = (x) => (y) => String(y).trim() === x;
  switch (type) {
    case 'rede': return { type, text: `Qual é o endereço de rede de ${c.ip}/${prefix}?`, answer: c.network, check: eqIp(c.network), explain: `${blockExplain(c)} Rede = ${c.network}.` };
    case 'broadcast': return { type, text: `Qual é o broadcast de ${c.ip}/${prefix}?`, answer: c.broadcast, check: eqIp(c.broadcast), explain: `${blockExplain(c)} O broadcast é o último endereço do bloco: ${c.broadcast}.` };
    case 'primeiro': return { type, text: `Qual é o primeiro IP utilizável da rede de ${c.ip}/${prefix}?`, answer: c.first, check: eqIp(c.first), explain: `${blockExplain(c)} Rede ${c.network}; o primeiro utilizável é a rede + 1: ${c.first}.` };
    case 'ultimo': return { type, text: `Qual é o último IP utilizável da rede de ${c.ip}/${prefix}?`, answer: c.last, check: eqIp(c.last), explain: `${blockExplain(c)} Broadcast ${c.broadcast}; o último utilizável é o broadcast − 1: ${c.last}.` };
    case 'hosts': return { type, text: `Quantos hosts utilizáveis tem uma rede /${prefix}?`, answer: String(c.hosts), check: (y) => Number(String(y).replace(/\./g, '')) === c.hosts, explain: `Sobram ${32 - prefix} bits para hosts: 2^${32 - prefix} = ${c.total} endereços, menos 2 (rede e broadcast) = ${c.hosts}.` };
    case 'mascara': return { type, text: `Qual é a máscara decimal do /${prefix}?`, answer: c.mask, check: eqIp(c.mask), explain: `${prefix} bits 1 seguidos de ${32 - prefix} bits 0: ${bin(prefixMask(prefix))} = ${c.mask}. Valores possíveis num octeto: 128, 192, 224, 240, 248, 252, 254, 255.` };
    case 'cidr': return { type, text: `A máscara ${c.mask} equivale a qual prefixo? (ex.: /24)`, answer: `/${prefix}`, check: (y) => String(y).trim().replace(/^\//, '') === String(prefix), explain: `Conte os bits 1: ${bin(prefixMask(prefix))} → ${prefix} bits = /${prefix}.` };
    case 'wildcard': return { type, text: `Qual é a wildcard (máscara invertida, usada em ACL e OSPF) do /${prefix}?`, answer: c.wildcard, check: eqIp(c.wildcard), explain: `Wildcard = 255.255.255.255 − máscara (${c.mask}) = ${c.wildcard}.` };
    case 'paraHosts': {
      const hosts = Math.max(2, Math.floor(usable(prefix) * (0.55 + r() * 0.45)));
      const p = prefixFor(hosts);
      return { type, text: `Qual é o menor prefixo que comporta ${hosts} hosts? (ex.: /26)`, answer: `/${p}`, check: (y) => String(y).trim().replace(/^\//, '') === String(p), explain: `Precisa de 2^n − 2 ≥ ${hosts}: com ${32 - p} bits de host dá ${usable(p)} (com ${33 - p} já sobraria; com ${31 - p} daria só ${usable(p + 1)}). Logo, /${p}.` };
    }
    default: {
      const same = r() < 0.5;
      const other = same ? c.netNum + Math.floor(r() * c.total) : (r() < 0.5 ? c.bcNum + 1 + Math.floor(r() * 3) : Math.max(0, c.netNum - 1 - Math.floor(r() * 3)));
      const o = ipStr(other);
      const yes = calc(other, prefix).network === c.network;
      return { type: 'mesma', text: `${c.ip} e ${o} estão na mesma rede /${prefix}? (sim/não)`, answer: yes ? 'sim' : 'não', check: (y) => /^s/i.test(String(y).trim()) === yes && /^[sn]/i.test(String(y).trim()), explain: `${c.ip}/${prefix} → rede ${c.network} (até ${c.broadcast}). ${o}/${prefix} → rede ${calc(other, prefix).network}. ${yes ? 'Mesma rede.' : 'Redes diferentes: precisam de um roteador para conversar.'}` };
    }
  }
}
