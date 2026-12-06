// Une partie : simulation (production, transport, goulots) et rendu SVG.
import { GOODS as G, TYPES as T, TIERS, BONUSES } from './data.js';

const NS = 'http://www.w3.org/2000/svg';
const MINX = 28, MAXX = 272, MINY = 54, MAXY = 396, MAPH = 420, TRAYY = 446;
// ?d=30 dans l'URL raccourcit la partie (pratique pour tester).
const DURATION = Number(new URLSearchParams(location.search).get('d')) || 90;
// Nombre de cadeaux livrés pour chaque palier du Chantier (espacés pour laisser le temps d'améliorer).
const CH = [6, 18, 36, 60, 90, 130, 180, 240, 310, 390, 480, 580];
const chT = (i) => (i < CH.length ? CH[i] : CH[CH.length - 1] + 120 * (i - CH.length + 1));
const COL = { ok: '#69f0ae', starve: '#ef5350', heat: '#ff7043', jam: '#ff9800', idle: '#90a4ae', sur: '#78909c', full: '#ffd54f', gl: '#ff1744' };
const LCOL = { full: '#ffd54f', sur: '#b0bec5', jam: '#ffb74d', gl: '#ff8a80', starve: '#ff8a80' };

const $ = (id) => document.getElementById(id);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const isSink = (n) => n.T.kind === 'sink';
const isDeco = (n) => n.T.kind === 'deco';
const consumes = (c, g) => (g === 'cadeau' ? isSink(c) : !!(c.T.in && c.T.in.includes(g)));
const related = (a, b) => (a.T.out && consumes(b, a.T.out)) || (b.T.out && consumes(a, b.T.out));
export const fmt = (v) => (v >= 1e4 ? (v / 1e3).toFixed(1).replace('.', ',') + ' k' : Math.floor(v).toLocaleString('fr-FR'));
const f1 = (v) => v.toFixed(1).replace('.', ',');
const ema = (v, x, dt) => v + (x - v) * Math.min(1, dt * 1.2);
function el(t, a, p) { const e = document.createElementNS(NS, t); for (const x in a) e.setAttribute(x, a[x]); if (p) p.appendChild(e); return e; }

let S = null;
let sv, Z, Lk, It, Nd, Fx;

function effects(b) {
  const has = (id) => b.includes(id);
  return {
    cad: has('cad') ? 1.25 : 1,
    spd: (has('boot') ? 1.3 : 1) * (has('bask') ? 0.85 : 1),
    carry: (has('lots') ? 3 : 1) * (has('bask') ? 2 : 1),
    batch: has('lots') ? 3 : 1,
    bell: has('bell') ? 0.15 : 0,
    rud: has('rud'),
    costMul: (has('elf') ? 0.7 : 1) * (has('sled') ? 1.3 : 1),
    maxL: has('archi') ? 3 : has('elf') ? 4 : 5,
    garden: has('garden'),
    gold: has('gold'),
    ho: has('ho'),
    rainbow: has('rainbow'),
    chMul: has('archi') ? 2 : 1,
    startTier: has('sled') ? 1 : 0,
    cash: has('cash') ? 150 : 0,
    tree: has('tree'),
  };
}

// ---------- règles
const CAP = () => 3 * S.fx.batch;
const live = () => S.nodes.filter((n) => !n.inTray);
const lvlSpd = (n) => 1 + 0.6 * (n.lvl - 1);
const cost = (n) => Math.round(n.T.cost * Math.pow(2, n.lvl - 1) * S.fx.costMul);
const canUp = (n) => !n.inTray && n.T.cost && n.lvl < S.fx.maxL && S.wallet >= cost(n);
function giftVal(n) {
  let v = n.T.val || 0;
  if (S.fx.gold) { if (n.t === 'woodtoy') v = 5; else if (v >= 40) v *= 1.5; }
  return v;
}
function prodMult(n, L) {
  let m = S.fx.cad * lvlSpd(n);
  if (S.fx.garden && L.some((o) => o !== n && !isSink(o) && !isDeco(o) && dist(o, n) < 58)) m *= 1.25;
  if (L.some((o) => isDeco(o) && dist(o, n) < 80)) m *= 1.3;
  if (S.gt < S.hoUntil) m *= 2;
  if (n.hp > 1) m /= 2;
  return m;
}
function tripSpeed(p, c, d) {
  let sp = TIERS[S.tier].sp * S.fx.spd;
  if (S.fx.rud) sp *= isSink(c) ? 2 : 0.9;
  if (S.fx.garden && d > 120) sp *= 0.8;
  return sp;
}

