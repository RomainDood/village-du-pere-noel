// Carte du jour : terrain (forêts, pâturages, montagnes), rivière avec ponts, route du traîneau.
// Tout est tiré d'une graine : la même date donne la même carte à toute la famille.

export const MAP = { minX: 14, maxX: 286, minY: 52, maxY: 408 };

function hash(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return (h >>> 0) || 1;
}
export function rng(seed) {
  let a = typeof seed === 'number' ? seed : hash(String(seed));
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function todaySeed() {
  const q = new URLSearchParams(location.search).get('seed');
  if (q) return q;
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

// Catmull-Rom fermée → polyligne échantillonnée
function closedSpline(pts, per = 30) {
  const out = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push({
        x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  return out;
}
const smoothClosedPath = (pts) => {
  const n = pts.length; let d = '';
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    if (i === 0) d += `M${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }, c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += `C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d + 'Z';
};
const openPath = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');

function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
  let t = l ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
function polyDist(p, pts, closed) {
  let m = 1e9;
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) m = Math.min(m, segDist(p, pts[i], pts[(i + 1) % pts.length]));
  return m;
}
function segInter(a, b, c, d) {
  const r = { x: b.x - a.x, y: b.y - a.y }, s = { x: d.x - c.x, y: d.y - c.y };
  const den = r.x * s.y - r.y * s.x; if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den, u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: a.x + t * r.x, y: a.y + t * r.y } : null;
}

export const TERRAINS = {
  forest: { n: 'forêt', fill: 'url(#vpn-forest)', fb: '#2e6b3a', edge: '#c8e6c9' },
  pasture: { n: 'pâturage', fill: 'url(#vpn-pasture)', fb: '#8fae4a', edge: '#f0f4c3' },
  mountain: { n: 'montagne', fill: 'url(#vpn-mountain)', fb: '#7d7068', edge: '#efebe9' },
};

export function makeMap(seed) {
  const R = rng(seed);
  const rr = (a, b) => a + R() * (b - a);

  // Route du traîneau : boucle irrégulière autour du centre
  const K = 7, cx = 150, cy = 228, ctrl = [];
  const rot = R() * Math.PI * 2;
  for (let i = 0; i < K; i++) {
    const a = rot + (i / K) * Math.PI * 2 + rr(-0.18, 0.18);
    ctrl.push({ x: cx + Math.cos(a) * rr(86, 112), y: cy + Math.sin(a) * rr(112, 148) });
  }
  ctrl.forEach((p) => { p.x = Math.max(40, Math.min(260, p.x)); p.y = Math.max(78, Math.min(384, p.y)); });
  const route = closedSpline(ctrl, 28);
  const cum = [0];
  for (let i = 1; i <= route.length; i++) cum.push(cum[i - 1] + Math.hypot(route[i % route.length].x - route[i - 1].x, route[i % route.length].y - route[i - 1].y));
  const routeLen = cum[route.length];

  // Rivière : traverse la carte horizontalement en ondulant
  const ry0 = rr(170, 290), amp = rr(14, 30), ph = R() * 6, fr = rr(0.018, 0.03), tilt = rr(-0.25, 0.25);
  const river = [];
  for (let x = -10; x <= 310; x += 10) river.push({ x, y: ry0 + tilt * (x - 150) + amp * Math.sin(x * fr + ph) });
  const bridges = [];
  for (const [a, b] of [[0.18, 0.4], [0.6, 0.82]]) {
    const i = Math.floor(rr(a, b) * (river.length - 1));
    const p = river[i], q = river[i + 1];
    bridges.push({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, ang: Math.atan2(q.y - p.y, q.x - p.x) });
  }

  // Parcelles de terrain
  const patches = [];
  // terrains placés à tour de rôle : chaque carte a toujours forêt, pâturage ET montagne
  const want = [['forest', 1], ['pasture', 1], ['mountain', 1], ['forest', 1], ['pasture', 1], ['mountain', 1], ['forest', 1]];
  for (const [kind, nb] of want) {
    for (let k = 0; k < nb; k++) {
      for (let tries = 0; tries < 800; tries++) {
        const r = tries > 400 ? rr(34, 40) : rr(40, 50), x = rr(MAP.minX + r * 0.7, MAP.maxX - r * 0.7), y = rr(MAP.minY + r * 0.6, MAP.maxY - r * 0.6);
        if (polyDist({ x, y }, river, false) < r + 6) continue;
        if (patches.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + r + 6)) continue;
        const pts = [];
        for (let j = 0; j < 10; j++) { const a = (j / 10) * Math.PI * 2; const rj = r * rr(0.9, 1.08); pts.push({ x: x + Math.cos(a) * rj, y: y + Math.sin(a) * rj }); }
        patches.push({ kind, x, y, r, d: smoothClosedPath(pts) });
        break;
      }
    }
  }

  const m = {
    seed, route, cum, routeLen, routeD: smoothClosedPath(ctrl), river, riverD: openPath(river), bridges, patches,
    // position à l'abscisse curviligne s (et direction)
    at(s) {
      s = ((s % routeLen) + routeLen) % routeLen;
      let lo = 0, hi = route.length - 1;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (cum[mid] <= s) lo = mid; else hi = mid - 1; }
      const a = route[lo], b = route[(lo + 1) % route.length], seg = cum[lo + 1] - cum[lo] || 1, t = (s - cum[lo]) / seg;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dx: b.x - a.x, dy: b.y - a.y };
    },
    distToRoute: (p) => polyDist(p, route, true),
    distToRiver: (p) => polyDist(p, river, false),
    // le trajet a→b traverse-t-il la rivière ailleurs qu'à un pont ?
    crossesRiver(a, b) {
      for (let i = 0; i < river.length - 1; i++) {
        const c = segInter(a, b, river[i], river[i + 1]);
        if (c) return !bridges.some((br) => Math.hypot(br.x - c.x, br.y - c.y) < 20);
      }
      return false;
    },
    patchAt(p, kind) { return patches.find((q) => q.kind === kind && Math.hypot(q.x - p.x, q.y - p.y) <= q.r - 6); },
    nearestPatch(p, kind) { let b = null, bd = 1e9; for (const q of patches) if (q.kind === kind) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; b = q; } } return b; },
    nearestRouteS(p) { let bi = 0, bd = 1e9; route.forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; bi = i; } }); return cum[bi]; },
  };
  // Maisons (arrêts du traîneau) réparties sur le ruban ; certaines rêvent d'un jouet précis (×2)
  const NB = 7, off = R() * routeLen, stops = [];
  for (let i = 0; i < NB; i++) {
    let st = off + (i * routeLen) / NB, q = m.at(st);
    for (let k = 0; k < 14 && polyDist(q, river, false) < 30; k++) { st += 7; q = m.at(st); }
    stops.push({ id: i, x: q.x, y: q.y, s: st, wish: null });
  }
  const order = stops.map((_, i) => i).sort(() => R() - 0.5);
  ['woodtoy', 'plush', 'train', 'robot', 'plush'].forEach((w, k) => { stops[order[k]].wish = w; });
  m.stops = stops;
  return m;
}
