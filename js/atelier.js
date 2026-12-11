// Version « Atelier » : rien à positionner. L'atelier est un réseau de production partagé rangé par étages
// (ressources → transformation → jouets), le 🎅 fait sa tournée sur un ruban et passe devant la maison de chaque atelier de jouets.
// Mêmes règles d'économie que la carte : objectif de 🎁, améliorations payées en 🎁, Chantier, talents et synergies.
import { TYPES as T0, BONUSES, TALENTS, SYNERGIES, SECRET } from './data.js';
// Ressource commune : chaque cadeau a besoin d'un 🎀 ruban, fabriqué par un seul atelier d'Emballage partagé par toutes les bandes.
const T = { ...T0, wrap: { e: '🎀', nm: 'Emballage', kind: 'src', out: 'ruban', cyc: 0.55, cost: 45, grow: 2.2, col: '#7b4fa3' } };
for (const g of ['woodtoy', 'plush', 'train', 'robot']) T[g] = { ...T0[g], in: [...T0[g].in, 'ruban'] };
import { rng } from './map.js';
import { ding, chime, buy, unlock } from './sfx.js';

export const ATELIER = document.body.dataset.mode === 'atelier';
// Page « Stratégies » : écussons brodés gagnés à certains niveaux, 3 maximum par partie
export const STRAT = document.body.dataset.variant === 'strat';
export const MAX_SEWN = Infinity; // plus de limite : chaque écusson atteint est cousu, c'est le prix qui oblige à choisir
// Chaque écusson grandit à CHAQUE niveau au-delà de son palier : pas de plafond, seul le prix freine.
// x(e) = multiplicateur avec e = niveaux au-delà du palier.
// « tous les jouets » = les 4 ateliers de jouets : 🪀 bois, 🧸 peluches, 🚂 trains, 🤖 robots
const ALLT = 'tous les jouets (🪀 🧸 🚂 🤖)';
export const TOY_IMGS = ['woodtoy', 'plush', 'train', 'robot'].map((t) => `<img class="ti" src="assets/b/${t}.svg" alt="">`).join('');
// dans les cartes (HTML) : la liste d'emojis devient de vraies images de boutons
const toyHTML = (s) => s.replace('(🪀 🧸 🚂 🤖)', `<span class="tis">${TOY_IMGS}</span>`);
export const BADGES = [
  { id: 'scierie', v: '🌲 Bois', t: 'forest', lvl: 4, e: '🪚', n: 'Scierie', d: '🪵 ×2, +0,5 par niveau', x: (e) => 2 + 0.5 * e },
  { id: 'jouets', v: '🌲 Bois', t: 'woodtoy', lvl: 5, e: '🎠', n: 'Train de jouets', d: '🪀 valent ×4, +1 par niveau', x: (e) => 4 + e },
  { id: 'laine', v: '🧶 Douceur', t: 'spin', lvl: 4, e: '🧶', n: 'Laine épaisse', d: '2,5 🧣 par pelote 🧶, +0,5 par niveau', x: (e) => 2.5 + 0.5 * e },
  { id: 'ours', v: '🧶 Douceur', t: 'plush', lvl: 4, e: '🐻', n: 'Ours géant', d: '🧸 valent ×4, +1 par niveau', x: (e) => 4 + e },
  { id: 'fourneau', v: '⚙️ Mécanique', t: 'forge', lvl: 4, e: '🏭', n: 'Haut-fourneau', d: '2,5 ⚙️ par 🪨, +0,5 par niveau', x: (e) => 2.5 + 0.5 * e },
  { id: 'lutin', v: '⚙️ Mécanique', t: 'robot', lvl: 2, e: '🦾', n: 'Robot-lutin', d: ALLT + ' ×1,6, +0,2 par niveau', x: (e) => 1.6 + 0.2 * e },
  { id: 'noeud', v: '🎀 Express', t: 'wrap', lvl: 4, e: '🎀', n: 'Nœud express', d: 'le 🎅 ramasse ×3, +1 par niveau', x: (e) => 3 + e },
  { id: 'eclair', v: '🎀 Express', t: 'santa', lvl: 4, e: '⚡', n: 'Tournée éclair', d: 'traîneau ×1,5, +0,25 par niveau', x: (e) => 1.5 + 0.25 * e },
  // voie Rush : vite gagnée, très forte… mais elle se découd au bout de 30 s et libère sa place
  { id: 'rush', v: '🍬 Rush', t: 'farm', lvl: 2, e: '🍬', n: 'Coup de collier', d: ALLT + ' ×3 pendant 30 s, puis l\'écusson se découd (il revient 2 niveaux de 🐑 plus loin)', x: () => 3, temp: 1 },
];
const RUSH_DUR = 30;
const bLvl = (t) => (t === 'santa' ? S.santaLvl : S.b[t] ? S.b[t].lvl : 0);
const bNeed = (b) => (b.temp ? S.rushNext : Math.max(1, b.lvl - ((S.palier && S.palier[b.id]) || 0)));
const slots = () => MAX_SEWN + ((S && S.slots) || 0);
// actif si cousu, ou si son niveau est atteint et qu'il reste une place (ainsi les gains affichés tiennent compte du palier)
const badge = (id) => {
  if (!STRAT || !S) return false;
  if (S.sewn.has(id)) return true;
  const b = BADGES.find((x) => x.id === id);
  return S.sewn.size < slots() && bLvl(b.t) >= bNeed(b);
};
// multiplicateur de l'écusson (1 s'il n'est pas actif)
const bx = (id) => { if (!badge(id)) return 1; const b = BADGES.find((x) => x.id === id); return b.x(Math.max(0, bLvl(b.t) - bNeed(b)) + (S.bBonus || 0)); };
// voie complète : les 2 écussons d'une même voie → tous les ateliers de jouets +30 %
function fullVoie() {
  const on = BADGES.filter((b) => !b.temp && badge(b.id));
  return on.some((b) => on.filter((x) => x.v === b.v).length >= 2);
}
function sewBadges() {
  if (!STRAT) return;
  if (S.sewn.has('rush') && S.gt >= S.rushUntil) { S.sewn.delete('rush'); S.dirty = true; toast(`🍬 Le Coup de collier est fini : il reviendra au niveau ${S.rushNext} de 🐑`); }
  for (const b of BADGES) {
    if (S.sewn.has(b.id) || S.sewn.size >= slots() || bLvl(b.t) < bNeed(b)) continue;
    S.sewn.add(b.id); S.dirty = true; chime(); confetti(30);
    if (b.temp) { S.rushUntil = S.gt + RUSH_DUR * (S.rushMul || 1); S.rushNext += 2; S.rushN++; toast(`🍬 Coup de collier : ${ALLT} ×3 pendant ${RUSH_DUR * (S.rushMul || 1)} s !`); continue; }
    const full = BADGES.filter((x) => x.v === b.v).every((x) => S.sewn.has(x.id));
    toast(full ? `🏆 Voie ${b.v} complète : ${ALLT} +30 % !` : `🏅 Écusson cousu : ${b.e} ${b.n} — ${b.d} !`);
  }
}
// Les bonus de départ liés au placement prennent un sens « atelier »
if (ATELIER) {
  const ALT = {
    boot: { up: 'Transformations (🪡 🔥) 30 % plus rapides', dn: '' },
    bask: { up: 'Le 🎅 ramasse 3 cadeaux de plus par atelier', dn: '' },
    rud: { up: 'Le traîneau du 🎅 va 1,5× plus vite', dn: '' },
    sled: { up: 'Rennes niv. 3 dès le départ', dn: 'Améliorations +30 %' },
    garden: { up: 'Ligne entièrement niv. 2+ : +25 %', dn: '' },
    lots: { up: 'Le 🎅 ramasse 2× plus par passage', dn: 'Production −15 %' },
    tree: { up: 'Tous les ateliers de jouets +15 %', dn: '' },
  };
  for (const b of BONUSES) if (ALT[b.id]) Object.assign(b, ALT[b.id]);
}

const $ = (id) => document.getElementById(id);
const fmt = (v) => (v >= 1e6 ? (v / 1e6).toFixed(1).replace('.', ',').replace(',0', '') + ' M' : v >= 1e4 ? (v / 1e3).toFixed(1).replace('.', ',') + ' k' : Math.floor(v).toLocaleString('fr-FR'));
const f1 = (v) => v.toFixed(1).replace('.', ',');
const pct = (v) => (v >= 0 ? '+' : '−') + Math.round(Math.abs(v) * 100) + ' %';
// Un seul objectif : atteindre GOAL 🎁 le plus vite possible. Pas de limite de temps (sécurité à 20 min).
export const GOAL = Number(new URLSearchParams(location.search).get('goal')) || (STRAT ? 25000000 : 150000);
const MAX_TIME = 20 * 60;
const clock = (t) => { const m = Math.max(0, Math.floor(t)); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
export { clock };
const CH = [6, 18, 36, 60, 95, 140, 200, 280, 380, 500, 650, 850];
// Stratégies : au-delà des premiers paliers, chaque cadeau demande 35 % de plus (sinon production ↑ → cadeaux ↑ → production ↑, sans fin)
const chT = (i) => (i < CH.length ? CH[i] : STRAT ? Math.round(CH[CH.length - 1] * Math.pow(1.35, i - CH.length + 1)) : CH[CH.length - 1] + 250 * (i - CH.length + 1));
const LAP0 = 10, MIN_LAP = 3, SANTA_MAXL = Infinity;
const CAPS = { santa: 1.6, src: 2, trans: 2, val: 1.6, toy: 2, ch: 2 };
const GIFTS = ['woodtoy', 'plush', 'train', 'robot'];
const NM = { bois: 'Bois', laine: 'Laine', minerai: 'Minerai', tissu: 'Tissu', pieces: 'Pièces', ruban: 'Rubans' };
const GE = { bois: '🪵', laine: '🧶', minerai: '🪨', tissu: '🧣', pieces: '⚙️', ruban: '🎀' };
// Ateliers de jouets et bâtiments qu'ils apportent à l'achat. L'ordre est celui des maisons sur la tournée du 🎅 (simulation).
const LINES = [
  { id: 'woodtoy', nm: 'Jouets en bois', chain: ['forest', 'woodtoy'] },
  { id: 'plush', nm: 'Peluches', chain: ['farm', 'spin', 'plush'] },
  { id: 'train', nm: 'Petits trains', chain: ['mine', 'forge', 'train'] },
  { id: 'robot', nm: 'Robots', chain: ['robot'] },
];
// Les nouvelles lignes s'achètent avec les 🎁 : au joueur de choisir quand (ou si) il les ouvre
const LINE_COST = { train: 300, robot: 2000 };
const LINE_NEED = { robot: 'train' };
const lineOk = (id) => !LINE_NEED[id] || !!S.b[LINE_NEED[id]];
const TAL_D = { trans: 'transformations plus rapides' };
const SYN_KEY = 'village-pere-noel/syn-atelier/v1';
const known = () => { try { return JSON.parse(localStorage.getItem(SYN_KEY)) || []; } catch (e) { return []; } };

let S = null, CRNG = null;

function effects(b) {
  const h = (id) => b.includes(id);
  return {
    cad: h('cad') ? 1.25 : 1, proc: h('boot') ? 1.3 : 1, cash: h('cash') ? 150 : 0, hotte: h('bask') ? 3 : 0, bell: h('bell') ? 0.15 : 0,
    santa: h('rud') ? 1.5 : 1, costMul: (h('elf') ? 0.7 : 1) * (h('sled') ? 1.3 : 1), maxL: Infinity, // pas de niveau max : c'est le prix (×2,8 à ×3,3 par niveau) qui freine
    startSanta: h('sled') ? 3 : 1, garden: h('garden'), lots: h('lots'), tree: h('tree'), gold: h('gold'), ho: h('ho'), rainbow: h('rainbow'), chMul: h('archi') ? 2 : 1,
  };
}

// ---------- talents / synergies (niveaux des ateliers de jouets)
const step = (L) => (L <= 0 ? 0 : (1 - Math.pow(0.72, L)) / 0.28);
function calcTal(bump) {
  const L = {}, add = {}, tal = {}, syn = {};
  for (const t of GIFTS) L[t] = S.b[t] ? S.b[t].lvl + (bump === t ? 1 : 0) : 0;
  for (const t of GIFTS) { if (!L[t]) continue; const v = TALENTS[t].per * step(L[t]); tal[t] = v; add[TALENTS[t].k] = (add[TALENTS[t].k] || 0) + v; }
  for (const c of STRAT ? [] : SYNERGIES) { const m = Math.max(0, Math.min(L[c.a], L[c.b]) - 1); syn[c.id] = m; if (m) add[c.k] = (add[c.k] || 0) + c.per * m; }
  const secret = !STRAT && GIFTS.every((t) => L[t] >= SECRET.need), mul = {};
  for (const k of Object.keys(CAPS)) mul[k] = Math.min(STRAT ? Infinity : CAPS[k], (1 + (add[k] || 0)) * (secret && ['santa', 'src', 'val'].includes(k) ? 1.25 : 1));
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
    const k = known();
    try { localStorage.setItem(SYN_KEY, JSON.stringify([...new Set([...k, ...found.map((c) => c.id)])])); } catch (e) { /* rien */ }
    const c = found[found.length - 1];
    toast(`✨ Synergie : ${c.n} — ${c.d} !`); chime(); S.dirty = true;
  }
}

