// Une partie : carte du jour, simulation (production, lutins, tournée du Père Noël, goulots) et rendu SVG.
import { GOODS as G, TYPES as T, TIERS, BONUSES, TALENTS, SYNERGIES, SECRET } from './data.js';
import { MAP, TERRAINS, makeMap, todaySeed, rng } from './map.js';
let CRNG = Math.random; // tirages du Chantier liés à la carte du jour
import { ding, chime, buy, unlock } from './sfx.js';

const NS = 'http://www.w3.org/2000/svg';
const MINX = MAP.minX + 14, MAXX = MAP.maxX - 14, MINY = MAP.minY + 8, MAXY = MAP.maxY - 6, MAPH = 418, TRAYY = 446;
// téléphone tourné (même requête que css/style.css) : la Réserve passe à droite de la carte, en colonne (x = TRAYX, sous le bandeau des talents)
const LANDQ = matchMedia('(orientation: landscape) and (max-height: 500px)');
const TRAYX = 331;
// ?d=30 dans l'URL raccourcit la partie (pratique pour tester).
const DURATION = Number(new URLSearchParams(location.search).get('d')) || 90;
// Nombre de cadeaux récoltés pour chaque palier du Chantier.
const CH = [5, 13, 25, 40, 60, 85, 115, 150, 190, 240, 300, 370];
const chT = (i) => (i < CH.length ? CH[i] : CH[CH.length - 1] + 80 * (i - CH.length + 1));
const STOP_SNAP = 42; // un atelier lâché à moins de 42 px d'une maison s'y installe
const STOP_PICK = 20; // le traîneau ramasse en passant devant la maison
const WISH_MUL = 2; // une maison qui rêve de ce jouet le paie double
const SANTA_SPEED = 62; // px/s au niveau 1
const SANTA_MAXL = 6;
const MIN_LAP = 2.5; // le traîneau ne fait jamais un tour en moins de 2,5 s
// plafonds des multiplicateurs (talents + synergies) : la puissance grandit mais ne s'emballe pas
const CAPS = { santa: 2, src: 2.5, trans: 2.5, val: 2, toy: 2.5, ch: 3 };
const RIVER_MUL = 2.5; // trajet qui traverse la rivière hors d'un pont
const COL = { ok: '#7bd389', starve: '#e85a5a', heat: '#ff8a50', jam: '#ffa726', idle: '#b0a99f', sur: '#9e9e9e', full: '#ffd54f', gl: '#ff3d57', far: '#e85a5a', wait: '#ffa726', noise: '#ff8a50' };
const LCOL = { gl: '#a93249', starve: '#a93249', far: '#a93249', wait: '#9a5a12', heat: '#a8431a', noise: '#a8431a', jam: '#9a5a12' };
const LAB_SHOWN = ['gl', 'far', 'wait', 'starve', 'heat', 'noise', 'jam']; // les états « ok/à fond/en trop » passent seulement par la couleur de l'anneau

const $ = (id) => document.getElementById(id);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const isDeco = (n) => n.T.kind === 'deco';
const isGift = (n) => n.T.kind === 'gift';
const consumes = (c, g) => !!(c.T.in && c.T.in.includes(g));
const related = (a, b) => (a.T.out && consumes(b, a.T.out)) || (b.T.out && consumes(a, b.T.out));
export const fmt = (v) => (v >= 1e4 ? (v / 1e3).toFixed(1).replace('.', ',') + ' k' : Math.floor(v).toLocaleString('fr-FR'));
const f1 = (v) => v.toFixed(1).replace('.', ',');
const ema = (v, x, dt) => v + (x - v) * Math.min(1, dt * 1.2);
function el(t, a, p) { const e = document.createElementNS(NS, t); for (const x in a) e.setAttribute(x, a[x]); if (p) p.appendChild(e); return e; }

let S = null;
let sv, Bg, Z, Lk, It, Nd, Sl, Fx;

// ---------- assets (boutons de couture) : chargés une fois, repli sur les emojis
let ASSETS = false;
const assetsReady = (async () => {
  try {
    const [defs, probe] = await Promise.all([fetch('assets/defs.svg'), fetch('assets/b/forest.svg', { method: 'HEAD' })]);
    if (defs.ok) {
      const txt = await defs.text();
      const doc = new DOMParser().parseFromString(txt, 'image/svg+xml');
      const src = doc.querySelector('defs');
      const dst = document.getElementById('adefs');
      if (src && dst) for (const c of [...src.childNodes]) dst.appendChild(document.importNode(c, true));
    }
    ASSETS = probe.ok;
  } catch (e) { ASSETS = false; }
})();
const bImg = (t) => `assets/b/${t}.svg`;
const gImg = (g) => `assets/g/${g}.svg`;

