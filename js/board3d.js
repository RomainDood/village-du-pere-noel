// Maquette : le plateau du Village en 3D (Three.js), style feutrine et boutons cousus.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { makeMap, todaySeed } from './map.js';

const seed = Number(new URLSearchParams(location.search).get('seed')) || todaySeed();
const m = makeMap(seed);
const W = (p) => new THREE.Vector3(p.x - 150, 0, p.y - 209); // carte → monde

// ---------- rendu ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d1f30');
scene.fog = new THREE.Fog('#0d1f30', 600, 1100);
const camera = new THREE.PerspectiveCamera(42, 1, 1, 3000);
camera.position.set(0, 420, 330);
const controls = new OrbitControls(camera, canvas);
controls.enablePan = false;
controls.enableDamping = true;
controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.1;
controls.minDistance = 200; controls.maxDistance = 900;
controls.target.set(0, 0, 10);

scene.add(new THREE.HemisphereLight('#fff4e0', '#28405a', 1.6));
const sun = new THREE.DirectionalLight('#ffe3b8', 2.2);
sun.position.set(-160, 320, 140);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 10, far: 900 });
sun.shadow.bias = -0.0008;
scene.add(sun);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 50 : 40;
  const d = w < h ? 560 * Math.max(1, (h / w) / 2) : 470;
  camera.position.setLength(d);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- textures tissu (canvas) ----------