// ---------- règles
// Stratégies : au-delà du niveau ~12, chaque niveau donne +20 % (au lieu de +0,6 fixe, devenu négligeable face au prix)
const lvlSpd = (n) => { const lin = 1 + 0.6 * (n.lvl - 1); return STRAT ? Math.max(lin, Math.pow(1.2, n.lvl - 1)) : lin; };
// rendement : 🧣 ou ⚙️ fabriqués par ressource consommée (les écussons de transformation ne font PAS consommer plus)
const yieldOf = (t) => (t === 'spin' ? bx('laine') : t === 'forge' ? bx('fourneau') : 1);
// Stratégies : prix qui montent doucement (×1,6 par niveau) pour qu'on puisse pousser une voie très loin
const COST_GROW_STRAT = 1.6;
const cost = (n) => Math.round(T[n.t].cost * Math.pow(STRAT ? COST_GROW_STRAT : (T[n.t].grow || 2) + 0.8, n.lvl - 1) * S.fx.costMul * TM('cost') * (S.cheap ? (S.cheap[n.t] || 1) * S.cheapAll : 1));
const santaSpeed = () => S.fx.santa * Math.pow(1.25, S.santaLvl - 1) * S.reindeer * TM('santa') * bx('eclair');
const LAPMIN = () => (STRAT ? 0.4 : MIN_LAP);
const lapTime = () => Math.max(LAPMIN(), LAP0 / santaSpeed());
const santaCost = () => Math.round(50 * Math.pow(STRAT ? 1.8 : 2.5, S.santaLvl - 1) * S.fx.costMul * TM('cost') * (S.cheapAll || 1));
// ce que le 🎅 ramasse par passage dans une maison (ne dépend pas du nombre d'ateliers)
const gcap = (t) => (4 + S.b[t].lvl + S.hotte + S.fx.hotte) * (S.fx.lots ? 2 : 1) * bx('noeud');
function giftVal(t) {
  let v = T[t].val;
  if (S.fx.gold) { if (t === 'woodtoy') v = 5; else if (v >= 40) v *= 1.5; }
  if (S.valB) v *= (S.valB[t] || 1) * (S.valAll || 1);
  if (t === 'woodtoy') v *= bx('jouets');
  if (t === 'plush') v *= bx('ours');
  return v * TM('val');
}
const lineOf = (t) => LINES.find((l) => l.chain.includes(t));
function capOf(n) {
  const k = T[n.t].kind, line = lineOf(n.t);
  let m = S.fx.cad * lvlSpd(n) * n.cnt / T[n.t].cyc;
  if (k === 'src') m *= TM('src');
  if (k === 'proc') m *= TM('trans') * S.fx.proc;
  if (k === 'gift') { if (n.t === 'woodtoy' || n.t === 'plush') m *= TM('toy'); if (S.fx.tree) m *= 1.15; }
  if (S.fx.lots) m *= 0.85;
  if (S.fx.garden && line.chain.every((t) => S.b[t] && S.b[t].lvl >= 2)) m *= 1.25;
  if (STRAT) {
    if (n.t === 'forest') m *= bx('scierie');
    if (k === 'gift') m *= bx('lutin') * bx('rush');
    if (k === 'gift' && fullVoie()) m *= 1.3;
  }
  if (S.mulB && S.mulB[n.t]) m *= S.mulB[n.t];
  if (T[n.t].out && S.pump[T[n.t].out]) m *= 1 + S.pump[T[n.t].out];
  if (S.gt < S.hoUntil) m *= 2;
  return m;
}
// Débits en régime établi : les ressources partagées sont réparties au prorata de la demande
function flows() {
  const B = Object.values(S.b), cap = {}, out = {}, share = {};
  const work = {};
  for (const n of B) { work[n.t] = capOf(n); cap[n.t] = work[n.t] * yieldOf(n.t); }
  const supply = (g) => B.filter((n) => T[n.t].out === g).reduce((s, n) => s + (out[n.t] || 0), 0);
  const demand = (g) => B.filter((n) => T[n.t].in && T[n.t].in.includes(g)).reduce((s, n) => s + work[n.t], 0);
  for (const n of B) if (T[n.t].kind === 'src') out[n.t] = cap[n.t];
  for (const kind of ['proc', 'gift']) {
    for (const g of new Set(B.filter((n) => T[n.t].kind === kind).flatMap((n) => T[n.t].in))) { const d = demand(g); share[g] = d ? Math.min(1, supply(g) / d) : 1; }
    for (const n of B) if (T[n.t].kind === kind) out[n.t] = cap[n.t] * Math.min(...T[n.t].in.map((g) => share[g]));
  }
  const used = {};
  for (const n of B) if (T[n.t].kind === 'src' || T[n.t].kind === 'proc') { const g = T[n.t].out, d = demand(g), s = supply(g); used[n.t] = s ? Math.min(1, d / s) : 0; }
  const dem = {}; for (const g of Object.keys(GE)) dem[g] = demand(g);
  return { cap, out, share, used, dem };
}
function estimate() {
  const F = flows(), lap = lapTime();
  let tot = 0;
  for (const t of GIFTS) if (S.b[t]) tot += Math.min(F.out[t], (gcap(t) * S.santas) / lap) * giftVal(t) * (S.wish === t ? 2 : 1);
  return tot;
}
// gain (🎁/s) d'une modification, mesuré puis annulé
function gainOf(apply, undo) { const a = estimate(); apply(); refreshTalQuiet(); const b = estimate(); undo(); refreshTalQuiet(); return b - a; }
function refreshTalQuiet() { S.tal = calcTal(); }

