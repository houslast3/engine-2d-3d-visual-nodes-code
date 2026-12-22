<?php
// file: backend/api.php
// Backend PHP 8 + PDO SQLite pronto para deploy em qualquer servidor PHP (Apache/Nginx/php -S).
// Implementa os mesmos endpoints REST do server.mjs/db_cli.py:
//   POST /api/register | POST /api/login | POST /api/logout | GET /api/me
//   GET  /api/games    | POST /api/games | PUT /api/games/{id} | DELETE /api/games/{id}
//   GET  /api/public-games | GET /api/play/{slug} | GET /api/edit/{editToken}

declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$dataDir = dirname(__DIR__) . '/data';
if (!is_dir($dataDir)) {
    mkdir($dataDir, 0775, true);
}
$dbPath = $dataDir . '/llf_engine.sqlite';
$pdo = new PDO('sqlite:' . $dbPath, null, null, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);
$pdo->exec('PRAGMA foreign_keys = ON;');
$pdo->exec(file_get_contents(__DIR__ . '/schema.sql'));

function jsonOut(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function bearerToken(): string {
    $hdr = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (preg_match('/Bearer\s+(.+)/i', $hdr, $m)) {
        return trim($m[1]);
    }
    return '';
}

function currentUser(PDO $pdo): ?array {
    $tok = bearerToken();
    if ($tok === '') return null;
    $st = $pdo->prepare('SELECT u.id, u.username, u.email, u.display_name, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?');
    $st->execute([$tok]);
    $u = $st->fetch();
    return $u ?: null;
}

function formatGame(array $row, bool $withData = false, bool $withEdit = false): array {
    $out = [
        'id' => (int)$row['id'],
        'owner_id' => $row['owner_id'] !== null ? (int)$row['owner_id'] : null,
        'owner_name' => $row['display_name'] ?? 'Criador',
        'title' => $row['title'],
        'description' => $row['description'],
        'mode' => $row['mode'],
        'is_public' => (bool)$row['is_public'],
        'share_slug' => $row['share_slug'],
        'plays' => (int)$row['plays'],
        'created_at' => $row['created_at'],
        'updated_at' => $row['updated_at'],
        'play_url' => '/play.html?id=' . $row['share_slug'],
    ];
    if ($withEdit) {
        $out['edit_token'] = $row['edit_token'];
        $out['edit_url'] = '/?edit=' . $row['edit_token'];
    }
    if ($withData) {
        $out['data'] = json_decode($row['data_json'] ?? '{}', true) ?: [];
    }
    return $out;
}

$method = $_SERVER['REQUEST_METHOD'];
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';
$path = preg_replace('#^/backend/api\.php#', '', $path);
$body = json_decode(file_get_contents('php://input') ?: '{}', true) ?: [];

if ($path === '/api/register' && $method === 'POST') {
    $username = strtolower(trim((string)($body['username'] ?? '')));
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $password = (string)($body['password'] ?? '');
    $display = trim((string)($body['display_name'] ?? $username));
    if (strlen($username) < 3 || strlen($password) < 4 || !str_contains($email, '@')) {
        jsonOut(400, ['error' => 'Preencha usuário (3+ letras), email válido e senha (4+ chars).']);
    }
    try {
        $st = $pdo->prepare('INSERT INTO users (username, email, password_hash, display_name) VALUES (?, ?, ?, ?)');
        $st->execute([$username, $email, password_hash($password, PASSWORD_DEFAULT), $display]);
    } catch (PDOException $e) {
        jsonOut(409, ['error' => 'Usuário ou email já cadastrado.']);
    }
    $uid = (int)$pdo->lastInsertId();
    $tok = bin2hex(random_bytes(24));
    $pdo->prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)')->execute([$tok, $uid]);
    jsonOut(201, ['token' => $tok, 'user' => ['id' => $uid, 'username' => $username, 'email' => $email, 'display_name' => $display]]);
}

