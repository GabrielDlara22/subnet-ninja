// Interface do Subnet Ninja: calculadora, divisão, VLSM, treino e desafio de 60 segundos.
import { parseCidr, calc, split, vlsm, question, rng } from '../core/subnet.js';


const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STORE = 'subnet-ninja.v1';
const S = { tab: 'calc', calc: '192.168.37.140/27', split: '192.168.0.0/24', newPrefix: 26, base: '192.168.10.0/24', needs: [{ name: 'Vendas', hosts: 100 }, { name: 'TI', hosts: 50 }, { name: 'RH', hosts: 25 }, { name: 'Link WAN', hosts: 2 }], level: 'facil', train: { ok: 0, total: 0, streak: 0 }, best: {} };
try { Object.assign(S, JSON.parse(localStorage.getItem(STORE)) ?? {}); } catch { /* padrão */ }
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch { /* ok */ } };
const R = rng(Date.now());
let Q = null, answered = false, race = null;

// ------------------------------------------------------------------ calculadora
function binaryHtml(c) {
  const colorize = (bits) => { let k = 0; return bits.split('').map((ch) => (ch === '.' ? '.' : `<span class="${k++ < c.prefix ? 'n' : 'h'}">${ch}</span>`)).join(''); };
  return `<div class="binary"><div><span class="lbl">IP</span>${colorize(c.bits.ip)}</div><div><span class="lbl">Máscara</span>${colorize(c.bits.mask)}</div><div><span class="lbl">Rede</span>${colorize(c.bits.net)}</div></div>
    <div class="legend"><i style="background:var(--net)"></i>${c.prefix} bits de rede<i style="background:var(--host)"></i>${32 - c.prefix} bits de host</div>`;
}
function viewCalc() {
  const p = parseCidr(S.calc);
  const c = p.error ? null : calc(p.ip, p.prefix);
  const cells = c ? [['Endereço de rede', `${c.network}/${c.prefix}`], ['Broadcast', c.broadcast], ['Primeiro host', c.first], ['Último host', c.last], ['Hosts utilizáveis', c.hosts.toLocaleString('pt-BR')], ['Total de endereços', c.total.toLocaleString('pt-BR')], ['Máscara', c.mask], ['Wildcard', c.wildcard], ['Classe (histórica)', c.cls], ['Tipo', `${c.private ? 'privado (RFC 1918)' : 'público'}${c.special ? ` · ${c.special}` : ''}`]] : [];
  return `<div class="card"><h2>🧮 Calculadora</h2><div class="inrow"><input class="big" id="calcIn" value="${esc(S.calc)}" placeholder="192.168.1.10/24 ou 192.168.1.10 255.255.255.0" spellcheck="false" autocomplete="off"></div>
    ${p.error ? `<div class="err">${esc(p.error)}</div>` : `<div class="grid">${cells.map(([k, v]) => `<div class="cell"><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>${binaryHtml(c)}`}</div>
    <div class="card muted">💡 <b>Truque do bloco:</b> 256 menos o valor da máscara no octeto "quebrado" dá o tamanho de cada sub-rede. Ex.: /27 → máscara 224 → 256−224 = 32 → redes em .0, .32, .64, .96, .128...</div>`;
}

// ------------------------------------------------------------------ dividir
function viewSplit() {
  const p = parseCidr(S.split);
  let body = '';
  if (p.error) body = `<div class="err">${esc(p.error)}</div>`;
  else {
    const r = split(p.ip, p.prefix, Number(S.newPrefix));
    body = r.error ? `<div class="err">${esc(r.error)}</div>` : `<p class="muted">${r.count.toLocaleString('pt-BR')} sub-redes /${S.newPrefix} com ${r.list[0].hosts.toLocaleString('pt-BR')} hosts cada${r.truncated ? ' (mostrando as primeiras 256)' : ''}.</p>
      <table class="t"><tr><th>#</th><th>Rede</th><th>Primeiro</th><th>Último</th><th>Broadcast</th></tr>${r.list.map((c, i) => `<tr><td>${i + 1}</td><td>${c.network}/${c.prefix}</td><td>${c.first}</td><td>${c.last}</td><td>${c.broadcast}</td></tr>`).join('')}</table>`;
  }
  const pre = p.error ? 24 : p.prefix;
  return `<div class="card"><h2>✂️ Dividir uma rede</h2><div class="inrow"><input class="big" id="splitIn" value="${esc(S.split)}" spellcheck="false"><span>em sub-redes</span><select class="sel" id="newPrefix">${Array.from({ length: 33 - pre }, (_, k) => pre + k).filter((x) => x <= 32).map((x) => `<option value="${x}" ${Number(S.newPrefix) === x ? 'selected' : ''}>/${x}</option>`).join('')}</select></div>${body}</div>`;
}