// ---------- actions
function tryUp(t) {
  const n = S.b[t]; if (!n || !S.running) return;
  const el = document.querySelector(`.bn[data-t="${t}"]`);
  if (n.lvl >= S.fx.maxL) { popAt(el, 'niveau max', 'gold'); return; }
  const c = cost(n);
  if (S.wallet < c) { popAt(el, `encore ${fmt(c - S.wallet)} 🎁 à gagner`, 'no'); el && el.classList.remove('shake'); void (el && el.offsetWidth); el && el.classList.add('shake'); return; }
  S.wallet -= c; n.lvl++; S.ups++; buy(); S.spent[t] = (S.spent[t] || 0) + c;
  const tl = TALENTS[t];
  popAt(el, `Niv. ${n.lvl} ⬆` + (tl ? ` ${tl.e} ${pct(calcTal().tal[t])}` : ''), 'ok');
  refreshTal(); S.gainT = 0;
}
function upSanta() {
  if (!S || !S.running) return;
  if (S.santaLvl >= SANTA_MAXL || lapTime() <= LAPMIN() + 0.01) { toast('🦌 Le traîneau va déjà au maximum !'); return; }
  const c = santaCost();
  if (S.wallet < c) { toast(`🦌 Encore ${fmt(c - S.wallet)} 🎁 à gagner`); return; }
  S.wallet -= c; S.santaLvl++; S.ups++; buy(); S.spent.santa = (S.spent.santa || 0) + c;
  toast(`🦌 Rennes niv. ${S.santaLvl} : un tour en ${f1(lapTime())} s`); S.gainT = 0;
}
function buyLine(id) {
  if (!S || !S.running || S.b[id] || !lineOk(id)) return;
  const c = LINE_COST[id], el = document.querySelector(`[data-buy="${id}"]`);
  if (S.wallet < c) { popAt(el, `encore ${fmt(c - S.wallet)} 🎁 à gagner`, 'no'); return; }
  S.wallet -= c; S.ups++; buy(); chime(); S.spent[id] = (S.spent[id] || 0) + c;
  applyCard({ k: 'line', line: id }); refreshTal(); S.dirty = true; S.gainT = 0;
  toast(`🧵 Nouvel atelier : ${T[id].e} ${LINES.find((l) => l.id === id).nm} !`);
}
function toast(m) {
  const t = $('toast'); t.textContent = m; t.style.opacity = 1;
  clearTimeout(S.toastT); S.toastT = setTimeout(() => { t.style.opacity = 0; }, 2200);
}
function popAt(el, txt, kind) {
  if (!el) return;
  const r = el.getBoundingClientRect(), host = $('app').getBoundingClientRect();
  const p = document.createElement('div'); p.className = 'apop ' + (kind || ''); p.textContent = txt;
  p.style.left = r.left - host.left + r.width / 2 + 'px'; p.style.top = r.top - host.top + 'px';
  $('app').appendChild(p); setTimeout(() => p.remove(), 1300);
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

// ---------- Chantier
function pool() {
  const L = [], has = (t) => !!S.b[t];
  if (lapTime() > LAPMIN() + 0.01) L.push({ w: 4, ic: '🦌', ti: 'Renne en plus', de: `Le 🎅 va 20 % plus vite (tour en ${f1(Math.max(LAPMIN(), lapTime() / 1.2))} s)`, k: 'reindeer' });
  else L.push({ w: 4, ic: '🎒', ti: 'Hotte plus grande', de: 'Le 🎅 ramasse 3 cadeaux de plus par atelier', k: 'hotte' });
  for (const t of ['wrap', 'forest', 'farm', 'mine', 'spin', 'forge', 'woodtoy', 'plush', 'train', 'robot']) {
    const n = S.b[t]; if (!n || n.cnt >= 3) continue;
    L.push({ w: T[t].kind === 'gift' ? 2 : 3, ic: t, ti: `${T[t].nm} ×${n.cnt + 1}`, de: `Un ${T[t].e} de plus : sa production ${n.cnt === 1 ? 'double' : 'augmente de moitié'}`, k: 'cnt', t });
  }
  if (S.chIdx >= 4 && S.santas < 2) L.push({ must: 1, w: 4, ic: '🤶', ti: 'Mère Noël', de: 'Un 2ᵉ traîneau : chaque maison est vidée 2× plus souvent', k: 'mrs', nw: 1 });
  return L;
}
// ---------- cadeaux à raretés (page Stratégies) : 3 bonus tirés au hasard, chacun avec sa rareté.
// Une rareté haute n'est pas forcément utile : beaucoup de bonus visent un bâtiment ou une voie précis.
export const RAR = [
  { id: 'c', n: 'Commun', w: 58 }, { id: 'r', n: 'Rare', w: 28 }, { id: 'e', n: 'Épique', w: 11 }, { id: 'l', n: 'Légendaire', w: 3 },
];
const BLD = ['wrap', 'forest', 'farm', 'mine', 'spin', 'forge'], TOYS = ['woodtoy', 'plush', 'train', 'robot'];
// Réserve de bonus : de nombreuses familles, pondérées (w), qui évoluent avec la partie.
// Les « Coup de pouce » ne sont plus qu'une famille parmi d'autres ; les bonus de niveau grandissent avec le bâtiment.
const VOIES = { '🌲 Bois': ['forest', 'woodtoy'], '🧶 Douceur': ['farm', 'spin', 'plush'], '⚙️ Mécanique': ['mine', 'forge', 'robot'], '🎀 Express': ['wrap'] };
function poolRar() {
  const P = { c: [], r: [], e: [], l: [] }, has = (t) => !!S.b[t], prodSec = (sec) => Math.round(Math.max(200, estimate() * sec));
  const add = (r, c) => P[r].push({ w: 1, ...c, rar: r });
  const built = [...BLD, ...TOYS].filter(has), nc = (t) => (has(t) ? '' : ' (pas encore construit !)');
  const freeN = (t) => Math.min(3, 1 + Math.floor(S.b[t].lvl / 10));
  // garde-fous : un même multiplicateur ne se cumule pas à l'infini sur la même cible
  const mulOk = (t, lim) => (S.mulB[t] || 1) < lim, valOk = (t, lim) => (S.valB[t] || 1) < lim, cheapOk = (t) => (S.cheap[t] || 1) > 0.5;
  // communs
  if (lapTime() > LAPMIN() + 0.01) add('c', { ic: '🦌', ti: 'Renne en plus', de: 'Le traîneau va 20 % plus vite', k: 'reindeer' });
  add('c', { ic: '🎒', ti: 'Hotte plus grande', de: 'Le 🎅 ramasse 3 cadeaux de plus par maison', k: 'hotte' });
  add('c', { ic: '🎁', ti: 'Petit sac de cadeaux', de: 'Des 🎁 tout de suite', k: 'cash', amt: prodSec(8) });
  for (const t of BLD) if (mulOk(t, 2)) add('c', { w: 0.35, ic: t, ti: `Coup de pouce ${T[t].e}`, de: `${T[t].nm} produit +30 %${nc(t)}`, k: 'mul', t, f: 1.3 });
  for (const t of built) if (cheapOk(t)) add('c', { w: 0.18, ic: t, ti: `Soldes ${T[t].e}`, de: `Les améliorations de ${T[t].nm} coûtent 25 % moins cher`, k: 'cheap', t, f: 0.75 });
  add('c', { ic: '❄️', ti: 'Flocons magiques', de: 'La jauge « Hue ! » redescend 2× moins vite', k: 'hueslow' });
  add('c', { ic: '💌', ti: 'Lettre bavarde', de: 'Les lettres ×2 durent 10 s de plus', k: 'wishlong' });
  // rares
  for (const t of built) if (S.b[t].cnt < 3) add('r', { w: 0.5, ic: t, ti: `${T[t].nm} ×${S.b[t].cnt + 1}`, de: `Un ${T[t].e} de plus`, k: 'cnt', t });
  for (const t of built) { const k = freeN(t); add('r', { w: 0.5, ic: t, ti: `${k > 1 ? k + ' niveaux gratuits' : 'Niveau gratuit'} ${T[t].e}`, de: `${T[t].nm} +${k} niveau${k > 1 ? 'x' : ''} sans payer`, k: 'lvl', t, n: k }); }
  for (const t of TOYS) if (valOk(t, 1.5)) add('r', { w: 0.4, ic: t, ti: `${T[t].nm} vernis`, de: `Les ${T[t].e} valent ×1,5${nc(t)}`, k: 'val', t, f: 1.5 });
  add('r', { ic: '🎁', ti: 'Gros sac de cadeaux', de: 'Des 🎁 tout de suite', k: 'cash', amt: prodSec(18) });
  add('r', { ic: '🌠', ti: 'Pluie d\'étoiles', de: 'Les étoiles filantes ⭐ font ×3 au lieu de ×2', k: 'starx' });
  if (S.cheapAll > 0.6) add('r', { ic: '🏷️', ti: 'Grand marché', de: 'Toutes les améliorations coûtent 15 % moins cher', k: 'cheapall', f: 0.85 });
  // épiques : souvent très forts… pour UNE voie
  if (S.santas < 2) add('e', { ic: '🤶', ti: 'Mère Noël', de: 'Un 2ᵉ traîneau : maisons vidées 2× plus souvent', k: 'mrs' });
  for (const t of TOYS) if (valOk(t, 2.5)) add('e', { w: 0.4, ic: t, ti: `${T[t].nm} en or`, de: `Les ${T[t].e} valent ×2,5${nc(t)}`, k: 'val', t, f: 2.5 });
  for (const t of BLD) if (mulOk(t, 2)) add('e', { w: 0.3, ic: t, ti: `Turbo ${T[t].e}`, de: `${T[t].nm} produit ×2${nc(t)}`, k: 'mul', t, f: 2 });
  for (const b of BADGES) if (!b.temp && !S.sewn.has(b.id) && bNeed(b) > 1) add('e', { w: 0.5, ic: b.e, ti: `Patron ${b.n}`, de: `L'écusson ${b.e} ${b.n} (${b.v}) arrive 2 niveaux plus tôt`, k: 'palier', id: b.id, voie: b.v });
  for (const [v, ts] of Object.entries(VOIES)) { const own = ts.filter(has); if (own.length) add('e', { w: 0.6, ic: v.split(' ')[0], ti: `Chaîne d'or ${v}`, de: `Toute la voie ${v} (${own.map((t) => T[t].e).join(' ')}) +2 niveaux`, k: 'chain', ts: own }); }
  for (const t of TOYS) if (has(t) && S.b[t].cnt >= 3) add('e', { w: 0.4, ic: t, ti: `Atelier jumeau ${T[t].e}`, de: `Un ${T[t].e} de plus, même au-delà de 3`, k: 'cnt', t });
  // légendaires
  add('l', { ic: '🍬', ti: 'Sucre d\'orge géant', de: 'Le Coup de collier dure 2× plus longtemps', k: 'rushlong' });
  add('l', { ic: '🧵', ti: 'Fil d\'or', de: 'Tous tes écussons comptent +1 niveau de force', k: 'fil' });
  if ((S.valAll || 1) < 1.5) add('l', { ic: '⭐', ti: 'Étoile du berger', de: 'Chaque jouet livré vaut ×1,5 : ' + ALLT, k: 'allval' });
  add('l', { ic: '🌅', ti: 'Matin de Noël', de: 'Tous tes bâtiments +1 niveau', k: 'alllvl' });
  if (S.cheapAll > 0.6) add('l', { ic: '💸', ti: 'Prix cassés', de: 'Toutes les améliorations coûtent 35 % moins cher', k: 'cheapall', f: 0.65 });
  return P;
}
function drawRar() {
  const P = poolRar(), out = [], seen = new Set();
  const R = rng('strat-v1/gift' + (S.drawn = (S.drawn || 0) + 1));
  // plus la partie avance, plus les raretés hautes sortent souvent
  const p = Math.min(1, (S.drawn - 1) / 14), W = { c: 58 - 28 * p, r: 28 + 8 * p, e: 11 + 14 * p, l: 3 + 6 * p };
  const tot = W.c + W.r + W.e + W.l, recent = S.recent || new Set();
  // 8 candidates dans l'ordre du rng de ce cadeau, puis pickGood garde les 3 premières utiles (voir drawCards)
  for (let i = 0; i < 8; i++) {
    let x = R() * tot, ri = 0;
    for (; ri < RAR.length - 1; ri++) { x -= W[RAR[ri].id]; if (x <= 0) break; }
    for (let k = ri; k >= 0; k--) {
      let L = P[RAR[k].id].filter((c) => !seen.has(c.ti));
      const fresh = L.filter((c) => !recent.has(c.ti)); if (fresh.length) L = fresh; // pas les mêmes qu'aux 2 derniers cadeaux
      if (!L.length) continue;
      let y = R() * L.reduce((a, c) => a + c.w, 0), j = 0;
      for (; j < L.length - 1; j++) { y -= L[j].w; if (y <= 0) break; }
      seen.add(L[j].ti); out.push(L[j]); break;
    }
  }
  const keep = pickGood(out);
  S.recentQ = [...(S.recentQ || []), keep.map((c) => c.ti)].slice(-2); S.recent = new Set(S.recentQ.flat());
  return keep;
}
// Tri d'un tirage : aucune carte qui fait perdre des 🎁 (un atelier de plus prend les ressources de la Réserve commune
// aux autres), et au moins 2 cartes qui rapportent tout de suite. Les candidates arrivent dans l'ordre du rng du tirage :
// on garde les 3 premières utiles dans cet ordre. Ce tri dépend de l'état du village (c'est voulu), mais il ne tire
// aucun nombre aléatoire : le tirage suivant reste le même pour tout le monde.
const LATER = ['rushlong', 'palier', 'cheap', 'cheapall', 'hueslow', 'wishlong', 'starx']; // « effet plus tard » (Stratégies)
function pickGood(cand, out = []) {
  const min = Math.max(1, estimate() * 0.01), ti = new Set(out.map((c) => c.ti));
  const gain = (c) => { if (!('g' in c)) c.g = gainOf(() => applyCard(c), () => applyCard(c, true)); return c; };
  cand = cand.filter((c) => !ti.has(c.ti)).map(gain); out.forEach(gain);
  const bon = (c) => c.k === 'cash' || c.g > min, nb = () => out.filter(bon).length;
  const ok = cand.filter((c) => bon(c) || (LATER.includes(c.k) && c.g > -0.5));
  out.push(...ok.slice(0, Math.max(0, 3 - out.length)));
  // moins de 2 cartes qui rapportent : les « effet plus tard » laissent la place aux bonnes suivantes, puis aux cartes sûres
  let extra = ok.filter((c) => bon(c) && !out.includes(c));
  if (nb() + extra.length < 2) extra = extra.concat(safeCards().filter((c) => bon(c) && !out.some((o) => o.ti === c.ti)));
  while (nb() < 2 && extra.length) {
    const x = extra.shift();
    if (out.length < 3) { out.push(x); continue; }
    let i = out.length - 1; while (bon(out[i])) i--;
    out[i] = x;
  }
  // on complète avec les moins mauvaises à ≈ 0, jamais avec une carte qui fait perdre des 🎁
  out.push(...cand.filter((c) => !out.includes(c) && c.g >= -0.5).sort((a, b) => b.g - a.g).slice(0, Math.max(0, 3 - out.length)));
  return out;
}
// cartes « sûres » : les 2 meilleures parmi « niveau gratuit » et « atelier offert » (comme le ★), puis un sac de cadeaux.
// Valeurs modestes pour ne pas changer l'équilibre : atelier offert seulement s'il coûte moins de ~8 s de production, sac ≈ 4 s.
function safeCards() {
  const E = estimate();
  const lv = Object.keys(S.b).map((t) => ({ ic: t, ti: `Niveau gratuit ${T[t].e}`, de: `${T[t].nm} gagne 1 niveau sans payer`, k: 'lvl', t, n: 1 }))
    .concat(LINES.filter((l) => !S.b[l.id] && LINE_COST[l.id] <= E * 8 && lineOk(l.id)).map((l) => ({ ic: l.id, ti: `Atelier offert ${T[l.id].e}`, de: `${l.nm} : nouvel atelier sans payer`, k: 'line', line: l.id })));
  lv.forEach((c) => { c.g = gainOf(() => applyCard(c), () => applyCard(c, true)); }); lv.sort((a, b) => b.g - a.g);
  const L = [...lv.slice(0, 2), { ic: '🎁', ti: 'Sac de cadeaux', de: 'Quelques secondes de production d\'un coup', k: 'cash', amt: Math.round(Math.max(100, E * 4)), g: 0 }];
  return STRAT ? L.map((c) => ({ ...c, rar: c.k === 'cash' ? 'c' : 'r' })) : L;
}
function drawCards() {
  // Tirage n°k : un seul rng par tirage, seedé par son numéro, donc identique pour tout le monde quel que soit le rythme.
  // On y prend jusqu'à 8 candidates (dans l'ordre du rng), puis pickGood garde les 3 premières utiles.
  const L = pool(), m = L.find((c) => c.must), rest = L.filter((c) => !c.must), cand = [];
  const R = rng('atelier-v1/ch' + (S.drawn = (S.drawn || 0) + 1));
  while (cand.length < 8 && rest.length) {
    const tw = rest.reduce((s, c) => s + c.w, 0);
    let r = R() * tw, i = 0;
    for (; i < rest.length - 1; i++) { r -= rest[i].w; if (r <= 0) break; }
    cand.push(rest[i]); rest.splice(i, 1);
  }
  return pickGood(cand, m ? [m] : []);
}
function applyCard(c, undo) {
  const s = undo ? -1 : 1;
  if (c.k === 'reindeer') S.reindeer *= undo ? 1 / 1.2 : 1.2;
  if (c.k === 'hotte') S.hotte += 3 * s;
  if (c.k === 'mrs') S.santas += s;
  if (c.k === 'cnt') S.b[c.t].cnt += s;
  if (c.k === 'cash') S.wallet += c.amt * s;
  if (c.k === 'mul') { S.mulB[c.t] = (S.mulB[c.t] || 1) * (undo ? 1 / c.f : c.f); }
  if (c.k === 'val') { S.valB[c.t] = (S.valB[c.t] || 1) * (undo ? 1 / c.f : c.f); }
  if (c.k === 'allval') S.valAll *= undo ? 1 / 1.5 : 1.5;
  if (c.k === 'lvl') S.b[c.t].lvl += (c.n || 1) * s;
  if (c.k === 'cheap') { S.cheap[c.t] = (S.cheap[c.t] || 1) * (undo ? 1 / c.f : c.f); }
  if (c.k === 'cheapall') S.cheapAll *= undo ? 1 / c.f : c.f;
  if (c.k === 'hueslow') S.hueDecay = (S.hueDecay || 1) * (undo ? 2 : 0.5);
  if (c.k === 'wishlong') S.wishDur = (S.wishDur || 15) + 10 * s;
  if (c.k === 'starx') S.starMul = (S.starMul || 2) + s;
  if (c.k === 'chain') for (const t of c.ts) if (S.b[t]) S.b[t].lvl += 2 * s;
  if (c.k === 'alllvl') for (const n of Object.values(S.b)) n.lvl += s;
  if (c.k === 'rushlong') S.rushMul = (S.rushMul || 1) * (undo ? 0.5 : 2);
  if (c.k === 'fil') S.bBonus += s;
  if (c.k === 'palier') S.palier[c.id] = (S.palier[c.id] || 0) + 2 * s;
  if (c.k === 'line') { const l = LINES.find((x) => x.id === c.line); for (const t of l.chain) { if (undo) delete S.b[t]; else if (!S.b[t]) S.b[t] = { t, lvl: 1, cnt: 1, stock: 0, dbl: 0 }; } }
}
// Stratégies : les cadeaux s'accumulent et s'ouvrent par série de 3 (ou quand on touche 🔨), pour moins couper la partie
const BATCH = 3;
// Anti-tap à l'aveugle : la boîte et les cartes ignorent les taps 600 ms après leur apparition.
// Pour les cartes, le délai est relancé tant que l'enfant continue de taper en rafale : il faut lever le doigt pour choisir.
const PICK_LOCK = 600;
const lockPick = (k = 'pickLock') => { if (S) S[k] = performance.now() + PICK_LOCK; };
const pickLocked = (k = 'pickLock') => !!S && performance.now() < S[k];
function openPick() {
  if (!S || !S.pending || S.picking || !S.running) return;
  S.picking = true; S.timeScale = STRAT ? 0 : 0.12;
  const C = $('cards'); C.innerHTML = '';
  if (STRAT) {
    const box = $('giftBox'); box.className = 'giftbox'; box.style.display = '';
    if (!S.batch) { S.batch = true; S.batchN = S.pending; S.batchI = 0; }
    S.batchI++;
    $('pickTitle').textContent = S.batchN > 1 ? `🎁 Cadeau ${S.batchI} sur ${S.batchN}` : '🎁 Tu as gagné un cadeau !'; $('pickSub').textContent = '⏸ Le temps est arrêté';
    lockPick('boxLock');
    box.onclick = () => {
      if (box.classList.contains('open') || pickLocked('boxLock')) return;
      box.classList.add('open'); chime(); confetti(26);
      setTimeout(() => { box.style.display = 'none'; $('pickTitle').textContent = '🎁 Choisis ton bonus'; showCards(drawRar()); }, 520);
    };
    $('pick').style.display = 'flex';
    return;
  }
  showCards(drawCards());
  $('pick').style.display = 'flex';
}
// ---------- explication d'un bonus : ce qu'il touche, et pourquoi il rapporte (ou pas) maintenant
function perToy() {
  const F = flows(), lap = lapTime(), r = {};
  for (const t of GIFTS) if (S.b[t]) r[t] = Math.min(F.out[t], (gcap(t) * S.santas) / lap) * giftVal(t) * (S.wish === t ? 2 : 1);
  return r;
}
function cardTargets(c) {
  if (c.k === 'cheap') return [c.t];
  if (c.k === 'chain') return c.ts;
  if (c.k === 'alllvl' || c.k === 'cheapall') return Object.keys(S.b);
  if (['hueslow', 'wishlong', 'starx'].includes(c.k)) return [];
  if (['mul', 'cnt', 'lvl', 'val'].includes(c.k)) return [c.t];
  if (c.k === 'palier') return [BADGES.find((b) => b.id === c.id).t];
  if (c.k === 'rushlong') return ['farm'];
  if (c.k === 'allval') return GIFTS.filter((t) => S.b[t]);
  if (c.k === 'fil') return [...S.sewn].map((id) => BADGES.find((b) => b.id === id).t);
  if (['reindeer', 'hotte', 'mrs'].includes(c.k)) return ['santa'];
  return [];
}
function whyCard(c, g) {
  if (c.k === 'cheap') return `Chaque amélioration de ${T[c.t].e} ${T[c.t].nm} coûtera moins cher : idéal si c'est ta voie, inutile sinon.`;
  if (c.k === 'cheapall') return 'Toutes tes améliorations (et les rennes) coûteront moins cher jusqu\'à la fin de la partie.';
  if (c.k === 'hueslow') return 'Quand tu tapes sur « Hue ! », les rennes restent rapides plus longtemps. Utile si tu tapes souvent.';
  if (c.k === 'wishlong') return 'Les lettres au Père Noël (un jouet ×2) durent 25 s au lieu de 15 s.';
  if (c.k === 'starx') return 'Quand tu attrapes une étoile filante ⭐, tous les jouets rapportent ×3 au lieu de ×2 pendant 8 s.';
  if (c.k === 'chain') return `Tous les bâtiments de la voie (${c.ts.map((t) => T[t].e).join(' ')}) gagnent 2 niveaux d'un coup, et rapprochent leurs écussons.`;
  if (c.k === 'alllvl') return 'Chacun de tes bâtiments gagne 1 niveau gratuitement.';
  if (c.k === 'line') return `${T[c.line].e} ${LINES.find((l) => l.id === c.line).nm} s'installe tout de suite, sans dépenser tes 🎁.`;
  const F = flows(), t = c.t, n = t && S.b[t];
  const users = (gd) => Object.keys(S.b).filter((x) => T[x].in && T[x].in.includes(gd)).map((x) => T[x].e).join(' ');
  if (c.k === 'cash') return `Ajoute ${fmt(c.amt)} 🎁 à ton compteur tout de suite : tu te rapproches de l'objectif et tu peux acheter plus vite.`;
  if (['reindeer', 'hotte', 'mrs'].includes(c.k)) {
    const what = c.k === 'reindeer' ? 'Le traîneau passe plus souvent devant les maisons.' : c.k === 'hotte' ? 'Le 🎅 emporte plus de cadeaux à chaque passage.' : 'Un 2ᵉ traîneau passe devant les maisons.';
    return what + (g > 0.5 ? ' Utile : des cadeaux attendent dans les maisons 📦.' : ' Mais les maisons sont déjà vidées à temps : ça ne rapporte rien pour l\'instant.');
  }
  if (c.k === 'palier') { const b = BADGES.find((x) => x.id === c.id); const who = b.t === 'santa' ? '🦌 Rennes' : T[b.t].e; return `L'écusson ${b.e} ${b.n} (${b.d}) arrivera au niveau ${bNeed(b) - 2} de ${who} au lieu de ${bNeed(b)}. Intéressant seulement si tu montes ${who}.`; }
  if (c.k === 'rushlong') return 'Le prochain Coup de collier 🍬 (🐑 Bergerie) durera 2× plus longtemps.';
  if (c.k === 'allval') return 'Pas seulement les jouets en bois : les 4 ateliers de jouets rapportent 1,5× plus de 🎁 par jouet livré.';
  if (c.k === 'fil') return 'Tous tes écussons cousus deviennent aussi forts que s\'ils avaient un niveau de plus.';
  if (!n) return `${T[t].e} ${T[t].nm} n'est pas encore construit : ce bonus ne servira que si tu l'achètes.`;
  const kind = T[t].kind, out = T[t].out;
  if (c.k === 'val') return `Chaque ${T[t].e} livré rapportera plus de 🎁. ` + (F.out[t] < 0.3 ? `Mais ${T[t].e} fabrique très peu pour l'instant : effet faible.` : 'Plus tu as de ' + T[t].e + ', plus c\'est fort.');
  const act = c.k === 'mul' ? `${T[t].e} ${T[t].nm} travaillera plus vite` : c.k === 'cnt' ? `Un 2ᵉ ${T[t].e} ${T[t].nm} : sa production double` : `${T[t].e} ${T[t].nm} gagne un niveau`;
  const role = kind === 'gift' ? `(il fabrique des ${T[t].e}, ${T[t].val} 🎁 pièce)` : `(il fabrique ${NM[out]} ${GE[out]} pour ${users(out) || 'personne'})`;
  const lack = kind !== 'src' && F.out[t] < F.cap[t] * 0.9 && T[t].in.reduce((a, x) => (F.share[x] < F.share[a] ? x : a));
  let why;
  // le texte suit le signe du gain : jamais « ça ne sert à rien » sur une carte qui rapporte
  if (g > 0.5) why = lack ? `Il manque un peu de ${NM[lack]} ${GE[lack]}, mais ça rapporte quand même${c.k === 'lvl' && TALENTS[t] ? ` : son talent ${TALENTS[t].e} ${TALENTS[t].n} grandit aussi` : ''}.` : 'C\'est utile maintenant : c\'est lui qui freine.';
  else if (g < -0.5) why = `Attention : il prendrait ${lack ? NM[lack] + ' ' + GE[lack] : 'des ressources de la Réserve commune'} aux autres ateliers, ton village ferait moins de 🎁.`;
  else if (lack) why = `Mais il est à l'arrêt faute de ${NM[lack]} ${GE[lack]} : l'accélérer ne sert à rien tant que ${NM[lack]} manque.`;
  else if (kind !== 'gift' && F.used[t] < 0.9) why = `Mais ses ${NM[out]} ${GE[out]} sont déjà en trop : personne ne pourra en utiliser plus.`;
  else if (kind === 'gift' && n.full) why = 'Mais sa maison est pleine : c\'est le 🎅 qui ne passe pas assez souvent.';
  else {
    // pourquoi ça ne rapporte rien : on regarde les jouets qu'il nourrit
    const lap = lapTime(), feeds = (x, d = 0) => (T[x].kind === 'gift' ? [x] : d > 2 ? [] : Object.keys(S.b).filter((y) => T[y].in && T[y].in.includes(T[x].out)).flatMap((y) => feeds(y, d + 1)));
    const toys = [...new Set(feeds(t))];
    const waiting = toys.filter((y) => S.b[y].full || F.out[y] >= ((gcap(y) * S.santas) / lap) * 0.95);
    const starving = toys.map((y) => [y, T[y].in.reduce((a, x) => (F.share[x] < F.share[a] ? x : a))]).filter(([y, m]) => F.share[m] < 0.9 && m !== out);
    if (!toys.length) why = 'Aucun atelier de jouets n\'en a besoin pour l\'instant.';
    else if (waiting.length === toys.length) why = `Mais ${toys.map((y) => T[y].e).join(' ')} attend${toys.length > 1 ? 'ent' : ''} déjà le 🎅 : c'est lui qui freine. Prends plutôt rennes 🦌, hotte 🎒 ou Mère Noël 🤶.`;
    else if (starving.length) { const [y, m] = starving[0]; why = `Mais ${T[y].e} manque surtout de ${NM[m]} ${GE[m]} : c'est ça qu'il faut renforcer.`; }
    else why = 'Effet faible pour l\'instant : ce n\'est pas lui qui freine.';
  }
  return `${act} ${role}. ${why}`;
}
// aperçu sur la carte : on cache les cartes, on met en avant ce qui est touché et ce que ça change sur chaque jouet
function peekCard(c) {
  const before = perToy(); applyCard(c); refreshTalQuiet(); const after = perToy(); applyCard(c, true); refreshTalQuiet();
  const tg = cardTargets(c);
  $('pick').classList.add('peek');
  document.querySelectorAll('.pk').forEach((e) => e.remove());
  const tag = (el, txt, cls) => { if (!el) return; const r = el.getBoundingClientRect(), h = $('app').getBoundingClientRect(); const d = document.createElement('div'); d.className = 'pk ' + cls; d.innerHTML = txt; d.style.left = r.left - h.left + r.width / 2 + 'px'; d.style.top = r.top - h.top + r.height / 2 + 'px'; $('app').appendChild(d); };
  for (const t of tg) tag(t === 'santa' ? $('road') : document.querySelector(`[data-cell="${t}"]`), '🎯', 'tgt');
  for (const t of GIFTS) {
    if (!S.b[t]) continue;
    const d = (after[t] || 0) - (before[t] || 0);
    tag(document.querySelector(`[data-cell="${t}"] .bn`), Math.abs(d) < 0.5 ? '±0' : (d > 0 ? '+' : '−') + fmt(Math.abs(d)) + '/s', Math.abs(d) < 0.5 ? 'zero' : d > 0 ? 'up' : 'dn');
  }
  $('peekBar').innerHTML = `<b>${c.ti}</b><span>🎯 = ce que le bonus touche · chiffres = ce que gagne chaque jouet</span><span class="pkb">↩️ Revenir aux cartes</span>`;
}
function unpeek() { $('pick').classList.remove('peek'); document.querySelectorAll('.pk').forEach((e) => e.remove()); }
function showCards(list) {
  const C = $('cards'); C.innerHTML = ''; lockPick();
  list.forEach((c, i) => {
    const g = 'g' in c ? c.g : gainOf(() => applyCard(c), () => applyCard(c, true)); // déjà calculé par pickGood
    const icon = T[c.ic] ? `<img src="assets/b/${c.ic}.svg" alt="" class="cimg">` : `<b>${c.ic}</b>`;
    const gain = c.k === 'cash' ? `<span class="gain up">+${fmt(c.amt)} 🎁 tout de suite</span>`
      : ['rushlong', 'palier', 'cheap', 'cheapall', 'hueslow', 'wishlong', 'starx'].includes(c.k) && Math.abs(g) < 0.5 ? '<span class="gain">effet plus tard</span>'
      : `<span class="gain ${g > 0.5 ? 'up' : g < -0.5 ? 'dn' : ''}">${g > 0.5 ? '≈ +' + fmt(Math.max(1, g)) : g < -0.5 ? '≈ −' + fmt(Math.max(1, -g)) : '≈ ±0'} 🎁/s</span>`;
    const rr = c.rar && RAR.find((r) => r.id === c.rar);
    const d = document.createElement('div'); d.className = 'card' + (rr ? ' rar r-' + rr.id : '');
    if (rr) d.style.animationDelay = i * 0.12 + 's';
    const why = c.rar ? `<div class="cw">${whyCard(c, g)}</div>` : '';
    const peek = c.rar && cardTargets(c).length ? '<span class="cpeek">👁 Voir sur la carte</span>' : '';
    d.innerHTML = `${rr ? `<span class="rtag">${rr.n}</span>` : ''}${icon}<div><div class="ct">${c.ti}${c.nw ? '<span class="tag">NOUVEAU</span>' : ''}</div><div class="cd">${toyHTML(c.de)}</div>${why}<div class="crow">${gain}${peek}</div></div>`;
    d.onclick = (e) => { if (pickLocked()) return; if (e.target.closest('.cpeek')) { e.stopPropagation(); peekCard(c); return; } choose(c); }; C.appendChild(d);
  });
}
function choose(c) {
  unpeek();
  S.pending--; S.picking = false; S.timeScale = 1; $('pick').style.display = 'none';
  if (STRAT && S.batch && S.batchI >= S.batchN) S.batch = false;
  applyCard(c); refreshTal(); S.dirty = true; S.gainT = 0;
  S.picks.push({ ti: c.ti, rar: c.rar || null, ic: c.ic, at: S.gt });
  if (c.rar) { toast(`${RAR.find((r) => r.id === c.rar).n} : ${c.ti} !`); return; }
  const msg = { reindeer: `🦌 Un renne de plus : tour en ${f1(lapTime())} s`, hotte: '🎒 Hotte plus grande !', mrs: '🤶 La Mère Noël rejoint la tournée !', cnt: `${T[c.t || 'forest'].e} Production renforcée !`, line: '🧵 Nouvel atelier cousu !', lvl: `${T[c.t || 'forest'].e} Niveau gratuit !`, cash: `🎁 +${fmt(c.amt || 0)} 🎁 !` };
  toast(msg[c.k]);
}

// ---------- simulation
function sim(dt) {
  refreshTal();
  const F = flows(); S.F = F;
  for (const t of Object.keys(S.b)) S.made[t] = (S.made[t] || 0) + (F.out[t] || 0) * dt;
  for (const t of GIFTS) {
    const n = S.b[t]; if (!n) continue;
    const cap = gcap(t), prod = F.out[t] * dt;
    if (S.fx.bell && Math.random() < prod * S.fx.bell) n.dbl++;
    n.stock = Math.min(cap, n.stock + prod); n.full = n.stock >= cap - 0.01;
  }
  // le traîneau passe devant les maisons (une par atelier de jouets, réparties sur le tour)
  const houses = LINES.filter((l) => S.b[l.id]);
  // « Hue ! » : chaque tape chauffe les rennes (jusqu'à ×2), la chaleur retombe dès qu'on arrête
  if (S.gt - S.hueT > 0.35) S.heat = Math.max(0, S.heat - dt * 0.45 * (S.hueDecay || 1));
  for (const g of Object.keys(S.pump)) if (S.gt - (S.pumpT[g] || 0) > 0.35) S.pump[g] = Math.max(0, S.pump[g] - dt * 0.45);
  const prev = S.phase; S.phase += (dt * (1 + S.heat)) / lapTime();
  for (let k = 0; k < S.santas; k++) {
    const a = prev + k / S.santas, b = S.phase + k / S.santas;
    houses.forEach((l, i) => {
      const pos = (i + 0.5) / houses.length;
      if (Math.floor(b - pos) > Math.floor(a - pos)) collect(l.id, i);
    });
  }
  // commande de la lettre au Père Noël : un jouet vaut ×2 pendant 15 s
  if (S.gt >= S.nextWish) {
    const opts = GIFTS.filter((t) => S.b[t]);
    S.wish = opts[Math.floor(S.wrng() * opts.length)]; S.wishUntil = S.gt + (S.wishDur || 15); S.nextWish = S.gt + 22;
  }
  if (S.gt > S.wishUntil) S.wish = null;
  events(); sewBadges();
  while (S.chProg >= chT(S.chIdx)) { S.chIdx++; S.pending++; if (!STRAT) toast('🔨 Nouvelle carte au Chantier : touche le gros bouton en bas !'); else { ding(true); toast(S.pending < BATCH ? `🎁 Cadeau mis de côté (${S.pending}/${BATCH}) : ils s'ouvriront ensemble, ou touche 🔨 pour les ouvrir` : `🎁 ${BATCH} cadeaux ! On les ouvre…`); } }
  for (const m of [0.25, 0.5, 0.8]) if (!S.miles.has(m) && S.wallet >= S.goal * m) { S.miles.add(m); chime(); confetti(m === 0.8 ? 40 : 24); toast(m === 0.25 ? `🧵 Un quart du chemin en ${clock(S.gt)} !` : m === 0.5 ? `🎉 La moitié ! Encore ${fmt(S.goal - S.wallet)} 🎁` : `🔥 Plus que ${fmt(S.goal - S.wallet)} 🎁 : économise pour finir !`); }
}
// ---------- petits événements à toucher (mêmes moments et mêmes cibles pour tout le monde)
// ⭐ étoile filante : la toucher → cadeaux ×2 pendant 8 s
// 🎁 cadeau surprise : le taper 10 fois → ~8 s de production d'un coup
// 😈 Grinch : le taper 3 fois avant qu'il atteigne une maison, sinon il vole les cadeaux qui y attendent
const EV_ORDER = ['star', 'gift', 'grinch'], EV_FIRST = 10, EV_EVERY = 14;
const EV_DUR = { star: 3.2, gift: 6, grinch: 5.5 };
function events() {
  if (!S.ev && S.gt >= S.nextEv) {
    const k = EV_ORDER[S.evN % 3]; S.evN++; S.nextEv = S.gt + EV_EVERY;
    const ev = { k, t0: S.gt, y: 0.15 + S.erng() * 0.6, taps: 0 };
    const built = LINES.filter((l) => S.b[l.id]);
    if (k === 'grinch') ev.house = Math.floor(S.erng() * built.length);
    if (k === 'gift') ev.x = 0.2 + S.erng() * 0.6;
    S.ev = ev; spawnEv(ev);
  }
  const ev = S.ev; if (!ev) return;
  if (S.gt - ev.t0 >= EV_DUR[ev.k]) {
    if (ev.k === 'grinch') grinchSteals(ev);
    endEv();
  }
}
function evReward(sec) { return Math.round(Math.max(150, estimate() * sec)); }
function spawnEv(ev) {
  const el = document.createElement('div');
  el.className = 'ev ev-' + ev.k;
  el.innerHTML = ev.k === 'star' ? '<span class="ei">⭐</span><span class="et">Touche-moi !</span>'
    : ev.k === 'gift' ? '<img class="ei" src="assets/g/cadeau.svg" alt=""><span class="et">Tape vite ! <b>0</b>/10</span>'
    : '<span class="ei">😈</span><span class="et">Grinch ! tape-le <b>3</b>×</span>';
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); tapEv(); });
  $('scr-game').appendChild(el); ev.el = el;
  ding(true);
}
function tapEv() {
  const ev = S && S.ev; if (!ev || !S.running) return;
  ev.taps++;
  if (ev.k === 'star') {
    S.starUntil = S.gt + 8; chime(); confetti(20);
    popAt(ev.el, '⭐ cadeaux ×2 pendant 8 s !', 'gold'); toast('⭐ Étoile attrapée : tous les jouets (🪀 🧸 🚂 🤖) rapportent double 8 s !'); endEv(); return;
  }
  if (ev.k === 'gift') {
    ding(false);
    ev.el.querySelector('b').textContent = ev.taps;
    ev.el.style.setProperty('--s', 1 + ev.taps * 0.07);
    ev.el.classList.remove('hit'); void ev.el.offsetWidth; ev.el.classList.add('hit');
    if (ev.taps >= 10) { const v = evReward(8); gain(v); chime(); confetti(36); popAt(ev.el, `🎁 +${fmt(v)} !`, 'gold'); endEv(); }
    return;
  }
  // Grinch
  ding(false);
  ev.el.querySelector('b').textContent = Math.max(0, 3 - ev.taps);
  ev.el.classList.remove('hit'); void ev.el.offsetWidth; ev.el.classList.add('hit');
  if (ev.taps >= 3) { const v = evReward(3); gain(v); chime(); popAt(ev.el, `😈 chassé ! +${fmt(v)}`, 'ok'); toast('😈 Grinch chassé : il lâche son butin !'); endEv(); }
}
function grinchSteals(ev) {
  const built = LINES.filter((l) => S.b[l.id]), l = built[ev.house % built.length]; if (!l) return;
  const n = S.b[l.id], q = Math.floor(n.stock);
  n.stock = 0;
  const h = document.querySelectorAll('#road .house')[ev.house % built.length];
  popAt(h || ev.el, q ? `😈 a volé ${q} ${T[l.id].e}` : '😈 rien à voler !', 'no');
  if (q) toast(`😈 Le Grinch a volé les cadeaux de la maison ${T[l.id].e} !`);
}
function gain(v) { S.score += v; S.wallet += v; S.bestWal = Math.max(S.bestWal, S.wallet); S.hist.push([S.gt, v]); }
function endEv() { const ev = S.ev; if (ev && ev.el) { const el = ev.el; el.classList.add('bye'); setTimeout(() => el.remove(), 300); } S.ev = null; }
function renderEv() {
  const ev = S.ev; if (!ev || !ev.el) return;
  const g = $('scr-game').getBoundingClientRect(), f = $('fab').getBoundingClientRect();
  const p = Math.min(1, (S.gt - ev.t0) / EV_DUR[ev.k]);
  let x, y;
  if (ev.k === 'star') { x = -40 + p * (g.width + 80); y = f.top - g.top + ev.y * f.height - Math.sin(p * Math.PI) * 30; }
  else if (ev.k === 'gift') { x = ev.x * g.width; y = f.top - g.top + Math.min(1, p * 4) * ev.y * f.height; ev.el.classList.toggle('late', p > 0.7); }
  else {
    const hs = document.querySelectorAll('#road .house'), h = hs[ev.house % Math.max(1, hs.length)];
    const hr = h ? h.getBoundingClientRect() : { left: g.width / 2, top: f.bottom, width: 0, height: 0 };
    const tx = hr.left - g.left + hr.width / 2, ty = hr.top - g.top - 10;
    x = 50 + p * (tx - 50); y = ty - 30 + Math.abs(Math.sin(p * 18)) * -6;
  }
  ev.el.style.left = x + 'px'; ev.el.style.top = y + 'px';
}
function collect(t, i) {
  const n = S.b[t], q = Math.floor(n.stock);
  if (q < 1) return;
  const dbl = Math.min(n.dbl, q), wish = S.wish === t ? 2 : 1;
  n.stock -= q; n.dbl -= dbl;
  const star = S.gt < S.starUntil ? (S.starMul || 2) : 1;
  const v = (giftVal(t) * q + giftVal(t) * dbl * (S.fx.rainbow ? 2 : 1)) * wish * star;
  S.score += v; S.wallet += v; S.bestWal = Math.max(S.bestWal, S.wallet); S.hist.push([S.gt, v]);
  S.delT[t] = (S.delT[t] || 0) + q; S.valT[t] = (S.valT[t] || 0) + v;
  S.gifts += q; S.delivered.add(t); S.chProg += q * S.fx.chMul * TM('ch');
  if (S.fx.ho) { S.hoCnt += q; if (S.hoCnt >= S.hoNeed) { S.hoCnt -= S.hoNeed; S.hoNeed += 10; S.hoUntil = S.gt + 3; } }
  ding(wish > 1);
  const h = document.querySelectorAll('#road .house')[i];
  if (h) { popAt(h, '+' + fmt(v) + (wish > 1 ? ' 💌' : ''), (wish > 1 ? 'wish' : 'gift') + ' short'); h.classList.remove('hit'); void h.offsetWidth; h.classList.add('hit'); }
  $('score').classList.remove('bump'); void $('score').offsetWidth; $('score').classList.add('bump');
}

