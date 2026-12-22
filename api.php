<?php
// file: api.php
// API PHP blindada para InfinityFree (compatível PHP 7.4, 8.0, 8.1, 8.2, 8.3).
// - SEM rotas bonitas / SEM .htaccess / SEM /public/
// - Nunca emite HTML de aviso PHP que quebraria o JSON (ob_start + error_reporting seguro)
// - Lê token de Authorization, REDIRECT_HTTP_AUTHORIZATION, apache_request_headers, cookie llf_token, GET e POST
// - Endpoint de diagnóstico: api.php?action=health

error_reporting(E_ALL);
ini_set('display_errors', '0');
ob_start();

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function llf_out(int $code, array $data): void {
    while (ob_get_level() > 0) {
        ob_end_clean();
    }
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

register_shutdown_function(function () {
    $err = error_get_last();
    if ($err && in_array($err['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) {
        llf_out(500, [
            'error' => 'Erro fatal no PHP: ' . $err['message'] . ' (linha ' . $err['line'] . ')'
        ]);
    }
});

function llf_substr(string $s, int $max): string {
    return function_exists('mb_substr') ? mb_substr($s, 0, $max) : substr($s, 0, $max);
}

function llf_read_body(): array {
    $raw = file_get_contents('php://input');
    if (is_string($raw) && trim($raw) !== '') {
        $dec = json_decode($raw, true);
        if (is_array($dec)) return $dec;
    }
    return is_array($_POST) ? $_POST : [];
}

function llf_set_token_cookie(string $tok, bool $clear = false): void {
    $opts = [
        'expires' => $clear ? time() - 3600 : time() + (86400 * 30),
        'path' => '/',
        'samesite' => 'Lax',
        'httponly' => false
    ];
    if (PHP_VERSION_ID >= 70300) {
        @setcookie('llf_token', $clear ? '' : $tok, $opts);
    } else {
        @setcookie('llf_token', $clear ? '' : $tok, $opts['expires'], '/');
    }
}

function llf_bearer(array $body = []): string {
    $candidates = [];
    if (!empty($_SERVER['HTTP_AUTHORIZATION'])) $candidates[] = $_SERVER['HTTP_AUTHORIZATION'];
    if (!empty($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) $candidates[] = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
    if (function_exists('getallheaders')) {
        $hdrs = getallheaders();
        if (is_array($hdrs)) {
            foreach ($hdrs as $k => $v) {
                if (strtolower((string)$k) === 'authorization') $candidates[] = $v;
            }
        }
    }
    foreach ($candidates as $h) {
        if (preg_match('/Bearer\s+(.+)/i', (string)$h, $m)) {
            return trim($m[1]);
        }
    }
    if (!empty($_COOKIE['llf_token'])) return trim((string)$_COOKIE['llf_token']);
    if (!empty($_GET['token'])) return trim((string)$_GET['token']);
    if (!empty($body['token'])) return trim((string)$body['token']);
    return '';
}

function llf_get_user(PDO $pdo, array $body = []): ?array {
    $tok = llf_bearer($body);
    if ($tok === '') return null;
    $st = $pdo->prepare('SELECT u.id, u.username, u.email, u.display_name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?');
    $st->execute([$tok]);
    $u = $st->fetch();
    return $u ?: null;
}

function llf_fmt_game(array $r, bool $withData = false, bool $withEdit = false): array {
    $g = [
        'id' => (int)$r['id'],
        'owner_id' => $r['owner_id'] !== null ? (int)$r['owner_id'] : null,
        'owner_name' => $r['display_name'] ?? 'Criador',
        'title' => $r['title'],
        'description' => $r['description'] ?? '',
        'mode' => $r['mode'],
        'is_public' => (bool)$r['is_public'],
        'share_slug' => $r['share_slug'],
        'plays' => (int)$r['plays'],
        'updated_at' => $r['updated_at'] ?? '',
        'play_url' => 'index.php?page=play&id=' . urlencode((string)$r['share_slug']),
    ];
    if ($withEdit) {
        $g['edit_token'] = $r['edit_token'];
        $g['edit_url'] = 'index.php?page=studio&edit=' . urlencode((string)$r['edit_token']);
    }
    if ($withData) {
        $dec = json_decode((string)($r['data_json'] ?? '{}'), true);
        $g['data'] = is_array($dec) ? $dec : [];
    }
    return $g;
}

try {
    require_once __DIR__ . '/config.php';
    $action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? '')));
    $body = llf_read_body();

    if ($action === 'health') {
        $info = [
            'php_version' => PHP_VERSION,
            'driver' => LLF_DB_DRIVER,
            'pdo_sqlite' => extension_loaded('pdo_sqlite'),
            'pdo_mysql' => extension_loaded('pdo_mysql'),
            'dir_writable' => is_writable(__DIR__),
        ];
        try {
            $pdo = llf_pdo();
            $info['db_ok'] = true;
            $info['users_count'] = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
            $info['games_count'] = (int)$pdo->query('SELECT COUNT(*) FROM games')->fetchColumn();
            llf_out(200, $info);
        } catch (Throwable $e) {
            $info['db_ok'] = false;
            $info['error'] = $e->getMessage();
            llf_out(500, $info);
        }
    }

    $pdo = llf_pdo();

    if ($action === 'register') {
        $username = strtolower(trim((string)($body['username'] ?? '')));
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $password = (string)($body['password'] ?? '');
        $display = trim((string)($body['display_name'] ?? ''));
        if ($display === '') $display = $username;

        // Se o usuário só preencheu um campo "login", tenta aproveitar como email/username
        if ($username === '' && strpos($email, '@') !== false) {
            $username = preg_replace('/[^a-z0-9_]/', '', explode('@', $email)[0]);
        }
        if (strlen($username) < 3) {
            llf_out(400, ['error' => 'Usuário precisa ter pelo menos 3 letras ou números.']);
        }
        if (strpos($email, '@') === false) {
            llf_out(400, ['error' => 'Informe um email válido (ex.: voce@email.com).']);
        }
        if (strlen($password) < 4) {
            llf_out(400, ['error' => 'A senha precisa ter pelo menos 4 caracteres.']);
        }

        $chk = $pdo->prepare('SELECT id FROM users WHERE lower(username) = ? OR lower(email) = ?');
        $chk->execute([$username, $email]);
        if ($chk->fetch()) {
            llf_out(409, ['error' => 'Usuário ou email já cadastrado. Tente entrar ou usar outro.']);
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        $pdo->prepare('INSERT INTO users (username, email, password_hash, display_name) VALUES (?, ?, ?, ?)')
            ->execute([$username, $email, $hash, $display]);
        $uid = (int)$pdo->lastInsertId();
        $tok = bin2hex(random_bytes(24));
        $pdo->prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)')->execute([$tok, $uid]);
        llf_set_token_cookie($tok);
        llf_out(201, [
            'token' => $tok,
            'user' => ['id' => $uid, 'username' => $username, 'email' => $email, 'display_name' => $display]
        ]);
    }

    if ($action === 'login') {
        $login = strtolower(trim((string)($body['login'] ?? $body['email'] ?? $body['username'] ?? '')));
        $password = (string)($body['password'] ?? '');
        if ($login === '' || $password === '') {
            llf_out(400, ['error' => 'Preencha email/usuário e senha.']);
        }
        $st = $pdo->prepare('SELECT * FROM users WHERE lower(username) = ? OR lower(email) = ?');
        $st->execute([$login, $login]);
        $u = $st->fetch();
        if (!$u || !password_verify($password, (string)$u['password_hash'])) {
            llf_out(401, ['error' => 'Usuário ou senha incorretos.']);
        }
        $tok = bin2hex(random_bytes(24));
        $pdo->prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)')->execute([$tok, (int)$u['id']]);
        llf_set_token_cookie($tok);
        llf_out(200, [
            'token' => $tok,
            'user' => ['id' => (int)$u['id'], 'username' => $u['username'], 'email' => $u['email'], 'display_name' => $u['display_name']]
        ]);
    }

    if ($action === 'logout') {
        $tok = llf_bearer($body);
        if ($tok !== '') {
            $pdo->prepare('DELETE FROM sessions WHERE token = ?')->execute([$tok]);
        }
        llf_set_token_cookie('', true);
        llf_out(200, ['ok' => true]);
    }

    if ($action === 'me') {
        $u = llf_get_user($pdo, $body);
        if (!$u) llf_out(401, ['error' => 'Não autenticado.']);
        llf_out(200, ['user' => $u]);
    }

    if ($action === 'public_games') {
        $q = strtolower(trim((string)($_GET['q'] ?? '')));
        $mode = strtolower(trim((string)($_GET['mode'] ?? '')));
        $sql = 'SELECT g.*, u.display_name FROM games g LEFT JOIN users u ON u.id = g.owner_id WHERE g.is_public = 1';
        $p = [];
        if (in_array($mode, ['2d', '3d', 'nodes', 'custom'], true)) { $sql .= ' AND g.mode = ?'; $p[] = $mode; }
        if ($q !== '') { $sql .= ' AND (lower(g.title) LIKE ? OR lower(g.description) LIKE ?)'; $p[] = "%{$q}%"; $p[] = "%{$q}%"; }
        $sql .= ' ORDER BY g.plays DESC, g.updated_at DESC LIMIT 100';
        $st = $pdo->prepare($sql); $st->execute($p);
        $rows = $st->fetchAll();
        $out = [];
        foreach ($rows as $r) $out[] = llf_fmt_game($r, false, false);
        llf_out(200, ['games' => $out]);
    }

    if ($action === 'my_games') {
        $u = llf_get_user($pdo, $body);
        if (!$u) llf_out(401, ['error' => 'Faça login para ver seus jogos.']);
        $st = $pdo->prepare('SELECT g.*, u.display_name FROM games g LEFT JOIN users u ON u.id = g.owner_id WHERE g.owner_id = ? ORDER BY g.updated_at DESC');
        $st->execute([(int)$u['id']]);
        $rows = $st->fetchAll();
        $out = [];
        foreach ($rows as $r) $out[] = llf_fmt_game($r, true, true);
        llf_out(200, ['games' => $out]);
    }

    if ($action === 'save_game') {
        $u = llf_get_user($pdo, $body);
        $gid = isset($body['id']) ? (int)$body['id'] : 0;
        $editTok = (string)($body['edit_token'] ?? '');
        $title = llf_substr(trim((string)($body['title'] ?? 'Novo Jogo LLF')), 100);
        $desc = llf_substr(trim((string)($body['description'] ?? '')), 400);
        $mode = in_array($body['mode'] ?? '', ['2d', '3d', 'nodes', 'custom'], true) ? $body['mode'] : '2d';
        $pub = !empty($body['is_public']) ? 1 : 0;
        $dataJson = json_encode($body['data'] ?? new stdClass(), JSON_UNESCAPED_UNICODE);

        if ($gid > 0 || $editTok !== '') {
            $st = $gid > 0
                ? $pdo->prepare('SELECT * FROM games WHERE id = ?')
                : $pdo->prepare('SELECT * FROM games WHERE edit_token = ?');
            $st->execute([$gid > 0 ? $gid : $editTok]);
            $row = $st->fetch();
            if (!$row) llf_out(404, ['error' => 'Jogo não encontrado.']);
            $ok = ($u && (int)$row['owner_id'] === (int)$u['id']) || ($editTok !== '' && hash_equals((string)$row['edit_token'], $editTok));
            if (!$ok) llf_out(403, ['error' => 'Sem permissão para editar este jogo.']);
            // Update parcial (ex.: botão Público/Privado do portal): NÃO apaga título/descrição/mode/data que não vieram!
            if (!isset($body['title']) || trim((string)$body['title']) === '') $title = (string)$row['title'];
            if (!array_key_exists('description', $body)) $desc = (string)($row['description'] ?? '');
            if (!in_array($body['mode'] ?? '', ['2d', '3d', 'nodes', 'custom'], true)) $mode = (string)$row['mode'];
            if (!array_key_exists('is_public', $body)) $pub = (int)$row['is_public'];
            if (!array_key_exists('data', $body)) $dataJson = (string)$row['data_json'];
            $now = date('Y-m-d H:i:s');
            $pdo->prepare('UPDATE games SET title=?, description=?, mode=?, is_public=?, data_json=?, updated_at=? WHERE id=?')
                ->execute([$title, $desc, $mode, $pub, $dataJson, $now, (int)$row['id']]);
            $st = $pdo->prepare('SELECT g.*, u.display_name FROM games g LEFT JOIN users u ON u.id = g.owner_id WHERE g.id = ?');
            $st->execute([(int)$row['id']]);
            llf_out(200, ['game' => llf_fmt_game($st->fetch(), true, true)]);
        } else {
            if (!$u) llf_out(401, ['error' => 'Faça login para salvar na nuvem.']);
            $slug = bin2hex(random_bytes(6));
            $et = bin2hex(random_bytes(12));
            $pdo->prepare('INSERT INTO games (owner_id, title, description, mode, is_public, share_slug, edit_token, data_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
                ->execute([(int)$u['id'], $title, $desc, $mode, $pub, $slug, $et, $dataJson]);
            $newId = (int)$pdo->lastInsertId();
            $st = $pdo->prepare('SELECT g.*, u.display_name FROM games g LEFT JOIN users u ON u.id = g.owner_id WHERE g.id = ?');
            $st->execute([$newId]);
            llf_out(201, ['game' => llf_fmt_game($st->fetch(), true, true)]);
        }
    }

    if ($action === 'delete_game') {
        $u = llf_get_user($pdo, $body);
        if (!$u) llf_out(401, ['error' => 'Não autenticado.']);
        $gid = (int)($body['id'] ?? $_GET['id'] ?? 0);
        $st = $pdo->prepare('SELECT * FROM games WHERE id = ?'); $st->execute([$gid]);
        $row = $st->fetch();
        if (!$row || (int)$row['owner_id'] !== (int)$u['id']) llf_out(403, ['error' => 'Sem permissão.']);
        $pdo->prepare('DELETE FROM games WHERE id = ?')->execute([$gid]);
        llf_out(200, ['ok' => true]);
    }

    if ($action === 'play') {
        $slug = (string)($_GET['id'] ?? '');
        $st = $pdo->prepare('SELECT g.*, u.display_name FROM games g LEFT JOIN users u ON u.id = g.owner_id WHERE g.share_slug = ?');
        $st->execute([$slug]);
        $row = $st->fetch();
        if (!$row) llf_out(404, ['error' => 'Jogo não encontrado.']);
        $pdo->prepare('UPDATE games SET plays = plays + 1 WHERE id = ?')->execute([(int)$row['id']]);
        $row['plays'] = (int)$row['plays'] + 1;
        llf_out(200, ['game' => llf_fmt_game($row, true, false)]);
    }

    if ($action === 'edit') {
        $tok = (string)($_GET['token'] ?? '');
        $st = $pdo->prepare('SELECT g.*, u.display_name FROM games g LEFT JOIN users u ON u.id = g.owner_id WHERE g.edit_token = ?');
        $st->execute([$tok]);
        $row = $st->fetch();
        if (!$row) llf_out(404, ['error' => 'Link editável inválido.']);
        llf_out(200, ['game' => llf_fmt_game($row, true, true)]);
    }

    llf_out(400, ['error' => 'Informe ?action= válido (health, register, login, logout, me, public_games, my_games, save_game, delete_game, play, edit).']);
} catch (Throwable $e) {
    llf_out(500, ['error' => 'Erro PHP/DB: ' . $e->getMessage()]);
}