function effects(b) {
  const has = (id) => b.includes(id);
  return {
    cad: has('cad') ? 1.25 : 1,
    spd: (has('boot') ? 1.3 : 1) * (has('bask') ? 0.85 : 1) * (has('rud') ? 0.9 : 1),
    carry: (has('lots') ? 3 : 1) * (has('bask') ? 2 : 1),
    batch: has('lots') ? 3 : 1,
    bell: has('bell') ? 0.15 : 0,
    santa: has('rud') ? 1.5 : 1,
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
// stock d'un atelier (= ce que le 🎅 ramasse par passage) : grandit avec le niveau et la hotte
const GCAP = (n) => ((n ? 4 + 2 * n.lvl : 6) + S.hotte) * S.fx.batch;
const live = () => S.nodes.filter((n) => !n.inTray);
const lvlSpd = (n) => 1 + 0.6 * (n.lvl - 1);
// ---------- talents et synergies des ateliers
const GIFTS = ['woodtoy', 'plush', 'train', 'robot'];
const SYN_KEY = 'village-pere-noel/syn/v1';
const known = () => { try { return JSON.parse(localStorage.getItem(SYN_KEY)) || []; } catch (e) { return []; } };
const step = (L) => (L <= 0 ? 0 : (1 - Math.pow(0.72, L)) / 0.28); // 1 · 1,72 · 2,24 · 2,61 · 2,88 …
const talLvl = (t, bump) => S.nodes.reduce((s, n) => s + (n.t === t && !n.inTray ? n.lvl + (n === bump ? 1 : 0) : 0), 0);
function calcTal(bump) {
  const add = {}, L = {};
  for (const t of GIFTS) L[t] = talLvl(t, bump);
  const tal = {}, syn = {};
  for (const t of GIFTS) { if (!L[t]) continue; const v = TALENTS[t].per * step(L[t]); tal[t] = v; add[TALENTS[t].k] = (add[TALENTS[t].k] || 0) + v; }
  for (const c of SYNERGIES) { const m = Math.max(0, Math.min(L[c.a], L[c.b]) - 1); syn[c.id] = m; if (m) add[c.k] = (add[c.k] || 0) + c.per * m; }
  const secret = GIFTS.every((t) => L[t] >= SECRET.need);
  const mul = {};
  for (const k of ['santa', 'src', 'trans', 'val', 'toy', 'ch']) mul[k] = Math.min(CAPS[k], (1 + (add[k] || 0)) * (secret && ['santa', 'src', 'val'].includes(k) ? 1.25 : 1));
  mul.cost = Math.max(0.4, 1 + (add.cost || 0));
  return { L, tal, syn, secret, mul };
}
const TM = (k) => (S.tal ? S.tal.mul[k] : 1);
function refreshTal() {
  S.tal = calcTal();
  const found = [];
  for (const c of SYNERGIES) if (S.tal.syn[c.id] && !S.syn.has(c.id)) { S.syn.add(c.id); found.push(c); }
  if (S.tal.secret && !S.syn.has(SECRET.id)) { S.syn.add(SECRET.id); found.push(SECRET); }
  if (found.length) {
    const k = known(), fresh = found.filter((c) => !k.includes(c.id));
    try { localStorage.setItem(SYN_KEY, JSON.stringify([...new Set([...k, ...found.map((c) => c.id)])])); } catch (e) { /* rien */ }
    const c = found[found.length - 1];
    toast(`${fresh.length ? '✨ Synergie découverte' : '✨ Synergie'} : ${c.n} — ${c.d} !`);
    S.synFlash = { id: c.id, t0: S.gt };
  }
}
const pct = (v) => (v >= 0 ? '+' : '−') + Math.round(Math.abs(v) * 100) + ' %';
const cost = (n) => Math.round(n.T.cost * Math.pow(n.T.grow || 2, n.lvl - 1) * S.fx.costMul * TM('cost'));
const canUp = (n) => !n.inTray && n.T.cost && n.lvl < S.fx.maxL && S.wallet >= cost(n);
const saving = () => S.wallet > S.goal * 0.8; // près de l'objectif de la partie : on ne pousse plus à dépenser (l'achat reste possible)
const santaSpeed = () => Math.min(S.map.routeLen / MIN_LAP, SANTA_SPEED * S.fx.santa * Math.pow(1.25, S.santaLvl - 1) * S.reindeer * TM('santa'));
const santaCost = () => Math.round(50 * Math.pow(1.9, S.santaLvl - 1) * S.fx.costMul * TM('cost'));
const lapTime = () => S.map.routeLen / santaSpeed();
function stopNear(p, self) {
  let b = null, bd = STOP_SNAP;
  for (const st of S.stops) { if (st.occ && st.occ !== self) continue; const d = dist(st, p); if (d < bd) { bd = d; b = st; } }
  return b;
}
const wishMul = (n, st) => (st && st.wish === n.t ? WISH_MUL : 1);
const freeStops = () => S.stops.filter((s) => !s.occ).length - S.nodes.filter((n) => isGift(n) && n.inTray).length;
function giftVal(n) {
  let v = n.T.val || 0;
  if (S.fx.gold) { if (n.t === 'woodtoy') v = 5; else if (v >= 40) v *= 1.5; }
  return v * TM('val');
}
// Effets de voisinage (positions passées en paramètre pour l'aperçu)
function neighbourhood(n, L, pos) {
  const P = (o) => pos.get(o) || o, me = P(n);
  let m = 1; const why = [];
  if (n.T.fragile && L.some((f) => f !== n && f.T.heat && dist(P(f), me) < f.T.heat)) { m *= 0.5; why.push('heat'); }
  if (n.T.quiet && L.some((f) => f !== n && f.T.noisy && dist(P(f), me) < f.T.noisy)) { m *= 0.6; why.push('noise'); }
  if (!isDeco(n) && L.some((o) => isDeco(o) && dist(P(o), me) < 80)) { m *= 1.3; why.push('tree'); }
  if (S.fx.garden && !isDeco(n) && L.some((o) => o !== n && !isDeco(o) && dist(P(o), me) < 58)) { m *= 1.25; why.push('garden'); }
  return { m, why };
}
function prodMult(n, L, pos) {
  let m = S.fx.cad * lvlSpd(n) * neighbourhood(n, L, pos || new Map()).m;
  if (n.T.kind === 'src') m *= TM('src');
  if (n.t === 'woodtoy' || n.t === 'plush') m *= TM('toy');
  if (S.gt < S.hoUntil) m *= 2;
  return m;
}
function tripDur(a, b) {
  let d = dist(a, b) / (TIERS[S.tier].sp * S.fx.spd * TM('trans'));
  if (S.fx.garden && dist(a, b) > 120) d /= 0.8;
  if (S.map.crossesRiver(a, b)) d *= RIVER_MUL;
  return Math.max(0.12, d);
}
// Placement autorisé ?
const ART = { forest: 'la', pasture: 'le', mountain: 'la' }; // article de chaque terrain
function placeError(n, p) {
  if (n.T.terrain && !S.map.patchAt(p, n.T.terrain)) return `${n.T.e} seulement sur ${ART[n.T.terrain] || 'le'} ${TERRAINS[n.T.terrain].n}`;
  if (S.map.distToRiver(p) < 20) return 'pas dans la rivière 🌊';
  return '';
}

// ---------- estimation du débit (pour l'aperçu pendant le glisser)
function estimate(pos, without) {
  const L = live().filter((n) => n !== without);
  if (without && without.inTray === false) { /* rien */ }
  if (pos.has && [...pos.keys()].some((n) => n.inTray)) for (const n of pos.keys()) if (!L.includes(n)) L.push(n);
  const P = (o) => pos.get(o) || o;
  const out = new Map(), recv = new Map();
  const tr = TIERS[S.tier];
  const maxR = (n) => (S.fx.batch / (n.T.cyc * (S.fx.batch > 1 ? 2 : 1))) * prodMult(n, L, pos);
  for (const n of L) if (n.T.kind === 'src') out.set(n, maxR(n));
  const ship = (kind) => {
    for (const p of L) {
      if (!p.T.out || p.T.out === 'cadeau' || !out.get(p)) continue;
      const g = p.T.out, cs = L.filter((c) => c !== p && c.T.kind === kind && consumes(c, g));
      if (!cs.length) continue;
      const w = cs.map((c) => 1 / (dist(P(p), P(c)) + 30)), sw = w.reduce((a, b) => a + b, 0);
      const avgDur = cs.reduce((s, c, i) => s + tripDur(P(p), P(c)) * w[i], 0) / sw;
      const capT = (tr.c * S.fx.carry) / (2 * avgDur);
      const sent = Math.min(out.get(p), capT);
      cs.forEach((c, i) => { const r = recv.get(c) || {}; r[g] = (r[g] || 0) + (sent * w[i]) / sw; recv.set(c, r); });
    }
  };
  const craft = (kind) => {
    for (const n of L) {
      if (n.T.kind !== kind) continue;
      const r = recv.get(n) || {};
      out.set(n, Math.min(maxR(n), ...n.T.in.map((g) => r[g] || 0)));
    }
  };
  ship('proc'); craft('proc'); ship('gift'); craft('gift');
  const pickRate = (n) => (GCAP(n) * S.santas.length) / lapTime();
  let tot = 0;
  for (const n of L) {
    if (!isGift(n)) continue;
    const st = pos.has(n) ? stopNear(P(n), n) : n.stop;
    if (!st) continue;
    tot += Math.min(out.get(n) || 0, pickRate(n)) * giftVal(n) * wishMul(n, st);
  }
  return tot;
}

// ---------- bâtiments
function add(t, x, y, tray) {
  const T0 = T[t];
  const n = { id: S.uid++, t, T: T0, x: x || 0, y: y || 0, inTray: !!tray, lvl: 1, stock: 0, dbl: 0, inv: {}, inc: {}, prog: 0, crafting: false, car: [], sur: 0, full: 0, jam: 0, wk: 0, st: 0, gs: 0, wait: 0, miss: null, maxRate: 0, why: [] };
  if (T0.heat) n.heat = el('circle', { r: T0.heat, fill: '#ff7043', 'fill-opacity': 0.12, stroke: '#ffab91', 'stroke-width': 1.2, 'stroke-dasharray': '3 4' }, Z);
  if (T0.noisy) n.noise = el('circle', { r: T0.noisy, fill: '#ffb74d', 'fill-opacity': 0.08, stroke: '#ffcc80', 'stroke-width': 1.2, 'stroke-dasharray': '2 5' }, Z);
  if (isDeco(n)) n.aura = el('circle', { r: 80, fill: '#a5d6a7', 'fill-opacity': 0.1, stroke: '#c8e6c9', 'stroke-opacity': 0.7, 'stroke-dasharray': '3 5' }, Z);
  n.g = el('g', { class: 'nd' }, Nd);
  n.halo = el('circle', { r: 27, fill: 'none', stroke: '#ffe082', 'stroke-width': 3 }, n.g);
  n.glr = el('circle', { r: 31, fill: '#ff3d5722', stroke: '#ff3d57', 'stroke-width': 3, 'stroke-dasharray': '8 6', class: 'gl' }, n.g);
  n.rc = el('g', {}, n.g);
  el('rect', { x: -38, y: -47, width: 76, height: 14, rx: 4, fill: '#fff8e7', stroke: '#c9b79c', 'stroke-width': 0.8 }, n.rc);
  el('rect', { x: -35.5, y: -44.5, width: 71, height: 9, rx: 2.5, fill: 'none', stroke: '#c0392b', 'stroke-width': 0.7, 'stroke-dasharray': '2 1.6', opacity: 0.7 }, n.rc);
  el('text', { y: -36.6, 'text-anchor': 'middle', 'font-size': 8.5, 'font-weight': 800, fill: '#5d4037' }, n.rc).textContent = T0.r;
  n.ring = el('circle', { r: 26, fill: 'none', 'stroke-width': 3.5, transform: 'rotate(-90)', 'stroke-linecap': 'round' }, n.g);
  if (ASSETS) {
    n.body = el('image', { href: bImg(t), x: -24, y: -24, width: 48, height: 48, filter: 'url(#vpn-shadow)' }, n.g);
  } else {
    n.body = el('circle', { r: 21, fill: T0.col, stroke: '#0008', 'stroke-width': 2 }, n.g);
    el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 20 }, n.g).textContent = T0.e;
  }
  n.pile = el('g', {}, n.g);
  n.lv = el('g', { transform: 'translate(-21,-20)' }, n.g);
  el('circle', { r: 7.5, fill: '#ffd54f', stroke: '#8d6e63', 'stroke-width': 1 }, n.lv);
  n.lvt = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 9, 'font-weight': 900, fill: '#5d4037' }, n.lv);
  if (!isDeco(n)) {
    n.eb = el('rect', { x: -16, y: 28, width: 32, height: 5, rx: 2.5, fill: '#0007' }, n.g);
    n.ef = el('rect', { x: -16, y: 28, width: 0, height: 5, rx: 2.5 }, n.g);
  }
  n.up = el('g', { transform: 'translate(28,-6)' }, n.g);
  const ub = el('g', { class: 'bob' }, n.up);
  el('circle', { r: 9.5, fill: '#43a047', stroke: '#fff8e7', 'stroke-width': 1.6, 'stroke-dasharray': '2.4 1.6' }, ub);
  el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 11, 'font-weight': 900, fill: '#fff' }, ub).textContent = '⬆';
  n.upc = el('text', { y: 20, 'text-anchor': 'middle', 'font-size': 8, 'font-weight': 900, fill: '#c8e6c9', stroke: '#1b3a1b', 'stroke-width': 0.4, 'paint-order': 'stroke' }, n.up);
  n.labg = el('g', { transform: 'translate(0,45)' }, n.g);
  n.labr = el('rect', { x: -32, y: -8, width: 64, height: 16, rx: 5, fill: '#fff2d6', stroke: '#a93249', 'stroke-width': 1.2, 'stroke-dasharray': '3 2' }, n.labg);
  n.lab = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 10, 'font-weight': 700, fill: '#7a2433' }, n.labg);
  n.g.addEventListener('pointerdown', (e) => {
    if (!S || !S.running) return;
    e.stopPropagation(); S.drag = n; S.moved = false; S.downP = pt(e);
    S.dragFrom = { x: n.x, y: n.y, inTray: n.inTray };
    sv.setPointerCapture(e.pointerId); e.preventDefault();
  });
  S.nodes.push(n);
  return n;
}

function pt(e) { const p = sv.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(sv.getScreenCTM().inverse()); }
// lâché hors de la carte (dans la Réserve) = annulé
const offMap = (n) => (S.land ? n.x > 300 : n.y >= MAPH - 12);
// Réserve en bas (portrait) ou à droite (paysage) : la conversion doigt → SVG passe par getScreenCTM, elle suit toute seule
function layoutTray() {
  S.land = LANDQ.matches;
  sv.setAttribute('viewBox', S.land ? '0 0 360 420' : '0 0 300 470');
  const r = $('trayR'), t = $('trayTxt'), set = (e, a) => { for (const k in a) e.setAttribute(k, a[k]); };
  if (S.land) { set(r, { x: 304, y: 4, width: 54, height: 412 }); set(t, { x: TRAYX, y: 210, transform: `rotate(90 ${TRAYX} 210)` }); }
  else { set(r, { x: 2, y: 422, width: 296, height: 46 }); set(t, { x: 150, y: 449 }); t.removeAttribute('transform'); }
}