if ($path === '/api/login' && $method === 'POST') {
    $login = strtolower(trim((string)($body['login'] ?? $body['email'] ?? $body['username'] ?? '')));
    $password = (string)($body['password'] ?? '');
    $st = $pdo->prepare('SELECT * FROM users WHERE lower(username) = ? OR lower(email) = ?');
    $st->execute([$login, $login]);
    $u = $st->fetch();
    if (!$u || !password_verify($password, $u['password_hash'])) {
        jsonOut(401, ['error' => 'Usuário ou senha incorretos.']);
    }
    $tok = bin2hex(random_bytes(24));
    $pdo->prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)')->execute([$tok, (int)$u['id']]);
    jsonOut(200, ['token' => $tok, 'user' => ['id' => (int)$u['id'], 'username' => $u['username'], 'email' => $u['email'], 'display_name' => $u['display_name']]]);
}

if ($path === '/api/logout' && $method === 'POST') {
    $tok = bearerToken();
    if ($tok !== '') {
        $pdo->prepare('DELETE FROM sessions WHERE token = ?')->execute([$tok]);
    }
    jsonOut(200, ['ok' => true]);
}

if ($path === '/api/me' && $method === 'GET') {
    $u = currentUser($pdo);
    if (!$u) jsonOut(401, ['error' => 'Não autenticado.']);
    jsonOut(200, ['user' => $u]);
}

if ($path === '/api/public-games' && $method === 'GET') {
    $q = strtolower(trim((string)($_GET['q'] ?? '')));
    $mode = strtolower(trim((string)($_GET['mode'] ?? '')));
    $sql = 'SELECT g.*, u.display_name FROM games g LEFT JOIN users u ON u.id = g.owner_id WHERE g.is_public = 1';
    $params = [];
    if (in_array($mode, ['2d', '3d', 'nodes'], true)) {
        $sql .= ' AND g.mode = ?';
        $params[] = $mode;
    }
    if ($q !== '') {
        $sql .= ' AND (lower(g.title) LIKE ? OR lower(g.description) LIKE ?)';
        $params[] = "%{$q}%";
        $params[] = "%{$q}%";
    }
    $sql .= ' ORDER BY g.plays DESC, g.updated_at DESC LIMIT 100';
    $st = $pdo->prepare($sql);
    $st->execute($params);
    jsonOut(200, ['games' => array_map(fn($r) => formatGame($r, false, false), $st->fetchAll())]);
}

if ($path === '/api/games' && $method === 'GET') {
    $u = currentUser($pdo);
    if (!$u) jsonOut(401, ['error' => 'Faça login para ver seus jogos.']);
    $st = $pdo->prepare('SELECT g.*, u.display_name FROM games g LEFT JOIN users u ON u.id = g.owner_id WHERE g.owner_id = ? ORDER BY g.updated_at DESC');
    $st->execute([(int)$u['id']]);
    jsonOut(200, ['games' => array_map(fn($r) => formatGame($r, false, true), $st->fetchAll())]);
}

