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
  tree: { e: '🎄', nm: 'Sapin décoré', kind: 'deco', col: '#1b5e20', r: '+30 % aux voisins' },
  forest: { e: '🌲', nm: 'Forêt', kind: 'src', terrain: 'forest', out: 'bois', cyc: 1.4, cost: 30, col: '#2e7d32', r: '→🪵' },
  farm: { e: '🐑', nm: 'Bergerie', kind: 'src', terrain: 'pasture', out: 'laine', cyc: 1.4, cost: 30, col: '#2e7d32', r: '→🧶', quiet: true },
  mine: { e: '⛏️', nm: 'Mine', kind: 'src', terrain: 'mountain', out: 'minerai', cyc: 1.4, cost: 30, col: '#2e7d32', r: '→🪨' },
  spin: { e: '🪡', nm: 'Filature', kind: 'proc', in: ['laine'], out: 'tissu', cyc: 1, cost: 80, col: '#3949ab', fragile: true, r: '🧶→🧣' },
  forge: { e: '🔥', nm: 'Forge', kind: 'proc', in: ['minerai'], out: 'pieces', cyc: 1, cost: 80, col: '#3949ab', heat: 60, r: '🪨→⚙️' },
  woodtoy: { e: '🪀', nm: 'Jouets en bois', kind: 'gift', in: ['bois'], out: 'cadeau', cyc: 1, val: 10, cost: 40, col: '#f9a825', r: '🪵→🎁10' },
  plush: { e: '🧸', nm: 'Peluches', kind: 'gift', in: ['tissu'], out: 'cadeau', cyc: 1, val: 40, cost: 160, col: '#f9a825', fragile: true, r: '🧣→🎁40' },
  train: { e: '🚂', nm: 'Trains', kind: 'gift', in: ['bois', 'pieces'], out: 'cadeau', cyc: 1, val: 120, cost: 450, grow: 2.5, col: '#f9a825', r: '🪵+⚙️→🎁120', noisy: 70 },
  robot: { e: '🤖', nm: 'Robots', kind: 'gift', in: ['pieces', 'tissu'], out: 'cadeau', cyc: 1, val: 300, cost: 1200, grow: 2.5, col: '#f9a825', r: '⚙️+🧣→🎁300' },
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
  { id: 'rud', e: '🦌', n: 'Rudolph', up: 'Le traîneau du 🎅 va 1,5× plus vite', dn: 'Les lutins −10 %', p: 60 },
  { id: 'elf', e: '🧝', n: 'Lutin économe', up: 'Améliorations −30 %', dn: 'Niveau max : 4', p: 70 },
  { id: 'sled', e: '🛷', n: 'Départ en traîneau', up: 'Transport « Mini-traîneaux » dès le début', dn: 'Améliorations +30 %', p: 80 },
  { id: 'garden', e: '🌿', n: 'Jardin d’hiver', up: 'Bâtiments collés à un autre : +25 %', dn: 'Trajets longs −20 %', p: 80 },
  { id: 'lots', e: '📦', n: 'Usine à lots', up: 'Tout se produit et voyage par 3', dn: '2× plus lent (+50 % net)', p: 90 },
  { id: 'tree', e: '🎄', n: 'Sapin central', up: 'Un 🎄 offert : +30 % à ses voisins', dn: 'Il prend de la place', p: 90 },
  { id: 'gold', e: '✨', n: 'Papier doré', up: 'Cadeaux de 40 🎁 ou plus : ×1,5', dn: '🪀 ne vaut plus que 5', p: 100 },
  { id: 'ho', e: '🎺', n: 'Ho ho ho !', up: 'Tous les 15 cadeaux : production ×2 pendant 3 s', dn: '', p: 110 },
  { id: 'rainbow', e: '🌈', n: 'Arc-en-ciel', up: 'Les cadeaux doublés valent ×3', dn: 'Inutile sans chance 🍀', p: 120 },
  { id: 'archi', e: '🏗️', n: 'Architecte', up: '🔨 Chantier 2× plus rapide', dn: 'Améliorations max niv. 3', p: 120 },
];

export const STARTER = ['cad', 'boot', 'cash'];

export const COMBOS = [
  { n: 'Fabrique en gros', i: ['bask', 'lots'], d: 'les lots de 3 voyagent 2 par 2 : 6 objets par trajet !' },
  { n: 'La ruche', i: ['garden', 'tree'], d: 'un village compact autour du sapin' },
  { n: 'Casino du pôle Nord', i: ['bell', 'rainbow'], d: 'chaque double vaut ×3' },
  { n: 'Express de Rudolph', i: ['rud', 'sled'], d: 'le 🎅 et les lutins foncent' },
  { n: 'Atelier d’art', i: ['gold', 'elf'], d: 'des ateliers de luxe montés pas cher' },
  { n: 'Ville champignon', i: ['archi', 'cash'], d: 'beaucoup de bâtiments, très vite' },
  { n: 'Fanfare', i: ['ho', 'cad'], d: 'les ×2 s’enchaînent' },
];

