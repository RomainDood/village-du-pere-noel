<?php
// Copier ce fichier en config.php (ignoré par git) puis l'adapter sur le serveur.
return [
    // Chemin de la base SQLite. Idéalement HORS de la racine web, ex. /home/CPANELUSER/data/village-scores.sqlite
    // (le dossier doit exister ou pouvoir être créé par PHP). Si null : api/data/scores.sqlite (dossier protégé par .htaccess).
    'db_path'    => null,
    // Sel pour hacher les IP (limite de débit). Mets une longue chaîne aléatoire : php -r 'echo bin2hex(random_bytes(24));'
    'ip_salt'    => 'CHANGE-MOI',
    // Limite de débit : nombre de POST max par IP et par fenêtre (secondes)
    'rate_limit' => 10,
    'rate_window'=> 60,
    // Objectif attendu (🎁) et plage de temps plausible (millisecondes)
    'goal'       => 25000000,
    'min_ms'     => 30000,     // 30 s
    'max_ms'     => 7200000,   // 2 h
];
