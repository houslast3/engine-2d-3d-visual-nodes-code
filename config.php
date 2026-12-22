<?php
// file: config.php
// Configuração blindada para InfinityFree e qualquer hospedagem PHP (7.4 / 8.0 / 8.1 / 8.2 / 8.3).
// - NÃO depende de pasta /public/
// - NÃO depende de .htaccess / mod_rewrite
// - NÃO depende de arquivo externo backend/schema.sql (schema embutido aqui!)
// - Suporta SQLite (padrão, zero config) OU MySQL (recomendado no InfinityFree se SQLite falhar)

// Mude para 'mysql' se quiser usar o banco MySQL do painel do InfinityFree:
if (!defined('LLF_DB_DRIVER')) define('LLF_DB_DRIVER', 'sqlite');

// Caminho do banco SQLite (criado automaticamente se a pasta permitir escrita)
if (!defined('LLF_SQLITE_PATH')) define('LLF_SQLITE_PATH', __DIR__ . '/data/llf_engine.sqlite');

// Configurações MySQL do InfinityFree (preencha apenas se mudar LLF_DB_DRIVER para 'mysql')
if (!defined('LLF_MYSQL_HOST')) define('LLF_MYSQL_HOST', 'sqlXXX.infinityfree.com');
if (!defined('LLF_MYSQL_DB'))   define('LLF_MYSQL_DB',   'if0_XXXXXXX_llf');
if (!defined('LLF_MYSQL_USER')) define('LLF_MYSQL_USER', 'if0_XXXXXXX');
if (!defined('LLF_MYSQL_PASS')) define('LLF_MYSQL_PASS', '');

function llf_create_tables(PDO $pdo, string $driver): void {
    if ($driver === 'mysql') {
        $queries = [
            "CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                username VARCHAR(60) NOT NULL UNIQUE,
                email VARCHAR(140) NOT NULL UNIQUE,
                password_hash VARCHAR(255) NOT NULL,
                display_name VARCHAR(80) NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
            "CREATE TABLE IF NOT EXISTS sessions (
                token VARCHAR(80) PRIMARY KEY,
                user_id INT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_sess_user (user_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
            "CREATE TABLE IF NOT EXISTS games (
                id INT AUTO_INCREMENT PRIMARY KEY,
                owner_id INT NULL,
                title VARCHAR(100) NOT NULL,
                description TEXT,
                mode VARCHAR(20) NOT NULL DEFAULT '2d',
                is_public TINYINT(1) NOT NULL DEFAULT 0,
                share_slug VARCHAR(40) NOT NULL UNIQUE,
                edit_token VARCHAR(60) NOT NULL UNIQUE,
                data_json LONGTEXT NOT NULL,
                plays INT NOT NULL DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
        ];
    } else {
        $queries = [
            "CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL UNIQUE,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                display_name TEXT NOT NULL,
                created_at TEXT DEFAULT (datetime('now'))
            )",
            "CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                created_at TEXT DEFAULT (datetime('now'))
            )",
            "CREATE TABLE IF NOT EXISTS games (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                owner_id INTEGER NULL,
                title TEXT NOT NULL,
                description TEXT DEFAULT '',
                mode TEXT NOT NULL DEFAULT '2d',
                is_public INTEGER NOT NULL DEFAULT 0,
                share_slug TEXT NOT NULL UNIQUE,
                edit_token TEXT NOT NULL UNIQUE,
                data_json TEXT NOT NULL,
                plays INTEGER NOT NULL DEFAULT 0,
                created_at TEXT DEFAULT (datetime('now')),
                updated_at TEXT DEFAULT (datetime('now'))
            )"
        ];
    }
    foreach ($queries as $sql) {
        $pdo->exec($sql);
    }
}