function canvasTex(size, draw, rep = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep, rep);
  t.anisotropy = 4;
  return t;
}
function grain(g, s, a = 0.06) { // fibres de feutre
  for (let i = 0; i < s * 6; i++) {
    g.strokeStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${a * Math.random()})`;
    const x = Math.random() * s, y = Math.random() * s, a2 = Math.random() * 6.3;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a2) * 5, y + Math.sin(a2) * 5); g.stroke();
  }
}
const texFelt = canvasTex(256, (g, s) => {
  g.fillStyle = '#21405e'; g.fillRect(0, 0, s, s); grain(g, s, 0.08);
  g.fillStyle = 'rgba(255,255,255,.18)';
  for (let i = 0; i < 9; i++) { const x = Math.random() * s, y = Math.random() * s; for (let k = 0; k < 6; k++) { g.save(); g.translate(x, y); g.rotate(k * Math.PI / 3); g.fillRect(-0.8, 0, 1.6, 6); g.restore(); } }
}, 3);
const texGingham = canvasTex(64, (g, s) => {
  g.fillStyle = '#4f8a5b'; g.fillRect(0, 0, s, s);
  g.fillStyle = 'rgba(30,70,40,.45)'; g.fillRect(0, 0, s / 2, s); g.fillRect(0, 0, s, s / 2);
  g.fillStyle = 'rgba(20,50,30,.25)'; g.fillRect(0, 0, s / 2, s / 2); grain(g, s, 0.05);
}, 0.12);
const texDots = canvasTex(64, (g, s) => {
  g.fillStyle = '#9cc46f'; g.fillRect(0, 0, s, s);
  g.fillStyle = '#fff6dc';
  for (const [x, y] of [[16, 16], [48, 48], [48, 16], [16, 48]].slice(0, 2)) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  grain(g, s, 0.05);
}, 0.12);
const texCord = canvasTex(64, (g, s) => {
  g.fillStyle = '#8d7a6b'; g.fillRect(0, 0, s, s);
  for (let x = 0; x < s; x += 8) { g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x, 0, 3, s); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(x + 5, 0, 2, s); }
}, 0.1);
const texWater = canvasTex(128, (g, s) => {
  g.fillStyle = '#5fa8d3'; g.fillRect(0, 0, s, s);
  g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 3; g.lineCap = 'round';
  for (let y = 16; y < s; y += 32) { g.beginPath(); for (let x = 0; x <= s; x += 4) g.lineTo(x, y + Math.sin(x / s * Math.PI * 4) * 5); g.stroke(); }
});
const texRibbon = canvasTex(64, (g, s) => {
  g.fillStyle = '#fff3e0'; g.fillRect(0, 0, s, s);
  g.fillStyle = '#c8364f';
  for (let i = -s; i < s * 2; i += 22) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 11, 0); g.lineTo(i + 11 + s, s); g.lineTo(i + s, s); g.fill(); }
  g.fillStyle = 'rgba(80,20,30,.35)'; g.fillRect(0, 0, s, 4); g.fillRect(0, s - 4, s, 4);
});
const texThread = canvasTex(64, (g, s) => {
  g.clearRect(0, 0, s, s); g.fillStyle = '#fff1d0'; g.fillRect(0, 0, s * 0.6, s);
});

// ---------- plateau ----------
const board = new THREE.Mesh(
  new THREE.BoxGeometry(330, 14, 450),
  [new THREE.MeshStandardMaterial({ color: '#7a4a2e', roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: '#7a4a2e', roughness: 0.9 }),
   new THREE.MeshStandardMaterial({ map: texFelt, roughness: 1 }), new THREE.MeshStandardMaterial({ color: '#5a341f' }),
   new THREE.MeshStandardMaterial({ color: '#7a4a2e', roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: '#7a4a2e', roughness: 0.9 })]);
board.position.y = -7; board.receiveShadow = true; scene.add(board);

function stitchLine(points, y, color = '#fff2d6', closed = false, dash = 4, gap = 3) {
  const g = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(p.x, y, p.z)));
  const l = closed ? new THREE.LineLoop(g, new THREE.LineDashedMaterial({ color, dashSize: dash, gapSize: gap })) : new THREE.Line(g, new THREE.LineDashedMaterial({ color, dashSize: dash, gapSize: gap }));
  l.computeLineDistances(); scene.add(l); return l;
}
stitchLine([{ x: -158, z: -218 }, { x: 158, z: -218 }, { x: 158, z: 218 }, { x: -158, z: 218 }], 0.3, '#fff2d6', true, 5, 4);

// ---------- parcelles (patchs cousus en relief) ----------
const loader = new SVGLoader();
const PATCH = { forest: { map: texGingham, h: 3 }, pasture: { map: texDots, h: 2.5 }, mountain: { map: texCord, h: 4 } };
const patchMeshes = [];
for (const p of m.patches) {
  const shapes = SVGLoader.createShapes(loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${p.d}"/></svg>`).paths[0]);
  const cfg = PATCH[p.kind];
  const geo = new THREE.ExtrudeGeometry(shapes, { depth: cfg.h, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1.6, bevelSegments: 3, curveSegments: 24 });
  geo.rotateX(Math.PI / 2); geo.translate(-150, cfg.h + 0.2, -209);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: cfg.map, roughness: 1 }));
  mesh.receiveShadow = true; mesh.castShadow = true; scene.add(mesh); patchMeshes.push(mesh);
  // couture en pointillés sur le bord
  const pts = shapes[0].getSpacedPoints(80).map((v) => ({ x: v.x - 150, z: v.y - 209 }));
  const inner = pts.map((q) => { const c = W(p); return { x: c.x + (q.x - c.x) * 0.9, z: c.z + (q.z - c.z) * 0.9 }; });
  stitchLine(inner, cfg.h + 1.6, '#fff6e0', true, 3, 2.5);
  // décor
  const R = (() => { let s = (seed ^ (p.x * 997)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  const c = W(p);
  if (p.kind === 'forest') {
    for (let i = 0; i < 5; i++) {
      const a = R() * 6.3, d = (0.35 + R() * 0.45) * p.r;
      const t = new THREE.Group();
      [[9, 14, 8], [7, 11, 15]].forEach(([r, h, y]) => { const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), new THREE.MeshStandardMaterial({ color: '#2f6b44', roughness: 1, flatShading: true })); cone.position.y = y; cone.castShadow = true; t.add(cone); });
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 4), new THREE.MeshStandardMaterial({ color: '#6b4226' })); trunk.position.y = 2; t.add(trunk);
      t.position.set(c.x + Math.cos(a) * d, cfg.h, c.z + Math.sin(a) * d); t.scale.setScalar(0.7 + R() * 0.4); scene.add(t);
    }
  } else if (p.kind === 'mountain') {
    for (let i = 0; i < 3; i++) {
      const a = R() * 6.3, d = (0.3 + R() * 0.4) * p.r, h = 18 + R() * 14;
      const mt = new THREE.Mesh(new THREE.ConeGeometry(12 + R() * 6, h, 7), new THREE.MeshStandardMaterial({ color: '#9e8a7a', roughness: 1, flatShading: true }));
      mt.position.set(c.x + Math.cos(a) * d, cfg.h + h / 2, c.z + Math.sin(a) * d); mt.castShadow = true; scene.add(mt);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(5, h * 0.3, 7), new THREE.MeshStandardMaterial({ color: '#fffaf0', flatShading: true }));
      cap.position.set(mt.position.x, cfg.h + h * 0.86, mt.position.z); scene.add(cap);
    }
  } else {
    for (let i = 0; i < 4; i++) {
      const a = R() * 6.3, d = (0.3 + R() * 0.5) * p.r;
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(3.2, 8, 6), new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 1 }));
      tuft.scale.y = 0.7; tuft.position.set(c.x + Math.cos(a) * d, cfg.h + 2, c.z + Math.sin(a) * d); tuft.castShadow = true; scene.add(tuft);
    }
  }
}

