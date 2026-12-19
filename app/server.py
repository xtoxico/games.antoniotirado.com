#!/usr/bin/env python3
"""Backend modular para games.antoniotirado.com — XtHome Arcade 2.0.

Tablas SQLite en /data/arcade.db:
- scores: rankings por juego (defensor, cables, snake)
- achievements: logros desbloqueados por jugador
- tracks: composiciones guardadas del sintetizador chiptune
"""

import json
import os
import re
import sqlite3
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

BASE = Path(__file__).parent
STATIC = BASE / "static"
DATA = Path(os.environ.get("DATA_DIR", "/data"))
DB_PATH = DATA / "arcade.db"

DATA.mkdir(parents=True, exist_ok=True)


def init_db():
    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("""
        CREATE TABLE IF NOT EXISTS scores (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            game TEXT NOT NULL,
            name TEXT NOT NULL,
            score INTEGER NOT NULL,
            meta TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        )
    """)
    conn.execute("CREATE INDEX IF NOT EXISTS idx_scores_game ON scores(game, score DESC)")

    conn.execute("""
        CREATE TABLE IF NOT EXISTS achievements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            player TEXT NOT NULL,
            badge_id TEXT NOT NULL,
            badge_title TEXT NOT NULL,
            unlocked_at TEXT NOT NULL,
            UNIQUE(player, badge_id)
        )
    """)

    conn.execute("""
        CREATE TABLE IF NOT EXISTS tracks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            author TEXT NOT NULL,
            bpm INTEGER NOT NULL,
            grid_json TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    """)

    # Semillas iniciales para picar a la familia
    cnt = conn.execute("SELECT COUNT(*) FROM scores").fetchone()[0]
    if cnt == 0:
        seeds = [
            ("defensor", "TUX-BOT", 4800, "O4 · TACHYON-01", "2026-12-19 00:00"),
            ("defensor", "KIRKWOOD", 2900, "O3 · KIRKWOOD", "2026-12-19 00:00"),
            ("defensor", "ZFS-SCRUB", 1600, "O2 · GUARDIAN", "2026-12-19 00:00"),
            ("cables", "EDGEROUTER", 1850, "7x7 · 42s", "2026-12-19 00:00"),
            ("cables", "TRUENAS", 1200, "5x5 · 28s", "2026-12-19 00:00"),
            ("snake", "AOVE-BOT", 320, "Overclock", "2026-12-19 00:00"),
            ("snake", "RUST-CRAB", 210, "Normal", "2026-12-19 00:00"),
        ]
        conn.executemany(
            "INSERT INTO scores (game, name, score, meta, created_at) VALUES (?, ?, ?, ?, ?)",
            seeds,
        )

    conn.commit()
    conn.close()


def clean_str(val, maxlen=24, default="ANON"):
    s = re.sub(r"[^A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ _./:·-]", "", str(val or "")).strip()[:maxlen]
    return s or default


def get_scores(game=None, limit=12):
    conn = sqlite3.connect(DB_PATH)
    if game:
        rows = conn.execute(
            "SELECT game, name, score, meta, created_at FROM scores WHERE game = ? ORDER BY score DESC, id ASC LIMIT ?",
            (game, limit),
        ).fetchall()
    else:
        rows = conn.execute(
            "SELECT game, name, score, meta, created_at FROM scores ORDER BY score DESC, id ASC LIMIT ?",
            (limit,),
        ).fetchall()
    conn.close()
    return [
        {"game": r[0], "name": r[1], "score": r[2], "meta": r[3], "date": r[4]}
        for r in rows
    ]


def add_score(game, name, score, meta=""):
    g = clean_str(game, 16, "defensor").lower()
    if g not in ("defensor", "cables", "snake"):
        raise ValueError("Juego no válido")
    nm = clean_str(name, 14, "ANON").upper()
    mt = clean_str(meta, 32, "")
    sc = max(0, min(9_999_999, int(score)))
    ts = time.strftime("%Y-%m-%d %H:%M")
    conn = sqlite3.connect(DB_PATH)
    conn.execute(
        "INSERT INTO scores (game, name, score, meta, created_at) VALUES (?, ?, ?, ?, ?)",
        (g, nm, sc, mt, ts),
    )
    conn.commit()
    conn.close()
    return get_scores(g)


def get_achievements():
    conn = sqlite3.connect(DB_PATH)
    rows = conn.execute(
        "SELECT player, badge_id, badge_title, unlocked_at FROM achievements ORDER BY id DESC LIMIT 40"
    ).fetchall()
    conn.close()
    return [
        {"player": r[0], "badge_id": r[1], "badge_title": r[2], "date": r[3]}
        for r in rows
    ]


