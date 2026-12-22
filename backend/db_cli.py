#!/usr/bin/env python3
# file: backend/db_cli.py
# Camada SQLite segura (queries parametrizadas + hash scrypt) usada pelo server.mjs
# enquanto PHP não estiver instalado no ambiente de preview.
# Espelha 100% os mesmos endpoints e schema de backend/api.php.

import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "data")
DB_PATH = os.path.join(DATA_DIR, "llf_engine.sqlite")
SCHEMA_PATH = os.path.join(ROOT, "backend", "schema.sql")


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1)
    return f"scrypt${salt}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    if not stored.startswith("scrypt$"):
        return False
    _, salt, expected = stored.split("$", 2)
    dk = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1)
    return hmac.compare_digest(dk.hex(), expected)


def get_conn():
    os.makedirs(DATA_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    with open(SCHEMA_PATH, "r", encoding="utf-8") as f:
        conn.executescript(f.read())
    seed_if_empty(conn)
    return conn


def seed_if_empty(conn):
    cnt = conn.execute("SELECT COUNT(*) FROM games").fetchone()[0]
    if cnt > 0:
        return
    # Cria usuário showcase para jogos oficiais públicos
    cur = conn.execute(
        "INSERT OR IGNORE INTO users (username, email, password_hash, display_name) VALUES (?, ?, ?, ?)",
        ("llf_oficial", "oficial@llf.engine", hash_password(secrets.token_hex(24)), "LLF Oficial")
    )
    owner_id = conn.execute("SELECT id FROM users WHERE username = ?", ("llf_oficial",)).fetchone()["id"]
    samples = [
        {
            "title": "Node Jumper 2D (100% Nodes)",
            "description": "Jogo plataforma completo feito inteiramente com Visual Script Nodes: movimento, pulo, gravidade, moedas, inimigo patrulha, dano, partículas, áudio sintetizado e HUD.",
            "mode": "nodes",
            "is_public": 1,
            "share_slug": "node-jumper-2d",
            "edit_token": "edit-node-jumper-demo",
            "data_json": json.dumps({"builtin": "node_jumper", "mode": "2d"}),
            "plays": 42
        },
        {
            "title": "Pixel Dash 2D",
            "description": "Plataforma 2D rápido com skyline neon, moedas, inimigos móveis, checkpoints e meta final.",
            "mode": "2d",
            "is_public": 1,
            "share_slug": "pixel-dash-2d",
            "edit_token": "edit-pixel-dash-demo",
            "data_json": json.dumps({"builtin": "pixel_dash", "mode": "2d"}),
            "plays": 28
        },
        {
            "title": "Void Runner 3D",
            "description": "Corredor 3D espacial com plataformas flutuantes, orbes, iluminação WebGL e gizmo de edição.",
            "mode": "3d",
            "is_public": 1,
            "share_slug": "void-runner-3d",
            "edit_token": "edit-void-runner-demo",
            "data_json": json.dumps({"builtin": "void_runner", "mode": "3d"}),
            "plays": 35
        }
    ]
    for s in samples:
        conn.execute(
            """INSERT INTO games (owner_id, title, description, mode, is_public, share_slug, edit_token, data_json, plays)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (owner_id, s["title"], s["description"], s["mode"], s["is_public"], s["share_slug"], s["edit_token"], s["data_json"], s["plays"])
        )
    conn.commit()


def auth_user(conn, token: str):
    if not token:
        return None
    row = conn.execute(
        """SELECT u.id, u.username, u.email, u.display_name, u.created_at
           FROM sessions s JOIN users u ON u.id = s.user_id
           WHERE s.token = ?""",
        (token,)
    ).fetchone()
    return dict(row) if row else None


def game_row_to_dict(row, include_data=False, include_edit_token=False):
    d = {
        "id": row["id"],
        "owner_id": row["owner_id"],
        "owner_name": row["display_name"] if "display_name" in row.keys() and row["display_name"] else "Criador",
        "title": row["title"],
        "description": row["description"],
        "mode": row["mode"],
        "is_public": bool(row["is_public"]),
        "share_slug": row["share_slug"],
        "plays": row["plays"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
        "play_url": f"/play.html?id={row['share_slug']}"
    }
    if include_edit_token:
        d["edit_token"] = row["edit_token"]
        d["edit_url"] = f"/?edit={row['edit_token']}"
    if include_data:
        try:
            d["data"] = json.loads(row["data_json"] or "{}")
        except Exception:
            d["data"] = {}
    return d


def handle(req):
    action = req.get("action")
    token = req.get("token") or ""
    body = req.get("body") or {}
    conn = get_conn()
    try:
        if action == "register":
            username = (body.get("username") or "").strip().lower()
            email = (body.get("email") or "").strip().lower()
            password = body.get("password") or ""
            display_name = (body.get("display_name") or username).strip()
            if len(username) < 3 or len(password) < 4 or "@" not in email:
                return {"status": 400, "data": {"error": "Preencha usuário (3+ letras), email válido e senha (4+ chars)."}}
            try:
                cur = conn.execute(
                    "INSERT INTO users (username, email, password_hash, display_name) VALUES (?, ?, ?, ?)",
                    (username, email, hash_password(password), display_name)
                )
            except sqlite3.IntegrityError:
                return {"status": 409, "data": {"error": "Usuário ou email já cadastrado."}}
            user_id = cur.lastrowid
            tok = secrets.token_hex(24)
            conn.execute("INSERT INTO sessions (token, user_id) VALUES (?, ?)", (tok, user_id))
            conn.commit()
            user = {"id": user_id, "username": username, "email": email, "display_name": display_name}
            return {"status": 201, "data": {"token": tok, "user": user}}

        if action == "login":
            login = (body.get("login") or body.get("email") or body.get("username") or "").strip().lower()
            password = body.get("password") or ""
            row = conn.execute(
                "SELECT * FROM users WHERE lower(username) = ? OR lower(email) = ?",
                (login, login)
            ).fetchone()
            if not row or not verify_password(password, row["password_hash"]):
                return {"status": 401, "data": {"error": "Usuário ou senha incorretos."}}
            tok = secrets.token_hex(24)
            conn.execute("INSERT INTO sessions (token, user_id) VALUES (?, ?)", (tok, row["id"]))
            conn.commit()
            user = {
                "id": row["id"], "username": row["username"],
                "email": row["email"], "display_name": row["display_name"]
            }
            return {"status": 200, "data": {"token": tok, "user": user}}

        if action == "logout":
            if token:
                conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
                conn.commit()
            return {"status": 200, "data": {"ok": True}}

        if action == "me":
            u = auth_user(conn, token)
            if not u:
                return {"status": 401, "data": {"error": "Não autenticado."}}
            return {"status": 200, "data": {"user": u}}

        if action == "public_games":
            q = (req.get("q") or "").strip().lower()
            mode = (req.get("mode") or "").strip().lower()
            sql = """SELECT g.*, u.display_name FROM games g
                     LEFT JOIN users u ON u.id = g.owner_id
                     WHERE g.is_public = 1"""
            params = []
            if mode in ("2d", "3d", "nodes", "custom"):
                sql += " AND g.mode = ?"
                params.append(mode)
            if q:
                sql += " AND (lower(g.title) LIKE ? OR lower(g.description) LIKE ?)"
                params.extend([f"%{q}%", f"%{q}%"])
            sql += " ORDER BY g.plays DESC, g.updated_at DESC LIMIT 100"
            rows = conn.execute(sql, params).fetchall()
            return {"status": 200, "data": {"games": [game_row_to_dict(r, include_edit_token=False) for r in rows]}}

        if action == "my_games":
            u = auth_user(conn, token)
            if not u:
                return {"status": 401, "data": {"error": "Faça login para ver seus jogos."}}
            rows = conn.execute(
                """SELECT g.*, u.display_name FROM games g
                   LEFT JOIN users u ON u.id = g.owner_id
                   WHERE g.owner_id = ? ORDER BY g.updated_at DESC""",
                (u["id"],)
            ).fetchall()
            return {"status": 200, "data": {"games": [game_row_to_dict(r, include_edit_token=True) for r in rows]}}

        if action == "create_game":
            u = auth_user(conn, token)
            if not u:
                return {"status": 401, "data": {"error": "Faça login para salvar jogos na nuvem SQLite."}}
            title = (body.get("title") or "Novo Jogo LLF").strip()[:80]
            description = (body.get("description") or "").strip()[:400]
            mode = body.get("mode") if body.get("mode") in ("2d", "3d", "nodes", "custom") else "2d"
            is_public = 1 if body.get("is_public") else 0
            data_json = json.dumps(body.get("data") or {})
            slug = secrets.token_hex(6)
            edit_tok = secrets.token_hex(12)
            cur = conn.execute(
                """INSERT INTO games (owner_id, title, description, mode, is_public, share_slug, edit_token, data_json)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (u["id"], title, description, mode, is_public, slug, edit_tok, data_json)
            )
            conn.commit()
            row = conn.execute(
                "SELECT g.*, u.display_name FROM games g LEFT JOIN users u ON u.id = g.owner_id WHERE g.id = ?",
                (cur.lastrowid,)
            ).fetchone()
            return {"status": 201, "data": {"game": game_row_to_dict(row, include_data=True, include_edit_token=True)}}

        if action == "update_game":
            u = auth_user(conn, token)
            edit_tok = req.get("edit_token") or body.get("edit_token") or ""
            gid = req.get("id")
            if gid:
                row = conn.execute("SELECT * FROM games WHERE id = ?", (gid,)).fetchone()
            elif edit_tok:
                row = conn.execute("SELECT * FROM games WHERE edit_token = ?", (edit_tok,)).fetchone()
            else:
                return {"status": 400, "data": {"error": "ID ou edit_token obrigatório."}}
            if not row:
                return {"status": 404, "data": {"error": "Jogo não encontrado."}}
            allowed = (u and row["owner_id"] == u["id"]) or (edit_tok and hmac.compare_digest(edit_tok, row["edit_token"]))
            if not allowed:
                return {"status": 403, "data": {"error": "Sem permissão para editar este jogo."}}
            title = (body.get("title") or row["title"]).strip()[:80]
            description = (body.get("description") if "description" in body else row["description"]).strip()[:400]
            mode = body.get("mode") if body.get("mode") in ("2d", "3d", "nodes", "custom") else row["mode"]
            is_public = int(bool(body["is_public"])) if "is_public" in body else row["is_public"]
            data_json = json.dumps(body["data"]) if "data" in body else row["data_json"]
            conn.execute(
                """UPDATE games SET title=?, description=?, mode=?, is_public=?, data_json=?, updated_at=datetime('now')
                   WHERE id=?""",
                (title, description, mode, is_public, data_json, row["id"])
            )
            conn.commit()
            updated = conn.execute(
                "SELECT g.*, u.display_name FROM games g LEFT JOIN users u ON u.id = g.owner_id WHERE g.id = ?",
                (row["id"],)
            ).fetchone()
            return {"status": 200, "data": {"game": game_row_to_dict(updated, include_data=True, include_edit_token=True)}}

        if action == "delete_game":
            u = auth_user(conn, token)
            if not u:
                return {"status": 401, "data": {"error": "Não autenticado."}}
            gid = req.get("id")
            row = conn.execute("SELECT * FROM games WHERE id = ?", (gid,)).fetchone()
            if not row:
                return {"status": 404, "data": {"error": "Jogo não encontrado."}}
            if row["owner_id"] != u["id"]:
                return {"status": 403, "data": {"error": "Sem permissão."}}
            conn.execute("DELETE FROM games WHERE id = ?", (gid,))
            conn.commit()
            return {"status": 200, "data": {"ok": True}}

        if action == "get_play":
            slug = req.get("slug") or ""
            row = conn.execute(
                "SELECT g.*, u.display_name FROM games g LEFT JOIN users u ON u.id = g.owner_id WHERE g.share_slug = ?",
                (slug,)
            ).fetchone()
            if not row:
                return {"status": 404, "data": {"error": "Jogo não encontrado."}}
            conn.execute("UPDATE games SET plays = plays + 1 WHERE id = ?", (row["id"],))
            conn.commit()
            row = conn.execute(
                "SELECT g.*, u.display_name FROM games g LEFT JOIN users u ON u.id = g.owner_id WHERE g.id = ?",
                (row["id"],)
            ).fetchone()
            return {"status": 200, "data": {"game": game_row_to_dict(row, include_data=True, include_edit_token=False)}}

        if action == "get_edit":
            tok = req.get("edit_token") or ""
            row = conn.execute(
                "SELECT g.*, u.display_name FROM games g LEFT JOIN users u ON u.id = g.owner_id WHERE g.edit_token = ?",
                (tok,)
            ).fetchone()
            if not row:
                return {"status": 404, "data": {"error": "Link editável inválido ou expirado."}}
            return {"status": 200, "data": {"game": game_row_to_dict(row, include_data=True, include_edit_token=True)}}

        return {"status": 400, "data": {"error": f"Ação desconhecida: {action}"}}
    finally:
        conn.close()


if __name__ == "__main__":
    raw = sys.stdin.read()
    req = json.loads(raw) if raw.strip() else {}
    print(json.dumps(handle(req), ensure_ascii=False))