// ---------- bande (ruban / rivière) le long d'une polyligne ----------
function strip(pts, width, y, mat, closed, texLen = 30) {
  const n = pts.length, pos = [], uv = [], idx = [];
  let acc = 0;
  const N = closed ? n + 1 : n;
  for (let i = 0; i < N; i++) {
    const p = pts[i % n], prev = pts[(i - 1 + n) % n], next = pts[(i + 1) % n];
    const a = closed || i > 0 ? prev : p, b = closed || i < n - 1 ? next : p;
    let dx = b.x - a.x, dz = b.z - a.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    if (i > 0) acc += Math.hypot(p.x - pts[(i - 1) % n].x, p.z - pts[(i - 1) % n].z);
    pos.push(p.x - dz * width / 2, y, p.z + dx * width / 2, p.x + dz * width / 2, y, p.z - dx * width / 2);
    uv.push(acc / texLen, 0, acc / texLen, 1);
    if (i < N - 1) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  mat.side = THREE.DoubleSide; mat.polygonOffset = true; mat.polygonOffsetFactor = -1;
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
const riverPts = m.river.map((p) => ({ x: p.x - 150, z: p.y - 209 }));
strip(riverPts, 34, 0.15, new THREE.MeshStandardMaterial({ color: '#2d6a8f', roughness: 1 }), false);
texWater.repeat.set(1, 1);
const water = strip(riverPts, 26, 0.3, new THREE.MeshStandardMaterial({ map: texWater, roughness: 0.5 }), false, 40);
for (const b of m.bridges) {
  const br = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(14, 3, 44), new THREE.MeshStandardMaterial({ color: '#b5835a', roughness: 1 }));
  deck.position.y = 2.5; deck.castShadow = true; br.add(deck);
  for (const s of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 44), new THREE.MeshStandardMaterial({ color: '#7a4a2e' })); rail.position.set(s * 7, 5, 0); br.add(rail); }
  br.position.copy(W(b)); br.rotation.y = -b.ang; scene.add(br);
}
const routePts = m.route.map((p) => ({ x: p.x - 150, z: p.y - 209 }));
strip(routePts, 16, 0.45, new THREE.MeshStandardMaterial({ color: '#7d2131', roughness: 1 }), true);
strip(routePts, 12, 0.6, new THREE.MeshStandardMaterial({ map: texRibbon, roughness: 0.8 }), true, 14);