// ---------- bâtiments
function add(t, x, y, tray) {
  const T0 = T[t];
  const n = { id: S.uid++, t, T: T0, x: x || 0, y: y || 0, inTray: !!tray, lvl: 1, stock: 0, dbl: 0, inv: {}, inc: {}, prog: 0, crafting: false, car: [], hp: 1, sur: 0, full: 0, jam: 0, wk: 0, st: 0, gs: 0, miss: null, maxRate: 0 };
  if (T0.heat) n.heat = el('circle', { r: T0.heat, fill: '#ff5722', 'fill-opacity': 0.15 }, Z);
  if (isDeco(n)) n.aura = el('circle', { r: 80, fill: '#69f0ae', 'fill-opacity': 0.07, stroke: '#69f0ae', 'stroke-opacity': 0.3, 'stroke-dasharray': '3 5' }, Z);
  n.g = el('g', { class: 'nd' }, Nd);
  n.halo = el('circle', { r: 24, fill: 'none', stroke: '#ffd54f', 'stroke-width': 3 }, n.g);
  n.glr = el('circle', { r: 28, fill: '#ff174422', stroke: '#ff1744', 'stroke-width': 3, 'stroke-dasharray': '8 6', class: 'gl' }, n.g);
  if (T0.big) el('circle', { r: 27, fill: '#c6282844', stroke: '#ff8a80', 'stroke-width': 1.5, 'stroke-dasharray': '2 3' }, n.g);
  n.rc = el('g', {}, n.g);
  el('rect', { x: -40, y: T0.big ? -47 : -44, width: 80, height: 13, rx: 6, fill: '#000b' }, n.rc);
  el('text', { y: T0.big ? -37.5 : -34.5, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 700, fill: '#fff' }, n.rc).textContent = T0.r;
  n.body = el('circle', { r: T0.big ? 23 : 20, fill: T0.big ? '#fff' : T0.col, stroke: T0.big ? '#c62828' : '#0008', 'stroke-width': T0.big ? 3 : 2 }, n.g);
  n.ring = el('circle', { r: 23.5, fill: 'none', 'stroke-width': 3.5, transform: 'rotate(-90)', 'stroke-linecap': 'round' }, n.g);
  n.ic = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': T0.big ? 28 : 20, class: T0.big ? 'santa' : '' }, n.g);
  n.ic.textContent = T0.e;
  n.lv = el('text', { x: -22, y: -21, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 900, fill: '#ffd54f', stroke: '#000', 'stroke-width': 0.4 }, n.g);
  if (!T0.big && !isDeco(n)) {
    n.eb = el('rect', { x: -16, y: 27, width: 32, height: 5, rx: 2.5, fill: '#000a' }, n.g);
    n.ef = el('rect', { x: -16, y: 27, width: 0, height: 5, rx: 2.5 }, n.g);
  }
  n.up = el('g', { transform: 'translate(27,-6)' }, n.g);
  const ub = el('g', { class: 'bob' }, n.up);
  el('circle', { r: 9, fill: '#2e7d32', stroke: '#b9f6ca', 'stroke-width': 1.5 }, ub);
  el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 11, 'font-weight': 900, fill: '#fff' }, ub).textContent = '⬆';
  n.upc = el('text', { y: 19, 'text-anchor': 'middle', 'font-size': 8, 'font-weight': 900, fill: '#b9f6ca', stroke: '#000', 'stroke-width': 0.3 }, n.up);
  n.lab = el('text', { y: T0.big ? 40 : 43, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 800, fill: '#fff', stroke: '#000', 'stroke-width': 0.25 }, n.g);
  n.g.addEventListener('pointerdown', (e) => {
    if (!S || !S.running) return;
    e.stopPropagation(); S.drag = n; S.moved = false; S.downP = pt(e);
    sv.setPointerCapture(e.pointerId); e.preventDefault();
  });
  S.nodes.push(n);
  return n;
}

function pt(e) { const p = sv.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(sv.getScreenCTM().inverse()); }

function bindInput() {
  sv.addEventListener('pointermove', (e) => {
    if (!S || !S.drag) return;
    const p = pt(e);
    if (!S.moved && Math.hypot(p.x - S.downP.x, p.y - S.downP.y) < 6) return;
    if (!S.moved) hideInfo();
    S.moved = true;
    const d = S.drag;
    if (d.inTray) { d.x = Math.max(16, Math.min(284, p.x)); d.y = Math.max(20, Math.min(462, p.y)); }
    else { d.x = Math.max(MINX, Math.min(MAXX, p.x)); d.y = Math.max(MINY, Math.min(MAXY, p.y)); }
  });
  const up = () => {
    if (!S || !S.drag) return;
    const n = S.drag; S.drag = null;
    if (!S.moved) {
      if (n.inTray) return;
      const now = performance.now();
      if (S.tap && S.tap.n === n && now - S.tap.t < 350) { clearTimeout(S.tap.to); tryUp(n); S.tap = null; }
      else { if (S.tap) clearTimeout(S.tap.to); S.tap = { n, t: now, to: setTimeout(() => { showInfo(n); if (S) S.tap = null; }, 330) }; }
      return;
    }
    if (n.inTray && n.y < MAPH - 12) { n.inTray = false; n.x = Math.max(MINX, Math.min(MAXX, n.x)); n.y = Math.max(MINY, Math.min(MAXY, n.y)); }
  };
  sv.addEventListener('pointerup', up);
  sv.addEventListener('pointercancel', up);
  sv.addEventListener('pointerdown', () => hideInfo());
  $('cbtn').addEventListener('click', openPick);
  $('quit').addEventListener('click', () => { if (S && S.running && confirm('Abandonner la partie ? (pas de 🍪)')) finish(true); });
}

