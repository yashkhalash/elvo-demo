"""What keeps strangers out: the headers, the hidden captcha, the limits for each address, and the encrypted database."""

import base64
import hashlib
import json
import re
import sqlite3
import sys
import tempfile
import threading
import unittest
from datetime import datetime
from http.client import HTTPConnection
from pathlib import Path
from unittest.mock import patch

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]
from server import INLINE, SIGN_INS, VISITS, WEB, Handler, Public, Puzzle, make_server
from store import Store, Wrong, sample

try:
    import cryptography
except ImportError:
    cryptography = None
KEY, NOW = "ab" * 32, datetime(2027, 1, 4, 16, 10)


def solve(given):
    """The same work as web/check.js."""
    numbers = []
    for part in range(given["parts"]):
        number = 0
        while int.from_bytes(hashlib.sha256(f"{given['puzzle']}:{part}:{number}".encode()).digest()[:4]) >> (32 - given["bits"]):
            number += 1
        numbers.append(str(number))
    return f"{given['puzzle']}:{','.join(numbers)}"


class SafetyTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(); self.addCleanup(folder.cleanup)
        self.path, self.now = Path(folder.name) / "elvo.db", 1000.0
        quiet = patch.object(Handler, "log_message"); quiet.start(); self.addCleanup(quiet.stop)

    def store(self, key="", *accounts):
        store = Store(self.path, accounts or [("demo", "secret-word-1", "1234")], clock=lambda: self.now, key=key)
        self.addCleanup(store.db.close)
        return store

    def serve(self, public=True):
        self.public = Public("elvo.example", "", clock=lambda: self.now, families=True) if public else None
        server = make_server(0, public=self.public, store=self.store())
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close); self.addCleanup(server.shutdown)

        def ask(path, data=None, method=None, **headers):
            line = HTTPConnection("127.0.0.1", server.server_port, timeout=10)
            line.request(method or ("GET" if data is None else "POST"), path, None if data is None else json.dumps(data), {"Host": "elvo.example" if public else "localhost", "Content-Type": "application/json"} | {name.replace("_", "-"): value for name, value in headers.items()})
            reply = line.getresponse(); body = reply.read(); line.close()
            return reply, body
        return ask

    def test_headers(self):
        ask = self.serve()
        for path in ("/login.html", "/app.js", "/api/me", "/none", "/api/news", "/"):
            reply, _ = ask(path)
            with self.subTest(path):
                self.assertEqual((reply.headers["X-Content-Type-Options"], reply.headers["X-Frame-Options"], reply.headers["Server"]), ("nosniff", "SAMEORIGIN", "Elvo"))
                self.assertIn("max-age", reply.headers["Strict-Transport-Security"]); self.assertIn("default-src 'none'", reply.headers["Content-Security-Policy"])
        self.assertIsNone(self.serve(public=False)("/login.html")[0].headers["Strict-Transport-Security"])  # http works on your own computer

    def test_only_our_own_scripts_run(self):
        ask = self.serve()
        for page in ("login.html", "screens.html", "parent.html", "index.html"):
            source = (WEB / page).read_text("utf-8")
            with self.subTest(page):
                self.assertNotRegex(source, r"<[^>]+\son\w+=|(?:src|href)=\"https?:|javascript:")  # the rules would stop these
                with patch.object(Handler, "door", return_value=""):
                    reply, body = ask(f"/{page}")
                rules, scripts = reply.headers["Content-Security-Policy"], INLINE.findall(body.decode())
                self.assertTrue(scripts); self.assertNotIn("unsafe-eval'", rules.replace("wasm-unsafe-eval'", "")); self.assertNotIn("unsafe-inline", rules.split("style-src")[0])
                for script in scripts:
                    self.assertIn(base64.b64encode(hashlib.sha256(script.encode()).digest()).decode(), rules)

    def test_folders_and_hidden_files_are_not_shown(self):
        ask = self.serve()
        for path in ("/rive/", "/rive", "/fonts/", "/icons/", "/.env", "/../.env", "/%2e%2e/server.py", "/%2e%2e/web/app.js/../../.env", "/rive/.hidden"):
            with self.subTest(path):
                self.assertEqual(ask(path)[0].status, 404)

    def test_files_are_kept_by_the_browser(self):
        ask = self.serve()
        reply, body = ask("/login.html")
        named = json.loads(re.search(r"<meta name=\"files\" content='([^']+)'", body.decode())[1])
        for file, version in named.items():
            self.assertIn("immutable", ask(f"/{file}?v={version}")[0].headers["Cache-Control"], file)
        self.assertEqual([ask(path)[0].headers["Cache-Control"] for path in ("/app.js", "/app.js?v=123456789012", "/login.html")], ["no-cache"] * 3)
        self.assertIn("immutable", ask("/fonts/nunito-v32.woff2")[0].headers["Cache-Control"])
        for file in re.findall(r'(?:src|href)="([^"]+\.(?:js|css)[^"]*)"', body.decode()):
            self.assertIn("immutable", ask(f"/{file}")[0].headers["Cache-Control"], file)
        again, empty = ask("/login.html", If_None_Match="W/" + reply.headers["ETag"])
        self.assertEqual((again.status, empty), (304, b""))

    def test_the_door(self):
        ask = self.serve()
        where = lambda path, cookie="": (reply := ask(path, Cookie=cookie)[0]).headers["Location"] if (reply := ask(path, Cookie=cookie)[0]).status == 302 else reply.status
        self.assertEqual((where("/"), where("/?test"), where("/parent.html"), where("/login.html")), ("/login.html", "/login.html", "/login.html", 200))
        login = lambda path, data: ask(path, data, X_Check=solve(json.loads(ask("/api/check")[1])))[0].headers.get_all("Set-Cookie")
        cookie = lambda lines: "; ".join(line.split(";")[0] for line in lines)
        child, parent = cookie(login("/api/child/login", {"name": "demo", "pin": "1234"})), cookie(login("/api/login", {"name": "demo", "password": "secret-word-1"}))
        self.assertEqual((where("/", child), where("/index.html", child), where("/parent.html", child)), (200, 200, "/"))
        self.assertEqual((where("/", parent), where("/parent.html", parent)), ("/parent.html", 200))

    def test_the_hidden_captcha(self):
        puzzle = Puzzle(lambda: self.now)
        answer = solve(puzzle.give())
        self.assertTrue(puzzle.solved(answer)); self.assertFalse(puzzle.solved(answer))  # only once
        given = puzzle.give(); answer = solve(given); start = f"{given['puzzle']}:"
        for wrong in ("", "x", start + "0", start + ",".join("0" * 8), start + ",".join(answer.split(":")[1].split(",")[:7]), answer.replace(start[:4], "9999"), answer + ",0", "1" * 5000, answer + "é"):
            self.assertFalse(puzzle.solved(wrong), wrong[:50])
        self.assertFalse(Puzzle(lambda: self.now).solved(answer))  # signed by another server
        self.now += Puzzle.LASTS + 1; self.assertFalse(puzzle.solved(answer))
        ask, body = self.serve(), {"name": "demo", "password": "secret-word-1"}
        self.assertEqual(ask("/api/login", body)[0].status, 428)
        self.assertEqual(ask("/api/login", body, X_Check=solve(json.loads(ask("/api/check")[1])))[0].status, 200)
        home = self.serve(public=False); self.assertEqual((home("/api/check")[1], home("/api/login", body)[0].status), (b"{}", 200))

    def test_other_websites_are_refused(self):
        ask = self.serve()
        for origin, status in (("https://evil.example", 403), ("null", 403), ("http://elvo.example", 403), ("https://elvo.example.evil.example", 403), ("https://[", 403), ("https://elvo.example", 428)):
            self.assertEqual(ask("/api/login", {"name": "demo", "password": "x"}, Origin=origin)[0].status, status, origin)

    def test_limits_for_each_address(self):
        ask = self.serve()
        tries = lambda **headers: ask("/api/login", {"name": "demo", "password": "x"}, **headers)[0].status
        self.assertEqual([tries(X_Forwarded_For="9.9.9.9, 8.8.8.8") for _ in range(SIGN_INS[0])], [428] * SIGN_INS[0])
        self.assertEqual(tries(X_Forwarded_For="1.1.1.1, 8.8.8.8, 10.0.0.1"), 429)  # what the visitor wrote itself changes nothing
        self.assertEqual((tries(X_Forwarded_For="8.8.4.4"), tries(), tries(X_Forwarded_For="nonsense")), (428, 428, 428))
        self.now += SIGN_INS[1]; self.assertEqual(tries(X_Forwarded_For="8.8.8.8"), 428)
        for _ in range(VISITS[0]):
            self.public.too_often("visit", "8.8.8.8", *VISITS)
        self.assertEqual([ask(path, X_Forwarded_For="8.8.8.8")[0].status for path in ("/login.html", "/api/me", "/health")], [429, 429, 200])
        self.assertEqual(ask("/login.html", X_Forwarded_For="8.8.4.4")[0].status, 200)

    def test_a_pin_cannot_be_guessed_slowly(self):
        store = self.store(); family = store.who(store.sign_in("demo", "secret-word-1"), "parent")
        def guess():
            with self.assertRaises(Wrong) as caught:
                store.child_sign_in("demo", "0000")
            return str(caught.exception)
        for _ in range(4):
            for _ in range(10):
                self.assertIn("not right", guess())
            self.now += 901
        self.assertIn("today", guess())
        store.set_pin(family, "4321"); self.assertTrue(store.child_sign_in("demo", "4321"))

    @unittest.skipUnless(cryptography, "needs the package cryptography")
    def test_the_data_is_encrypted(self):
        def fill(store):
            family = store.who(store.sign_in("demo", "secret-word-1"), "parent")
            store.save_profile(family, {**sample(NOW), "name": "Zebulon"}); store.save_parent(family, {"first": "Quentina", "last": "", "email": "q@example.com", "phone": "", "birthday": "", "children": 1})
            store.add_mood(family, "worried", "Thinks about Xylophone"); store.add_plan(family, "2027-01-04", "Plan Yggdrasil", "Because", [{"start": "16:00", "minutes": 10, "kind": "rest", "title": "Nap"}])
            store.active(family, "2027-01-04", 5, True, "voice"); store.add_note(family, "space", "voice", "Asked about Betelgeuse"); store.keep_answer(family, "Why?", {"text": "Kaleidoscope"}); store.add_told(family, "like", "Trampolines", {}, store.profile(family, NOW)[0])
            store.allow_sound(family, "Hi"); store.shelf(family, "Hi").put("v", [{"audio": "A"}])
            return look(store, family)
        def look(store, family):
            return [store.profile(family, NOW), store.parent(family), store.moods(family), store.plan(family), store.history(family, NOW)["talks"], store.answer(family, "Why?"), store.told(family), store.shelf(family, "Hi").get("v")]
        words = (b"Zebulon", b"Quentina", b"q@example.com", b"worried", b"Xylophone", b"Yggdrasil", b"Betelgeuse", b"Kaleidoscope", b"Trampolines")
        self.now = NOW.timestamp()
        plain = self.store(); before = fill(plain); plain.db.close()
        for word in words:
            self.assertIn(word, self.path.read_bytes())
        sealed = self.store(KEY); self.assertEqual(look(sealed, 1), before)  # the old data is encrypted at the first start with a key
        sealed.db.close()
        for word in words:
            self.assertNotIn(word, self.path.read_bytes())
        again = self.store(KEY); self.assertEqual(look(again, 1), before)
        again.reset(1); after = fill(again); again.db.close()
        self.assertEqual(after[0], before[0])
        for word in words:
            self.assertNotIn(word, self.path.read_bytes())
        for key in ("", "cd" * 32):
            with self.assertRaisesRegex(ValueError, "another DATA_KEY"):
                self.store(key)
        with sqlite3.connect(self.path) as db:
            self.assertTrue(db.execute("select profile from families").fetchone()[0].startswith("enc1:")); db.close
        with self.assertRaisesRegex(ValueError, "64 letters"):
            self.store("short")
        self.assertEqual(self.path.stat().st_mode & 0o077, 0)


if __name__ == "__main__":
    unittest.main()