// ---------- boutons-bâtiments ----------
const SIDE = { src: '#4f7d4a', tr: '#3d5a80', ws: '#d9a43a' };
const BUILD = { forest: 'src', farm: 'src', mine: 'src', spin: 'tr', forge: 'tr', woodtoy: 'ws', plush: 'ws', train: 'ws' };
function svgTexture(url, size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const img = new Image();
  const p = new Promise((res) => { img.onload = () => { c.getContext('2d').drawImage(img, 0, 0, size, size * (img.height / img.width || 1)); t.needsUpdate = true; res(t); }; img.onerror = () => res(t); });
  img.src = url; t.ready = p; return t;
}
const items = [];
function addButton(type, mp) {
  const g = new THREE.Group();
  const side = new THREE.Mesh(new THREE.CylinderGeometry(21, 22, 6, 40), new THREE.MeshStandardMaterial({ color: SIDE[BUILD[type]], roughness: 0.8 }));
  side.position.y = 3; side.castShadow = true; g.add(side);
  const tex = svgTexture(`assets/b/${type}.svg`);
  const top = new THREE.Mesh(new THREE.CircleGeometry(21.5, 48), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.7 }));
  top.rotation.x = -Math.PI / 2; top.position.y = 6.05;
  // l'image SVG fait 100 de large et le bouton r≈44 : on recadre l'UV
  tex.repeat.set(0.98, 0.98); tex.offset.set(0.01, 0.01);
  g.add(top);
  g.position.copy(W(mp)); g.position.y = PATCH[m.patches.find((q) => Math.hypot(q.x - mp.x, q.y - mp.y) < q.r)?.kind]?.h ?? 0;
  g.userData = { type, stack: [], gifts: 0, base: g.position.y };
  scene.add(g); items.push(g); return g;
}
// placement de démo
const central = (kind) => m.patches.filter((p) => p.kind === kind).sort((a, b) => Math.hypot(a.x - 150, a.y - 228) - Math.hypot(b.x - 150, b.y - 228))[0];
const atS = (f) => m.at(f * m.routeLen);
const onRibbon = (f, avoid) => { for (let k = 0; k < 40; k++) { const p = atS(f + k * 0.017); if (m.distToRiver(p) > 28 && avoid.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 56)) return p; } return atS(f); };
const placed = [];
const P = (t, p) => { placed.push(p); return addButton(t, p); };
const fo = P('forest', central('forest')), fa = P('farm', central('pasture')), mi = P('mine', central('mountain'));
const nearest = (src) => { let best = 0, bd = 1e9; for (let f = 0; f < 1; f += 0.01) { const d = Math.hypot(atS(f).x - src.x, atS(f).y - src.y); if (d < bd) { bd = d; best = f; } } return best; };
const wt = P('woodtoy', onRibbon(nearest(central('forest')), placed));
const midOf = (a, b) => { const p = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; for (let k = 0; k < 30 && placed.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 50); k++) { p.x += (150 - p.x) * 0.12 + 6; p.y += 7; } return p; };
const sp = P('spin', midOf(central('pasture'), { x: 150, y: 228 }));
const pl = P('plush', onRibbon(nearest({ x: sp.position.x + 150, y: sp.position.z + 209 }), placed));
const fg = P('forge', midOf(central('mountain'), { x: 150, y: 228 }));
const tr = P('train', onRibbon(nearest({ x: fg.position.x + 150, y: fg.position.z + 209 }), placed));

// ---------- fils de couture + marchandises ----------
const goods = { forest: 'bois', farm: 'laine', mine: 'minerai', spin: 'tissu', forge: 'pieces' };
const goodTex = {}; for (const k of new Set(Object.values(goods))) goodTex[k] = svgTexture(`assets/g/${k}.svg`, 96);
const links = [[fo, wt], [fo, tr], [fa, sp], [sp, pl], [mi, fg], [fg, tr]];
const threadMat = new THREE.MeshStandardMaterial({ map: texThread, transparent: true, alphaTest: 0.4, roughness: 0.6, color: '#ffffff' });
const flights = [];
function arc(a, b) {
  const A = a.position.clone().setY(a.position.y + 7), B = b.position.clone().setY(b.position.y + 7);
  const M = A.clone().lerp(B, 0.5); M.y += 10 + A.distanceTo(B) * 0.18;
  return new THREE.QuadraticBezierCurve3(A, M, B);
}
for (const [a, b] of links) {
  const curve = arc(a, b);
  const t = texThread.clone(); t.repeat.set(curve.getLength() / 6, 1); t.needsUpdate = true;
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.7, 6), threadMat.clone()); mesh.material.map = t;
  mesh.castShadow = true; scene.add(mesh);
  const link = { a, b, mesh, timer: Math.random() * 1.6, every: 1.3 + Math.random() * 0.8 };
  a.userData.links = [...(a.userData.links || []), link]; b.userData.links = [...(b.userData.links || []), link];
  flights.push(link);
}
const travellers = [];
function launch(link) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: goodTex[goods[link.a.userData.type]], depthTest: true }));
  s.scale.set(12, 12, 1); scene.add(s);
  travellers.push({ s, link, t: 0, dur: 0.6 + link.a.position.distanceTo(link.b.position) / 110 });
}