// ------------------------------------------------------------------ VLSM
const COLORS = ['#22d3ee', '#f472b6', '#fbbf24', '#34d399', '#a78bfa', '#fb923c', '#60a5fa', '#f87171'];
function viewVlsm() {
  const p = parseCidr(S.base);
  let body = '';
  if (p.error) body = `<div class="err">${esc(p.error)}</div>`;
  else {
    const needs = S.needs.filter((n) => n.name && Number(n.hosts) > 0).map((n) => ({ name: n.name, hosts: Number(n.hosts) }));
    const r = vlsm(p.ip, p.prefix, needs);
    if (r.error) body = `<div class="err">⚠️ ${esc(r.error)}</div>`;
    else body = `<table class="t"><tr><th>Setor</th><th>Pediu</th><th>Rede</th><th>Máscara</th><th>Faixa utilizável</th><th>Broadcast</th><th>Sobra</th></tr>${r.list.map((x) => `<tr><td class="txt"><span style="color:${COLORS[x.i % COLORS.length]}">■</span> ${esc(x.name)}</td><td>${x.hosts}</td><td>${x.network}/${x.prefix}</td><td>${x.mask}</td><td>${x.first} – ${x.last}</td><td>${x.broadcast}</td><td>${x.waste}</td></tr>`).join('')}</table>
      <div class="space">${r.list.map((x) => `<div style="width:${(x.total / r.total) * 100}%;background:${COLORS[x.i % COLORS.length]}" title="${esc(x.name)} ${x.network}/${x.prefix}">${x.total / r.total > 0.08 ? esc(x.name) : ''}</div>`).join('')}</div>
      <p class="muted">Usado: ${r.used} de ${r.total} endereços · livre para crescer: ${r.free}. O VLSM aloca do maior para o menor, sempre alinhando cada rede no tamanho do seu bloco.</p>`;
  }
  return `<div class="card"><h2>🏢 Planejador VLSM</h2><p class="muted">Informe a rede que você tem e quantos hosts cada setor precisa. O Ninja calcula a menor sub-rede de cada um, sem sobreposição.</p>
    <div class="inrow"><span>Rede base</span><input class="big" id="baseIn" value="${esc(S.base)}" spellcheck="false"></div>
    <div class="needs">${S.needs.map((n, i) => `<div class="inrow"><input data-need="${i}" data-k="name" value="${esc(n.name)}" placeholder="Setor"><input data-need="${i}" data-k="hosts" type="number" min="1" value="${esc(n.hosts)}" placeholder="Hosts" style="width:110px"><button class="btn small" data-del="${i}">✕</button></div>`).join('')}</div>
    <button class="btn small" data-act="addNeed">+ Setor</button>${body}</div>`;
}