function llf_seed_initial(PDO $pdo, string $driver): void {
    $cnt = (int)$pdo->query('SELECT COUNT(*) FROM games')->fetchColumn();
    if ($cnt > 0) return;

    $pass = password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT);
    $sqlUser = ($driver === 'mysql')
        ? 'INSERT IGNORE INTO users (username, email, password_hash, display_name) VALUES (?, ?, ?, ?)'
        : 'INSERT OR IGNORE INTO users (username, email, password_hash, display_name) VALUES (?, ?, ?, ?)';
    $pdo->prepare($sqlUser)->execute(['llf_oficial', 'oficial@llf.engine', $pass, 'LLF Oficial']);
    $uid = (int)$pdo->query("SELECT id FROM users WHERE username = 'llf_oficial'")->fetchColumn();

    $sqlGame = ($driver === 'mysql')
        ? 'INSERT IGNORE INTO games (owner_id, title, description, mode, is_public, share_slug, edit_token, data_json, plays) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        : 'INSERT OR IGNORE INTO games (owner_id, title, description, mode, is_public, share_slug, edit_token, data_json, plays) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)';
    $ins = $pdo->prepare($sqlGame);
    $ins->execute([$uid, 'Node Jumper 2D (100% Nodes)', 'Plataforma feito inteiramente com Visual Script Nodes.', 'nodes', 1, 'node-jumper-2d', 'edit-node-jumper-demo', json_encode(['builtin' => 'node_jumper']), 42]);
    $ins->execute([$uid, 'Pixel Dash 2D', 'Plataforma 2D rápido com moedas, inimigos e checkpoints.', '2d', 1, 'pixel-dash-2d', 'edit-pixel-dash-demo', json_encode(['builtin' => 'pixel_dash']), 28]);
    $ins->execute([$uid, 'Void Runner 3D', 'Corredor 3D espacial em WebGL.', '3d', 1, 'void-runner-3d', 'edit-void-runner-demo', json_encode(['builtin' => 'void_runner']), 35]);
    $ins->execute([$uid, 'Blackjack LLF (Cartas)', 'Jogo de cartas completo com menu inicial, apostas e dealer IA.', 'custom', 1, 'blackjack-llf', 'edit-blackjack-demo', json_encode(['builtin' => 'blackjack']), 51]);
}

function llf_pdo(): PDO {
    static $pdo = null;
    if ($pdo !== null) return $pdo;

    $driver = strtolower((string)LLF_DB_DRIVER);

    if ($driver === 'mysql') {
        if (!extension_loaded('pdo_mysql')) {
            throw new RuntimeException('Extensão pdo_mysql não está ativa neste servidor PHP.');
        }
        if (strpos(LLF_MYSQL_HOST, 'sqlXXX') !== false) {
            throw new RuntimeException('Configure LLF_MYSQL_HOST, LLF_MYSQL_DB, LLF_MYSQL_USER e LLF_MYSQL_PASS em config.php.');
        }
        $dsn = 'mysql:host=' . LLF_MYSQL_HOST . ';dbname=' . LLF_MYSQL_DB . ';charset=utf8mb4';
        $pdo = new PDO($dsn, LLF_MYSQL_USER, LLF_MYSQL_PASS, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
    } else {
        if (!extension_loaded('pdo_sqlite')) {
            throw new RuntimeException('Extensão pdo_sqlite não está ativa neste servidor PHP (InfinityFree). Troque LLF_DB_DRIVER para "mysql" em config.php e preencha os dados do seu banco MySQL.');
        }
        $dbPath = LLF_SQLITE_PATH;
        $dir = dirname($dbPath);
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        if (!is_dir($dir) || !is_writable($dir)) {
            // Fallback: tenta pasta temporária do servidor se /data/ bloquear escrita
            $dbPath = __DIR__ . '/llf_engine.sqlite';
            if (!is_writable(__DIR__)) {
                $dbPath = rtrim(sys_get_temp_dir(), '/\\') . '/llf_engine.sqlite';
            }
        }
        $pdo = new PDO('sqlite:' . $dbPath, null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
        try { $pdo->exec('PRAGMA journal_mode = WAL;'); } catch (Throwable $e) { /* ignora em FS restrito */ }
        try { $pdo->exec('PRAGMA foreign_keys = OFF;'); } catch (Throwable $e) { /* ignora */ }
    }

    llf_create_tables($pdo, $driver);
    llf_seed_initial($pdo, $driver);
    return $pdo;
}