function pop(n, txt, col) { S.pops.push({ x: n.x, y: n.y - 24, txt, t0: S.gt, col, big: 1 }); }
function tryUp(n) {
  if (!n.T.cost) return;
  if (n.lvl >= S.fx.maxL) { pop(n, 'niveau max', '#ffd54f'); return; }
  const c = cost(n);
  if (S.wallet >= c) { S.wallet -= c; n.lvl++; S.ups++; pop(n, 'Niv. ' + n.lvl + ' ⬆', '#69f0ae'); }
  else pop(n, 'il manque ' + fmt(c - S.wallet) + ' 🎁', '#ef9a9a');
}
function toast(m) {
  const t = $('toast'); t.textContent = m; t.style.opacity = 1;
  clearTimeout(S.toastT); S.toastT = setTimeout(() => { t.style.opacity = 0; }, 4500);
}

// ---------- diagnostic des goulots
function upTxt(n) { return n.T.cost && n.lvl < S.fx.maxL ? `⬆ double-tape ${n.T.e} (${fmt(cost(n))} 🎁) ou ajoutes-en un` : `ajoute un autre ${n.T.e} (🔨 Chantier)`; }
function diag(n, L, depth = 0, path = []) {
  path.push(n);
  if (isSink(n)) return { path, root: null, why: 'reçoit les cadeaux', fix: '' };
  if (n.hp > 1) return { path, root: n, why: `${n.T.e} est ralenti par la chaleur de la forge 🔥`, fix: `éloigne ${n.T.e} de la forge` };
  if (n.jam > 0.5) { const c = n.T.out === 'cadeau' ? '🎅' : 'ses clients'; return { path, root: n, why: `🐢 ${n.T.e} est trop loin de ${c} : les porteurs ne suivent pas`, fix: `rapproche ${n.T.e} de ${c}, ou prends un transport plus rapide au 🔨 Chantier`, kind: 'jam' }; }
  if (n.sur > 0.5) {
    const cs = L.filter((c) => c !== n && consumes(c, n.T.out));
    const c = cs.find((x) => x.full > 0.5) || cs[0];
    if (c && depth < 4) { path.push(c); return { path, root: c, why: `😴 ${n.T.e} produit plus que ce que ${c.T.e} peut transformer : ${c.T.e} est à fond`, fix: upTxt(c), kind: 'full' }; }
  }
  if (n.st > 0.3 && n.miss) {
    const g = n.miss, P = L.filter((p) => p.T.out === g);
    if (!P.length) return { path, root: n, why: `aucun bâtiment ne produit ${G[g].e}`, fix: `récupère un bâtiment qui produit ${G[g].e} au 🔨 Chantier`, kind: 'none' };
    const jp = P.find((p) => p.jam > 0.5);
    if (jp) { path.push(jp); return { path, root: jp, why: `🐢 ${jp.T.e} est trop loin de ${n.T.e} : les ${G[g].e} arrivent trop lentement`, fix: `rapproche ${jp.T.e} de ${n.T.e}`, kind: 'jam' }; }
    if (depth < 4) {
      const p = P.reduce((a, b) => (a.st > b.st ? a : b));
      if (p.st > 0.3) return diag(p, L, depth + 1, path);
      path.push(p);
      return { path, root: p, why: `${p.T.e} ${p.T.nm} ne produit pas assez de ${G[g].e} pour ${n.T.e}`, fix: upTxt(p), kind: 'slow' };
    }
  }
  if (n.wk > 0.75) return { path, root: n, why: `⚡ ${n.T.e} tourne à fond`, fix: upTxt(n), kind: 'self' };
  return { path, root: null, why: 'tout va bien 👍', fix: '' };
}
function showInfo(n) { if (!S || !S.nodes.includes(n) || n.inTray) return; S.infoN = n; S.infoUntil = performance.now() + 6000; renderInfo(); }
function hideInfo() { if (!S) return; S.infoN = null; S.hl = null; $('info').style.display = 'none'; }
function renderInfo() {
  const n = S.infoN;
  if (!n || performance.now() > S.infoUntil || !S.nodes.includes(n)) { if (n) hideInfo(); return; }
  const L = live(), I = $('info');
  let h;
  if (isSink(n)) {
    const r = S.hist.reduce((s, x) => s + x[1], 0) / 3;
    h = `<div class="h"><span>${n.T.e} ${n.T.nm}</span></div>Reçoit environ <b>${fmt(r)} ⭐/s</b>. Rapproche les ateliers de cadeaux 🪀🧸🚂🤖.`;
    S.hl = null;
  } else if (isDeco(n)) {
    h = `<div class="h"><span>🎄 Sapin central</span></div>Les bâtiments à moins de 80 px produisent <b>+30 %</b>. Le cercle vert montre sa portée.`;
    S.hl = null;
  } else {
    const e = Math.round(n.wk * 100), col = e > 75 ? '#43a047' : e > 40 ? '#fb8c00' : '#e53935', d = diag(n, L);
    const chain = d.path.length > 1 ? d.path.map((p) => p.T.e).join(' ← ') : '';
    h = `<div class="h"><span>${n.T.e} ${n.T.nm} · Niv.${n.lvl}</span><span style="color:${col}">${e} %</span></div><div class="bar"><i style="width:${e}%;background:${col}"></i></div>
Produit <b>${f1(n.wk * n.maxRate)}/s</b> sur <b>${f1(n.maxRate)}/s</b> max.${d.root ? `<div class="chain">${chain ? chain + '<br>' : ''}${d.why}</div><div class="fix">👉 ${d.fix}</div>` : `<div style="margin-top:4px;font-weight:700">${d.why}</div>`}`;
    S.hl = { set: new Set(d.path.length > 1 || d.root ? d.path : []), root: d.root };
  }
  I.innerHTML = h; I.style.display = 'block';
}