// ---------- rendu (DOM)
// L'atelier est un réseau partagé, rangé par ÉTAGES de fabrication (et non plus par jouet) :
// ressources → réserves → transformation → réserves → ateliers de jouets → route du 🎅.
// Les colonnes sont choisies pour que chaque ressource partagée tombe entre ses deux clients :
// 🪵 entre 🪀 et 🚂, ⚙️ entre 🚂 et 🤖, 🧣 entre 🤖 et 🧸 ; le 🎀 ruban passe derrière tous les jouets.
const FLOORS = [
  { nm: 'Ressources', cls: 'f-res', ts: [['forest', 0], ['mine', 1], ['farm', 2], ['wrap', 3]] },
  { pools: [['minerai', 1], ['laine', 2], ['ruban', 3]] },
  { nm: 'Transformation', cls: 'f-tr', ts: [['forge', 1], ['spin', 2]] },
  { pools: [['bois', 0.5], ['pieces', 1.5], ['tissu', 2.5]] },
  { nm: 'Ateliers de jouets', cls: 'f-toy', ts: [['woodtoy', 0], ['train', 1], ['robot', 2], ['plush', 3]] },
];
const SLOTS = FLOORS.flatMap((f) => f.ts || []).map(([t]) => t);
const gcol = (c) => `grid-column:${2 * c + 1}/span 2`;
function renderBdg(el, t) {
  if (!el) return;
  const b = BADGES.find((x) => x.t === t);
  let h = '', cls = 'bdg';
  if (b) {
    if (S.sewn.has(b.id)) { h = b.temp ? `${b.e}<small>${Math.ceil(S.rushUntil - S.gt)}s</small>` : `${b.e}<small>×${f1(b.x(Math.max(0, bLvl(t) - bNeed(b)) + (S.bBonus || 0))).replace(',0', '')}</small>`; cls += ' on'; }
    else if (S.sewn.size < slots()) { const need = bNeed(b), left = need - bLvl(t); h = `${b.e}<small>${need}</small>`; if (left === 1) cls += ' next'; }
    el.title = `${b.e} ${b.n} (niv. ${bNeed(b)}) : ${b.d}`;
  }
  if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
  el.className = cls;
}
// Évolution visuelle des bâtiments : à chaque palier, le bouton change d'habit (cadre, décorations, éclat)
const TIERS_LV = [5, 10, 15, 25];
const TIER_N = ['Bronze', 'Argent', 'Or', 'Diamant'];
const TIER_E = ['🥉', '🥈', '🥇', '💎'];
const tierOf = (l) => TIERS_LV.filter((x) => l >= x).length;
function nodeHTML(t) {
  return `<button class="bn ${T[t].kind}" data-t="${t}" title="${T[t].nm}"><span class="ring"></span><span class="halo"></span><img src="assets/b/${t}.svg" alt="${T[t].nm}"><span class="lv"></span><span class="cnt"></span><span class="upb"></span><span class="st"></span><span class="bdg"></span><span class="orn"></span></button>`;
}
function cellHTML(t, c) {
  const k = T[t].kind;
  if (S.b[t]) return `<div class="cell ${k}" data-cell="${t}" style="${gcol(c)}">${nodeHTML(t)}${k === 'gift' ? '<span class="ldiag"></span><span class="trate"></span>' : ''}</div>`;
  const l = lineOf(t), img = `<span class="gb"><img src="assets/b/${t}.svg" alt="${T[t].nm}"></span>`;
  if (l.id === t) return `<div class="cell gift ghost" data-cell="${t}" data-buy="${t}" style="${gcol(c)}" title="${l.nm}">${img}<span class="lbuy"></span><span class="ldiag gv">${T[t].e} ${l.nm}</span></div>`;
  return `<div class="cell ghost" data-cell="${t}" style="${gcol(c)}" title="${T[t].nm} : arrive avec ${T[l.id].e}">${img}<span class="gnote">avec ${T[l.id].e}</span></div>`;
}
function build() {
  S.dirty = false;
  const houses = LINES.filter((l) => S.b[l.id]);
  $('road').innerHTML = '<div class="ribbon"></div>' + houses.map((l, i) => `<div class="house" data-h="${l.id}" style="left:${((i + 0.5) / houses.length) * 100}%"><img src="assets/b/${l.id}.svg" alt=""><span class="hs"></span><span class="hw">💌×2</span></div>`).join('')
    + Array.from({ length: S.santas }, (_, k) => `<img class="sleigh" data-k="${k}" src="assets/${k ? 'mrs' : 'santa'}.svg" alt="">`).join('');
  $('tiers').innerHTML = FLOORS.map((f) => (f.pools
    ? `<div class="pools">${f.pools.map(([g, c]) => `<div class="pool" data-pool="${g}" style="${gcol(c)}"><img class="pe" src="assets/g/${g}.svg" alt="${GE[g]}"><span class="pt"></span><span class="pb"><i></i></span></div>`).join('')}</div>`
    : `<div class="floor ${f.cls}"><span class="ttag">${f.nm}</span><div class="row">${f.ts.map(([t, c]) => cellHTML(t, c)).join('')}</div></div>`)).join('');
  const fab = $('fab');
  // appui long (> 400 ms) = on regarde les fils, on n'achète pas au relâchement
  const tap = (b, fn) => { b.onpointerdown = () => { b.downT = performance.now(); }; b.onclick = () => { const long = b.downT && performance.now() - b.downT > 400; b.downT = 0; if (!long) fn(); }; };
  fab.querySelectorAll('.bn').forEach((b) => tap(b, () => tryUp(b.dataset.t)));
  fab.querySelectorAll('[data-buy]').forEach((b) => tap(b, () => buyLine(b.dataset.buy)));
  fab.querySelectorAll('.cell, .pool').forEach((el) => {
    const key = el.dataset.cell || 'p-' + el.dataset.pool;
    if (el.dataset.pool) el.onpointerdown = (e) => {
      if (!S || !S.running || S.picking) return;
      const g = el.dataset.pool; if (!Object.keys(S.b).some((t) => T[t].out === g)) return;
      e.preventDefault(); S.pump[g] = Math.min(1, (S.pump[g] || 0) + 0.1); S.pumpT[g] = S.gt;
      el.classList.remove('tap'); void el.offsetWidth; el.classList.add('tap'); if (navigator.vibrate) navigator.vibrate(6);
    };
    el.onpointerenter = () => { if (!S) return; clearTimeout(S.focusT); focus(key); };
    el.onpointerleave = (e) => { if (!S) return; clearTimeout(S.focusT); S.focusT = setTimeout(() => focus(null), e.pointerType === 'mouse' ? 0 : 1600); };
  });
  S.threads = {};
  layoutLinks(); S.relay = 2; // et encore une fois quand les étiquettes ont leur texte
}
// ---- fils de couture : calculés depuis la position réelle des boutons, dessinés en SVG sous les boutons
function layoutLinks() {
  const fab = $('fab'); if (!S || !fab) return;
  const R = fab.getBoundingClientRect(); if (!R.width) return;
  const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left - R.left + r.width / 2, y: r.top - R.top + r.height / 2, t: r.top - R.top, b: r.bottom - R.top }; };
  const node = (t) => fab.querySelector(`[data-cell="${t}"] .bn, [data-cell="${t}"] .gb`);
  const pool = (g) => box(fab.querySelector(`[data-pool="${g}"]`));
  const cv = (x1, y1, x2, y2) => { const m = (y1 + y2) / 2; return `M${x1.toFixed(1)},${y1.toFixed(1)} C${x1.toFixed(1)},${m.toFixed(1)} ${x2.toFixed(1)},${m.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`; };
  const L = [];
  for (const t of SLOTS) {
    const el = node(t); if (!el) continue;
    const a = box(el), on = !!S.b[t], g = T[t].out;
    if (g !== 'cadeau') { const p = pool(g); L.push({ k: t + '>' + g, from: t, to: 'p-' + g, g, t, d: cv(a.x, a.b, p.x, p.t), on }); }
    for (const gi of T[t].in || []) {
      const p = pool(gi);
      if (gi === 'ruban') {
        // le ruban : descend le long du bord droit puis passe derrière tous les ateliers de jouets
        const xr = R.width - 13, y = a.y;
        L.push({ k: 'ruban>' + t, from: 'p-ruban', to: t, g: gi, t, bus: 1, on,
          d: `M${p.x.toFixed(1)},${p.b.toFixed(1)} C${p.x.toFixed(1)},${(p.b + 16).toFixed(1)} ${xr},${(p.b + 6).toFixed(1)} ${xr},${(p.b + 24).toFixed(1)} L${xr},${(y - 12).toFixed(1)} Q${xr},${y.toFixed(1)} ${xr - 12},${y.toFixed(1)} L${a.x.toFixed(1)},${y.toFixed(1)}` });
      } else L.push({ k: gi + '>' + t, from: 'p-' + gi, to: t, g: gi, t, d: cv(p.x, p.b, a.x, a.t), on });
    }
  }
  // les jouets s'envolent vers la maison de leur atelier sur la route du 🎅 (fil visible seulement au survol :
  // l'ordre des maisons suit la tournée, pas les colonnes)
  for (const h of fab.querySelectorAll('#road .house')) {
    const t = h.dataset.h, c = box(fab.querySelector(`[data-cell="${t}"]`)), hb = box(h);
    L.push({ k: t + '>h', from: t, to: 'h-' + t, g: 'cadeau', t, d: cv(c.x, c.b - 2, hb.x, hb.t + 4), on: true, home: 1 });
  }
  L.sort((a, b) => a.on - b.on || (b.bus || 0) - (a.bus || 0));
  const svg = $('links'); svg.setAttribute('viewBox', `0 0 ${R.width} ${R.height}`);
  $('lk').innerHTML = L.map((l, i) => `<g class="lk g-${l.g}${l.on ? '' : ' ghost'}${l.bus ? ' bus' : ''}${l.home ? ' home' : ''}" data-i="${i}"><path class="sh" d="${l.d}"/><path class="th" d="${l.d}"/></g>`).join('');
  $('lk').querySelectorAll('g').forEach((g) => { const l = L[+g.dataset.i]; l.el = g; l.p = g.querySelector('.th'); l.len = l.p.getTotalLength(); l.n = 0; });
  $('parts').innerHTML = ''; S.parts = []; S.links = L; S.sig = layoutSig();
  if (S.focus) focus(S.focus);
}
// empreinte de la mise en page : si un étage a bougé, on recoud les fils
function layoutSig() { return [...document.querySelectorAll('#fab .floor, #road')].map((e) => { const r = e.getBoundingClientRect(); return Math.round(r.top) + ':' + Math.round(r.height); }).join(','); }
// toucher / survoler un bâtiment ou une réserve : ses entrées et sorties ressortent, le reste s'efface
function focus(key) {
  if (!S) return;
  if (!S) return;
  S.focus = key; const fab = $('fab');
  fab.classList.toggle('focus', !!key);
  const near = new Set([key]);
  for (const l of S.links || []) { const hit = !!key && (l.from === key || l.to === key); l.el.classList.toggle('hl', hit); if (hit) { near.add(l.from); near.add(l.to); } }
  fab.querySelectorAll('.cell, .pool').forEach((el) => el.classList.toggle('hl', !!key && near.has(el.dataset.cell || 'p-' + el.dataset.pool)));
  for (const p of S.parts || []) p.el.classList.toggle('hl', p.l.el.classList.contains('hl'));
}
const SMALL = window.innerHeight < 760;
function spawn(l, g) {
  if (l.n >= 4 || !l.len) return;
  const i = document.createElementNS('http://www.w3.org/2000/svg', 'image');
  i.setAttribute('href', `assets/g/${g}.svg`); i.setAttribute('width', 16); i.setAttribute('height', 16); i.setAttribute('class', 'gd' + (l.el.classList.contains('hl') ? ' hl' : ''));
  $('parts').appendChild(i); l.n++;
  S.parts.push({ el: i, l, t: 0, dur: Math.max(0.7, Math.min(2.4, l.len / 95)) });
}
function moveParts(dt) {
  S.parts = S.parts.filter((p) => {
    p.t += dt / p.dur;
    if (p.t >= 1) { p.el.remove(); p.l.n--; return false; }
    const q = p.l.p.getPointAtLength(p.t * p.l.len);
    p.el.setAttribute('x', (q.x - 8).toFixed(1)); p.el.setAttribute('y', (q.y - 8).toFixed(1));
    return true;
  });
}
function render(dt) {
  if (S.dirty) build();
  const F = S.F || flows(), lap = lapTime();
  // gains d'amélioration, recalculés toutes les 0,5 s
  S.gainT -= dt;
  if (S.gainT <= 0) {
    S.gainT = 0.5; S.gains = {};
    for (const t of Object.keys(S.b)) { const n = S.b[t]; if (n.lvl < S.fx.maxL) S.gains[t] = gainOf(() => { n.lvl++; }, () => { n.lvl--; }); }
    S.lineGains = {};
    for (const id of Object.keys(LINE_COST)) if (!S.b[id] && lineOk(id)) S.lineGains[id] = gainOf(() => applyCard({ k: 'line', line: id }), () => applyCard({ k: 'line', line: id }, true));
    S.santaGain = S.santaLvl < SANTA_MAXL && lap > LAPMIN() + 0.01 ? gainOf(() => { S.santaLvl++; }, () => { S.santaLvl--; }) : 0;
    if (layoutSig() !== S.sig) layoutLinks();
  }
  // ---- un seul goulot par atelier de jouets, expliqué simplement sous le jouet
  const diag = {}, glT = {}, needG = {};
  let santaGl = false;
  for (const l of LINES) {
    const g = S.b[l.id]; if (!g) continue;
    const pick = (gcap(l.id) * S.santas) / lap;
    let who, txt, cls, tip;
    if (g.full || F.out[l.id] >= pick * 0.95) { who = 'santa'; santaGl = true; txt = '📦 attend 🎅'; cls = 'santa'; tip = 'Le 🎅 ne passe pas assez souvent : améliore les rennes 🦌'; }
    else if (F.out[l.id] < F.cap[l.id] * 0.9) {
      // remonter la chaîne jusqu'au maillon qui manque de quoi produire
      let need = T[l.id].in.reduce((a, x) => (F.share[x] < F.share[a] ? x : a)), src = Object.keys(S.b).find((t) => T[t].out === need);
      while (src && T[src].kind === 'proc' && F.out[src] < F.cap[src] * 0.9) { const g2 = T[src].in[0], s2 = Object.keys(S.b).find((t) => T[t].out === g2); if (!s2) break; need = g2; src = s2; }
      who = src; txt = `🔻 ${GE[need]} ${NM[need]} !`; cls = 'gl'; tip = src ? `Pas assez de ${NM[need]} ${GE[need]} : améliore ${T[src].e} ${T[src].nm}, ou tape sur la réserve ${GE[need]}` : `Il manque ${NM[need]}`;
      needG[need] = true;
    } else { who = l.id; txt = '⚡ à fond : monte-le'; cls = 'full'; tip = `${T[l.id].e} a toutes ses ressources et tourne à fond : c'est lui qui freine, améliore-le`; }
    diag[l.id] = { txt, cls, tip }; if (who && who !== 'santa') glT[who] = true;
  }
  // ---- conseil du lutin : le meilleur achat (gain / prix), même s'il faut économiser
  const opts = [];
  for (const [t, g] of Object.entries(S.gains || {})) if (g > 0.5) opts.push({ k: 'up', t, c: cost(S.b[t]), g });
  if (S.santaGain > 0.5) opts.push({ k: 'santa', c: santaCost(), g: S.santaGain });
  for (const [id, g] of Object.entries(S.lineGains || {})) if (g > 0.5) opts.push({ k: 'line', t: id, c: LINE_COST[id], g });
  opts.sort((a, b) => b.g / b.c - a.g / a.c);
  const rate = Math.max(1, estimate()), left = S.goal - S.wallet;
  let best = opts[0] || null;
  // en fin de partie, un achat qui ne se rembourse pas avant l'objectif fait perdre du temps
  const finish = best && best.c / best.g > left / rate;
  S.adv = best;
  const bestT = best && best.k === 'up' && S.wallet >= best.c && !finish ? best.t : null;
  const target = best && best.k === 'up' && !finish ? best.t : null;
  const A = $('advice');
  let ah, acls;
  const nm = (o) => (o.k === 'santa' ? '🦌 les rennes' : o.k === 'line' ? `l'atelier ${T[o.t].e} ${LINES.find((l) => l.id === o.t).nm}` : `${T[o.t].e} ${T[o.t].nm}`);
  if (S.pending && !STRAT) { ah = '🔨 Une carte t\'attend : touche le <b>Chantier</b> en bas'; acls = 'ch'; }
  else if (!best) { ah = '🏁 Tout est au max : laisse monter jusqu\'à l\'objectif'; acls = 'end'; }
  else if (finish) { ah = `🏁 N\'achète plus rien : il reste ${clock(left / rate)} avant l\'objectif`; acls = 'end'; }
  else if (S.wallet >= best.c) { ah = `👉 Touche ici : ${best.k === 'line' ? 'construis' : 'améliore'} <b>${nm(best)}</b> <span class="ag">+${fmt(best.g)} 🎁/s</span> <span class="ac">${fmt(best.c)} 🎁</span>`; acls = 'buy'; }
  else { const eta = (best.c - S.wallet) / rate; ah = `💰 Économise pour <b>${nm(best)}</b> (+${fmt(best.g)} 🎁/s) · encore ${Math.ceil(eta)} s <i style="width:${Math.min(100, (S.wallet / best.c) * 100)}%"></i>`; acls = 'save'; }
  if (A.dataset.h !== ah) { A.dataset.h = ah; A.innerHTML = `<span>${ah}</span>`; }
  A.className = acls;
  document.querySelectorAll('#fab .bn').forEach((b) => {
    const t = b.dataset.t, n = S.b[t]; if (!n) return;
    const k = T[t].kind;
    const eff = k === 'gift' ? (n.full ? 1 : F.out[t] / F.cap[t]) : k === 'src' ? F.used[t] : Math.min(F.out[t] / F.cap[t], F.used[t]);
    b.style.setProperty('--e', Math.max(0.02, eff));
    b.style.setProperty('--c', eff > 0.85 ? '#7bd389' : eff > 0.45 ? '#ffc65c' : '#ff8a80');
    b.querySelector('.lv').textContent = n.lvl > 1 ? n.lvl : '';
    const tier = tierOf(n.lvl);
    if (b.dataset.tier != tier) {
      const up = b.dataset.tier != null && tier > +b.dataset.tier;
      b.dataset.tier = tier; for (let i = 1; i <= 4; i++) b.classList.toggle('tier' + i, tier === i);
      b.querySelector('.orn').innerHTML = tier ? ['', '✦', '✦ ✦', '👑', '👑'][tier] : '';
      if (up) { b.classList.remove('evolve'); void b.offsetWidth; b.classList.add('evolve'); chime(); confetti(tier * 12); popAt(b, `${TIER_E[tier - 1]} ${T[t].nm} ${TIER_N[tier - 1]} !`, 'gold'); toast(`${TIER_E[tier - 1]} ${T[t].e} ${T[t].nm} évolue : niveau ${TIER_N[tier - 1]} !`); }
    }
    b.querySelector('.cnt').textContent = n.cnt > 1 ? '×' + n.cnt : '';
    const g = S.gains && S.gains[t], c = n.lvl < S.fx.maxL ? cost(n) : null, can = c != null && S.wallet >= c;
    const up = b.querySelector('.upb'), uh = c == null ? 'max' : `⬆ ${fmt(c)}🎁${g > 0.5 ? `<small>+${fmt(g)}/s</small>` : ''}`;
    if (up.dataset.h !== uh) { up.dataset.h = uh; up.innerHTML = uh; }
    b.classList.toggle('can', can && g > 0.5); b.classList.toggle('best', t === bestT); b.classList.toggle('target', t === target && t !== bestT);
    b.classList.toggle('gl', !!glT[t]); b.classList.toggle('poor', !can);
    const og = T[t].out;
    // atelier de jouets goulot = il a tout ce qu'il faut et tourne à fond : c'est lui qu'il faut monter
    b.querySelector('.st').textContent = !glT[t] ? '' : k === 'gift' ? (SMALL ? '⚡⬆' : '⚡ à fond, monte-moi') : (SMALL ? `⬆${GE[og] || ''}` : `⬆ trop peu de ${GE[og]}`);
    b.title = T[t].nm + (!glT[t] ? '' : k === 'gift' ? ' : il a toutes ses ressources et tourne à fond, améliore-le' : ` : il ne fabrique pas assez de ${NM[og]}, améliore-le`);
    if (STRAT) renderBdg(b.querySelector('.bdg'), t);
  });
  if (STRAT) {
    renderBdg($('santaBdg'), 'santa');
    const sw = [...S.sewn].map((id) => BADGES.find((x) => x.id === id));
    const h = sw.length ? sw.map((b) => `<span class="sw on" title="${b.n}">${b.e}</span>`).join('') : '<span class="sw">aucun</span>';
    if ($('sewn').dataset.h !== h) { $('sewn').dataset.h = h; $('sewn').innerHTML = '🏅 ' + h; }
  }
  $('santaUp').classList.toggle('gl', santaGl);
  $('santaUp').classList.toggle('target', !!best && best.k === 'santa' && !finish);
  // réserves entre les étages : production vs demande de chaque ressource
  {
    const B = Object.keys(S.b);
    let worst = null;
    document.querySelectorAll('[data-pool]').forEach((el) => {
      const g = el.dataset.pool, prod = B.filter((t) => T[t].out === g).reduce((a, t) => a + (F.out[t] || 0), 0);
      const need = F.dem[g] || 0;
      const users = B.filter((t) => T[t].in && T[t].in.includes(g));
      el.classList.toggle('off', !prod && !need);
      const r = need ? prod / need : 1;
      el.querySelector('i').style.width = Math.min(100, r * 100) + '%';
      el.classList.toggle('low', !!need && r < 0.9); el.classList.toggle('over', r > 1.3);
      const pm = S.pump[g] > 0.02 ? ` ⚡×${(1 + S.pump[g]).toFixed(1).replace('.', ',')}` : '';
      const state = (!need ? 'pas utilisé' : r < 0.9 ? `👆 manque ${Math.round((1 - r) * 100)} %` : r > 1.3 ? 'en trop' : 'suffit ✓') + pm;
      el.classList.toggle('need', !!needG[g]); el.classList.toggle('pumped', S.pump[g] > 0.3);
      const txt = prod || need ? `<b>${NM[g]}</b><small>${state}</small>` : '';
      el.title = `${GE[g]} : ${f1(prod)}/s produits, ${f1(need)}/s demandés par ${users.map((t) => T[t].e).join(' ') || 'personne'}`;
      const pt = el.querySelector('.pt'); if (pt.dataset.h !== txt) { pt.dataset.h = txt; pt.innerHTML = txt; }
      if (need && r < 0.9 && (!worst || r < worst.r)) worst = { g, r, el };
    });
    document.querySelectorAll('[data-pool]').forEach((el) => el.classList.toggle('worst', !!worst && worst.el === el));
  }
  document.querySelectorAll('[data-buy]').forEach((el) => {
    const id = el.dataset.buy, c = LINE_COST[id], g = (S.lineGains || {})[id], ok = lineOk(id), can = ok && S.wallet >= c;
    const h = !ok ? `🔒 après ${T[LINE_NEED[id]].e}` : `🔨 ${fmt(c)}🎁${g > 0.5 ? `<small>+${fmt(g)}/s</small>` : ''}`;
    const b = el.querySelector('.lbuy'); if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; }
    el.classList.toggle('can', can); el.classList.toggle('lock', !ok); el.classList.toggle('best', !!best && best.k === 'line' && best.t === id && !finish);
  });
  for (const l of LINES) {
    const cell = document.querySelector(`[data-cell="${l.id}"]`); if (!cell) continue;
    cell.classList.toggle('wished', S.wish === l.id);
    const d = cell.querySelector('.ldiag:not(.gv)'); if (!d || !diag[l.id]) continue;
    if (d.textContent !== diag[l.id].txt) { d.textContent = diag[l.id].txt; d.title = diag[l.id].tip; }
    d.className = 'ldiag ' + diag[l.id].cls;
    const tr = cell.querySelector('.trate'), v = '+' + fmt(Math.min(F.out[l.id], (gcap(l.id) * S.santas) / lap) * giftVal(l.id) * (S.wish === l.id ? 2 : 1)) + ' 🎁/s';
    if (tr.textContent !== v) tr.textContent = v;
  }
  // fils : un petit objet part sur chaque fil au rythme du débit réel
  for (const l of S.links || []) {
    if (!l.on) continue;
    const n = S.b[l.t]; if (!n) continue;
    let r;
    if (l.from === l.t && !l.home) r = F.out[l.t] * F.used[l.t]; // ce qui sort d'un bâtiment et est vraiment utilisé
    else r = T[l.t].kind === 'gift' && n.full ? 0 : F.out[l.t]; // ce qu'un bâtiment consomme (1 de chaque entrée par pièce)
    const acc = (S.threads[l.k] || 0) + Math.min(r, 2.2) * dt;
    S.threads[l.k] = acc >= 1 ? acc - 1 : acc;
    if (acc >= 1) spawn(l, l.g);
    l.el.classList.toggle('idle', r < 0.05);
  }
  if (S.relay && !--S.relay) layoutLinks();
  moveParts(dt);
  // route du Père Noël
  const houses = document.querySelectorAll('#road .house');
  houses.forEach((h) => { const t = h.dataset.h, n = S.b[t]; h.querySelector('.hs').textContent = Math.floor(n.stock) ? Math.floor(n.stock) : ''; h.classList.toggle('wish', S.wish === t); h.classList.toggle('full', !!n.full); });
  document.querySelectorAll('#road .sleigh').forEach((sl) => { const p = (S.phase + (+sl.dataset.k) / S.santas) % 1; sl.style.left = p * 100 + '%'; sl.style.transform = `translate(-50%, ${Math.sin(S.gt * 7 + +sl.dataset.k) * 2 - 2}px)`; });
  // HUD
  S.hist = S.hist.filter((x) => S.gt - x[0] < 4);
  const hr = S.hist.reduce((s, x) => s + x[1], 0) / 4; if (S.gt > 4) S.peak = Math.max(S.peak, hr);
  $('score').innerHTML = '🎁 ' + fmt(S.wallet) + ` <small>/ ${fmt(S.goal)}</small>`;
  const gp = Math.min(1, S.wallet / S.goal); $('goalfill').style.width = gp * 100 + '%'; $('goalbar').className = gp > 0.8 ? 'near' : '';
  $('rate').textContent = '≈ +' + fmt(hr) + ' 🎁/s' + (S.gt < S.hoUntil ? '  🎺×2' : '') + (S.gt < S.starUntil ? `  ⭐×2 ${Math.ceil(S.starUntil - S.gt)} s` : '');
  $('wal').textContent = S.record ? '🏆 ' + clock(S.record) : '🏆 –';
  $('timer').textContent = '⏱ ' + clock(S.gt);
  $('timer').classList.toggle('late', !!S.record && S.gt > S.record);
  $('hueFill').style.width = S.heat * 100 + '%';
  $('hueX').textContent = S.heat > 0.02 ? `🦌 ×${(1 + S.heat).toFixed(1).replace('.', ',')}` : 'tape vite';
  $('hue').classList.toggle('hot', S.heat > 0.6);
  if ($('lap')) $('lap').textContent = `🛷 tour ${f1(lap / (1 + S.heat))} s`;
  const lt = S.wish ? `💌 Lettre : les <b>${T[S.wish].e} ${T[S.wish].nm}</b> valent <b>×2</b> encore ${Math.ceil(S.wishUntil - S.gt)} s` : `💌 Prochaine lettre dans ${Math.max(0, Math.ceil(S.nextWish - S.gt))} s`;
  if ($('letter').dataset.h !== lt) { $('letter').dataset.h = lt; $('letter').innerHTML = `<span>${lt}</span>`; }
  $('letter').classList.toggle('on', !!S.wish);
  const prev = S.chIdx ? chT(S.chIdx - 1) : 0, nx = chT(S.chIdx), fr = Math.min(1, (S.chProg - prev) / (nx - prev));
  $('gring').setAttribute('stroke-dasharray', `${fr * 264} 264`);
  $('cbtn').className = S.pending ? 'on' : ''; $('gcount').textContent = S.pending; $('glab').textContent = S.pending ? 'OUVRIR' : Math.floor(fr * 100) + ' %';
  const su = $('santaUp'), maxed = S.santaLvl >= SANTA_MAXL || lap <= LAPMIN() + 0.01;
  su.classList.toggle('can', !maxed && S.wallet >= santaCost() && !S.pending);
  $('santaLvl').textContent = maxed ? 'max' : 'niv. ' + S.santaLvl;
  $('santaCost').innerHTML = maxed ? `tour ${f1(lap)} s` : `⬆ ${fmt(santaCost())} 🎁` + (S.santaGain > 0.5 ? `<br><small>+${fmt(S.santaGain)}/s</small>` : '');
}

