# 🎅 Village du Père Noël

Petit jeu de Noël pour mobile (navigateur), parties de 90 secondes, pensé pour jouer en famille.

**▶️ Jouer : https://romaindood.github.io/village-du-pere-noel/**

## Principe

- **Avant la partie**, choisis **3 bonus** dans ta collection : ils donnent le style de ton village (vitesse, chance, lots, voisinage…). Certaines associations forment des **combos** 🔗.
- **Pendant la partie**, fais glisser les bâtiments : plus deux bâtiments liés sont **proches**, plus les lutins livrent vite. Les cadeaux arrivent au 🎅 et rapportent des ⭐.
- **Double-tape** un bâtiment marqué d'une flèche ⬆ pour l'améliorer avec tes 🎁.
- **Touche une fois** un bâtiment pour voir sa fiche : rendement, ce qui le limite (🔻 goulot, 🐢 trop loin, ⚡ à fond, 😴 en trop) et quoi faire.
- Le **🔨 Chantier** se remplit à chaque cadeau livré et propose de nouveaux bâtiments, rangés dans la réserve en attendant que tu les poses.
- **Après la partie**, tu gagnes des 🍪 pour acheter de nouveaux bonus à la **boutique**.

La progression (🍪, bonus achetés, record) est sauvegardée dans le navigateur.

## Développement

Aucune dépendance ni build : des fichiers statiques servis par GitHub Pages.

```sh
python3 -m http.server 8000
# puis http://localhost:8000/?d=30  (d = durée de la partie en secondes, pour tester)
```

- `js/data.js` : bâtiments, bonus, combos, défis
- `js/game.js` : simulation et rendu d'une partie
- `js/main.js` : écrans de préparation, boutique et fin de partie
