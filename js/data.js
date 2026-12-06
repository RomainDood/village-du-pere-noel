// Données du jeu : objets transportés, bâtiments, transport, bonus de départ, combos, défis.

export const GOODS = {
  bois: { e: '🪵', c: '#bcaaa4' },
  laine: { e: '🧶', c: '#eceff1' },
  minerai: { e: '🪨', c: '#90a4ae' },
  tissu: { e: '🧣', c: '#f48fb1' },
  pieces: { e: '⚙️', c: '#ffca28' },
  cadeau: { e: '🎁', c: '#ef5350' },
};

// kind : sink (reçoit les cadeaux), src (ressource), proc (transforme), gift (fabrique un cadeau), deco (effet de voisinage)
export const TYPES = {
  santa: { e: '🎅', nm: 'Père Noël', kind: 'sink', col: '#c62828', r: 'reçoit les 🎁', big: true },
  mrs: { e: '🤶', nm: 'Mère Noël', kind: 'sink', col: '#ad1457', r: 'reçoit les 🎁', big: true },
  tree: { e: '🎄', nm: 'Sapin central', kind: 'deco', col: '#1b5e20', r: '+30 % aux voisins' },
  forest: { e: '🌲', nm: 'Forêt', kind: 'src', out: 'bois', cyc: 2, cost: 30, col: '#2e7d32', r: '→🪵' },
  farm: { e: '🐑', nm: 'Bergerie', kind: 'src', out: 'laine', cyc: 2, cost: 30, col: '#2e7d32', r: '→🧶' },
  mine: { e: '⛏️', nm: 'Mine', kind: 'src', out: 'minerai', cyc: 2, cost: 30, col: '#2e7d32', r: '→🪨' },
  spin: { e: '🪡', nm: 'Filature', kind: 'proc', in: ['laine'], out: 'tissu', cyc: 1, cost: 80, col: '#3949ab', fragile: true, r: '🧶→🧣' },
  forge: { e: '🔥', nm: 'Forge', kind: 'proc', in: ['minerai'], out: 'pieces', cyc: 1, cost: 80, col: '#3949ab', heat: 60, r: '🪨→⚙️' },
  woodtoy: { e: '🪀', nm: 'Jouets en bois', kind: 'gift', in: ['bois'], out: 'cadeau', cyc: 1, val: 10, cost: 40, col: '#f9a825', r: '🪵→🎁10' },
  plush: { e: '🧸', nm: 'Peluches', kind: 'gift', in: ['tissu'], out: 'cadeau', cyc: 1, val: 40, cost: 160, col: '#f9a825', fragile: true, r: '🧣→🎁40' },
  train: { e: '🚂', nm: 'Trains', kind: 'gift', in: ['bois', 'pieces'], out: 'cadeau', cyc: 1, val: 120, cost: 450, col: '#f9a825', r: '🪵+⚙️→🎁120' },
  robot: { e: '🤖', nm: 'Robots', kind: 'gift', in: ['pieces', 'tissu'], out: 'cadeau', cyc: 1, val: 300, cost: 1200, col: '#f9a825', r: '⚙️+🧣→🎁300' },
};

export const TIERS = [
  { e: '🧝', n: 'Lutins', sp: 80, c: 2 },
  { e: '🛷', n: 'Mini-traîneaux', sp: 160, c: 3 },
  { e: '🚂', n: 'Trains', sp: 280, c: 4 },
];

