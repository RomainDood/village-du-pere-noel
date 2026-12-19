<?php
declare(strict_types=1);
// API des scores du mode Stratégies.
//   GET  api/scores.php?limit=20[&pseudo=xxx] → classement (meilleur temps par pseudo) + rang du pseudo
//   POST api/scores.php (JSON)                → enregistre une partie réussie
// Même origine que le jeu : aucun en-tête CORS.
// Compatible PHP 7.4 (version du serveur O2Switch).

if (!function_exists('array_is_list')) {
    function array_is_list(array $a): bool {
        $i = 0;
        foreach ($a as $k => $_) { if ($k !== $i++) return false; }
        return true;
    }
}

const MAX_BODY = 4096;

function out(int $code, array $data, array $headers = []): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    foreach ($headers as $h) header($h);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function fail(int $code, string $err, string $msg, array $headers = []): void { out($code, ['ok' => false, 'error' => $err, 'message' => $msg], $headers); }

function config(): array {
    $cfg = ['db_path' => null, 'ip_salt' => '', 'rate_limit' => 10, 'rate_window' => 60, 'goal' => 25000000, 'min_ms' => 30000, 'max_ms' => 7200000];
    $f = __DIR__ . '/config.php';
    if (is_file($f)) { $c = require $f; if (is_array($c)) $cfg = array_merge($cfg, $c); }
    return $cfg;
}

function lower(string $s): string { return function_exists('mb_strtolower') ? mb_strtolower($s, 'UTF-8') : strtolower($s); }
function norm_pseudo($p): ?string {
    if (!is_string($p)) return null;
    if (class_exists('Normalizer')) { $n = Normalizer::normalize($p, Normalizer::FORM_C); if (is_string($n)) $p = $n; }
    $p = trim($p);
    return preg_match('/^[\p{L}\p{N} _-]{2,16}$/u', $p) === 1 ? $p : null;
}

function db(array $cfg): PDO {
    $path = $cfg['db_path'] ?: __DIR__ . '/data/scores.sqlite';
    $dir = dirname($path);
    if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) throw new RuntimeException('data dir');
    $pdo = new PDO('sqlite:' . $path, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    $pdo->exec('PRAGMA busy_timeout = 5000');
    $pdo->exec("CREATE TABLE IF NOT EXISTS scores (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pseudo TEXT NOT NULL,
        pseudo_key TEXT NOT NULL,
        time_ms INTEGER NOT NULL,
        goal INTEGER NOT NULL,
        badges TEXT NOT NULL DEFAULT '[]',
        stats TEXT NOT NULL DEFAULT '{}',
        version TEXT NOT NULL DEFAULT '',
        client_id TEXT,
        ip_hash TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_scores_best ON scores (pseudo_key, time_ms, id)');
    $pdo->exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_scores_client ON scores (client_id) WHERE client_id IS NOT NULL');
    $pdo->exec('CREATE TABLE IF NOT EXISTS hits (ip_hash TEXT NOT NULL, ts INTEGER NOT NULL)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_hits ON hits (ip_hash, ts)');
    return $pdo;
}

function ip_hash(array $cfg): string {
    $salt = (string)$cfg['ip_salt'];
    if ($salt === '' || $salt === 'CHANGE-MOI') {
        // pas de sel configuré : on en génère un, stocké à côté de la base (protégé comme elle)
        $f = (($cfg['db_path'] ? dirname((string)$cfg['db_path']) : __DIR__ . '/data')) . '/salt.txt';
        if (!is_file($f)) @file_put_contents($f, bin2hex(random_bytes(24)));
        $salt = (string)@file_get_contents($f);
    }
    return hash('sha256', $salt . '|' . ($_SERVER['REMOTE_ADDR'] ?? ''));
}

// CTE : la meilleure partie (temps, puis id) de chaque pseudo
const BEST = 'WITH best AS (SELECT s.* FROM scores s WHERE s.id = (SELECT s2.id FROM scores s2 WHERE s2.pseudo_key = s.pseudo_key ORDER BY s2.time_ms, s2.id LIMIT 1))';

function row_out(array $r, int $rank): array {
    $b = json_decode((string)$r['badges'], true);
    return ['rank' => $rank, 'pseudo' => $r['pseudo'], 'time_ms' => (int)$r['time_ms'], 'badges' => is_array($b) ? $b : [], 'created_at' => (int)$r['created_at']];
}
function rank_of(PDO $pdo, string $key): ?array {
    $st = $pdo->prepare(BEST . ' SELECT * FROM best WHERE pseudo_key = :k');
    $st->execute([':k' => $key]);
    $me = $st->fetch();
    if (!$me) return null;
    $st = $pdo->prepare(BEST . ' SELECT COUNT(*) FROM best WHERE time_ms < :t OR (time_ms = :t AND id < :id)');
    $st->execute([':t' => $me['time_ms'], ':id' => $me['id']]);
    return row_out($me, (int)$st->fetchColumn() + 1);
}

$cfg = config();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method !== 'GET' && $method !== 'POST') fail(405, 'method_not_allowed', 'Méthode non autorisée.', ['Allow: GET, POST']);