function bindInput() {
  sv.addEventListener('pointermove', (e) => {
    if (!S || !S.drag) return;
    const p = pt(e);
    if (!S.moved && Math.hypot(p.x - S.downP.x, p.y - S.downP.y) < 6) return;
    if (!S.moved) { hideInfo(); S.base = estimate(new Map(), S.drag.inTray ? S.drag : null); }
    S.moved = true;
    const d = S.drag;
    // le doigt cache le bouton : on le dessine un peu au-dessus
    // un bouton de la Réserve peut y revenir (annuler) : en bas en portrait, à droite en paysage
    d.x = Math.max(MINX, Math.min(S.land && d.inTray ? 352 : MAXX, p.x)); d.y = Math.max(MINY, Math.min(!S.land && d.inTray ? 462 : MAXY, p.y - 18));
  });
  const up = () => {
    if (!S || !S.drag) return;
    const n = S.drag; S.drag = null; S.preview = null;
    if (!S.moved) {
      if (n.inTray) return;
      // un toucher ouvre la fiche tout de suite ; un 2e toucher rapide sur la fiche ouverte = raccourci « Améliorer »
      const now = performance.now(), dbl = S.tap && S.tap.n === n && now - S.tap.t < 350 && S.infoN === n;
      S.tap = dbl ? null : { n, t: now };
      if (dbl) upFromInfo(n); else showInfo(n);
      return;
    }
    const onMap = !offMap(n);
    if (!onMap) {
      if (!S.dragFrom.inTray) { n.x = S.dragFrom.x; n.y = S.dragFrom.y; }
      return;
    }
    const err = placeError(n, n);
    if (err) {
      pop(n, err, '#ffcdd2');
      if (S.dragFrom.inTray) n.inTray = true; else { n.x = S.dragFrom.x; n.y = S.dragFrom.y; }
      return;
    }
    if (isGift(n)) {
      const st = stopNear(n, n);
      if (!st) {
        pop(n, 'pose-le sur une maison 🏠', '#ffcdd2');
        if (S.dragFrom.inTray) n.inTray = true; else { n.x = S.dragFrom.x; n.y = S.dragFrom.y; }
        return;
      }
      if (n.stop && n.stop !== st) n.stop.occ = null;
      st.occ = n; n.stop = st; n.x = st.x; n.y = st.y;
    }
    if (n.inTray) n.inTray = false;
    const gain = estimate(new Map()) - S.base;
    if (Math.abs(gain) >= 0.5) pop(n, (gain > 0 ? '▲ +' : '▼ −') + fmt(Math.abs(gain)) + ' 🎁/s', gain > 0 ? '#c8e6c9' : '#ffcdd2');
  };
  sv.addEventListener('pointerup', up);
  sv.addEventListener('pointercancel', up);
  sv.addEventListener('pointerdown', () => hideInfo());
  // bouton « Améliorer » de la fiche : la fiche ne se ferme pas pendant qu'on le touche
  $('upBtn').addEventListener('pointerdown', () => { if (S && S.infoN) S.infoUntil = performance.now() + 8000; });
  $('upBtn').addEventListener('click', () => { if (S && S.running && S.infoN) upFromInfo(S.infoN); });
  $('cbtn').addEventListener('click', openPick);
  $('santaUp').addEventListener('click', upSanta);
  $('quit').addEventListener('click', () => { if (S && S.running && confirm('Abandonner la partie ? (pas de 🍪)')) finish(true); });
}

function pop(n, txt, col) { S.pops.push({ x: n.x, y: n.y - 30, txt, t0: S.gt, col, big: 1 }); }
function tryUp(n) {
  if (!n.T.cost) return;
  if (n.lvl >= S.fx.maxL) { pop(n, 'niveau max', '#ffd54f'); return; }
  const c = cost(n);
  if (S.wallet >= c) {
    S.wallet -= c; n.lvl++; S.ups++; buy();
    const tl = TALENTS[n.t];
    pop(n, 'Niv. ' + n.lvl + ' ⬆' + (tl ? `  ${tl.e} ${pct(calcTal().tal[n.t])}` : ''), '#a5d6a7');
    refreshTal();
  }
  else pop(n, 'il manque ' + fmt(c - S.wallet) + ' 🎁', '#ffcdd2');
}
// achat depuis la fiche : elle reste ouverte et affiche tout de suite le nouveau niveau et le nouveau prix
function upFromInfo(n) { tryUp(n); S.infoUntil = performance.now() + 8000; renderInfo(); }
function upSanta() {
  if (!S || !S.running) return;
  if (S.santaLvl >= SANTA_MAXL) { toast('🦌 Les rennes sont déjà au maximum !', 1); return; }
  const c = santaCost();
  if (S.wallet < c) { toast(`🦌 Il manque ${fmt(c - S.wallet)} 🎁 pour accélérer le traîneau`, 1); return; }
  S.wallet -= c; S.santaLvl++; S.ups++; buy();
  toast(`🦌 Rennes niv. ${S.santaLvl} : le traîneau fait le tour en ${f1(lapTime())} s`, 1);
}
function confetti(n) {
  const host = $('scr-game'), cols = ['#e4b85e', '#c62828', '#2e7d32', '#fff8e7', '#f48fb1'];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i'); c.className = 'confetti';
    c.style.left = Math.random() * 100 + '%'; c.style.background = cols[i % cols.length];
    c.style.animationDelay = Math.random() * 0.3 + 's'; c.style.setProperty('--dx', (Math.random() * 80 - 40) + 'px');
    host.appendChild(c); setTimeout(() => c.remove(), 1800);
  }
}
// messages en file : un à la fois, en attente tant qu'une fiche est ouverte (now = réponse à un geste : passe devant)
function toast(m, now) {
  if (!S) return;
  const q = S.toastQ;
  if (!now && (q.includes(m) || S.toastOn === m)) return; // pas de doublon
  if (now) { if (q.includes(m)) q.splice(q.indexOf(m), 1); q.unshift(m); if (S.toastOn) { clearTimeout(S.toastT); S.toastOn = null; } }
  else { q.push(m); if (q.length > 3) q.shift(); } // file courte : le plus ancien saute
  nextToast();
}
function nextToast() {
  if (!S || S.infoN || S.toastOn || !S.toastQ.length) return;
  const t = $('toast'), m = S.toastQ.shift(); t.textContent = m; t.style.opacity = 1; S.toastOn = m; S.toastAt = performance.now();
  clearTimeout(S.toastT); S.toastT = setTimeout(() => { t.style.opacity = 0; S.toastT = setTimeout(() => { if (S) { S.toastOn = null; nextToast(); } }, 450); }, 3200);
}