// ---------- Chantier
const has = (t) => S.nodes.some((n) => n.t === t);
const cnt = (t) => S.nodes.filter((n) => n.t === t).length;
function pool() {
  const L = [];
  if (!has('plush')) L.push({ must: 1, ic: '🧸', ti: 'Atelier Peluches', de: '🐑 Bergerie + 🪡 Filature + 🧸 · 🎁 40', k: 'build', add: ['farm', 'spin', 'plush'], nw: 1 });
  else if (!has('train')) L.push({ must: 1, ic: '🚂', ti: 'Atelier Trains', de: '⛏️ Mine + 🔥 Forge + 🚂 · 🎁 120 (veut aussi 🪵)', k: 'build', add: ['mine', 'forge', 'train'], nw: 1 });
  else if (!has('robot')) L.push({ must: 1, ic: '🤖', ti: 'Atelier Robots', de: '🤖 · 🎁 300 · veut ⚙️ + 🧣', k: 'build', add: ['robot'], nw: 1 });
  if (S.tier < 2) L.push({ w: 4, ic: TIERS[S.tier + 1].e, ti: 'Transport : ' + TIERS[S.tier + 1].n, de: 'Tous les trajets : ' + TIERS[S.tier].e + ' → ' + TIERS[S.tier + 1].e + ' (bien plus rapides)', k: 'trans' });
  L.push({ w: 3, ic: '🌲', ti: 'Forêt', de: 'Encore plus de 🪵', k: 'build', add: ['forest'] });
  if (has('farm')) L.push({ w: 3, ic: '🐑', ti: 'Bergerie', de: 'Encore plus de 🧶', k: 'build', add: ['farm'] });
  if (has('mine')) L.push({ w: 3, ic: '⛏️', ti: 'Mine', de: 'Encore plus de 🪨', k: 'build', add: ['mine'] });
  if (has('spin')) L.push({ w: 2, ic: '🪡', ti: 'Filature', de: 'Encore plus de 🧣', k: 'build', add: ['spin'] });
  if (has('forge')) L.push({ w: 2, ic: '🔥', ti: 'Forge', de: 'Encore plus de ⚙️', k: 'build', add: ['forge'] });
  if (cnt('woodtoy') < 3) L.push({ w: 2, ic: '🪀', ti: 'Atelier 🪀 de plus', de: 'Encore des jouets en bois', k: 'build', add: ['woodtoy'] });
  ['plush', 'train', 'robot'].forEach((t) => { if (has(t) && cnt(t) < 3) L.push({ w: 2, ic: T[t].e, ti: 'Atelier ' + T[t].e + ' de plus', de: T[t].nm + ' : un atelier de plus', k: 'build', add: [t] }); });
  if (S.chIdx >= 4 && !has('mrs')) L.push({ w: 3, ic: '🤶', ti: 'Mère Noël', de: 'Elle aussi reçoit les cadeaux : un 2ᵉ point de livraison', k: 'build', add: ['mrs'], nw: 1 });
  return L;
}
function drawCards() {
  const L = pool(), out = [];
  const m = L.find((c) => c.must); if (m) out.push(m);
  const rest = L.filter((c) => !c.must);
  while (out.length < 3 && rest.length) {
    const tw = rest.reduce((s, c) => s + c.w, 0);
    let r = Math.random() * tw, i = 0;
    for (; i < rest.length - 1; i++) { r -= rest[i].w; if (r <= 0) break; }
    out.push(rest[i]); rest.splice(i, 1);
  }
  return out;
}
function openPick() {
  if (!S || !S.pending || S.picking || !S.running) return;
  hideInfo(); S.picking = true; S.timeScale = 0.12;
  const C = $('cards'); C.innerHTML = '';
  drawCards().forEach((c) => {
    const d = document.createElement('div'); d.className = 'card';
    d.innerHTML = `<b>${c.ic}</b><div><div class="ct">${c.ti}${c.nw ? '<span class="tag">NOUVEAU</span>' : ''}</div><div class="cd">${c.de}</div></div>`;
    d.onclick = () => choose(c); C.appendChild(d);
  });
  $('pick').style.display = 'flex';
}
function choose(c) {
  S.pending--; S.picking = false; S.timeScale = 1; $('pick').style.display = 'none';
  if (c.k === 'build') { c.add.forEach((t) => add(t, 0, 0, true)); toast('📦 Dans ta réserve : glisse-les sur la carte quand tu es prêt'); }
  if (c.k === 'trans') { S.tier++; toast(TIERS[S.tier].e + ' ' + TIERS[S.tier].n + ' sur tous les trajets !'); }
}

