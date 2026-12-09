#!/usr/bin/env python3
"""ルミテリアの ローカル サーバー。

- ゲームの ファイルを くばる（いつも あたらしい ものを よむように キャッシュ しない）
- GET  /save : パソコンに しまった いちばん あたらしい セーブを かえす
- POST /save : セーブを saves/latest.json に かく（10ぷんに 1こ backups/ にも のこす）

つかいかた:  python3 serve.py [ポート]   （きまりは 8931）
"""
import http.server
import json
import os
import sys
import time

ROOT = os.path.dirname(os.path.abspath(__file__))
SAVES = os.path.join(ROOT, "saves")
LATEST = os.path.join(SAVES, "latest.json")
BACKUPS = os.path.join(SAVES, "backups")
KEEP = 200            # backups/ に のこす かず
EVERY = 10 * 60       # backups/ に のこす かんかく（びょう）
MAX_BYTES = 20 * 1024 * 1024


def is_game_key(k):
    return isinstance(k, str) and (k.startswith("lumi") or k.startswith("boken-"))


def world_count(data):
    return sum(1 for k in data if k.startswith("boken-world-"))


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.split("?")[0] == "/save":
            if not os.path.exists(LATEST):
                return self._json(404, {"ok": False})
            with open(LATEST, encoding="utf-8") as f:
                return self._json(200, json.load(f))
        if self.path.split("?")[0].startswith("/saves"):
            return self._json(403, {"ok": False})
        return super().do_GET()

    def do_POST(self):
        if self.path.split("?")[0] != "/save":
            return self._json(404, {"ok": False})
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > MAX_BYTES:
            return self._json(400, {"ok": False})
        try:
            j = json.loads(self.rfile.read(n).decode("utf-8"))
            data = {k: v for k, v in j["data"].items() if is_game_key(k) and isinstance(v, str)}
        except Exception:
            return self._json(400, {"ok": False})
        if not data:
            return self._json(400, {"ok": False})
        os.makedirs(BACKUPS, exist_ok=True)
        rec = {"app": "lumiteria", "at": int(time.time() * 1000), "data": data}
        # まえの セーブより ワールドが へっていたら、まえのを べつに のこしておく（まちがって けしても もどせる）
        if os.path.exists(LATEST):
            try:
                with open(LATEST, encoding="utf-8") as f:
                    old = json.load(f)
                if world_count(old.get("data", {})) > world_count(data):
                    os.replace(LATEST, os.path.join(BACKUPS, time.strftime("before-delete-%Y%m%d-%H%M%S.json")))
            except Exception:
                pass
        tmp = LATEST + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(rec, f, ensure_ascii=False)
        os.replace(tmp, LATEST)
        # 10ぷんに 1こ backups/ にも のこす
        snaps = sorted(x for x in os.listdir(BACKUPS) if x.startswith("save-"))
        last = os.path.getmtime(os.path.join(BACKUPS, snaps[-1])) if snaps else 0
        if time.time() - last >= EVERY:
            with open(os.path.join(BACKUPS, time.strftime("save-%Y%m%d-%H%M%S.json")), "w", encoding="utf-8") as f:
                json.dump(rec, f, ensure_ascii=False)
            for old in snaps[: max(0, len(snaps) + 1 - KEEP)]:
                os.remove(os.path.join(BACKUPS, old))
        return self._json(200, {"ok": True, "at": rec["at"]})

    def log_message(self, fmt, *args):
        if "/save" not in (args[0] if args else ""):
            super().log_message(fmt, *args)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8931
    print(f"ルミテリア: http://localhost:{port}/  （セーブは {SAVES} に しまうよ）", flush=True)
    http.server.ThreadingHTTPServer(("", port), Handler).serve_forever()