// ---------- diagnostic des goulots
function upTxt(n) { return n.T.cost && n.lvl < S.fx.maxL ? `⬆ ${S.infoN === n ? 'bouton « Améliorer » ci-dessous' : `touche ${n.T.e} puis « Améliorer »`} (${fmt(cost(n))} 🎁), ou ajoutes-en un` : `ajoute un autre ${n.T.e} (🔨 Chantier)`; }
function diag(n, L, depth = 0, path = []) {
  path.push(n);
  if (n.why.includes('heat')) return { path, root: n, why: `${n.T.e} est ralenti par la chaleur de la forge 🔥`, fix: `éloigne ${n.T.e} de la forge` };
  if (n.why.includes('noise')) return { path, root: n, why: `🐑 n'aime pas le bruit des 🚂 : la laine pousse moins vite`, fix: `éloigne la bergerie de l'atelier 🚂` };
  if (isGift(n)) {
    if (!n.stop) return { path, root: n, why: `${n.T.e} n'est pas dans une maison 🏠 : le 🎅 ne s'arrête pas chez lui`, fix: `glisse ${n.T.e} sur une maison du ruban`, kind: 'far' };
    if (n.wait > 0.5) return { path, root: n, why: `📦 ${n.T.e} est plein : le 🎅 passe trop rarement (un tour en ${f1(lapTime())} s)`, fix: `🦌 accélère le traîneau (bouton Rennes) ou améliore la récolte`, kind: 'wait' };
  }
  if (n.jam > 0.5) return { path, root: n, why: `🐢 ${n.T.e} est trop loin de ses clients : les lutins ne suivent pas`, fix: `rapproche-les (évite de traverser la rivière hors des ponts 🌉) ou prends un transport plus rapide`, kind: 'jam' };
  if (n.sur > 0.5) {
    const cs = L.filter((c) => c !== n && consumes(c, n.T.out));
    const c = cs.find((x) => x.full > 0.5) || cs[0];
    if (c && depth < 4) { path.push(c); return { path, root: c, why: `😴 ${n.T.e} produit plus que ce que ${c.T.e} peut transformer : ${c.T.e} est à fond`, fix: upTxt(c), kind: 'full' }; }
  }
  if (n.st > 0.3 && n.miss) {
    const g = n.miss, P = L.filter((p) => p.T.out === g);
    if (!P.length) return { path, root: n, why: `aucun bâtiment ne produit ${G[g].e}`, fix: `récupère un bâtiment qui produit ${G[g].e} au 🔨 Chantier`, kind: 'none' };
    const jp = P.find((p) => p.jam > 0.5);
    if (jp) { path.push(jp); return { path, root: jp, why: `🐢 ${jp.T.e} est trop loin de ${n.T.e} : les ${G[g].e} arrivent trop lentement`, fix: `rapproche ${jp.T.e} de ${n.T.e}${S.map.crossesRiver(jp, n) ? ' (la rivière double le trajet : passe par un pont 🌉)' : ''}`, kind: 'jam' }; }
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
function showInfo(n) {
  if (!S || !S.nodes.includes(n) || n.inTray) return;
  // la fiche cache le message en cours : on le remet en tête de file s'il vient d'arriver
  if (S.toastOn) { clearTimeout(S.toastT); if (performance.now() - S.toastAt < 1500) S.toastQ.unshift(S.toastOn); S.toastOn = null; }
  $('toast').style.opacity = 0; S.infoN = n; S.infoUntil = performance.now() + (n.T.cost && n.lvl < S.fx.maxL ? 8000 : 6000); renderInfo();
}
function hideInfo() { if (!S) return; const was = S.infoN; S.infoN = null; S.hl = null; $('info').style.display = 'none'; if (was) setTimeout(nextToast, 250); }
function renderInfo() {
  const n = S.infoN;
  if (!n || performance.now() > S.infoUntil || !S.nodes.includes(n)) { if (n) hideInfo(); return; }
  const L = live(), I = $('info');
  let h;
  if (isDeco(n)) {
    h = `<div class="h"><span>🎄 Sapin décoré</span></div>Les bâtiments à moins de 80 px produisent <b>+30 %</b>. Le cercle montre sa portée.`;
    S.hl = null;
  } else {
    const e = Math.round(n.wk * 100), col = e > 75 ? '#43a047' : e > 40 ? '#fb8c00' : '#e53935', d = diag(n, L);
    const chain = d.path.length > 1 ? d.path.map((p) => p.T.e).join(' ← ') : '';
    const extra = n.why.includes('tree') ? ' 🎄 +30 %' : '';
    let talH = '';
    const tl = TALENTS[n.t];
    if (tl) {
      const now = S.tal.tal[n.t] || 0, nxt = n.lvl < S.fx.maxL ? calcTal(n).tal[n.t] : null, k = known();
      talH = `<div class="tal">${tl.e} <b>${tl.n}</b> : ${tl.d} <b>${pct(now)}</b>${nxt != null ? ` <small>(niv. suivant ${pct(nxt)})</small>` : ''}`;
      for (const c of SYNERGIES.filter((c) => c.a === n.t || c.b === n.t)) {
        const o = c.a === n.t ? c.b : c.a, m = S.tal.syn[c.id];
        const nm = m || k.includes(c.id) ? c.n : '???';
        talH += `<br>${T[n.t].e}+${T[o].e} ${m ? `<b>${nm}</b> : ${c.d} ${pct(c.per * m)}` : `<span style="opacity:.75">${nm} — ${S.tal.L[o] ? `monte ${T[n.t].e} et ${T[o].e} au niv. 2` : `il faut un atelier ${T[o].e}`}</span>`}`;
      }
      talH += '</div>';
    }
    h = `<div class="h"><span>${n.T.e} ${n.T.nm} · Niv.${n.lvl}</span><span style="color:${col}">${e} %</span></div><div class="bar"><i style="width:${e}%;background:${col}"></i></div>
Produit <b>${f1(n.wk * n.maxRate)}/s</b> sur <b>${f1(n.maxRate)}/s</b> max.${extra}${talH}${d.root ? `<div class="chain">${chain ? chain + '<br>' : ''}${d.why}</div><div class="fix">👉 ${d.fix}</div>` : `<div style="margin-top:4px;font-weight:700">${d.why}</div>`}`;
    S.hl = { set: new Set(d.path.length > 1 || d.root ? d.path : []), root: d.root };
  }
  $('infoB').innerHTML = h; I.style.display = 'flex';
  // bouton « Améliorer » : gardé d'un rendu à l'autre (seul son texte change) pour ne pas perdre le toucher en cours
  const U = $('upBtn'), can = n.T.cost && n.lvl < S.fx.maxL;
  U.style.display = can ? 'block' : 'none';
  if (can) {
    const c = cost(n), ok = S.wallet >= c, uh = `⬆ Améliorer · ${fmt(c)} 🎁${ok ? '' : `<small>encore ${fmt(c - S.wallet)} 🎁</small>`}`;
    if (U.dataset.h !== uh) { U.dataset.h = uh; U.innerHTML = uh; }
    U.className = ok ? (saving() ? '' : 'call') : 'no'; // près de l'objectif : disponible, mais sans animation d'appel
  }
}

// ---------- Chantier
const has = (t) => S.nodes.some((n) => n.t === t);
const cnt = (t) => S.nodes.filter((n) => n.t === t).length;
const freePatch = (kind, t) => S.map.patches.filter((p) => p.kind === kind).length * 2 > cnt(t);
function pool() {
  const L = [];
  if (!has('plush')) L.push({ must: 1, ic: '🧸', ti: 'Atelier Peluches', de: '🐑 Bergerie (au pâturage) + 🪡 Filature + 🧸 · 🎁 40', k: 'build', add: ['farm', 'spin', 'plush'], nw: 1 });
  else if (!has('train')) L.push({ must: 1, ic: '🚂', ti: 'Atelier Trains', de: '⛏️ Mine (en montagne) + 🔥 Forge + 🚂 · 🎁 120 (veut aussi 🪵)', k: 'build', add: ['mine', 'forge', 'train'], nw: 1 });
  else if (!has('robot')) L.push({ must: 1, ic: '🤖', ti: 'Atelier Robots', de: '🤖 · 🎁 300 · veut ⚙️ + 🧣', k: 'build', add: ['robot'], nw: 1 });
  if (lapTime() > MIN_LAP + 0.01) L.push({ w: 4, ic: '🦌', ti: 'Renne en plus', de: `Le traîneau du 🎅 va 20 % plus vite (tour en ${f1(lapTime() / 1.2)} s)`, k: 'reindeer' });
  else L.push({ w: 4, ic: '🎒', ti: 'Hotte plus grande', de: 'Le 🎅 ramasse 3 cadeaux de plus par maison à chaque passage', k: 'hotte' });
  if (S.tier < 2) L.push({ w: 3, ic: TIERS[S.tier + 1].e, ti: 'Transport : ' + TIERS[S.tier + 1].n, de: 'Les lutins : ' + TIERS[S.tier].e + ' → ' + TIERS[S.tier + 1].e + ' (bien plus rapides)', k: 'trans' });
  if (freePatch('forest', 'forest')) L.push({ w: 3, ic: '🌲', ti: 'Forêt', de: 'Encore plus de 🪵 (à poser sur une forêt)', k: 'build', add: ['forest'] });
  if (has('farm') && freePatch('pasture', 'farm')) L.push({ w: 3, ic: '🐑', ti: 'Bergerie', de: 'Encore plus de 🧶 (à poser sur un pâturage)', k: 'build', add: ['farm'] });
  if (has('mine') && freePatch('mountain', 'mine')) L.push({ w: 3, ic: '⛏️', ti: 'Mine', de: 'Encore plus de 🪨 (à poser en montagne)', k: 'build', add: ['mine'] });
  if (has('spin')) L.push({ w: 2, ic: '🪡', ti: 'Filature', de: 'Encore plus de 🧣', k: 'build', add: ['spin'] });
  if (has('forge')) L.push({ w: 2, ic: '🔥', ti: 'Forge', de: 'Encore plus de ⚙️', k: 'build', add: ['forge'] });
  if (cnt('tree') < 2) L.push({ w: 2, ic: '🎄', ti: 'Sapin décoré', de: '+30 % de production aux bâtiments autour de lui', k: 'build', add: ['tree'] });
  if (cnt('woodtoy') < 3 && freeStops() > 0) L.push({ w: 2, ic: '🪀', ti: 'Atelier 🪀 de plus', de: 'Encore des jouets en bois', k: 'build', add: ['woodtoy'] });
  ['plush', 'train', 'robot'].forEach((t) => { if (has(t) && cnt(t) < 3 && freeStops() > 0) L.push({ w: 2, ic: T[t].e, ti: 'Atelier ' + T[t].e + ' de plus', de: T[t].nm + ' : un atelier de plus', k: 'build', add: [t] }); });
  if (S.chIdx >= 4 && S.santas.length < 2) L.push({ must: 1, w: 4, ic: '🤶', ti: 'Mère Noël', de: 'Un 2ᵉ traîneau sur la route : les cadeaux sont ramassés 2× plus souvent', k: 'mrs', nw: 1 });
  return L;
}
function drawCards() {
  const L = pool(), out = [];
  const m = L.find((c) => c.must); if (m) out.push(m);
  const rest = L.filter((c) => !c.must);
  while (out.length < 3 && rest.length) {
    const tw = rest.reduce((s, c) => s + c.w, 0);
    let r = CRNG() * tw, i = 0;
    for (; i < rest.length - 1; i++) { r -= rest[i].w; if (r <= 0) break; }
    out.push(rest[i]); rest.splice(i, 1);
  }
  return out;
}
// gain estimé d'une carte du Chantier (🎁/s), en la posant au meilleur endroit libre
function cardGain(c) {
  const base = estimate(new Map());
  if (c.k === 'reindeer') { S.reindeer *= 1.2; const v = estimate(new Map()); S.reindeer /= 1.2; return v - base; }
  if (c.k === 'trans') { S.tier++; const v = estimate(new Map()); S.tier--; return v - base; }
  if (c.k === 'hotte') { S.hotte += 3; const v = estimate(new Map()); S.hotte -= 3; return v - base; }
  if (c.k === 'mrs') { S.santas.push({ s: 0, who: 'mrs' }); const v = estimate(new Map()); S.santas.pop(); return v - base; }
  if (c.k !== 'build') return null;
  const pos = new Map(), taken = new Set();
  for (const t of c.add) {
    const f = { id: -1 - pos.size, t, T: T[t], lvl: 1, inTray: true, x: 0, y: 0, why: [] };
    let cands = [];
    if (isGift(f)) cands = S.stops.filter((st) => !st.occ && !taken.has(st)).map((st) => ({ x: st.x, y: st.y, st }));
    else if (f.T.terrain) for (const pa of S.map.patches) { if (pa.kind === f.T.terrain) cands.push({ x: pa.x, y: pa.y }, { x: pa.x + pa.r * 0.4, y: pa.y }, { x: pa.x - pa.r * 0.4, y: pa.y }); }
    else {
      const rel = [...live(), ...pos.keys()].filter((o) => related(f, o)).map((o) => pos.get(o) || o);
      for (const a of rel) for (let k = 0; k < 6; k++) cands.push({ x: a.x + Math.cos(k) * 52, y: a.y + Math.sin(k) * 52 });
      for (let i = 0; i < rel.length; i++) for (let j = i + 1; j < rel.length; j++) cands.push({ x: (rel[i].x + rel[j].x) / 2, y: (rel[i].y + rel[j].y) / 2 });
      if (!cands.length) cands.push({ x: 150, y: 228 });
    }
    cands = cands.filter((p) => p.x >= MINX && p.x <= MAXX && p.y >= MINY && p.y <= MAXY && !placeError(f, p) && !live().some((o) => dist(o, p) < 36));
    let best = null, bv = -1e9;
    for (const p of cands) { pos.set(f, p); const v = estimate(pos); if (v > bv) { bv = v; best = p; } pos.delete(f); }
    if (!best) return null;
    pos.set(f, best); if (best.st) taken.add(best.st);
  }
  return estimate(pos) - base;
}
function openPick() {
  if (!S || !S.pending || S.picking || !S.running) return;
  hideInfo(); S.picking = true; S.timeScale = 0.12;
  const C = $('cards'); C.innerHTML = '';
  drawCards().forEach((c) => {
    const d = document.createElement('div'); d.className = 'card';
    const icon = c.k === 'build' && ASSETS ? `<img src="${bImg(c.add[c.add.length - 1])}" alt="" class="cimg">` : `<b>${c.ic}</b>`;
    let g = null; try { g = cardGain(c); } catch (e) { g = null; }
    const gain = g == null ? '' : `<span class="gain ${g > 0.5 ? 'up' : g < -0.5 ? 'dn' : ''}">${g > 0.5 ? '≈ +' + fmt(g) : g < -0.5 ? '≈ −' + fmt(-g) : '≈ ±0'} 🎁/s</span>`;
    d.innerHTML = `${icon}<div><div class="ct">${c.ti}${c.nw ? '<span class="tag">NOUVEAU</span>' : ''}</div><div class="cd">${c.de}</div>${gain}</div>`;
    d.onclick = () => choose(c); C.appendChild(d);
  });
  $('pick').style.display = 'flex';
}
function choose(c) {
  S.pending--; S.picking = false; S.timeScale = 1; $('pick').style.display = 'none';
  if (c.k === 'build') { c.add.forEach((t) => add(t, 0, 0, true)); toast(T[c.add[0]].terrain ? `📦 Dans ta réserve : ${T[c.add[0]].e} se pose seulement sur son terrain (il s'illumine)` : '📦 Dans ta réserve : glisse-les sur la carte quand tu es prêt', 1); }
  if (c.k === 'trans') { S.tier++; toast(TIERS[S.tier].e + ' ' + TIERS[S.tier].n + ' pour tous les lutins !', 1); }
  if (c.k === 'reindeer') { S.reindeer *= 1.2; toast(`🦌 Un renne de plus : un tour en ${f1(lapTime())} s`, 1); }
  if (c.k === 'hotte') { S.hotte += 3; toast('🎒 Hotte plus grande : +3 cadeaux par maison à chaque passage', 1); }
  if (c.k === 'mrs') { S.santas.push({ s: S.santas[0].s + S.map.routeLen / 2, who: 'mrs', face: 1 }); toast('🤶 La Mère Noël rejoint la tournée !', 1); }
}

// ---------- simulation
function produce(n, q) {
  let extra = 0;
  if (S.fx.bell && Math.random() < S.fx.bell) { extra = 1; pop(n, '×2 !', '#c5e1a5'); }
  n.stock += q + extra;
  if (extra && isGift(n)) n.dbl += 2;
}
function sim(dt) {
  refreshTal();
  const L = live(), tr = TIERS[S.tier], B = S.fx.batch, cap = CAP();
  for (const n of L) {
    const T0 = n.T;
    if (isDeco(n)) continue;
    n.why = neighbourhood(n, L, new Map()).why;
    const cyc = (T0.cyc * (B > 1 ? 2 : 1)) / prodMult(n, L);
    n.maxRate = B / cyc;
    const myCap = isGift(n) ? GCAP(n) : cap;
    let working, starving = false;
    if (T0.kind === 'src') {
      working = n.stock < myCap;
      if (working) { n.prog += dt / cyc; if (n.prog >= 1) { n.prog = 0; produce(n, B); } }
      n.crafting = working;
    } else {
      if (!n.crafting && n.stock < myCap && T0.in.every((g) => (n.inv[g] || 0) >= B)) { T0.in.forEach((g) => { n.inv[g] -= B; }); n.crafting = true; n.prog = 0; }
      if (n.crafting) { n.prog += dt / cyc; if (n.prog >= 1) { n.prog = 0; n.crafting = false; produce(n, B); } }
      working = n.crafting;
      if (!n.crafting && n.stock < myCap) { const m = T0.in.find((g) => (n.inv[g] || 0) < B); if (m) { starving = true; n.miss = m; } }
      n.full = ema(n.full, T0.in.every((g) => (n.inv[g] || 0) >= 2 * B) && n.stock < myCap ? 1 : 0, dt);
    }
    if (isGift(n)) n.wait = ema(n.wait, n.stock >= GCAP(n) ? 1 : 0, dt);
    n.wk = ema(n.wk, working ? 1 : 0, dt);
    n.st = ema(n.st, starving ? 1 : 0, dt);
  }
  // lutins : ressources entre bâtiments
  for (const p of L) {
    if (!p.T.out || p.T.out === 'cadeau') continue;
    const g = p.T.out;
    while (p.car.length < tr.c) p.car.push(0);
    for (let i = 0; i < p.car.length && p.stock > 0; i++) {
      if (p.car[i] > S.gt) continue;
      let best = null, bs = 1e9, bl = 0;
      for (const c of L) {
        if (c === p || !consumes(c, g)) continue;
        const load = (c.inv[g] || 0) + (c.inc[g] || 0);
        if (load >= cap) continue;
        const s = load / B + tripDur(p, c) * 1.5;
        if (s < bs) { bs = s; best = c; bl = load; }
      }
      if (!best) break;
      const q = Math.min(S.fx.carry, p.stock, cap - bl);
      const dur = tripDur(p, best);
      p.car[i] = S.gt + dur * 2;
      p.stock -= q;
      best.inc[g] = (best.inc[g] || 0) + q;
      S.items.push({ g, a: p, b: best, t: 0, dur, q });
      const k = p.id + '-' + best.id; S.flow.set(k, (S.flow.get(k) || 0) + q);
    }
    const freeCar = p.car.some((t) => t <= S.gt);
    p.sur = ema(p.sur, p.stock >= cap && freeCar ? 1 : 0, dt);
    p.jam = ema(p.jam, p.stock >= cap && !freeCar ? 1 : 0, dt);
  }
  const dec = Math.exp(-dt / 1.5);
  for (const [k, v] of S.flow) { const nv = v * dec; if (nv < 0.02) S.flow.delete(k); else S.flow.set(k, nv); }
  for (const it of S.items) {
    it.t += dt;
    if (it.t < it.dur) continue;
    it.done = 1;
    if (it.fly) continue;
    const b = it.b; b.inc[it.g] -= it.q; b.inv[it.g] = (b.inv[it.g] || 0) + it.q;
  }
  S.items = S.items.filter((i) => !i.done);
  // tournée du Père Noël : ramassage des cadeaux
  const sp = santaSpeed();
  for (const sa of S.santas) {
    sa.s += sp * dt;
    const p = S.map.at(sa.s);
    sa.x = p.x; sa.y = p.y; if (Math.abs(p.dx) > 0.3) sa.face = p.dx >= 0 ? 1 : -1;
    for (const w of L) {
      if (!isGift(w) || !w.stop || w.stock < 1 || dist(w.stop, sa) > STOP_PICK) continue;
      const q = Math.floor(w.stock), dbl = Math.min(w.dbl, q), mul = wishMul(w, w.stop);
      w.stock -= q; w.dbl -= dbl;
      const v = (giftVal(w) * q + (S.fx.rainbow ? giftVal(w) * dbl * 2 : 0)) * mul;
      S.score += v; S.wallet += v; S.hist.push([S.gt, v]); S.bestWal = Math.max(S.bestWal, S.wallet);
      S.delivered.add(w.t); S.gifts += q; S.chProg += q * S.fx.chMul * TM('ch');
      S.items.push({ g: 'cadeau', a: { x: w.x, y: w.y }, b: sa, t: 0, dur: 0.35, q, fly: 1 });
      S.pops.push({ x: w.x, y: w.y - 30, txt: '+' + fmt(v) + (mul > 1 ? ' 💝×2' : ''), t0: S.gt, col: mul > 1 ? '#ff8fb1' : dbl && S.fx.rainbow ? '#f48fb1' : '#ffe082' });
      sa.bump = S.gt; ding(mul > 1); S.bumpT = S.gt;
      if (S.fx.ho) { S.hoCnt += q; if (S.hoCnt >= S.hoNeed) { S.hoCnt -= S.hoNeed; S.hoNeed += 10; S.hoUntil = S.gt + 3; if (!S.hoToast) { S.hoToast = 1; toast('🎺 Ho ho ho ! Production ×2 pendant 3 s (de plus en plus rare)'); } } }
    }
  }
  // les boutons se repoussent ; les ressources restent sur leur terrain, les ateliers dans leur maison
  const pinned = (o) => o === S.drag || (isGift(o) && o.stop);
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j], d = dist(a, b) || 0.1;
    if (d < 50) { const p = (50 - d) / 2, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d; if (!pinned(a)) { a.x -= ux * p; a.y -= uy * p; } if (!pinned(b)) { b.x += ux * p; b.y += uy * p; } }
  }
  for (const n of L) {
    if (n === S.drag) continue;
    if (isGift(n) && n.stop) { n.x = n.stop.x; n.y = n.stop.y; continue; }
    n.x = Math.max(MINX, Math.min(MAXX, n.x)); n.y = Math.max(MINY, Math.min(MAXY, n.y));
    if (n.T.terrain) {
      const pa = S.map.nearestPatch(n, n.T.terrain);
      if (!pa) continue;
      const d = dist(n, pa), lim = pa.r - 8;
      if (d > lim) { n.x = pa.x + ((n.x - pa.x) / d) * lim; n.y = pa.y + ((n.y - pa.y) / d) * lim; }
    }
  }
  const flag = new Set();
  for (const w of L) {
    if (!isGift(w)) continue;
    if (w.wk > 0.75 && w.jam < 0.5 && w.wait < 0.5) continue;
    const d = diag(w, L);
    if (d.root && (d.root !== w || d.kind === 'jam' || d.kind === 'far' || d.kind === 'wait')) flag.add(d.root);
  }
  for (const n of L) n.gs = ema(n.gs, flag.has(n) ? 1 : 0, dt);
  if (!S.glHint && S.gt > 14 && L.some((n) => n.gs > 0.6)) { S.glHint = 1; toast('🔻 Un GOULOT freine ta chaîne : touche-le une fois pour savoir quoi faire'); }
  while (S.chProg >= chT(S.chIdx)) { S.chIdx++; S.pending++; toast('🔨 Nouveau bâtiment dispo : touche le Chantier 🔨 !'); }
  if (!S.upHint && !saving() && (S.santaLvl >= 3 || S.gt > 20) && L.some(canUp)) { S.upHint = 1; toast('⬆ Touche un bouton avec la flèche verte, puis « Améliorer » dans sa fiche : il produira plus'); }
  if (!S.santaHint && !saving() && S.wallet >= santaCost() && S.gt > 1.5) { S.santaHint = 1; toast('🦌 Le 🎅 ne passe pas assez souvent : accélère les rennes (bouton vert 🦌 Rennes) !'); }
  // étapes de l'objectif : fête à 50 % et 80 %
  for (const m of [0.5, 0.8]) if (!S.miles.has(m) && S.wallet >= S.goal * m) { S.miles.add(m); chime(); confetti(m === 0.8 ? 40 : 24); toast(m === 0.5 ? `🎉 La moitié ! Encore ${fmt(S.goal - S.wallet)} 🎁` : `🔥 Plus que ${fmt(S.goal - S.wallet)} 🎁 : c'est le moment d'économiser !`); }
}

