#!/usr/bin/env python3
"""ルミテリアの ローカル サーバー。

- ゲームの ファイルを くばる（いつも あたらしい ものを よむように キャッシュ しない）
- GET  /save : パソコンに しまった いちばん あたらしい セーブを かえす
- POST /save : セーブを saves/latest.json に かく（10ぷんに 1こ backups/ にも のこす）
- POST /chat : 💬 チャット（おなじ サーバーに つながっている ひと どうし。saves/chat.json に しまう）

つかいかた:  python3 serve.py [ポート]   （きまりは 8931）
"""
import http.server
import json
import os
import re
import threading
import sys
import time

ROOT = os.path.dirname(os.path.abspath(__file__))
SAVES = os.path.join(ROOT, "saves")
LATEST = os.path.join(SAVES, "latest.json")
BACKUPS = os.path.join(SAVES, "backups")
KEEP = 200            # backups/ に のこす かず
EVERY = 10 * 60       # backups/ に のこす かんかく（びょう）
MAX_BYTES = 20 * 1024 * 1024
CHAT = os.path.join(SAVES, "chat.json")
CHAT_LOCK = threading.Lock()
NO_RE = re.compile(r"^LM-\d{4}(-\d{4}){1,2}$")
MAX_MSGS = 300


def chat_load():
    try:
        with open(CHAT, encoding="utf-8") as f:
            c = json.load(f)
    except Exception:
        c = {}
    c.setdefault("users", {}); c.setdefault("reqs", []); c.setdefault("friends", []); c.setdefault("rooms", {})
    return c


def chat_save(c):
    os.makedirs(SAVES, exist_ok=True)
    tmp = CHAT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(c, f, ensure_ascii=False)
    os.replace(tmp, CHAT)


def clean(t, n):
    return str(t or "").replace("<", "＜").replace(">", "＞").strip()[:n]