export const CHALLENGES = [
  { id: 'robot', e: '🤖', n: 'Livrer un robot', r: 15, ok: (res) => res.delivered.includes('robot'), hint: 'Prends l’Atelier Robots au 🔨 Chantier' },
  { id: 'syn', e: '✨', n: 'Activer une synergie', r: 10, ok: (res) => res.syn && res.syn.length > 0, hint: 'Monte 2 ateliers de jouets au niveau 2' },
  { id: 'combo', e: '🔗', n: 'Jouer avec un combo', r: 10, ok: (res) => COMBOS.some((c) => c.i.every((x) => res.bonuses.includes(x))), hint: 'Associe 2 bonus compatibles avant la partie' },
];

// Talents des ateliers : chaque atelier de jouets donne aussi un bonus, qui grandit avec ses niveaux cumulés
// (rendements décroissants : monter un seul atelier finit par rapporter peu).
// k : santa (vitesse du 🎅), src (ressources), trans (lutins), val (valeur des cadeaux), toy (🪀 et 🧸), ch (Chantier), cost (améliorations)
export const TALENTS = {
  woodtoy: { e: '🦌', n: 'Élan', d: '🎅 plus rapide', k: 'santa', per: 0.12 },
  plush: { e: '🌿', n: 'Câlin', d: 'ressources plus rapides', k: 'src', per: 0.15 },
  train: { e: '🥾', n: 'Rails', d: 'lutins plus rapides', k: 'trans', per: 0.2 },
  robot: { e: '✨', n: 'Engrenage', d: 'cadeaux plus précieux', k: 'val', per: 0.1 },
};
// Synergies : deux ateliers montés ensemble. Force = (plus petit des deux niveaux cumulés) − 1,
// donc il faut les faire évoluer en parallèle. Les noms restent cachés tant qu'on ne les a pas découvertes.
export const SYNERGIES = [
  { id: 'coffre', a: 'woodtoy', b: 'plush', n: 'Coffre à jouets', d: '🪀 et 🧸 fabriquent plus vite', k: 'toy', per: 0.3 },
  { id: 'ptrain', a: 'woodtoy', b: 'train', n: 'Petit train en bois', d: '🎅 plus rapide', k: 'santa', per: 0.2 },
  { id: 'wagon', a: 'plush', b: 'train', n: 'Wagon-lit', d: '🔨 Chantier plus rapide', k: 'ch', per: 0.35 },
  { id: 'pantin', a: 'woodtoy', b: 'robot', n: 'Pantin mécanique', d: 'améliorations moins chères', k: 'cost', per: -0.1 },
  { id: 'calin', a: 'plush', b: 'robot', n: 'Robot câlin', d: 'ressources plus rapides', k: 'src', per: 0.25 },
  { id: 'vapeur', a: 'train', b: 'robot', n: 'Usine à vapeur', d: 'cadeaux plus précieux', k: 'val', per: 0.2 },
];
// Combinaison secrète : les 4 ateliers au moins au niveau 2.
export const SECRET = { id: 'defile', n: 'Grand défilé de Noël', d: '🎅, ressources et cadeaux +25 %', need: 2 };

// Objectif de chaque nuit : 🎁 à avoir en poche avant la fin du temps. Chaque victoire débloque la nuit suivante.
// Calé par simulation : nuit 1 ≈ rennes seuls en ~70 s ; un joueur qui investit bien la finit en ~25-50 s.
const NIGHTS = [3000, 6000, 12000, 20000, 35000, 55000, 80000, 110000];
// Étoiles : ⭐ objectif atteint, ⭐⭐ en moins de STAR_T[0] s, ⭐⭐⭐ en moins de STAR_T[1] s.
export const STAR_T = [60, 40];
export const nightGoal = (i) => (i < NIGHTS.length ? NIGHTS[i] : Math.round(NIGHTS[NIGHTS.length - 1] * Math.pow(1.35, i - NIGHTS.length + 1) / 1000) * 1000);
export const DAILY_GOAL = 10000; // défi du jour : même carte, mêmes tirages du Chantier pour toute la famille
// Version Atelier (sans placement) : l'économie monte plus vite, objectifs calés par simulation
// (sans rien faire ≈ 3 300 🎁 en 90 s ; un joueur qui suit les ★ atteint 4 000 vers 25 s et ~300 k en fin de partie).
const NIGHTS_ATL = [4000, 9000, 20000, 45000, 80000, 130000, 200000, 300000];
export const nightGoalAtelier = (i) => (i < NIGHTS_ATL.length ? NIGHTS_ATL[i] : Math.round(NIGHTS_ATL[NIGHTS_ATL.length - 1] * Math.pow(1.3, i - NIGHTS_ATL.length + 1) / 1000) * 1000);
export const DAILY_GOAL_ATELIER = 50000;