// ---------- simulation
function produce(n, q) {
  let extra = 0;
  if (S.fx.bell && Math.random() < S.fx.bell) { extra = 1; pop(n, '×2 !', '#aed581'); }
  n.stock += q + extra;
  if (extra && n.T.out === 'cadeau') n.dbl += 2;
}
function sim(dt) {
  const L = live(), tr = TIERS[S.tier], B = S.fx.batch, cap = CAP();
  for (const n of L) {
    const T0 = n.T;
    if (isSink(n) || isDeco(n)) continue;
    n.hp = T0.fragile && L.some((f) => f.T.heat && dist(f, n) < f.T.heat) ? 2 : 1;
    const cyc = (T0.cyc * (B > 1 ? 2 : 1)) / prodMult(n, L);
    n.maxRate = B / cyc;
    let working, starving = false;
    if (T0.kind === 'src') {
      working = n.stock < cap;
      if (working) { n.prog += dt / cyc; if (n.prog >= 1) { n.prog = 0; produce(n, B); } }
      n.crafting = working;
    } else {
      if (!n.crafting && n.stock < cap && T0.in.every((g) => (n.inv[g] || 0) >= B)) { T0.in.forEach((g) => { n.inv[g] -= B; }); n.crafting = true; n.prog = 0; }
      if (n.crafting) { n.prog += dt / cyc; if (n.prog >= 1) { n.prog = 0; n.crafting = false; produce(n, B); } }
      working = n.crafting;
      if (!n.crafting && n.stock < cap) { const m = T0.in.find((g) => (n.inv[g] || 0) < B); if (m) { starving = true; n.miss = m; } }
      n.full = ema(n.full, T0.in.every((g) => (n.inv[g] || 0) >= 2 * B) && n.stock < cap ? 1 : 0, dt);
    }
    n.wk = ema(n.wk, working ? 1 : 0, dt);
    n.st = ema(n.st, starving ? 1 : 0, dt);
  }
  for (const p of L) {
    if (!p.T.out) continue;
    const g = p.T.out;
    while (p.car.length < tr.c) p.car.push(0);
    for (let i = 0; i < p.car.length && p.stock > 0; i++) {
      if (p.car[i] > S.gt) continue;
      let best = null, bs = 1e9, bl = 0;
      for (const c of L) {
        if (c === p || !consumes(c, g)) continue;
        const d = dist(p, c);
        const load = isSink(c) ? 0 : (c.inv[g] || 0) + (c.inc[g] || 0);
        if (load >= cap) continue;
        const s = load / B + d / 80;
        if (s < bs) { bs = s; best = c; bl = load; }
      }
      if (!best) break;
      const d = dist(p, best);
      const q = Math.min(S.fx.carry, p.stock, isSink(best) ? S.fx.carry : cap - bl);
      const dur = Math.max(0.12, d / tripSpeed(p, best, d));
      p.car[i] = S.gt + dur * 2;
      p.stock -= q;
      const dbl = g === 'cadeau' ? Math.min(p.dbl, q) : 0; p.dbl -= dbl;
      best.inc[g] = (best.inc[g] || 0) + q;
      S.items.push({ g, a: p, b: best, t: 0, dur, q, dbl, val: giftVal(p) });
      const k = p.id + '-' + best.id; S.flow.set(k, (S.flow.get(k) || 0) + q);
    }
    const freeCar = p.car.some((t) => t <= S.gt);
    p.sur = ema(p.sur, p.stock >= cap && freeCar && g !== 'cadeau' ? 1 : 0, dt);
    p.jam = ema(p.jam, p.stock >= cap && !freeCar ? 1 : 0, dt);
  }
  const dec = Math.exp(-dt / 1.5);
  for (const [k, v] of S.flow) { const nv = v * dec; if (nv < 0.02) S.flow.delete(k); else S.flow.set(k, nv); }
  for (const it of S.items) {
    it.t += dt;
    if (it.t < it.dur) continue;
    it.done = 1;
    const b = it.b; b.inc[it.g] -= it.q;
    if (isSink(b)) {
      const v = it.val * it.q + (S.fx.rainbow ? it.val * it.dbl * 2 : 0);
      S.score += v; S.wallet += v; S.hist.push([S.gt, v]);
      S.delivered.add(it.a.t); S.gifts += it.q;
      S.chProg += it.q * S.fx.chMul;
      S.pops.push({ x: b.x + (Math.random() * 20 - 10), y: b.y - 26, txt: '+' + fmt(v), t0: S.gt, col: it.dbl && S.fx.rainbow ? '#ea80fc' : '#ffd54f' });
      if (S.fx.ho) { S.hoCnt += it.q; if (S.hoCnt >= 15) { S.hoCnt -= 15; S.hoUntil = S.gt + 3; toast('🎺 Ho ho ho ! Production ×2 pendant 3 s'); } }
    } else b.inv[it.g] = (b.inv[it.g] || 0) + it.q;
  }
  S.items = S.items.filter((i) => !i.done);
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j], d = dist(a, b) || 0.1;
    if (d < 48) { const p = (48 - d) / 2, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d; if (a !== S.drag) { a.x -= ux * p; a.y -= uy * p; } if (b !== S.drag) { b.x += ux * p; b.y += uy * p; } }
  }
  for (const n of L) { n.x = Math.max(MINX, Math.min(MAXX, n.x)); n.y = Math.max(MINY, Math.min(MAXY, n.y)); }
  const flag = new Set();
  for (const w of L) {
    if (w.T.kind !== 'gift') continue;
    if (w.wk > 0.75 && w.jam < 0.5) continue;
    const d = diag(w, L);
    if (d.root && (d.root !== w || d.kind === 'jam')) flag.add(d.root);
  }
  for (const n of L) n.gs = ema(n.gs, flag.has(n) ? 1 : 0, dt);
  if (!S.glHint && S.gt > 12 && L.some((n) => n.gs > 0.6)) { S.glHint = 1; toast('🔻 Un GOULOT freine ta chaîne : touche-le une fois pour savoir quoi faire'); }
  while (S.chProg >= chT(S.chIdx)) { S.chIdx++; S.pending++; toast('🔨 Nouveau bâtiment dispo : touche le Chantier en bas !'); }
  if (!S.upHint && L.some(canUp)) { S.upHint = 1; toast('⬆ Double-tape un bâtiment avec la flèche verte pour l’améliorer avec tes 🎁'); }
}

