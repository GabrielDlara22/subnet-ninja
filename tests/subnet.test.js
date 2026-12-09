import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCidr, calc, split, vlsm, prefixFor, usable, question, rng } from '../src/core/subnet.js';
import { parseIp } from '../src/core/ip.js';

test('leitura de IP com prefixo ou máscara', () => {
  assert.deepEqual(parseCidr('192.168.1.10/24'), { ip: parseIp('192.168.1.10'), prefix: 24 });
  assert.equal(parseCidr('10.0.0.1 255.255.240.0').prefix, 20);
  assert.equal(parseCidr('10.0.0.1/255.255.255.252').prefix, 30);
  assert.ok(parseCidr('10.0.0.300/24').error);
  assert.ok(parseCidr('10.0.0.1/255.0.255.0').error);
});

test('cálculo clássico /27', () => {
  const c = calc(parseIp('192.168.37.140'), 27);
  assert.equal(c.network, '192.168.37.128');
  assert.equal(c.broadcast, '192.168.37.159');
  assert.equal(c.first, '192.168.37.129');
  assert.equal(c.last, '192.168.37.158');
  assert.equal(c.hosts, 30);
  assert.equal(c.mask, '255.255.255.224');
  assert.equal(c.wildcard, '0.0.0.31');
  assert.equal(c.cls, 'C');
  assert.ok(c.private);
});

test('casos de borda: /31, /32, /8 e /20', () => {
  assert.equal(usable(31), 2); assert.equal(usable(32), 1);
  assert.equal(calc(parseIp('10.20.30.40'), 8).broadcast, '10.255.255.255');
  const c = calc(parseIp('172.16.45.9'), 20);
  assert.equal(c.network, '172.16.32.0');
  assert.equal(c.broadcast, '172.16.47.255');
  assert.equal(c.hosts, 4094);
});

test('divisão e VLSM', () => {
  const s = split(parseIp('192.168.0.0'), 24, 26);
  assert.equal(s.count, 4);
  assert.deepEqual(s.list.map((x) => x.network), ['192.168.0.0', '192.168.0.64', '192.168.0.128', '192.168.0.192']);
  assert.equal(prefixFor(50), 26); assert.equal(prefixFor(62), 26); assert.equal(prefixFor(63), 25); assert.equal(prefixFor(2), 30);
  const v = vlsm(parseIp('192.168.10.0'), 24, [{ name: 'Link', hosts: 2 }, { name: 'Vendas', hosts: 100 }, { name: 'RH', hosts: 25 }, { name: 'TI', hosts: 50 }]);
  assert.deepEqual(v.list.map((x) => `${x.name} ${x.network}/${x.prefix}`), ['Vendas 192.168.10.0/25', 'TI 192.168.10.128/26', 'RH 192.168.10.192/27', 'Link 192.168.10.224/30']);
  assert.ok(vlsm(parseIp('192.168.10.0'), 24, [{ name: 'Grande', hosts: 300 }]).error);
});

test('exercícios: a resposta oficial passa na própria checagem, em todos os níveis', () => {
  for (const lvl of ['facil', 'medio', 'dificil']) {
    const r = rng(123);
    for (let i = 0; i < 400; i++) {
      const q = question(r, lvl);
      assert.ok(q.check(q.answer), `${lvl} ${q.type}: ${q.text} → ${q.answer}`);
      assert.ok(q.explain && !/undefined|NaN/.test(q.text + q.explain), q.text);
    }
  }
});

test('exercício "mesma rede" confere de verdade', () => {
  const r = rng(5);
  for (let i = 0; i < 300; i++) {
    const q = question(r, 'medio');
    if (q.type !== 'mesma') continue;
    const [, a, b, p] = q.text.match(/^(\S+) e (\S+) estão na mesma rede \/(\d+)/);
    const yes = calc(parseIp(a), +p).network === calc(parseIp(b), +p).network;
    assert.equal(q.answer, yes ? 'sim' : 'não');
  }
});
