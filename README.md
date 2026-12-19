# 🎅 Village du Père Noël

Petit jeu de Noël pour mobile (navigateur), parties de 90 secondes, pensé pour jouer en famille.

**▶️ Jouer : https://romaindood.github.io/village-du-pere-noel/**

**🏅 Version Stratégies : https://romaindood.github.io/village-du-pere-noel/strategie.html** — l'Atelier chrono avec des écussons gagnés à certains niveaux (4 voies : Bois, Douceur, Mécanique, Express), sans limite de nombre (seul le prix freine) ; les 2 écussons d'une même voie donnent +30 % à tous les jouets. Objectif 25 000 000 🎁. Quand le Chantier se remplit, le temps s'arrête et un cadeau s'ouvre : 1 bonus à choisir parmi 3, de rareté commune, rare, épique ou légendaire.

**🧵 Version Atelier (rien à placer, chrono) : https://romaindood.github.io/village-du-pere-noel/atelier.html** — un seul objectif : fabriquer 150 000 🎁 le plus vite possible ; ton score est ton temps (record et top 5 sauvegardés). Écran rangé par étages (ressources → transformation → ateliers de jouets) avec des réserves partagées entre les étages ; touche un bouton pour l’améliorer (★ = meilleur achat), le 🎅 ramasse devant les maisons, les nouvelles bandes (🚂, 🤖) s’achètent avec les 🎁 quand on veut, le Chantier offre des renforts. Surprises à toucher : ⭐ étoile filante (cadeaux ×2 8 s), 🎁 cadeau surprise (tape 10 fois), 😈 Grinch (tape-le 3 fois avant qu’il vole une maison). Une **Réserve commune** partage les ressources : chaque cadeau demande un 🎀 ruban (atelier d’Emballage commun), et 🪵 🧣 ⚙️ servent à plusieurs bandes. Tirages identiques pour tout le monde : les temps sont comparables.

## Principe

