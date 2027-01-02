"""The encrypted answers of /api/, with a real server."""

import base64
import json
import sys
import tempfile
import threading
import unittest
import unittest.mock
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from seal import AESGCM, Box
from server import make_server
from store import Store

if AESGCM:
    from cryptography.exceptions import InvalidTag
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives.kdf.hkdf import HKDF


@unittest.skipUnless(AESGCM, "the package cryptography is not installed")
class SealTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(); self.addCleanup(folder.cleanup)
        store = Store(Path(folder.name) / "elvo.db", [("demo", "secret-word", "1234")]); self.addCleanup(store.db.close)
        self.cookie = f"elvo_parent={store.sign_in('demo', 'secret-word')}"
        server = make_server(0, store=store, box=Box()); self.address = f"http://localhost:{server.server_port}"
        threading.Thread(target=server.serve_forever, daemon=True).start(); self.addCleanup(server.server_close); self.addCleanup(server.shutdown)
        self.key = ec.generate_private_key(ec.SECP256R1())
        self.name = base64.urlsafe_b64encode(self.key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)).decode().rstrip("=")

    def ask(self, path, body=None, **headers):
        try:
            reply = urlopen(Request(self.address + path, body and json.dumps(body).encode(), {"Content-Type": "application/json", "Cookie": self.cookie} | {name.replace("_", "-"): value for name, value in headers.items()}))
        except HTTPError as error:
            reply = error
        with reply:
            return reply.status, reply.headers, reply.read()

    def open(self, headers, data, about):
        other = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), base64.urlsafe_b64decode(headers["X-Sealed"] + "="))
        secret, parts = AESGCM(HKDF(hashes.SHA256(), 32, None, b"elvo answers 1").derive(self.key.exchange(ec.ECDH(), other))), []
        while data:
            long = int.from_bytes(data[:4], "big") + 4
            parts.append(secret.decrypt(data[4:16], data[16:long], f"{about} {len(parts)}".encode())); data = data[long:]
        return parts

    def test_answers_are_encrypted(self):
        once = "abcdefgh12345678"
        for path, body in (("/api/parent?now=2027-01-04T16:10", None), ("/api/me", None), ("/api/status", None), ("/api/news", None), ("/api/none", None), ("/api/login", {"name": "demo", "password": "wrong-word"}), ("/api/chat", {"messages": []}), ("/api/listen", {})):
            with self.subTest(path):
                status, headers, data = self.ask(path, body, X_Key=f"{self.name}.{once}")
                self.assertEqual((headers["Content-Type"], headers["X-Type"], headers["Cache-Control"]), ("application/octet-stream", "application/json", "no-store"))
                for word in (b"error", b"profile", b"role", b"{"):
                    self.assertNotIn(word * (1 if len(word) > 1 else 8), data)
                found = json.loads(b"".join(self.open(headers, data, f"{path.partition('?')[0]} {once}"))); self.assertEqual("error" in found, status != 200)
        self.assertRaises(InvalidTag, self.open, headers, data, "/api/parent " + once)  # an answer is only good for its own request
        self.assertRaises(InvalidTag, self.open, headers, data, "/api/listen other")

    def test_no_data_without_a_key(self):
        for key in ("", "x", f"{self.name}", f"{'A' * 87}.abcdefgh12345678"):
            for path, body in (("/api/parent", None), ("/api/me", None), ("/api/logout", {}), ("/api/parent/reset", {})):
                status, headers, data = self.ask(path, body or None, X_Key=key) if body != {} else self.ask(path, {"a": 1}, X_Key=key)
                self.assertEqual((status, json.loads(data), headers["X-Sealed"]), (400, {"error": "Reload the page, then try again."}, None), (path, key))
        self.assertEqual(self.ask("/health")[0], 200); self.assertEqual(self.ask("/login.html")[0], 200)
        self.assertEqual(self.ask("/api/parent", X_Key=f"{self.name}.abcdefgh12345678")[0], 200)  # still signed in: nothing was done

    def test_many_pages(self):
        box = Box()
        import seal
        for _ in range(5):
            key = base64.urlsafe_b64encode(ec.generate_private_key(ec.SECP256R1()).public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)).decode().rstrip("=")
            with unittest.mock.patch.object(seal, "MOST_PAGES", 3):
                self.assertTrue(box.open(f"{key}.abcdefgh12345678", "/api/me"))
        self.assertEqual(len(box.known), 3)


if __name__ == "__main__":
    unittest.main()