if ($path === '/api/games' && $method === 'POST') {
    $u = currentUser($pdo);
    if (!$u) jsonOut(401, ['error' => 'Faça login para salvar jogos.']);
    $title = mb_substr(trim((string)($body['title'] ?? 'Novo Jogo LLF')), 0, 80);
    $desc = mb_substr(trim((string)($body['description'] ?? '')), 0, 400);
    $mode = in_array($body['mode'] ?? '', ['2d', '3d', 'nodes'], true) ? $body['mode'] : '2d';
    $pub = !empty($body['is_public']) ? 1 : 0;
    $slug = bin2hex(random_bytes(6));
    $edit = bin2hex(random_bytes(12));
    $dataJson = json_encode($body['data'] ?? new stdClass(), JSON_UNESCAPED_UNICODE);
    $pdo->prepare('INSERT INTO games (owner_id, title, description, mode, is_public, share_slug, edit_token, data_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        ->execute([(int)$u['id'], $title, $desc, $mode, $pub, $slug, $edit, $dataJson]);
    $gid = (int)$pdo->lastInsertId();
    $st = $pdo->prepare('SELECT g.*, u.display_name FROM games g LEFT JOIN users u ON u.id = g.owner_id WHERE g.id = ?');
    $st->execute([$gid]);
    jsonOut(201, ['game' => formatGame($st->fetch(), true, true)]);
}

if (preg_match('#^/api/games/(\d+)$#', $path, $m)) {
    $gid = (int)$m[1];
    $st = $pdo->prepare('SELECT * FROM games WHERE id = ?');
    $st->execute([$gid]);
    $row = $st->fetch();
    if (!$row) jsonOut(404, ['error' => 'Jogo não encontrado.']);
    $u = currentUser($pdo);
    if ($method === 'PUT' || $method === 'PATCH') {
        $editTok = (string)($body['edit_token'] ?? $_GET['edit_token'] ?? '');
        $ok = ($u && (int)$row['owner_id'] === (int)$u['id']) || ($editTok !== '' && hash_equals($row['edit_token'], $editTok));
        if (!$ok) jsonOut(403, ['error' => 'Sem permissão.']);
        $title = mb_substr(trim((string)($body['title'] ?? $row['title'])), 0, 80);
        $desc = mb_substr(trim((string)($body['description'] ?? $row['description'])), 0, 400);
        $mode = in_array($body['mode'] ?? '', ['2d', '3d', 'nodes'], true) ? $body['mode'] : $row['mode'];
        $pub = array_key_exists('is_public', $body) ? ($body['is_public'] ? 1 : 0) : (int)$row['is_public'];
        $dataJson = array_key_exists('data', $body) ? json_encode($body['data'], JSON_UNESCAPED_UNICODE) : $row['data_json'];
        $pdo->prepare("UPDATE games SET title=?, description=?, mode=?, is_public=?, data_json=?, updated_at=datetime('now') WHERE id=?")
            ->execute([$title, $desc, $mode, $pub, $dataJson, $gid]);
        $st = $pdo->prepare('SELECT g.*, u.display_name FROM games g LEFT JOIN users u ON u.id = g.owner_id WHERE g.id = ?');
        $st->execute([$gid]);
        jsonOut(200, ['game' => formatGame($st->fetch(), true, true)]);
    }
    if ($method === 'DELETE') {
        if (!$u || (int)$row['owner_id'] !== (int)$u['id']) jsonOut(403, ['error' => 'Sem permissão.']);
        $pdo->prepare('DELETE FROM games WHERE id = ?')->execute([$gid]);
        jsonOut(200, ['ok' => true]);
    }
}

if (preg_match('#^/api/play/([a-zA-Z0-9_-]+)$#', $path, $m) && $method === 'GET') {
    $st = $pdo->prepare('SELECT g.*, u.display_name FROM games g LEFT JOIN users u ON u.id = g.owner_id WHERE g.share_slug = ?');
    $st->execute([$m[1]]);
    $row = $st->fetch();
    if (!$row) jsonOut(404, ['error' => 'Jogo não encontrado.']);
    $pdo->prepare('UPDATE games SET plays = plays + 1 WHERE id = ?')->execute([(int)$row['id']]);
    $row['plays'] = (int)$row['plays'] + 1;
    jsonOut(200, ['game' => formatGame($row, true, false)]);
}

if (preg_match('#^/api/edit/([a-zA-Z0-9_-]+)$#', $path, $m) && $method === 'GET') {
    $st = $pdo->prepare('SELECT g.*, u.display_name FROM games g LEFT JOIN users u ON u.id = g.owner_id WHERE g.edit_token = ?');
    $st->execute([$m[1]]);
    $row = $st->fetch();
    if (!$row) jsonOut(404, ['error' => 'Link editável inválido.']);
    jsonOut(200, ['game' => formatGame($row, true, true)]);
}

jsonOut(404, ['error' => 'Endpoint não encontrado.']);