function status(n, L) {
  if (isDeco(n)) return ['', ''];
  if (isGift(n) && !n.stop) return ['pas dans une maison 🏠', 'far'];
  if (!isGift(n) && !L.some((c) => c !== n && consumes(c, n.T.out))) return ['', 'idle'];
  if (n.gs > 0.6) return ['🔻 GOULOT', 'gl'];
  if (n.why.includes('heat')) return ['🔥 ralenti', 'heat'];
  if (n.why.includes('noise')) return ['🚂 trop de bruit', 'noise'];
  if (isGift(n) && n.wait > 0.6) return ['📦 attend 🎅', 'wait'];
  if (n.jam > 0.6) return ['🐢 trop loin', 'jam'];
  if (n.T.in && !n.crafting && n.st > 0.5) return ['manque ' + G[n.miss].e, 'starve'];
  if (n.sur > 0.6) return ['😴 en trop', 'sur'];
  if (n.full > 0.6 || n.wk > 0.85) return ['⚡ à fond', 'full'];
  return ['', 'ok'];
}

// ---------- rendu
function drawMap() {
  const m = S.map;
  let h = `<rect x="-300" y="0" width="900" height="${MAPH}" fill="#18364f"/><rect x="-300" y="0" width="900" height="${MAPH}" fill="url(#vpn-felt)"/>`;
  for (const p of m.patches) {
    const tr = TERRAINS[p.kind];
    h += `<g class="patch" data-kind="${p.kind}"><path d="${p.d}" fill="${tr.fb}" filter="url(#vpn-shadow)"/><path d="${p.d}" fill="${tr.fill}"/><path d="${p.d}" fill="none" stroke="${tr.edge}" stroke-width="1.6" stroke-dasharray="4 3.2" transform="translate(${p.x} ${p.y}) scale(.9) translate(${-p.x} ${-p.y})"/></g>`;
  }
  h += `<path d="${m.riverD}" fill="none" stroke="#3d6e99" stroke-width="27" stroke-linecap="round"/><path d="${m.riverD}" fill="none" stroke="url(#vpn-water)" stroke-width="22" stroke-linecap="round"/><path d="${m.riverD}" fill="none" stroke="#e3f2fd" stroke-width="1.3" stroke-dasharray="5 4" opacity=".7"/>`;
  for (const b of m.bridges) {
    const a = (b.ang * 180) / Math.PI + 90;
    h += `<g transform="translate(${b.x} ${b.y}) rotate(${a})" filter="url(#vpn-shadow)"><rect x="-13" y="-21" width="26" height="42" rx="5" fill="#a1785a"/><rect x="-10" y="-18" width="20" height="36" rx="3" fill="none" stroke="#f3e5d0" stroke-width="1.2" stroke-dasharray="3 2.4"/><line x1="-13" y1="-7" x2="13" y2="-7" stroke="#7b573d" stroke-width="1.4"/><line x1="-13" y1="7" x2="13" y2="7" stroke="#7b573d" stroke-width="1.4"/></g>`;
  }
  h += `<path d="${m.routeD}" fill="none" stroke="#7f1d1d" stroke-width="17" stroke-linejoin="round" filter="url(#vpn-shadow)"/><path d="${m.routeD}" fill="none" stroke="url(#vpn-ribbon)" stroke-width="13" stroke-linejoin="round"/><path d="${m.routeD}" fill="none" stroke="#fff8e7" stroke-width="1.3" stroke-dasharray="4 3.5"/>`;
  for (const st of S.stops) {
    h += `<g transform="translate(${st.x} ${st.y})" filter="url(#vpn-shadow)"><circle r="17" fill="#fff2d6" stroke="#a93249" stroke-width="2.5"/><circle r="13.5" fill="none" stroke="#a93249" stroke-width="1" stroke-dasharray="2.5 2"/><path d="M-8 1 L0 -7 L8 1 V8 H-8Z" fill="#a93249"/><rect x="-2.2" y="2.5" width="4.4" height="5.5" rx="1" fill="#fff2d6"/><rect x="3" y="-7" width="2.6" height="5" fill="#7a4a2e"/></g>`;
  }
  Bg.innerHTML = h;
}
const ln = (a, b, c, w, da, op) => `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${c}" stroke-width="${w}" ${da ? `stroke-dasharray="${da}"` : ''} stroke-opacity="${op}" stroke-linecap="round"/>`;
const goodIcon = (g, x, y, s) => (ASSETS ? `<image href="${gImg(g)}" x="${x - s / 2}" y="${y - s / 2}" width="${s}" height="${s}"/>` : `<circle cx="${x}" cy="${y}" r="${s / 2}" fill="#000a"/><text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${s * 0.62}">${G[g].e}</text>`);
// bandeau des talents (ligne 1) et des synergies possibles (ligne 2), en haut de la carte
function chip(x, y, txt, bg, fg, op, glow) {
  const w = txt.length * 5.2 + 14;
  return [w, `<g transform="translate(${x} ${y})" opacity="${op}"><rect x="0" y="-9" width="${w}" height="18" rx="9" fill="${bg}" stroke="${glow ? '#fff' : '#fff8e766'}" stroke-width="${glow ? 2 : 1}" stroke-dasharray="3 2"/><text x="${w / 2}" text-anchor="middle" dominant-baseline="central" font-size="9" font-weight="800" fill="${fg}">${txt}</text></g>`];
}
function talStrip() {
  const t = S.tal; if (!t) return '';
  const k = known(), row1 = [], row2 = [];
  for (const g of GIFTS) if (t.L[g]) row1.push([`${T[g].e}${t.L[g]} ${TALENTS[g].e} ${pct(t.tal[g])}`, '#2a1c14cc', '#ffe9b0', 1, false]);
  for (const c of SYNERGIES) {
    if (!t.L[c.a] || !t.L[c.b]) continue;
    const m = t.syn[c.id], fl = S.synFlash && S.synFlash.id === c.id && S.gt - S.synFlash.t0 < 3;
    if (m) row2.push([`${T[c.a].e}${T[c.b].e} ${c.n} ${pct(c.per * m)}`, '#e4b85e', '#4a2c12', 1, fl]);
    else row2.push([`${T[c.a].e}${T[c.b].e} ${k.includes(c.id) ? c.n : '???'} → niv.2 chacun`, '#2a1c14aa', '#fff8e7', 0.8, false]);
  }
  if (t.secret) row2.push([`🎉 ${SECRET.n}`, '#c62828', '#fff', 1, S.synFlash && S.synFlash.id === SECRET.id]);
  let h = '';
  for (const [row, y] of [[row1, 13], [row2, 34]]) {
    const parts = row.map((r) => chip(0, 0, ...r)), tw = parts.reduce((s, p) => s + p[0] + 4, -4);
    let x = Math.max(4, 150 - tw / 2);
    for (const r of row) { const [w, g] = chip(x, y, ...r); h += g; x += w + 4; }
  }
  return h;
}
function render() {
  if (S.land !== LANDQ.matches) layoutTray(); // téléphone tourné en pleine partie
  const L = live(), focus = S.drag && S.moved ? S.drag : null, hl = S.hl;
  const byId = {}; L.forEach((n) => { byId[n.id] = n; });
  // terrains : on illumine ceux où le bouton tenu peut se poser
  const wantKind = focus && focus.T.terrain;
  if (S.lastWant !== wantKind) {
    S.lastWant = wantKind;
    Bg.querySelectorAll('.patch').forEach((p) => { p.setAttribute('opacity', wantKind ? (p.dataset.kind === wantKind ? 1 : 0.35) : 1); p.classList.toggle('glow', !!wantKind && p.dataset.kind === wantKind); });
  }
  let h = '';
  if (focus) for (const n of L) {
    if (n === focus || !related(focus, n)) continue;
    const p = focus.T.out && consumes(n, focus.T.out) ? focus : n, q = p === focus ? n : focus;
    h += ln(p, q, G[p.T.out].c, 2, '2 5', 0.6);
  }
  for (const [k, v] of S.flow) {
    const [a, b] = k.split('-').map((x) => byId[x]);
    if (!a || !b) continue;
    const on = (!focus || a === focus || b === focus) && (!hl || !hl.set.size || (hl.set.has(a) && hl.set.has(b)));
    const slow = a.jam > 0.5, wet = S.map.crossesRiver(a, b);
    let col = slow ? '#ff8a50' : G[a.T.out].c, op = on ? Math.min(0.95, 0.45 + v * 0.25) : 0.07;
    if (a.sur > 0.6 && !slow) { col = '#9e9e9e'; op *= 0.5; }
    const w = Math.min(6, 1.8 + v * 0.8);
    // fil de couture : tirets
    if (S.tier === 0) h += ln(a, b, col, w, '5 5', op);
    else if (S.tier === 1) h += ln(a, b, '#3e2723', w + 3, '', op * 0.5) + ln(a, b, col, w, '7 3', op);
    else h += ln(a, b, '#6d4c41', w + 7, '2 4', op) + ln(a, b, col, w, '', op);
    if (on && (slow || wet)) { const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; h += `<circle cx="${mx}" cy="${my}" r="9" fill="${slow ? '#bf360c' : '#1e5a8a'}" stroke="#fff8e7" stroke-width="1" stroke-dasharray="2 1.5"/><text x="${mx}" y="${my}" text-anchor="middle" dominant-baseline="central" font-size="10">${slow ? '🐢' : '🌊'}</text>`; }
  }
  Lk.innerHTML = h;
  h = '';
  for (const it of S.items) {
    const f = Math.min(1, it.t / it.dur), x = it.a.x + (it.b.x - it.a.x) * f, y = it.a.y + (it.b.y - it.a.y) * f - (it.fly ? Math.sin(f * Math.PI) * 22 : 0);
    const on = it.fly || !focus || it.a === focus || it.b === focus;
    h += `<g opacity="${on ? 1 : 0.08}">${goodIcon(it.g, x, y, it.fly ? 18 : 15)}${it.q > 1 ? `<text x="${x + 8}" y="${y - 7}" font-size="8" font-weight="900" fill="#fff" stroke="#3e2723" stroke-width="2" paint-order="stroke">×${it.q}</text>` : ''}</g>`;
  }
  It.innerHTML = h;
  // traîneaux
  h = '';
  for (const sa of S.santas) {
    if (sa.x == null) { const p = S.map.at(sa.s); sa.x = p.x; sa.y = p.y; }
    const bump = sa.bump != null && S.gt - sa.bump < 0.3 ? 1.15 : 1, bob = Math.sin(S.gt * 6 + sa.s) * 1.5;
    const img = ASSETS ? `<image href="assets/${sa.who}.svg" x="-30" y="-24" width="60" height="40" filter="url(#vpn-shadow)"/>` : `<text text-anchor="middle" dominant-baseline="central" font-size="30">${sa.who === 'mrs' ? '🤶' : '🎅'}</text><text x="${-18}" y="6" font-size="16">🛷</text>`;
    h += `<g transform="translate(${sa.x} ${sa.y + bob}) scale(${sa.face * bump} ${bump})">${img}</g>`;
  }
  Sl.innerHTML = h;
  h = '';
  S.pops = S.pops.filter((p) => S.gt - p.t0 < (p.big ? 1.8 : 1.2));
  for (const p of S.pops) { const a = (S.gt - p.t0) / (p.big ? 1.8 : 1.2); h += `<text x="${p.x}" y="${p.y - a * 26}" text-anchor="middle" font-size="${p.big ? 12 : 13}" font-weight="900" fill="${p.col}" stroke="#3e2723" stroke-width="2.4" paint-order="stroke" opacity="${1 - a}">${p.txt}</text>`; }
  h += talStrip();
  // maisons : souhait (×2) et, pendant qu'on tient un atelier, ce qu'il rapporterait dans chaque maison
  const dragGift = focus && isGift(focus) ? focus : null;
  if (dragGift && !S.stopPrev) {
    S.stopPrev = new Map();
    const wasTray = dragGift.inTray; dragGift.inTray = false;
    for (const st of S.stops) if (!st.occ || st.occ === dragGift) S.stopPrev.set(st, estimate(new Map([[dragGift, { x: st.x, y: st.y }]])) - S.base);
    dragGift.inTray = wasTray;
  }
  if (!dragGift) S.stopPrev = null;
  let bestSt = null;
  if (S.stopPrev) for (const [st, v] of S.stopPrev) if (!bestSt || v > S.stopPrev.get(bestSt)) bestSt = st;
  const snap = dragGift && !offMap(dragGift) ? stopNear(dragGift, dragGift) : null;
  for (const st of S.stops) {
    const ox = st.x - 150, oy = st.y - 228, ol = Math.hypot(ox, oy) || 1, ux = ox / ol, uy = oy / ol;
    if (st.wish) {
      const wx = Math.max(24, Math.min(276, st.x + ux * 38)), wy = Math.max(16, Math.min(MAPH - 14, st.y + uy * 38)), ok = st.occ && st.occ.t === st.wish;
      h += `<g transform="translate(${wx} ${wy})" opacity="${dragGift && dragGift.t !== st.wish ? 0.4 : 1}"><rect x="-25" y="-14" width="50" height="28" rx="14" fill="${ok ? '#2e7d32' : '#fff2d6'}" stroke="${ok ? '#c8e6c9' : '#a93249'}" stroke-width="1.6" stroke-dasharray="3 2"/>${ASSETS ? `<image href="${bImg(st.wish)}" x="-23" y="-12" width="24" height="24"/>` : `<text x="-10" text-anchor="middle" dominant-baseline="central" font-size="12">${T[st.wish].e}</text>`}<text x="12" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="900" fill="${ok ? '#fff' : '#a93249'}">${ok ? '✓×2' : '×2'}</text></g>`;
    }
    if (S.stopPrev && S.stopPrev.has(st)) {
      const v = S.stopPrev.get(st), isBest = st === bestSt && v > 0.5, lbl = (v >= 0 ? '+' : '−') + fmt(Math.abs(v));
      if (Math.abs(v) < 0.5 && st !== snap) continue;
      const bx = Math.max(26, Math.min(274, st.x - ux * 32)), by = Math.max(14, Math.min(MAPH - 12, st.y - uy * 32));
      h += `<circle cx="${st.x}" cy="${st.y}" r="${st === snap ? 27 : 21}" fill="${isBest ? '#ffd54f55' : '#ffffff22'}" stroke="${st === snap ? '#fff' : isBest ? '#ffd54f' : '#fff8e7'}" stroke-width="${st === snap ? 3 : 2}" stroke-dasharray="4 3"/>`;
      h += `<g transform="translate(${bx} ${by})"><rect x="-25" y="-10" width="50" height="20" rx="10" fill="${isBest ? '#e4b85e' : v > 0.5 ? '#2e7d32' : v < -0.5 ? '#a93249' : '#6d5d52'}" stroke="#fff8e7" stroke-width="1.2"/><text text-anchor="middle" dominant-baseline="central" font-size="10" font-weight="900" fill="${isBest ? '#4a2c12' : '#fff'}">${isBest ? '★ ' : ''}${lbl}</text></g>`;
    }
  }
  // aperçu du gain pendant le glisser (bâtiments hors ateliers)
  if (focus && S.time > 0 && !dragGift) {
    const onMap = !offMap(focus);
    let txt, col;
    const err = onMap ? placeError(focus, focus) : '';
    if (!onMap) { txt = 'lâche ici pour annuler'; col = '#8d6e63'; }
    else if (err) { txt = err; col = '#c62828'; }
    else {
      if (!S.prevT || performance.now() - S.prevT > 90) {
        S.prevT = performance.now();
        const pos = new Map([[focus, { x: focus.x, y: focus.y }]]);
        if (focus.inTray) { focus.inTray = false; S.preview = estimate(pos) - S.base; focus.inTray = true; }
        else S.preview = estimate(pos) - S.base;
      }
      const d = S.preview || 0;
      if (Math.abs(d) < 0.5) { txt = '= pareil'; col = '#6d6d6d'; }
      else { txt = (d > 0 ? '▲ +' : '▼ −') + fmt(Math.abs(d)) + ' 🎁/s'; col = d > 0 ? '#2e7d32' : '#c62828'; }
    }
    const w = Math.max(70, txt.length * 6.4 + 18), x = Math.max(w / 2 + 4, Math.min(300 - w / 2 - 4, focus.x)), y = Math.max(14, focus.y - 66);
    h += `<g transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-12" width="${w}" height="24" rx="12" fill="${col}" stroke="#fff8e7" stroke-width="1.6"/><rect x="${-w / 2 + 3}" y="-9" width="${w - 6}" height="18" rx="9" fill="none" stroke="#fff8e7" stroke-width=".8" stroke-dasharray="3 2" opacity=".8"/><text text-anchor="middle" dominant-baseline="central" font-size="11.5" font-weight="900" fill="#fff">${txt}</text></g>`;
  }
  Fx.innerHTML = h;
  let slot = 0;
  const C = 2 * Math.PI * 26, save = saving();
  for (const n of S.nodes) {
    if (n.inTray && n !== S.drag) { if (S.land) { n.x = TRAYX; n.y = 72 + slot * 48; } else { n.x = 28 + slot * 48; n.y = TRAYY; } slot++; }
    const map = !n.inTray;
    n.g.setAttribute('transform', `translate(${n.x},${n.y})${n === S.drag && S.moved ? ' scale(1.12)' : ''}`);
    const showZone = map || n === S.drag;
    if (n.heat) { n.heat.setAttribute('cx', n.x); n.heat.setAttribute('cy', n.y); n.heat.style.display = showZone ? '' : 'none'; }
    if (n.noise) { n.noise.setAttribute('cx', n.x); n.noise.setAttribute('cy', n.y); n.noise.style.display = n === S.drag || (focus && focus.T.quiet) ? '' : 'none'; }
    if (n.aura) { n.aura.setAttribute('cx', n.x); n.aura.setAttribute('cy', n.y); n.aura.style.display = showZone ? '' : 'none'; }
    const isRel = !focus || n === focus || related(focus, n) || isDeco(focus) || isDeco(n);
    const inHl = hl && hl.set.size && hl.set.has(n);
    n.rc.style.display = n === S.drag || (focus && map && related(focus, n)) || S.infoN === n || (hl && inHl) ? '' : 'none';
    const sleepy = map && n.sur > 0.6;
    let op = 1;
    if (map) { if (focus && !isRel) op = 0.2; else if (hl && hl.set.size && !inHl) op = 0.35; else if (sleepy) op = 0.65; }
    n.g.setAttribute('opacity', op);
    const pulse = n.inTray && n !== S.drag;
    n.halo.setAttribute('class', pulse ? 'halo' : '');
    n.halo.setAttribute('opacity', n === focus || pulse || inHl ? 1 : 0);
    n.halo.setAttribute('stroke', inHl ? '#ff5252' : '#ffe082');
    n.glr.style.display = map && (n.gs > 0.6 || (hl && hl.root === n)) ? '' : 'none';
    n.lv.style.display = n.lvl > 1 ? '' : 'none'; n.lvt.textContent = n.lvl;
    n.up.style.display = canUp(n) && !save ? '' : 'none';
    n.upc.style.display = 'none'; // le prix est dans la fiche (toucher le bâtiment)
    // pile de cadeaux qui attendent le Père Noël
    if (isGift(n)) {
      const k = Math.min(6, Math.floor(n.stock / S.fx.batch));
      if (n.pk !== k) { n.pk = k; let ph = ''; for (let i = 0; i < k; i++) ph += goodIcon('cadeau', -18 - (i % 3) * 8, 16 - Math.floor(i / 3) * 8, 11); n.pile.innerHTML = ph; }
    }
    if (map) {
      const [lab, st] = status(n, L);
      const showLab = lab && LAB_SHOWN.includes(st);
      n.labg.style.display = showLab ? '' : 'none';
      if (showLab) { n.lab.textContent = lab; n.lab.setAttribute('fill', LCOL[st] || '#7a2433'); n.labr.setAttribute('stroke', LCOL[st] || '#a93249'); n.labr.setAttribute('width', lab.length * 5.8 + 14); n.labr.setAttribute('x', -(lab.length * 5.8 + 14) / 2); }
      const pr = isDeco(n) ? 0 : st === 'full' || st === 'wait' ? 1 : n.crafting ? n.prog : 0;
      n.ring.setAttribute('stroke-dasharray', `${pr * C} ${C}`); n.ring.setAttribute('stroke', COL[st] || '#7bd389');
      if (n.ef) { const e = n.wk; n.ef.setAttribute('width', 32 * Math.max(0, Math.min(1, e))); n.ef.setAttribute('fill', e > 0.75 ? '#7bd389' : e > 0.4 ? '#ffb74d' : '#e85a5a'); n.eb.style.display = n.ef.style.display = ''; }
    } else {
      n.labg.style.display = 'none'; n.ring.setAttribute('stroke-dasharray', `0 ${C}`);
      if (n.ef) n.eb.style.display = n.ef.style.display = 'none';
    }
  }
  $('trayTxt').style.display = slot || (S.drag && S.drag.inTray) ? 'none' : '';
  S.hist = S.hist.filter((x) => S.gt - x[0] < 4);
  $('score').innerHTML = '🎁 ' + fmt(S.wallet) + ` <small>/ ${fmt(S.goal)}</small>`;
  const gp = Math.min(1, S.wallet / S.goal);
  $('goalfill').style.width = gp * 100 + '%'; $('goalbar').className = gp > 0.8 ? 'near' : '';
  $('score').style.transform = S.gt - S.bumpT < 0.15 ? 'scale(1.12)' : '';
  const rateNow = S.hist.reduce((s, x) => s + x[1], 0) / 4;
  if (S.gt > 4) S.peak = Math.max(S.peak, rateNow);
  $('rate').textContent = '≈ +' + fmt(rateNow) + ' 🎁/s' + (S.gt < S.hoUntil ? '  🎺×2' : '');
  $('wal').textContent = S.night < 0 ? '🎯 Défi du jour' : '🌙 Nuit ' + (S.night + 1);
  const m = Math.max(0, Math.ceil(S.time));
  $('timer').textContent = '⏱ ' + Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
  const prev = S.chIdx ? chT(S.chIdx - 1) : 0, nx = chT(S.chIdx), fr = Math.min(1, (S.chProg - prev) / (nx - prev));
  $('gring').setAttribute('stroke-dasharray', `${fr * 264} 264`);
  $('cbtn').className = S.pending ? 'on' : '';
  $('gcount').textContent = S.pending;
  $('glab').textContent = S.pending ? 'OUVRIR' : Math.floor(fr * 100) + ' %';
  $('tier').textContent = TIERS[S.tier].e + ' ' + TIERS[S.tier].n;
  const su = $('santaUp'), maxed = S.santaLvl >= SANTA_MAXL;
  su.classList.toggle('can', !maxed && S.wallet >= santaCost() && !S.pending && !save);
  $('santaLvl').textContent = maxed ? 'max' : 'niv. ' + S.santaLvl;
  $('santaCost').textContent = maxed ? `tour ${f1(lapTime())} s` : `⬆ ${fmt(santaCost())} 🎁`;
}