function frame(now) {
  if (!S) return;
  const raw = Math.min(0.05, (now - S.last) / 1000), dt = raw * S.timeScale; S.last = now;
  if (S.running) {
    S.gt += dt; sim(dt);
    if (S.wallet >= S.goal) { S.win = true; render(raw); finish(false); return; }
    if (S.gt >= MAX_TIME) { finish(false); return; }
  }
  render(raw); renderEv();
  if (STRAT && S && S.running && S.pending && !S.picking && (S.pending >= BATCH || S.batch) && $('helpOv').style.display !== 'flex') openPick();
  S.raf = requestAnimationFrame(frame);
}
function finish(aborted) {
  S.running = false; $('pick').style.display = 'none'; cancelAnimationFrame(S.raf);
  if (S.ev) endEv();
  document.querySelectorAll('.apop, .pk').forEach((e) => e.remove()); // pas de « +480 » fantôme sur l'écran de fin
  const res = {
    badges: [...S.sewn].filter((id) => id !== 'rush').map((id) => BADGES.find((x) => x.id === id)).concat(S.rushN ? [{ e: '🍬', n: `Coup de collier ×${S.rushN}` }] : []),
    score: Math.floor(S.score), win: !!S.win, time: S.gt, goal: S.goal, best: Math.floor(Math.min(S.bestWal, S.goal)), aborted, gifts: S.gifts, peak: S.peak, ups: S.ups,
    buildings: Object.values(S.b).reduce((s, n) => s + n.cnt, 0),
    detail: {
      bld: Object.values(S.b).map((n) => ({ t: n.t, e: T[n.t].e, nm: T[n.t].nm, kind: T[n.t].kind, lvl: n.lvl, cnt: n.cnt, made: Math.round(S.made[n.t] || 0), out: T[n.t].out ? GE[T[n.t].out] + ' ' + NM[T[n.t].out] : '🎁', del: S.delT[n.t] || 0, val: Math.round(S.valT[n.t] || 0), spent: S.spent[n.t] || 0 })),
      santa: S.santaLvl, santas: S.santas, santaSpent: S.spent.santa || 0, picks: S.picks.map((x) => ({ ...x, rn: x.rar ? RAR.find((r) => r.id === x.rar).n : null })),
    }, syn: [...S.syn].map((id) => (SYNERGIES.find((c) => c.id === id) || SECRET).n),
  };
  const cb = S.onEnd; clearTimeout(S.toastT); S = null; cb(res);
}

