// file: server.mjs
// Servidor HTTP da LLF Game Engine:
// - Anti-cache automático em TODOS os 130+ ES modules e CSS (?v=<BUILD_ID>)
// - API REST SQLite real (/api/register, /api/login, /api/logout, /api/me,
//   /api/games, /api/public-games, /api/play/:slug, /api/edit/:token)
//   usando backend/db_cli.py (mesmo schema/rotas de backend/api.php!).

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';
const BUILD_ID = `llf-${Date.now().toString(36)}`;
const DB_CLI = path.join(ROOT, 'backend', 'db_cli.py');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

function callDb(payload) {
  // Windows nem sempre tem `python3` (pode ser o stub da Microsoft Store): tenta python3 -> python -> py -3
  const candidates = [
    ['python3', [DB_CLI]],
    ['python', [DB_CLI]],
    ['py', ['-3', DB_CLI]]
  ];
  let lastErr = null;
  for (const [cmd, args] of candidates) {
    try {
      const out = execFileSync(cmd, args, {
        input: JSON.stringify(payload),
        encoding: 'utf8',
        maxBuffer: 10 * 1024 * 1024
      });
      return JSON.parse(out);
    } catch (err) {
      lastErr = err;
      // Só tenta o próximo se o binário não existe; erro real do script não se mascara trocando de interpretador
      if (err && err.code !== 'ENOENT') break;
    }
  }
  return { status: 500, data: { error: String(lastErr?.stderr || lastErr?.message || 'DB error').slice(0, 400) } };
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const txt = Buffer.concat(chunks).toString('utf8');
      try { resolve(txt ? JSON.parse(txt) : {}); }
      catch { resolve({}); }
    });
  });
}

function sendJson(res, status, data) {
  const buf = Buffer.from(JSON.stringify(data), 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': buf.length
  });
  res.end(buf);
}

function resolveSafePath(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  if (clean === '/' || clean === '/index.html' || clean === '/studio') {
    return path.join(ROOT, 'engine', 'public', 'index.html');
  }
  if (clean === '/index.php') {
    return path.join(ROOT, 'engine', 'public', 'home.html');
  }
  if (clean === '/home' || clean === '/home.html') {
    return path.join(ROOT, 'engine', 'public', 'home.html');
  }
  if (clean === '/gallery' || clean === '/gallery.html') {
    return path.join(ROOT, 'engine', 'public', 'gallery.html');
  }
  if (clean === '/play' || clean === '/play.html') {
    return path.join(ROOT, 'engine', 'public', 'play.html');
  }
  const normalized = path.normalize(clean).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.join(ROOT, normalized);
  if (!fullPath.startsWith(ROOT)) return null;
  if (fs.existsSync(fullPath) && fs.statSync(fullPath).isDirectory()) {
    const idx = path.join(fullPath, 'index.html');
    if (fs.existsSync(idx)) return idx;
  }
  return fullPath;
}

function rewriteJsImports(src, version) {
  let out = src.replace(
    /(\b(?:from|import)\s+)(['"])(\.{1,2}\/[^'"?#]+?\.(?:m?js))(?:\?[^'"]*)?\2/g,
    (_, kw, q, p) => `${kw}${q}${p}?v=${version}${q}`
  );
  out = out.replace(
    /(\bimport\s*\(\s*)(['"])(\.{1,2}\/[^'"?#]+?\.(?:m?js))(?:\?[^'"]*)?\2(\s*\))/g,
    (_, open, q, p, close) => `${open}${q}${p}?v=${version}${q}${close}`
  );
  return out;
}

function rewriteCssImports(src, version) {
  return src.replace(
    /(@import\s+(?:url\(\s*)?)(['"]?)([^'")?#]+?\.css)(?:\?[^'")]*)?\2(\s*\)?)/g,
    (_, pre, q, p, post) => `${pre}${q}${p}?v=${version}${q}${post}`
  );
}

function rewriteHtmlRefs(src, version) {
  let out = src.replace(
    /(href|src)=(['"])((?:\.?\/)?engine\/[^'"?#]+?\.(?:css|m?js))(?:\?[^'"]*)?\2/g,
    (_, attr, q, p) => `${attr}=${q}${p}?v=${version}${q}`
  );
  out = out.replace('__NEXUS_BUILD_ID__', version);
  return out;
}

function getAuthToken(req, parsedUrl = null) {
  const h = req.headers.authorization || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (m) return m[1].trim();
  const cookie = req.headers.cookie || '';
  const cm = cookie.match(/(?:^|;\s*)llf_token=([^;]+)/);
  if (cm) return decodeURIComponent(cm[1]);
  if (parsedUrl) {
    const t = parsedUrl.searchParams.get('token');
    if (t) return t.trim();
  }
  return '';
}

