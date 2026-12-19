#!/usr/bin/env bash
# Envoie le site sur O2Switch (rsync via SSH).
# Usage : ./deploy.sh [--dry-run] [--prune]
#   --dry-run : montre ce qui serait envoyé sans rien changer
#   --prune   : supprime sur le serveur les fichiers qui n'existent plus ici (la base et config.php sont protégés)
# Config : variables d'environnement DEPLOY_HOST / DEPLOY_DIR, ou fichier deploy.env à côté de ce script.
set -euo pipefail
cd "$(dirname "$0")"
[ -f deploy.env ] && { set -a; . ./deploy.env; set +a; }
HOST="${DEPLOY_HOST:-o2switch}"
DIR="${DEPLOY_DIR:-}"
[ -n "$DIR" ] || { echo "DEPLOY_DIR manquant (voir deploy.env.example)" >&2; exit 1; }
case "$DIR" in /|""|"~"|"/home"|"/home/") echo "DEPLOY_DIR dangereux : $DIR" >&2; exit 1;; esac
OPTS=(-az --itemize-changes --human-readable)
for a in "$@"; do
  case "$a" in
    --dry-run) OPTS+=(--dry-run);;
    --prune) OPTS+=(--delete);;   # les fichiers exclus ci-dessous sont protégés (pas de --delete-excluded)
    *) echo "Option inconnue : $a" >&2; exit 1;;
  esac
done
EXCLUDES=(--exclude='.git' --exclude='.gitignore' --exclude='.claude' --exclude='.DS_Store' --exclude='deploy*'
  --exclude='api/config.php' --exclude='api/data/*.sqlite*' --exclude='api/data/salt.txt' --exclude='*.md')
echo "→ ${HOST}:${DIR}/"
rsync "${OPTS[@]}" "${EXCLUDES[@]}" -e ssh ./ "${HOST}:${DIR}/"
echo "Terminé. Pense à créer api/config.php sur le serveur (modèle : api/config.example.php) la première fois."