try {
    $pdo = db($cfg);

    if ($method === 'GET') {
        $limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 20;
        $limit = max(1, min(100, $limit));
        $st = $pdo->prepare(BEST . ' SELECT * FROM best ORDER BY time_ms, id LIMIT :n');
        $st->bindValue(':n', $limit, PDO::PARAM_INT);
        $st->execute();
        $top = []; $i = 0;
        foreach ($st->fetchAll() as $r) $top[] = row_out($r, ++$i);
        $total = (int)$pdo->query(BEST . ' SELECT COUNT(*) FROM best')->fetchColumn();
        $me = null;
        if (isset($_GET['pseudo']) && is_string($_GET['pseudo'])) {
            $p = norm_pseudo($_GET['pseudo']);
            if ($p !== null) $me = rank_of($pdo, lower($p));
        }
        out(200, ['ok' => true, 'total' => $total, 'top' => $top, 'me' => $me]);
    }

    // ---- POST ----
    $ih = ip_hash($cfg);
    $now = time();
    // limite de débit (compte toutes les tentatives, valides ou non)
    $win = max(1, (int)$cfg['rate_window']);
    $st = $pdo->prepare('SELECT COUNT(*) FROM hits WHERE ip_hash = :h AND ts > :t');
    $st->execute([':h' => $ih, ':t' => $now - $win]);
    if ((int)$st->fetchColumn() >= (int)$cfg['rate_limit']) fail(429, 'rate_limited', 'Trop de requêtes, réessaie dans une minute.', ['Retry-After: ' . $win]);
    $pdo->prepare('INSERT INTO hits (ip_hash, ts) VALUES (:h, :t)')->execute([':h' => $ih, ':t' => $now]);
    if (random_int(1, 20) === 1) $pdo->prepare('DELETE FROM hits WHERE ts < :t')->execute([':t' => $now - 3600]);

    $ct = strtolower((string)($_SERVER['CONTENT_TYPE'] ?? ''));
    if (strpos(trim($ct), 'application/json') !== 0) fail(415, 'unsupported_media_type', 'Content-Type application/json requis.');
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > MAX_BODY) fail(413, 'too_large', 'Corps trop volumineux.');
    $raw = file_get_contents('php://input', false, null, 0, MAX_BODY + 1);
    if ($raw === false || strlen($raw) > MAX_BODY) fail(413, 'too_large', 'Corps trop volumineux.');
    $d = json_decode($raw, true);
    if (!is_array($d) || array_is_list($d)) fail(400, 'bad_json', 'JSON invalide.');

    $pseudo = norm_pseudo($d['pseudo'] ?? null);
    if ($pseudo === null) fail(400, 'bad_pseudo', 'Pseudo invalide (2 à 16 caractères : lettres, chiffres, espace, - ou _).');
    $t = $d['time_ms'] ?? null;
    if (!is_int($t)) fail(400, 'bad_time', 'time_ms doit être un entier.');
    if ($t < (int)$cfg['min_ms'] || $t > (int)$cfg['max_ms']) fail(400, 'bad_time', 'Temps hors de la plage plausible.');
    $goal = $d['goal'] ?? null;
    if (!is_int($goal) || $goal !== (int)$cfg['goal']) fail(400, 'bad_goal', 'Objectif non reconnu.');
    $badges = [];
    if (isset($d['badges'])) {
        if (!is_array($d['badges']) || !array_is_list($d['badges']) || count($d['badges']) > 20) fail(400, 'bad_badges', 'badges invalide.');
        foreach ($d['badges'] as $b) {
            if (!is_string($b)) fail(400, 'bad_badges', 'badges invalide.');
            $b = trim(preg_replace('/[\x00-\x1F\x7F]/u', '', $b) ?? '');
            if ($b !== '') $badges[] = function_exists('mb_substr') ? mb_substr($b, 0, 40, 'UTF-8') : substr($b, 0, 40);
        }
    }
    $stats = [];
    if (isset($d['stats'])) {
        if (!is_array($d['stats'])) fail(400, 'bad_stats', 'stats invalide.');
        foreach (['gifts', 'peak', 'buildings', 'ups'] as $k) if (isset($d['stats'][$k]) && (is_int($d['stats'][$k]) || is_float($d['stats'][$k]))) $stats[$k] = (int)round($d['stats'][$k]);
    }
    $version = is_string($d['version'] ?? null) ? substr(preg_replace('/[^\w.\-]/', '', $d['version']) ?? '', 0, 32) : '';
    $cid = $d['client_id'] ?? null;
    if ($cid !== null && (!is_string($cid) || preg_match('/^[A-Za-z0-9-]{8,64}$/', $cid) !== 1)) fail(400, 'bad_client_id', 'client_id invalide.');

    $key = lower($pseudo);
    $dup = false; $id = 0;
    if ($cid !== null) {
        $st = $pdo->prepare('SELECT id FROM scores WHERE client_id = :c');
        $st->execute([':c' => $cid]);
        $id = (int)$st->fetchColumn();
        $dup = $id > 0;
    }
    if (!$dup) {
        $pdo->prepare('INSERT INTO scores (pseudo, pseudo_key, time_ms, goal, badges, stats, version, client_id, ip_hash, created_at) VALUES (:p, :k, :t, :g, :b, :s, :v, :c, :i, :n)')
            ->execute([':p' => $pseudo, ':k' => $key, ':t' => $t, ':g' => $goal, ':b' => json_encode($badges, JSON_UNESCAPED_UNICODE), ':s' => json_encode((object)$stats), ':v' => $version, ':c' => $cid, ':i' => $ih, ':n' => $now]);
        $id = (int)$pdo->lastInsertId();
    }
    $me = rank_of($pdo, $key);
    $st = $pdo->prepare(BEST . ' SELECT id FROM best WHERE pseudo_key = :k');
    $st->execute([':k' => $key]);
    out($dup ? 200 : 201, ['ok' => true, 'id' => $id, 'duplicate' => $dup, 'is_best' => (int)$st->fetchColumn() === $id, 'rank' => $me['rank'] ?? null, 'best_ms' => $me['time_ms'] ?? $t]);
} catch (Throwable $e) {
    error_log('scores.php: ' . $e->getMessage());
    fail(500, 'server_error', 'Erreur serveur.');
}
