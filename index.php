<?php
// file: index.php
// Ponto de entrada ÚNICO na raiz (ou qualquer subpasta, ex.: /gameengine/) para InfinityFree.
// Envia cabeçalhos anti-cache e atualiza automaticamente ?v= pelo timestamp do arquivo!

header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('Expires: 0');
header('Content-Type: text/html; charset=utf-8');

$page = isset($_GET['page']) ? (string)$_GET['page'] : 'home';

function llf_serve_html(string $relPath): void {
    $full = __DIR__ . '/' . $relPath;
    if (!is_file($full)) {
        http_response_code(404);
        echo 'Arquivo não encontrado: ' . htmlspecialchars($relPath, ENT_QUOTES, 'UTF-8');
        exit;
    }
    $html = file_get_contents($full);
    $ver = @filemtime(__DIR__ . '/engine/public/studio.bundle.js');
    if (!$ver) $ver = time();
    $html = str_replace('__NEXUS_BUILD_ID__', 'php-' . $ver, $html);
    $html = preg_replace('/\?v=[a-zA-Z0-9._-]+/', '?v=' . $ver, $html);
    echo $html;
    exit;
}

if ($page === 'studio') {
    llf_serve_html('engine/public/index.html');
}
if ($page === 'play') {
    llf_serve_html('engine/public/play.html');
}
if ($page === 'gallery') {
    llf_serve_html('engine/public/gallery.html');
}
llf_serve_html('engine/public/home.html');