- **Rejouer une nuit** déjà réussie pour aller chercher ses ⭐ (sélecteur sur l'accueil), ou tenter le **🎯 Défi du jour** : 10 000 🎁 le plus vite possible, même carte et mêmes tirages du Chantier pour toute la famille.
- Chaque carte du **Chantier** affiche son gain estimé en 🎁/s.
- **Objectif** : avoir un certain nombre de 🎁 **en poche** avant la fin des 90 s (nuit 1 : 3 000 🎁, puis 6 000, 12 000, 20 000…). Chaque nuit réussie débloque la suivante ; le record est ton **temps** pour l'atteindre, avec 3 étoiles par nuit (⭐ réussie, ⭐⭐ en moins de 60 s, ⭐⭐⭐ en moins de 40 s). Les améliorations se paient en 🎁 : il faut **investir** pour produire plus, puis économiser.
- **Avant la partie**, choisis **3 bonus** dans ta collection : ils donnent le style de ton village (vitesse, chance, lots, voisinage…). Certaines associations forment des **combos** 🔗.
- **Pendant la partie**, fais glisser les boutons sur la **carte du jour** (la même pour toute la famille) : 🌲 se pose sur la forêt, 🐑 sur le pâturage, ⛏️ en montagne. Plus deux bâtiments liés sont **proches**, plus les lutins livrent vite ; traverser la rivière hors d'un pont 🌉 ralentit les trajets.
- Le **🎅 fait sa tournée** sur le ruban rouge et s'arrête aux **maisons 🏠**. Chaque atelier de jouets s'installe dans une maison ; certaines **rêvent d'un jouet précis (×2)**. En tenant un atelier, chaque maison libre affiche ce qu'il y rapporterait (★ = la meilleure). Accélère le traîneau avec le bouton 🦌.
- On démarre avec **2 ateliers** (🪀 et 🧸), placés dans des maisons correctes mais pas idéales.
- Chaque atelier de jouets a un **talent** qui grandit avec ses niveaux (rendements décroissants) : 🪀 Élan (🎅 plus rapide), 🧸 Câlin (ressources), 🚂 Rails (lutins), 🤖 Engrenage (valeur des cadeaux).
- Deux ateliers montés **ensemble** (niv. 2 chacun, puis 3…) déclenchent une **synergie** dont le nom reste caché tant qu'on ne l'a pas découverte (6 paires + 1 combinaison secrète avec les 4 ateliers). Détails : `TALENTS`, `SYNERGIES`, `SECRET` dans `js/data.js`.
- Pendant que tu tiens un bâtiment, une bulle montre le **gain en 🎁/s** à l'endroit survolé.
- **Touche** un bâtiment pour voir sa fiche : rendement, ce qui le limite (🔻 goulot, 🐢 trop loin, ⚡ à fond, 😴 en trop) et quoi faire. Touche ailleurs sur la carte pour la fermer.
- Dans la fiche, le gros bouton **⬆ Améliorer** (avec son prix) améliore le bâtiment ; une flèche ⬆ sur la carte signale ceux que tu peux payer. Ça coûte des 🎁 et te fait reculer sur l'objectif, mais rapporte plus ensuite. Raccourci : deux touchers rapides sur le bâtiment.
- **Téléphone tourné** : la carte prend toute la hauteur, les scores passent à gauche, les boutons et la Réserve à droite.
- Le **🔨 Chantier** se remplit à chaque cadeau livré et propose de nouveaux bâtiments, rangés dans la réserve en attendant que tu les poses.
- **Après la partie**, tu gagnes des 🍪 pour acheter de nouveaux bonus à la **boutique**.

La progression (🍪, bonus achetés, nuit atteinte, records de temps) est sauvegardée dans le navigateur.

## Développement

Aucune dépendance ni build : des fichiers statiques servis par GitHub Pages.

```sh
python3 -m http.server 8000
# puis http://localhost:8000/?d=30  (d = durée de la partie en secondes, pour tester)
```

- `js/data.js` : bâtiments, bonus, combos, défis
- `js/map.js` : génération de la carte du jour (`?seed=...` pour en forcer une)
- `js/game.js` : simulation et rendu d'une partie (version carte)
- `js/atelier.js`, `js/atelier-main.js`, `atelier.html`, `css/atelier.css` : version Atelier chrono (`?goal=` pour tester)
- `assets/` : boutons, objets et tissus en SVG (aperçu : `assets/preview.html`)
- `css/theme.css` : habillage « couture »
- `js/main.js` : écrans de préparation, boutique et fin de partie

## Scores & déploiement O2Switch

Seul le mode **Stratégies** envoie ses scores (pseudo + temps pour atteindre 25 M 🎁) à `api/scores.php` (PHP 8 + SQLite/PDO, même origine que le jeu). Si le réseau échoue, le score reste en file d'attente dans le navigateur et repart plus tard.

- `GET api/scores.php?limit=20[&pseudo=xxx]` → classement (meilleur temps par pseudo, casse ignorée) et rang du pseudo.
- `POST api/scores.php` (JSON `pseudo`, `time_ms`, `goal`, `badges`, `stats`, `version`, `client_id`) → 201 `{ok, id, rank, best_ms, is_best}` ; 400/413/415/429 en cas d'erreur.
- Config : copier `api/config.example.php` en `api/config.php` sur le serveur (sel d'IP, chemin de la base — idéalement hors du dossier web). La table se crée au premier appel. `api/data/` et `config.php` sont protégés par `.htaccess`.
- Déploiement : copier `deploy.env.example` en `deploy.env` (`DEPLOY_HOST` = alias SSH, `DEPLOY_DIR` = dossier du sous-domaine), puis `./deploy.sh --dry-run`, puis `./deploy.sh`. La base et `config.php` ne sont jamais écrasés ni supprimés.