// Bonus de départ : on en choisit 3 avant chaque partie. p = prix en 🍪 (0 = offert).
export const BONUSES = [
  { id: 'cad', e: '⏩', n: 'Cadence', up: 'Tout produit 25 % plus vite', dn: '', p: 0 },
  { id: 'boot', e: '🥾', n: 'Bottes de lutin', up: 'Trajets 30 % plus rapides', dn: '', p: 0 },
  { id: 'cash', e: '🎁', n: 'Hotte pleine', up: 'Commence avec 150 🎁 à dépenser', dn: '', p: 0 },
  { id: 'bask', e: '🧺', n: 'Grands paniers', up: 'Chaque porteur transporte 2 fois plus', dn: 'Porteurs 15 % plus lents', p: 40 },
  { id: 'bell', e: '🔔', n: 'Clochettes', up: '15 % de chance de produire en double', dn: '', p: 45 },
  { id: 'rud', e: '🦌', n: 'Rudolph', up: 'Trajets vers 🎅 2× plus rapides', dn: 'Les autres trajets −10 %', p: 60 },
  { id: 'elf', e: '🧝', n: 'Lutin économe', up: 'Améliorations −30 %', dn: 'Niveau max : 4', p: 70 },
  { id: 'sled', e: '🛷', n: 'Départ en traîneau', up: 'Transport « Mini-traîneaux » dès le début', dn: 'Améliorations +30 %', p: 80 },
  { id: 'garden', e: '🌿', n: 'Jardin d’hiver', up: 'Bâtiments collés à un autre : +25 %', dn: 'Trajets longs −20 %', p: 80 },
  { id: 'lots', e: '📦', n: 'Usine à lots', up: 'Tout se produit et voyage par 3', dn: '2× plus lent (+50 % net)', p: 90 },
  { id: 'tree', e: '🎄', n: 'Sapin central', up: 'Un 🎄 offert : +30 % à ses voisins', dn: 'Il prend de la place', p: 90 },
  { id: 'gold', e: '✨', n: 'Papier doré', up: 'Cadeaux de 40 ⭐ ou plus : ×1,5', dn: '🪀 ne vaut plus que 5', p: 100 },
  { id: 'ho', e: '🎺', n: 'Ho ho ho !', up: 'Tous les 15 cadeaux : production ×2 pendant 3 s', dn: '', p: 110 },
  { id: 'rainbow', e: '🌈', n: 'Arc-en-ciel', up: 'Les cadeaux doublés valent ×3', dn: 'Inutile sans chance 🍀', p: 120 },
  { id: 'archi', e: '🏗️', n: 'Architecte', up: '🔨 Chantier 2× plus rapide', dn: 'Améliorations max niv. 3', p: 120 },
];

export const STARTER = ['cad', 'boot', 'cash'];

export const COMBOS = [
  { n: 'Fabrique en gros', i: ['bask', 'lots'], d: 'les lots de 3 voyagent 2 par 2 : 6 objets par trajet !' },
  { n: 'La ruche', i: ['garden', 'tree'], d: 'un village compact autour du sapin' },
  { n: 'Casino du pôle Nord', i: ['bell', 'rainbow'], d: 'chaque double vaut ×3' },
  { n: 'Express de Rudolph', i: ['rud', 'sled'], d: 'le 🎅 aspire les cadeaux' },
  { n: 'Atelier d’art', i: ['gold', 'elf'], d: 'des ateliers de luxe montés pas cher' },
  { n: 'Ville champignon', i: ['archi', 'cash'], d: 'beaucoup de bâtiments, très vite' },
  { n: 'Fanfare', i: ['ho', 'cad'], d: 'les ×2 s’enchaînent' },
];

export const CHALLENGES = [
  { id: 'robot', e: '🤖', n: 'Livrer un robot', r: 15, ok: (res) => res.delivered.includes('robot'), hint: 'Prends l’Atelier Robots au 🔨 Chantier' },
  { id: 'score5k', e: '⭐', n: 'Atteindre 5 000 ⭐', r: 15, ok: (res) => res.score >= 5000, prog: (res) => [res.score, 5000] },
  { id: 'combo', e: '🔗', n: 'Jouer avec un combo', r: 10, ok: (res) => COMBOS.some((c) => c.i.every((x) => res.bonuses.includes(x))), hint: 'Associe 2 bonus compatibles avant la partie' },
];