def chat_op(j):
    """💬 チャットの しょり。ばんごうを しっている ひとにだけ しんせいできる。OK されたら ともだち"""
    me = str(j.get("me", ""))
    if not NO_RE.match(me):
        return 400, {"ok": False, "err": "プロフィールの ばんごうが ないよ"}
    op = j.get("op")
    with CHAT_LOCK:
        c = chat_load()
        u = c["users"].setdefault(me, {})
        if j.get("nick"):
            u["nick"] = clean(j.get("nick"), 10)
        if j.get("icon"):
            u["icon"] = clean(j.get("icon"), 8)
        u["seen"] = int(time.time() * 1000)
        pair = lambda a, b: "|".join(sorted([a, b]))
        friends = lambda who: [p.replace(who, "").strip("|") for p in c["friends"] if who in p.split("|")]
        def room_for(a, b):
            for rid, r in c["rooms"].items():
                if not r.get("group") and sorted(r["members"]) == sorted([a, b]):
                    return rid
            rid = "r%d" % (int(time.time() * 1000) + len(c["rooms"]))
            c["rooms"][rid] = {"members": [a, b], "group": False, "name": "", "msgs": []}
            return rid
        res = {"ok": True}
        if op == "request":
            to = str(j.get("to", "")).strip().upper()
            if not NO_RE.match(to):
                return 200, {"ok": False, "err": "ばんごうは LM-0000-0000 の かたちで いれてね"}
            if to == me:
                return 200, {"ok": False, "err": "じぶんの ばんごうだよ"}
            if pair(me, to) in c["friends"]:
                return 200, {"ok": False, "err": "もう ともだちだよ"}
            if any(r for r in c["reqs"] if r["from"] == me and r["to"] == to and r["st"] == "wait"):
                return 200, {"ok": False, "err": "もう しんせい してあるよ。OK を まってね"}
            c["reqs"].append({"id": "q%d-%d" % (int(time.time() * 1000), len(c["reqs"])), "from": me, "to": to, "st": "wait", "at": int(time.time() * 1000)})
        elif op == "answer":
            r = next((r for r in c["reqs"] if r["id"] == j.get("id") and r["to"] == me and r["st"] == "wait"), None)
            if not r:
                return 200, {"ok": False, "err": "しんせいが みつからないよ"}
            r["st"] = "ok" if j.get("yes") else "no"
            if j.get("yes"):
                if pair(me, r["from"]) not in c["friends"]:
                    c["friends"].append(pair(me, r["from"]))
                res["room"] = room_for(me, r["from"])
        elif op == "cancel":
            r = next((r for r in c["reqs"] if r["id"] == j.get("id") and r["from"] == me and r["st"] == "wait"), None)
            if not r:
                return 200, {"ok": False, "err": "しんせいが みつからないよ"}
            c["reqs"].remove(r)
        elif op == "open":
            to = str(j.get("to", ""))
            if pair(me, to) not in c["friends"]:
                return 200, {"ok": False, "err": "ともだちに なってから チャットできるよ"}
            res["room"] = room_for(me, to)
        elif op == "group":
            mem = [m for m in j.get("members", []) if m in friends(me)]
            if len(mem) < 2:
                return 200, {"ok": False, "err": "グループには ともだちを 2にん いじょう えらんでね"}
            rid = "g%d-%d" % (int(time.time() * 1000), len(c["rooms"]))
            c["rooms"][rid] = {"members": [me] + mem, "group": True, "name": clean(j.get("name"), 16) or "グループ", "msgs": []}
            res["room"] = rid
        elif op == "send":
            r = c["rooms"].get(j.get("room"))
            t = clean(j.get("text"), 200)
            if not r or me not in r["members"] or not t:
                return 200, {"ok": False, "err": "おくれなかったよ"}
            r["msgs"].append({"from": me, "t": t, "at": int(time.time() * 1000)})
            r["msgs"] = r["msgs"][-MAX_MSGS:]
        elif op == "leave":
            r = c["rooms"].get(j.get("room"))
            if r and me in r["members"] and r.get("group"):
                r["members"].remove(me)
        elif op != "hello":
            return 400, {"ok": False}
        if op != "hello":
            chat_save(c)
        elif "seen" in u:
            chat_save(c)
        nick = lambda n: {"no": n, "nick": c["users"].get(n, {}).get("nick", "まだ チャットを ひらいていない ひと"), "icon": c["users"].get(n, {}).get("icon", "🙂")}
        res["friends"] = [nick(f) for f in friends(me)]
        res["incoming"] = [dict(r, **{"who": nick(r["from"])}) for r in c["reqs"] if r["to"] == me and r["st"] == "wait"]
        res["outgoing"] = [dict(r, **{"who": nick(r["to"])}) for r in c["reqs"] if r["from"] == me and r["st"] == "wait"]
        res["rooms"] = []
        for rid, r in c["rooms"].items():
            if me not in r["members"]:
                continue
            others = [nick(m) for m in r["members"] if m != me]
            res["rooms"].append({"id": rid, "group": r.get("group", False), "name": r.get("name") or (others[0]["nick"] if others else "？"),
                                 "members": others, "count": len(r["msgs"]), "last": r["msgs"][-1] if r["msgs"] else None})
        rr = c["rooms"].get(j.get("room"))
        if rr and me in rr["members"]:
            res["msgs"] = [dict(m, **{"nick": nick(m["from"])["nick"], "icon": nick(m["from"])["icon"], "me": m["from"] == me}) for m in rr["msgs"][-80:]]
        return 200, res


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
        if self.path.split("?")[0] == "/chat":
            n = int(self.headers.get("Content-Length") or 0)
            if n <= 0 or n > 64 * 1024:
                return self._json(400, {"ok": False})
            try:
                j = json.loads(self.rfile.read(n).decode("utf-8"))
            except Exception:
                return self._json(400, {"ok": False})
            code, obj = chat_op(j)
            return self._json(code, obj)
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
        first = str(args[0]) if args else ""
        if "/save" not in first and "/chat" not in first:
            super().log_message(fmt, *args)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8931
    print(f"ルミテリア: http://localhost:{port}/  （セーブは {SAVES} に しまうよ）", flush=True)
    http.server.ThreadingHTTPServer(("", port), Handler).serve_forever()