function frame(now) {
  if (!S) return;
  const dt = Math.max(0, Math.min(0.05, (now - S.last) / 1000)) * S.timeScale; // la 1re image peut dater d'avant S.last
  S.last = now;
  if (S.running) {
    S.gt += dt; S.time -= dt; sim(dt);
    if (S.wallet >= S.goal) { S.win = true; render(); finish(false); return; }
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
    score: Math.floor(S.score), win: !!S.win, time: S.gt, goal: S.goal, night: S.night, best: Math.floor(Math.min(S.bestWal, S.goal)), delivered: [...S.delivered], bonuses: S.bon, aborted,
    gifts: S.gifts, peak: S.peak, ups: S.ups, syn: [...S.syn].map((id) => (SYNERGIES.find((c) => c.id === id) || SECRET).n),
    buildings: S.nodes.filter((n) => !n.inTray && !isDeco(n)).length,
  };
  const cb = S.onEnd;
  clearTimeout(S.toastT);
  S = null;
  cb(res);
}

let bound = false;
export async function startRun(bonusIds, onEnd, night = 0, goal = 3000) {
  unlock();
  CRNG = rng('cards-' + todaySeed());
  await assetsReady;
  sv = $('sv'); Bg = $('bg'); Z = $('zones'); Lk = $('links'); It = $('items'); Nd = $('nodes'); Sl = $('sleighs'); Fx = $('fx');
  Bg.innerHTML = Z.innerHTML = Lk.innerHTML = It.innerHTML = Nd.innerHTML = Sl.innerHTML = Fx.innerHTML = '';
  const fx = effects(bonusIds);
  const map = makeMap(todaySeed());
  S = {
    map, nodes: [], items: [], pops: [], hist: [], flow: new Map(), delivered: new Set(), gifts: 0, peak: 0, ups: 0,
    score: 0, wallet: fx.cash, time: DURATION, gt: 0, chProg: 0, chIdx: 0, pending: 0,
    tier: fx.startTier, drag: null, moved: false, downP: null, tap: null, timeScale: 1, picking: false,
    hl: null, infoN: null, infoUntil: 0, infoTick: 0, fx, bon: bonusIds, hoCnt: 0, hoNeed: 15, hoToast: 0, hoUntil: -1, miles: new Set(), bumpT: -1,
    upHint: 0, glHint: 0, santaHint: 0, running: true, onEnd, uid: 0, last: performance.now(), toastT: 0, toastQ: [], toastOn: null, toastAt: 0, raf: 0,
    night, goal, win: false, bestWal: fx.cash, hotte: 0, santaLvl: 1, reindeer: 1, santas: [], lastWant: undefined, preview: null, base: 0, tal: null, syn: new Set(), synFlash: null, talSig: '', stops: map.stops.map((st) => ({ ...st, occ: null })), stopPrev: null,
  };
  if (!bound) { bindInput(); bound = true; }
  drawMap(); layoutTray();
  // départ : 2 ateliers (🪀 et 🧸) déjà là, dans des maisons pas idéales : au joueur d'optimiser
  const central = (kind) => map.patches.filter((p) => p.kind === kind).sort((a, b) => Math.hypot(a.x - 150, a.y - 228) - Math.hypot(b.x - 150, b.y - 228))[0];
  const putOn = (t, from) => {
    // une maison correcte mais pas la meilleure : proche, sans traverser la rivière, pas celle qui rêve de ce jouet
    const sc = (st) => dist(st, from) * (map.crossesRiver(st, from) ? RIVER_MUL : 1);
    const fr = S.stops.filter((st) => !st.occ && st.wish !== t).sort((a, b) => sc(a) - sc(b));
    const st = fr[Math.min(1, fr.length - 1)];
    const n = add(t, st.x, st.y); n.stop = st; st.occ = n; return n;
  };
  const fp = central('forest'), pp = central('pasture');
  add('forest', fp.x, fp.y);
  putOn('woodtoy', fp);
  if (pp) {
    add('farm', pp.x, pp.y);
    let sp = { x: pp.x + (150 - pp.x) * 0.45, y: pp.y + (228 - pp.y) * 0.45 };
    for (let k = 0; k < 6 && (map.distToRiver(sp) < 28 || map.distToRoute(sp) < 30); k++) sp = { x: sp.x + (pp.x - sp.x) * 0.35, y: sp.y + (pp.y - sp.y) * 0.35 };
    add('spin', sp.x, sp.y);
    putOn('plush', sp);
  }
  if (fx.tree) add('tree', 150, 228);
  refreshTal();
  S.santas.push({ s: S.stops[0].s - 40, who: 'santa', face: 1 });
  $('actBon').innerHTML = bonusIds.map((id) => { const b = BONUSES.find((x) => x.id === id); return `<span title="${b.n}">${b.e}</span>`; }).join('');
  $('info').style.display = 'none'; $('pick').style.display = 'none';
  toast(`🎯 Objectif : ${fmt(goal)} 🎁 en poche ! Les améliorations coûtent des 🎁 : investis pour produire plus, puis économise.`);
  setTimeout(() => { if (S && S.running && S.gt < 12) toast('🏠 Tiens 🪀 ou 🧸 : chaque maison affiche ce qu\'il y rapporterait (★ = la meilleure, 💝 = ×2)'); }, 4500);
  S.raf = requestAnimationFrame(frame);
}