function status(n, L) {
  if (isSink(n) || isDeco(n)) return ['', ''];
  const g = n.T.out;
  if (!L.some((c) => c !== n && consumes(c, g))) return ['', 'idle'];
  if (n.gs > 0.6) return ['🔻 GOULOT', 'gl'];
  if (n.hp > 1) return ['🔥 ralenti', 'heat'];
  if (n.jam > 0.6) return ['🐢 trop loin', 'jam'];
  if (n.T.in && !n.crafting && n.st > 0.5) return ['manque ' + G[n.miss].e, 'starve'];
  if (n.sur > 0.6) return ['😴 en trop', 'sur'];
  if (n.full > 0.6 || n.wk > 0.85) return ['⚡ à fond', 'full'];
  return ['', 'ok'];
}

// ---------- rendu
const ln = (a, b, c, w, da, op) => `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${c}" stroke-width="${w}" ${da ? `stroke-dasharray="${da}"` : ''} stroke-opacity="${op}" stroke-linecap="round"/>`;
function render() {
  const L = live(), focus = S.drag && S.moved ? S.drag : null, hl = S.hl;
  const byId = {}; L.forEach((n) => { byId[n.id] = n; });
  let h = '';
  if (focus) for (const n of L) {
    if (n === focus || !related(focus, n)) continue;
    const p = focus.T.out && consumes(n, focus.T.out) ? focus : n, q = p === focus ? n : focus;
    h += ln(p, q, G[p.T.out].c, 2, '2 5', 0.5);
  }
  for (const [k, v] of S.flow) {
    const [a, b] = k.split('-').map((x) => byId[x]);
    if (!a || !b) continue;
    const on = (!focus || a === focus || b === focus) && (!hl || !hl.set.size || (hl.set.has(a) && hl.set.has(b)));
    const slow = a.jam > 0.5;
    let col = slow ? '#ff7043' : G[a.T.out].c, op = on ? Math.min(0.9, 0.35 + v * 0.25) : 0.07;
    if (a.sur > 0.6 && !slow) { col = '#78909c'; op *= 0.5; }
    const w = Math.min(7, 1.5 + v * 0.9);
    if (S.tier === 0) h += ln(a, b, col, w, slow ? '' : '1 6', op);
    else if (S.tier === 1) h += ln(a, b, col, w + 1, '', op * 0.85);
    else h += ln(a, b, '#8d6e63', w + 6, '2 4', op) + ln(a, b, col, w, '', op);
    if (slow && on) { const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; h += `<circle cx="${mx}" cy="${my}" r="9" fill="#bf360c"/><text x="${mx}" y="${my}" text-anchor="middle" dominant-baseline="central" font-size="11">🐢</text>`; }
  }
  Lk.innerHTML = h;
  h = '';
  for (const it of S.items) {
    const f = it.t / it.dur, x = it.a.x + (it.b.x - it.a.x) * f, y = it.a.y + (it.b.y - it.a.y) * f, on = !focus || it.a === focus || it.b === focus;
    h += `<g opacity="${on ? 1 : 0.08}"><circle cx="${x}" cy="${y}" r="8" fill="#000a"/><text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="10">${G[it.g].e}</text>${it.q > 1 ? `<text x="${x + 8}" y="${y - 7}" font-size="8" font-weight="900" fill="#fff">×${it.q}</text>` : ''}</g>`;
  }
  It.innerHTML = h;
  h = '';
  S.pops = S.pops.filter((p) => S.gt - p.t0 < (p.big ? 1.8 : 1.2));
  for (const p of S.pops) { const a = (S.gt - p.t0) / (p.big ? 1.8 : 1.2); h += `<text x="${p.x}" y="${p.y - a * 26}" text-anchor="middle" font-size="${p.big ? 13 : 12}" font-weight="900" fill="${p.col}" stroke="#000" stroke-width=".5" opacity="${1 - a}">${p.txt}</text>`; }
  Fx.innerHTML = h;
  let slot = 0;
  const C = 147.6;
  for (const n of S.nodes) {
    if (n.inTray && n !== S.drag) { n.x = 28 + slot * 46; n.y = TRAYY; slot++; }
    const map = !n.inTray;
    n.g.setAttribute('transform', `translate(${n.x},${n.y})`);
    if (n.heat) { n.heat.setAttribute('cx', n.x); n.heat.setAttribute('cy', n.y); n.heat.style.display = map || n === S.drag ? '' : 'none'; }
    if (n.aura) { n.aura.setAttribute('cx', n.x); n.aura.setAttribute('cy', n.y); n.aura.style.display = n === S.drag || S.infoN === n ? '' : 'none'; }
    const isRel = !focus || n === focus || related(focus, n) || isDeco(focus);
    const inHl = hl && hl.set.size && hl.set.has(n);
    n.rc.style.display = n.inTray && n !== S.drag ? 'none' : '';
    const sleepy = map && n.sur > 0.6;
    let op = 1;
    if (map) { if (focus && !isRel) op = 0.13; else if (hl && hl.set.size && !inHl) op = 0.3; else if (sleepy) op = 0.6; }
    n.g.setAttribute('opacity', op);
    if (!n.T.big && !isDeco(n)) n.body.setAttribute('fill', sleepy ? '#546e7a' : n.T.col);
    const pulse = n.inTray && n !== S.drag;
    n.halo.setAttribute('class', pulse ? 'halo' : '');
    n.halo.setAttribute('opacity', n === focus || pulse || inHl ? 1 : 0);
    n.halo.setAttribute('stroke', inHl ? '#ff5252' : '#ffd54f');
    n.glr.style.display = map && (n.gs > 0.6 || (hl && hl.root === n)) ? '' : 'none';
    n.lv.textContent = n.lvl > 1 ? 'Niv.' + n.lvl : '';
    const cu = canUp(n);
    n.up.style.display = cu ? '' : 'none';
    if (cu) n.upc.textContent = fmt(cost(n)) + '🎁';
    if (map) {
      const [lab, st] = status(n, L);
      n.lab.textContent = lab; n.lab.setAttribute('fill', LCOL[st] || '#fff');
      const pr = isSink(n) || isDeco(n) ? 0 : st === 'full' ? 1 : n.crafting ? n.prog : 0;
      n.ring.setAttribute('stroke-dasharray', `${pr * C} ${C}`); n.ring.setAttribute('stroke', COL[st] || '#69f0ae');
      if (n.ef) { const e = n.wk; n.ef.setAttribute('width', 32 * e); n.ef.setAttribute('fill', e > 0.75 ? '#69f0ae' : e > 0.4 ? '#ffb74d' : '#ef5350'); n.eb.style.display = n.ef.style.display = ''; }
    } else {
      n.lab.textContent = ''; n.ring.setAttribute('stroke-dasharray', '0 200');
      if (n.ef) n.eb.style.display = n.ef.style.display = 'none';
    }
  }
  $('trayTxt').style.display = slot || (S.drag && S.drag.inTray) ? 'none' : '';
  S.hist = S.hist.filter((x) => S.gt - x[0] < 3);
  $('score').textContent = '⭐ ' + fmt(S.score);
  const rateNow = S.hist.reduce((s, x) => s + x[1], 0) / 3;
  if (S.gt > 3) S.peak = Math.max(S.peak, rateNow);
  $('rate').textContent = '≈ +' + fmt(rateNow) + ' / s' + (S.gt < S.hoUntil ? '  🎺×2' : '');
  $('wal').textContent = '🎁 ' + fmt(S.wallet);
  const m = Math.max(0, Math.ceil(S.time));
  $('timer').textContent = '⏱ ' + Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
  const prev = S.chIdx ? chT(S.chIdx - 1) : 0, nx = chT(S.chIdx), fr = Math.min(1, (S.chProg - prev) / (nx - prev));
  $('gring').setAttribute('stroke-dasharray', `${fr * 264} 264`);
  $('cbtn').className = S.pending ? 'on' : '';
  $('gcount').textContent = S.pending;
  $('glab').textContent = S.pending ? 'OUVRIR' : Math.floor(fr * 100) + ' %';
  $('tier').textContent = TIERS[S.tier].e + ' ' + TIERS[S.tier].n;
}