// ---------- cadeaux empilés ----------
const giftColors = ['#c8364f', '#3d7a52', '#e4b85e', '#5a7fb0'];
function addGift(w) {
  if (w.userData.stack.length >= 6) return;
  const n = w.userData.stack.length;
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(8, 7, 8), new THREE.MeshStandardMaterial({ color: giftColors[(n + items.indexOf(w)) % 4], roughness: 0.8 }));
  box.castShadow = true; g.add(box);
  const rib = new THREE.Mesh(new THREE.BoxGeometry(8.3, 7.3, 2), new THREE.MeshStandardMaterial({ color: '#fff3e0' })); g.add(rib);
  const rib2 = rib.clone(); rib2.rotation.y = Math.PI / 2; g.add(rib2);
  g.position.set(-26 + (n % 2) * 0, 3.5 + n * 7.2, 0 + (n % 2) * 2 - 1);
  g.rotation.y = (n % 3) * 0.3;
  g.scale.setScalar(0.01); g.userData.grow = 0;
  w.add(g); w.userData.stack.push(g);
}

// ---------- Père Noël ----------
const santaTex = svgTexture('assets/santa.svg', 240);
const santaTexL = santaTex.clone(); santaTexL.repeat.set(-1, 1); santaTexL.offset.set(1, 0); santaTexL.wrapS = THREE.RepeatWrapping;
santaTex.ready.then(() => { santaTexL.image = santaTex.image; santaTexL.needsUpdate = true; });
const santa = new THREE.Sprite(new THREE.SpriteMaterial({ map: santaTex }));
santa.scale.set(48, 32, 1); santa.center.set(0.5, 0.1); scene.add(santa);
const santaShadow = new THREE.Mesh(new THREE.CircleGeometry(14, 24), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25 }));
santaShadow.rotation.x = -Math.PI / 2; santaShadow.scale.y = 0.55; scene.add(santaShadow);
let sS = 0.55 * m.routeLen, score = 0;
const scoreEl = document.getElementById('score');
const flying = [];
function pop(world, text) {
  const v = world.clone().project(camera);
  const el = document.createElement('div'); el.className = 'pop'; el.textContent = text;
  el.style.left = `${(v.x + 1) / 2 * innerWidth}px`; el.style.top = `${(1 - v.y) / 2 * innerHeight}px`;
  document.body.appendChild(el); setTimeout(() => el.remove(), 1200);
}

// ---------- neige ----------
const N = 500, snowPos = new Float32Array(N * 3);
for (let i = 0; i < N; i++) { snowPos[i * 3] = (Math.random() - 0.5) * 520; snowPos[i * 3 + 1] = Math.random() * 300; snowPos[i * 3 + 2] = (Math.random() - 0.5) * 600; }
const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const flake = canvasTex(32, (g) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: 4, map: flake, transparent: true, depthWrite: false }));
scene.add(snow);

// ---------- glisser un bouton ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let drag = null;
function pick(e) { ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); }
function rebuild(it) {
  for (const l of it.userData.links || []) {
    const c = arc(l.a, l.b); l.mesh.geometry.dispose(); l.mesh.geometry = new THREE.TubeGeometry(c, 40, 0.7, 6);
    l.mesh.material.map.repeat.set(c.getLength() / 6, 1);
  }
}
canvas.addEventListener('pointerdown', (e) => {
  pick(e);
  const hit = ray.intersectObjects(items, true)[0];
  if (!hit) return;
  let o = hit.object; while (!items.includes(o)) o = o.parent;
  drag = o; controls.enabled = false; hideHint();
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  pick(e);
  const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(ground, p)) return;
  p.x = Math.max(-136, Math.min(136, p.x)); p.z = Math.max(-157, Math.min(199, p.z));
  drag.position.x = p.x; drag.position.z = p.z;
  rebuild(drag);
});
const endDrag = () => {
  if (!drag) return;
  const mp = { x: drag.position.x + 150, y: drag.position.z + 209 };
  const patch = m.patches.find((q) => Math.hypot(q.x - mp.x, q.y - mp.y) < q.r);
  drag.userData.base = patch ? PATCH[patch.kind].h : 0;
  drag = null; controls.enabled = true;
  items.forEach(rebuild);
};
canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
let hinted = false;
function hideHint() { if (hinted) return; hinted = true; document.getElementById('hint').style.opacity = 0; }
controls.addEventListener('start', hideHint);