def unlock_achievement(player, badge_id, badge_title):
    pl = clean_str(player, 14, "ANON").upper()
    bid = clean_str(badge_id, 32, "badge").lower()
    bt = clean_str(badge_title, 48, "Logro")
    ts = time.strftime("%Y-%m-%d %H:%M")
    conn = sqlite3.connect(DB_PATH)
    conn.execute(
        "INSERT OR IGNORE INTO achievements (player, badge_id, badge_title, unlocked_at) VALUES (?, ?, ?, ?)",
        (pl, bid, bt, ts),
    )
    conn.commit()
    conn.close()
    return get_achievements()


def get_tracks(limit=20):
    conn = sqlite3.connect(DB_PATH)
    rows = conn.execute(
        "SELECT id, title, author, bpm, grid_json, created_at FROM tracks ORDER BY id DESC LIMIT ?",
        (limit,),
    ).fetchall()
    conn.close()
    out = []
    for r in rows:
        try:
            grid = json.loads(r[4])
        except Exception:
            grid = None
        out.append({
            "id": r[0], "title": r[1], "author": r[2],
            "bpm": r[3], "grid": grid, "date": r[5],
        })
    return out


def save_track(title, author, bpm, grid):
    t = clean_str(title, 28, "Sin título")
    a = clean_str(author, 14, "DJ").upper()
    b = max(60, min(200, int(bpm)))
    g_str = json.dumps(grid)
    if len(g_str) > 16384:
        raise ValueError("Secuencia demasiado grande")
    ts = time.strftime("%Y-%m-%d %H:%M")
    conn = sqlite3.connect(DB_PATH)
    conn.execute(
        "INSERT INTO tracks (title, author, bpm, grid_json, created_at) VALUES (?, ?, ?, ?, ?)",
        (t, a, b, g_str, ts),
    )
    conn.commit()
    conn.close()
    return get_tracks()


def get_summary():
    conn = sqlite3.connect(DB_PATH)
    s_cnt = conn.execute("SELECT COUNT(*) FROM scores").fetchone()[0]
    a_cnt = conn.execute("SELECT COUNT(*) FROM achievements").fetchone()[0]
    t_cnt = conn.execute("SELECT COUNT(*) FROM tracks").fetchone()[0]
    conn.close()
    return {"scores": s_cnt, "achievements": a_cnt, "tracks": t_cnt}


TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".json": "application/json",
}


class Handler(BaseHTTPRequestHandler):
    server_version = "xthome-arcade/2.0"

    def log_message(self, fmt, *a):
        pass

    def _send(self, code, body, ctype="application/json"):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False).encode("utf-8")
        elif isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self, max_bytes=32768):
        n = int(self.headers.get("Content-Length", "0"))
        if n <= 0 or n > max_bytes:
            raise ValueError("Payload inválido")
        return json.loads(self.rfile.read(n).decode("utf-8"))

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)

        if path == "/healthz":
            return self._send(200, {"ok": True})
        if path == "/api/summary":
            return self._send(200, get_summary())
        if path == "/api/scores":
            game = qs.get("game", [None])[0]
            return self._send(200, {"scores": get_scores(game)})
        if path == "/api/achievements":
            return self._send(200, {"achievements": get_achievements()})
        if path == "/api/tracks":
            return self._send(200, {"tracks": get_tracks()})

        if path == "/":
            path = "/index.html"
        f = (STATIC / path.lstrip("/")).resolve()
        if not str(f).startswith(str(STATIC.resolve())) or not f.is_file():
            return self._send(404, {"error": "not found"})
        return self._send(200, f.read_bytes(), TYPES.get(f.suffix, "application/octet-stream"))

    def do_POST(self):
        path = urlparse(self.path).path
        try:
            data = self._read_json()
            if path == "/api/scores":
                scores = add_score(
                    data.get("game", "defensor"),
                    data.get("name", "ANON"),
                    data.get("score", 0),
                    data.get("meta", ""),
                )
                return self._send(200, {"ok": True, "scores": scores})
            if path == "/api/achievements":
                achs = unlock_achievement(
                    data.get("player", "ANON"),
                    data.get("badge_id", ""),
                    data.get("badge_title", ""),
                )
                return self._send(200, {"ok": True, "achievements": achs})
            if path == "/api/tracks":
                tracks = save_track(
                    data.get("title", "Sin título"),
                    data.get("author", "DJ"),
                    data.get("bpm", 124),
                    data.get("grid"),
                )
                return self._send(200, {"ok": True, "tracks": tracks})
            return self._send(404, {"error": "not found"})
        except Exception as exc:
            return self._send(400, {"error": str(exc)})


if __name__ == "__main__":
    init_db()
    port = int(os.environ.get("PORT", "8080"))
    print(f"xthome-arcade 2.0 escuchando en :{port}", flush=True)
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