function openHelp() { if (!S || S.picking) return; S.timeScale = 0; $('helpOv').style.display = 'flex'; }
let bound = false;
export async function startRun(onEnd, record = 0, goal = GOAL) {
  unlock();
  const fx = effects([]);
  S = {
    fx, onEnd, record, goal, b: {}, wallet: fx.cash, score: 0, bestWal: fx.cash, gt: 0, running: true, win: false,
    santaLvl: fx.startSanta, reindeer: 1, santas: 1, hotte: 0, phase: 0.2, chProg: 0, chIdx: 0, pending: 0, picking: false, timeScale: 1,
    syn: new Set(), tal: null, hist: [], peak: 0, ups: 0, gifts: 0, delivered: new Set(), hoCnt: 0, hoNeed: 15, hoUntil: -1, miles: new Set(),
    wish: null, wishUntil: 0, nextWish: 14, wrng: rng('atelier-v1/wish'), erng: rng('atelier-v1/ev'), ev: null, evN: 0, nextEv: EV_FIRST, starUntil: -1, pickLock: 0, boxLock: 0, sewn: new Set(), rushNext: 2, rushUntil: 0, rushN: 0, made: {}, delT: {}, valT: {}, picks: [], spent: {}, evWon: 0, slots: 0, cheap: {}, cheapAll: 1, recent: new Set(), recentQ: [], bBonus: 0, palier: {}, mulB: {}, valB: {}, valAll: 1, pump: {}, pumpT: {}, heat: 0, hueT: -9, drawn: 0, gainT: 0, gains: {}, santaGain: 0, threads: {}, links: [], parts: [], focus: null, focusT: 0, dirty: true, last: performance.now(), toastT: 0, raf: 0,
  };
  for (const t of ['wrap', 'forest', 'woodtoy', 'farm', 'spin', 'plush']) S.b[t] = { t, lvl: 1, cnt: 1, stock: T[t].kind === 'gift' ? 5 : 0, dbl: 0 }; // quelques cadeaux prêts : premier achat tout de suite
  refreshTalQuiet();
  if (!bound) {
    bound = true;
    $('cbtn').addEventListener('click', openPick);
    $('santaUp').addEventListener('click', upSanta);
    $('advice').addEventListener('click', () => { const o = S && S.adv; const pend = S && S.pending && !STRAT; if (!o || pend) { if (pend) openPick(); return; } if (o.k === 'santa') upSanta(); else if (o.k === 'line') buyLine(o.t); else tryUp(o.t); });
    $('help').addEventListener('click', () => openHelp());
    if ($('peekBar')) $('peekBar').addEventListener('click', () => { unpeek(); lockPick(); });
    $('pick').addEventListener('pointerdown', () => { if (pickLocked()) lockPick(); }, true);
    const hue = (e) => { if (!S || !S.running || S.picking) return; e.preventDefault(); S.heat = Math.min(1, S.heat + 0.1); S.hueT = S.gt; const h = $('hue'); h.classList.remove('tap'); void h.offsetWidth; h.classList.add('tap'); if (navigator.vibrate) navigator.vibrate(6); };
    $('hue').addEventListener('pointerdown', hue);
    $('road').addEventListener('pointerdown', hue);
    $('helpOk').addEventListener('click', () => { $('helpOv').style.display = 'none'; if (S) S.timeScale = 1; });
    $('quit').addEventListener('click', () => { if (S && S.running && confirm('Abandonner la partie ?')) finish(true); });
    // les fils suivent la position réelle des boutons (taille d'écran, conseil sur 1 ou 2 lignes…)
    if (window.ResizeObserver) new ResizeObserver(() => layoutLinks()).observe($('fab'));
    else window.addEventListener('resize', () => layoutLinks());
  }
  $('pick').style.display = 'none'; $('helpOv').style.display = 'none';
  // aide : clé à part pour Stratégies (l'Atelier garde l'ancienne clé, pour ne pas réafficher l'aide aux joueurs existants)
  const HELP_KEY = STRAT ? 'village-pere-noel/strategie-help' : 'village-pere-noel/atelier-help';
  if (!localStorage.getItem(HELP_KEY)) { localStorage.setItem(HELP_KEY, '1'); openHelp(); }
  toast(`🎯 ${fmt(goal)} 🎁 le plus vite possible ! Suis le conseil vert 👉`);
  S.raf = requestAnimationFrame(frame);
}