// ---------- boucle ----------
const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
  // boutons : soulèvement pendant le glisser
  for (const it of items) {
    const target = it === drag ? it.userData.base + 14 : it.userData.base;
    it.position.y += (target - it.position.y) * Math.min(1, dt * 12);
    it.rotation.z = it === drag ? Math.sin(t * 10) * 0.04 : 0;
    for (const g of it.userData.stack) if (g.userData.grow < 1) { g.userData.grow = Math.min(1, g.userData.grow + dt * 4); const k = g.userData.grow; g.scale.setScalar(k < 0.8 ? k * 1.3 : 1.04 - (k - 0.8) * 0.2); }
  }
  if (drag) rebuild(drag);
  // production
  for (const l of flights) { l.timer -= dt; if (l.timer <= 0) { l.timer = l.every; launch(l); } }
  for (let i = travellers.length - 1; i >= 0; i--) {
    const tv = travellers[i]; tv.t += dt / tv.dur;
    if (tv.t >= 1) {
      scene.remove(tv.s); travellers.splice(i, 1);
      if (BUILD[tv.link.b.userData.type] === 'ws') { tv.link.b.userData.gifts += 0.5; if (tv.link.b.userData.gifts >= 1) { tv.link.b.userData.gifts -= 1; addGift(tv.link.b); } }
      continue;
    }
    tv.s.position.copy(arc(tv.link.a, tv.link.b).getPoint(tv.t)); tv.s.position.y += 4;
  }
  // Père Noël
  sS += 62 * dt;
  const sp2 = m.at(sS), pos = W(sp2);
  santa.position.set(pos.x, 10 + Math.abs(Math.sin(t * 5)) * 3, pos.z);
  santa.material.rotation = Math.sin(t * 5) * 0.05;
  santaShadow.position.set(pos.x, 0.8, pos.z);
  const dir = W({ x: sp2.x + sp2.dx, y: sp2.y + sp2.dy }).project(camera).x - pos.clone().project(camera).x;
  santa.material.map = dir < 0 ? santaTexL : santaTex;
  for (const it of items) {
    if (!it.userData.stack.length || it === drag) continue;
    const d = Math.hypot(it.position.x - pos.x, it.position.z - pos.z);
    if (d < 50) {
      const g = it.userData.stack.pop(); const wp = new THREE.Vector3(); g.getWorldPosition(wp);
      it.remove(g); g.position.copy(wp); scene.add(g);
      flying.push({ g, from: wp, t: 0 });
    }
  }
  for (let i = flying.length - 1; i >= 0; i--) {
    const f = flying[i]; f.t += dt * 2.6;
    const to = santa.position.clone().setY(santa.position.y + 10);
    f.g.position.lerpVectors(f.from, to, f.t); f.g.position.y += Math.sin(f.t * Math.PI) * 25; f.g.scale.setScalar(1 - f.t * 0.6);
    if (f.t >= 1) { scene.remove(f.g); flying.splice(i, 1); score += 10; scoreEl.textContent = `⭐ ${score}`; pop(to, '+10'); }
  }
  // décor
  texWater.offset.x = -t * 0.15;
  const a = snowGeo.attributes.position;
  for (let i = 0; i < N; i++) { let y = a.getY(i) - dt * (18 + (i % 7) * 3); if (y < 0) y = 300; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(t + i) * dt * 4); }
  a.needsUpdate = true;
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
Promise.all([santaTex.ready, ...items.map((it) => it.children[1].material.map.ready)]).finally(() => {
  document.getElementById('load').remove();
  setTimeout(hideHint, 7000);
  loop();
});
window.__board3d = { scene, items, m, get score() { return score; } };