// ------------------------------------------------------------------ treino
const LEVEL_SEL = () => `<select class="sel" id="level">${[['facil', 'Fácil (/24 a /30)'], ['medio', 'Médio (/16 a /30)'], ['dificil', 'Difícil (/8 a /30)']].map(([v, l]) => `<option value="${v}" ${S.level === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
function viewTrain() {
  if (!Q) { Q = question(R, S.level); answered = false; }
  const t = S.train;
  return `<div class="card"><div class="inrow" style="justify-content:space-between"><h2>🥷 Treino</h2>${LEVEL_SEL()}</div>
    <div class="q">${esc(Q.text)}</div>
    <div class="inrow"><input class="big" id="ans" placeholder="sua resposta" autocomplete="off" spellcheck="false" ${answered ? 'disabled' : ''}><button class="btn primary" data-act="${answered ? 'next' : 'check'}">${answered ? 'Próxima →' : 'Responder'}</button></div>
    <div id="fb"></div>
    <div class="stats"><span>Acertos: <b>${t.ok}/${t.total}</b></span><span>Sequência: <b>${t.streak}</b> 🔥</span></div></div>`;
}
function checkTrain() {
  const v = $('#ans').value;
  if (!v.trim()) return;
  const ok = Q.check(v);
  answered = true;
  S.train.total++; if (ok) { S.train.ok++; S.train.streak++; } else S.train.streak = 0;
  save();
  render();
  $('#ans').value = v;
  $('#fb').innerHTML = `<div class="fb ${ok ? 'ok' : 'bad'}">${ok ? '✅ Certo!' : `❌ A resposta é <b>${esc(Q.answer)}</b>.`}<br>${esc(Q.explain)}</div>`;
  document.querySelector('[data-act="next"]').focus();
}

// ------------------------------------------------------------------ desafio 60s
function viewRace() {
  if (!race) return `<div class="card" style="text-align:center"><h2>⏱️ Desafio de 60 segundos</h2><p class="muted">Responda o máximo que conseguir. Acerto vale 10 pontos (mais o combo); erro zera o combo.</p><div class="inrow" style="justify-content:center">${LEVEL_SEL()}<button class="btn primary" data-act="raceStart">Começar</button></div><p class="muted">Recorde: fácil ${S.best.facil ?? 0} · médio ${S.best.medio ?? 0} · difícil ${S.best.dificil ?? 0}</p></div>`;
  if (race.done) {
    const best = S.best[race.level] ?? 0;
    return `<div class="card"><h2 style="text-align:center">🏁 ${race.score} pontos ${race.score >= best && race.score > 0 ? '· novo recorde! 🏆' : ''}</h2><p class="muted" style="text-align:center">${race.ok} acertos · ${race.miss.length} erros · maior combo ${race.maxCombo}</p>
      ${race.miss.length ? `<h3>Revise os erros</h3>${race.miss.map((m) => `<div class="fb bad"><b>${esc(m.q.text)}</b><br>Você: ${esc(m.given)} · Certo: <b>${esc(m.q.answer)}</b><br>${esc(m.q.explain)}</div>`).join('')}` : ''}
      <p style="text-align:center"><button class="btn primary" data-act="raceStart">Jogar de novo</button></p></div>`;
  }
  return `<div class="card"><div class="timer ${race.left <= 10 ? 'low' : ''}" id="timer">${race.left}</div><div class="combo" id="combo">${race.combo > 1 ? `combo x${race.combo}` : ''}</div>
    <div class="q" style="text-align:center">${esc(race.q.text)}</div>
    <div class="inrow"><input class="big" id="raceAns" autocomplete="off" spellcheck="false" placeholder="resposta + Enter"></div>
    <div class="stats" style="justify-content:center"><span>Pontos: <b id="raceScore">${race.score}</b></span><span>Acertos: <b>${race.ok}</b></span></div></div>`;
}
function raceStart() {
  race = { level: S.level, left: 60, score: 0, ok: 0, combo: 0, maxCombo: 0, miss: [], q: question(R, S.level), done: false };
  render(); $('#raceAns').focus();
  clearInterval(race.timer);
  race.timer = setInterval(() => {
    race.left--;
    if (race.left <= 0) { clearInterval(race.timer); race.done = true; if (race.score > (S.best[race.level] ?? 0)) S.best[race.level] = race.score; save(); render(); return; }
    const t = $('#timer'); if (t) { t.textContent = race.left; t.classList.toggle('low', race.left <= 10); }
  }, 1000);
}
function raceAnswer(v) {
  if (!v.trim()) return;
  if (race.q.check(v)) { race.combo++; race.ok++; race.maxCombo = Math.max(race.maxCombo, race.combo); race.score += 10 + (race.combo - 1) * 2; toast('✅'); }
  else { race.miss.push({ q: race.q, given: v }); race.combo = 0; toast(`❌ era ${race.q.answer}`); }
  race.q = question(R, race.level);
  render(); $('#raceAns').focus();
}

// ------------------------------------------------------------------ geral
const VIEWS = { calc: viewCalc, split: viewSplit, vlsm: viewVlsm, train: viewTrain, race: viewRace };
function render() {
  document.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === S.tab));
  $('#main').innerHTML = VIEWS[S.tab]();
}
function keepFocus(id, fn) { const el = $(`#${id}`); const pos = el?.selectionStart; fn(); const n = $(`#${id}`); if (n) { n.focus(); if (pos != null && n.setSelectionRange) n.setSelectionRange(pos, pos); } }

let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 900); }

$('#tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; if (race && !race.done) { clearInterval(race.timer); race = null; } S.tab = b.dataset.tab; save(); render(); });
const main = $('#main');
main.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'calcIn') { S.calc = el.value; keepFocus('calcIn', render); }
  if (el.id === 'splitIn') { S.split = el.value; keepFocus('splitIn', render); }
  if (el.id === 'baseIn') { S.base = el.value; keepFocus('baseIn', render); }
  if (el.dataset.need !== undefined) { S.needs[+el.dataset.need][el.dataset.k] = el.value; const sel = `[data-need="${el.dataset.need}"][data-k="${el.dataset.k}"]`; const pos = el.selectionStart; render(); const n = document.querySelector(sel); n.focus(); try { n.setSelectionRange(pos, pos); } catch { /* number */ } }
  save();
});
main.addEventListener('change', (e) => {
  if (e.target.id === 'newPrefix') { S.newPrefix = Number(e.target.value); render(); }
  if (e.target.id === 'level') { S.level = e.target.value; Q = null; render(); }
  save();
});
main.addEventListener('click', (e) => {
  const a = e.target.closest('[data-act]')?.dataset.act;
  const del = e.target.closest('[data-del]');
  if (del) { S.needs.splice(+del.dataset.del, 1); render(); save(); }
  if (a === 'addNeed') { S.needs.push({ name: `Setor ${S.needs.length + 1}`, hosts: 10 }); render(); save(); }
  if (a === 'check') checkTrain();
  if (a === 'next') { Q = null; render(); $('#ans').focus(); }
  if (a === 'raceStart') raceStart();
});
main.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'ans' || e.target.id === 'raceAns') e.preventDefault();
  if (e.target.id === 'ans') { if (answered) { Q = null; render(); $('#ans').focus(); } else checkTrain(); }
  if (e.target.id === 'raceAns') raceAnswer(e.target.value);
});
render();