function frame(now) {
  if (!S) return;
  const dt = Math.min(0.05, (now - S.last) / 1000) * S.timeScale;
  S.last = now;
  if (S.running) {
    S.gt += dt; S.time -= dt; sim(dt);
    if (S.time <= 0) { finish(false); return; }
  }
  if (S.infoN && now - S.infoTick > 250) { S.infoTick = now; renderInfo(); }
  render();
  S.raf = requestAnimationFrame(frame);
}

function finish(aborted) {
  S.running = false; S.picking = false; S.drag = null;
  hideInfo(); $('pick').style.display = 'none';
  cancelAnimationFrame(S.raf);
  const res = {
    score: Math.floor(S.score), delivered: [...S.delivered], bonuses: S.bon, aborted,
    gifts: S.gifts, peak: S.peak, ups: S.ups,
    buildings: S.nodes.filter((n) => !n.inTray && !isSink(n) && !isDeco(n)).length,
  };
  const cb = S.onEnd;
  clearTimeout(S.toastT);
  S = null;
  cb(res);
}

let bound = false;
export function startRun(bonusIds, onEnd) {
  sv = $('sv'); Z = $('zones'); Lk = $('links'); It = $('items'); Nd = $('nodes'); Fx = $('fx');
  Z.innerHTML = Lk.innerHTML = It.innerHTML = Nd.innerHTML = Fx.innerHTML = '';
  const fx = effects(bonusIds);
  S = {
    nodes: [], items: [], pops: [], hist: [], flow: new Map(), delivered: new Set(), gifts: 0, peak: 0, ups: 0,
    score: 0, wallet: fx.cash, time: DURATION, gt: 0, chProg: 0, chIdx: 0, pending: 0,
    tier: fx.startTier, drag: null, moved: false, downP: null, tap: null, timeScale: 1, picking: false,
    hl: null, infoN: null, infoUntil: 0, infoTick: 0, fx, bon: bonusIds, hoCnt: 0, hoUntil: -1,
    upHint: 0, glHint: 0, running: true, onEnd, uid: 0, last: performance.now(), toastT: 0, raf: 0,
  };
  if (!bound) { bindInput(); bound = true; }
  add('santa', 150, 90); add('woodtoy', 215, 255); add('forest', 75, 345);
  if (fx.tree) add('tree', 150, 220);
  $('actBon').innerHTML = bonusIds.map((id) => { const b = BONUSES.find((x) => x.id === id); return `<span title="${b.n}">${b.e}</span>`; }).join('');
  $('info').style.display = 'none'; $('pick').style.display = 'none';
  toast('👆 Plus c’est proche, plus ça va vite : rapproche 🌲, 🪀 et 🎅 ! Touche un bâtiment pour voir sa fiche.');
  S.raf = requestAnimationFrame(frame);
}