async function handleApi(req, res, parsed, methodOverride = null) {
  const pathname = parsed.pathname;
  const method = methodOverride || req.method || 'GET';
  const body = ['POST', 'PUT', 'PATCH'].includes(method) ? await readBody(req) : {};
  const token = getAuthToken(req, parsed) || body.token || '';

  try {
    if (pathname === '/api/register' && method === 'POST') {
      const r = callDb({ action: 'register', body });
      return sendJson(res, r.status, r.data);
    }
    if (pathname === '/api/login' && method === 'POST') {
      const r = callDb({ action: 'login', body });
      return sendJson(res, r.status, r.data);
    }
    if (pathname === '/api/logout' && method === 'POST') {
      const r = callDb({ action: 'logout', token });
      return sendJson(res, r.status, r.data);
    }
    if (pathname === '/api/me' && method === 'GET') {
      const r = callDb({ action: 'me', token });
      return sendJson(res, r.status, r.data);
    }
    if (pathname === '/api/public-games' && method === 'GET') {
      const r = callDb({
        action: 'public_games',
        q: parsed.searchParams.get('q') || '',
        mode: parsed.searchParams.get('mode') || ''
      });
      return sendJson(res, r.status, r.data);
    }
    if (pathname === '/api/games' && method === 'GET') {
      const r = callDb({ action: 'my_games', token });
      return sendJson(res, r.status, r.data);
    }
    if (pathname === '/api/games' && method === 'POST') {
      const r = callDb({ action: 'create_game', token, body });
      return sendJson(res, r.status, r.data);
    }
    const mGame = pathname.match(/^\/api\/games\/(\d+)$/);
    if (mGame) {
      const id = Number(mGame[1]);
      if (method === 'PUT' || method === 'PATCH') {
        const r = callDb({ action: 'update_game', token, id, body });
        return sendJson(res, r.status, r.data);
      }
      if (method === 'DELETE') {
        const r = callDb({ action: 'delete_game', token, id });
        return sendJson(res, r.status, r.data);
      }
    }
    const mPlay = pathname.match(/^\/api\/play\/([a-zA-Z0-9_-]+)$/);
    if (mPlay && method === 'GET') {
      const r = callDb({ action: 'get_play', slug: mPlay[1] });
      return sendJson(res, r.status, r.data);
    }
    const mEdit = pathname.match(/^\/api\/edit\/([a-zA-Z0-9_-]+)$/);
    if (mEdit && method === 'GET') {
      const r = callDb({ action: 'get_edit', edit_token: mEdit[1] });
      return sendJson(res, r.status, r.data);
    }
    return sendJson(res, 404, { error: 'Endpoint API não encontrado.' });
  } catch (err) {
    return sendJson(res, 500, { error: `Erro SQLite: ${err.message}` });
  }
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0, s-maxage=0');
  res.setHeader('Surrogate-Control', 'no-store');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Vary', '*');
  res.setHeader('X-LLF-Build', BUILD_ID);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const rawUrl = req.url || '/';
  const parsed = new URL(rawUrl, `http://${req.headers.host || 'localhost'}`);

  if (parsed.pathname === '/api.php') {
    const action = parsed.searchParams.get('action') || '';
    if (action === 'health') {
      const r = callDb({ action: 'public_games', q: '', mode: '' });
      return sendJson(res, 200, {
        php_version: 'node-mirror (local preview)',
        driver: 'sqlite',
        db_ok: r.status === 200,
        games_count: r.data?.games?.length || 0
      });
    }
    const map = {
      register: ['POST', '/api/register'],
      login: ['POST', '/api/login'],
      logout: ['POST', '/api/logout'],
      me: ['GET', '/api/me'],
      public_games: ['GET', '/api/public-games'],
      my_games: ['GET', '/api/games'],
      save_game: ['POST', '/api/games'],
      delete_game: ['DELETE', `/api/games/${parsed.searchParams.get('id') || '0'}`],
      play: ['GET', `/api/play/${parsed.searchParams.get('id') || ''}`],
      edit: ['GET', `/api/edit/${parsed.searchParams.get('token') || ''}`]
    };
    if (map[action]) {
      const [m, p] = map[action];
      const fakeUrl = new URL(p + parsed.search, `http://${req.headers.host || 'localhost'}`);
      if (action === 'save_game') {
        const body = await readBody(req);
        const r = callDb({ action: body.id ? 'update_game' : 'create_game', id: body.id, token: getAuthToken(req, parsed) || body.token || '', body });
        return sendJson(res, r.status, r.data);
      }
      handleApi(req, res, fakeUrl, m);
      return;
    }
    return sendJson(res, 400, { error: `action inválida: ${action}` });
  }

  if (parsed.pathname.startsWith('/api/')) {
    handleApi(req, res, parsed);
    return;
  }

  if (parsed.pathname === '/index.php') {
    const pg = parsed.searchParams.get('page') || 'home';
    const target = pg === 'studio' ? 'index.html' : pg === 'play' ? 'play.html' : pg === 'gallery' ? 'gallery.html' : 'home.html';
    const htmlPath = path.join(ROOT, 'engine', 'public', target);
    const text = fs.readFileSync(htmlPath, 'utf8');
    const payload = Buffer.from(rewriteHtmlRefs(text, BUILD_ID), 'utf8');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': payload.length });
    res.end(payload);
    return;
  }

  const isRaw = parsed.searchParams.get('raw') === '1';
  const reqVersion = parsed.searchParams.get('v') || BUILD_ID;

  const filePath = resolveSafePath(parsed.pathname);
  if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`404 Não encontrado: ${rawUrl}`);
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || 'application/octet-stream';

  try {
    let payload;
    if (!isRaw && (ext === '.html' || ext === '.css' || ext === '.js' || ext === '.mjs')) {
      const text = fs.readFileSync(filePath, 'utf8');
      if (ext === '.html') {
        payload = Buffer.from(rewriteHtmlRefs(text, BUILD_ID), 'utf8');
      } else if (ext === '.css') {
        payload = Buffer.from(rewriteCssImports(text, reqVersion), 'utf8');
      } else {
        payload = Buffer.from(rewriteJsImports(text, reqVersion), 'utf8');
      }
    } else {
      payload = fs.readFileSync(filePath);
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': payload.length
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(payload);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`500 Erro interno: ${err.message}`);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`LLF Game Engine ativa em http://${HOST}:${PORT} (build ${BUILD_ID})`);
});
