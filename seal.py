"""Locks every answer of /api/ for the page that asked, so the browser's list of requests, a proxy or a log shows only unreadable bytes. web/seal.js opens them.
The page makes a key pair when it opens, and sends the public half with each request. Both sides get the same secret from it (ECDH with P-256, then HKDF), and the answer is encrypted with AES-256-GCM.
This comes on top of https, it does not replace it."""

import base64
import os
import re
import threading

try:
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    from cryptography.hazmat.primitives.kdf.hkdf import HKDF
except ImportError:
    AESGCM = None

MOST_PAGES = 1000  # secrets that are remembered. An older page only costs a new calculation
ASKS = re.compile(r"([A-Za-z0-9_-]{87})\.([A-Za-z0-9_-]{16,64})")  # the public key of the page, and a number that is used for one request only
INFO = b"elvo answers 1"


class Box:
    def __init__(self):
        if not AESGCM:
            raise ValueError("The answers can only be encrypted with the package cryptography. Install it with: pip install -r requirements.txt, or on your own server: sudo apt install python3-cryptography")
        self.key, self.known, self.lock = ec.generate_private_key(ec.SECP256R1()), {}, threading.Lock()  # a new one at each start
        self.public = base64.urlsafe_b64encode(self.key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)).decode().rstrip("=")

    def open(self, asks, path):
        """What locks the answer to this request, or None when the page sent no right key. asks: the header X-Key. path: without what comes after the question mark."""
        if not (found := ASKS.fullmatch(asks or "")):
            return None
        page = found[1]
        with self.lock:
            secret = self.known.get(page)
        if not secret:
            try:
                other = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), base64.urlsafe_b64decode(page + "="))
            except ValueError:
                return None
            secret = AESGCM(HKDF(hashes.SHA256(), 32, None, INFO).derive(self.key.exchange(ec.ECDH(), other)))
            with self.lock:
                while len(self.known) >= MOST_PAGES:
                    del self.known[next(iter(self.known))]
                self.known[page] = secret
        return Sealed(secret, f"{path} {found[2]}")


class Sealed:
    """One answer. It is sent in one or more parts: 4 bytes with the length, 12 random bytes, and the encrypted words. The path, the number of the request and the number of the part are checked too, so no part can be taken for another."""
    def __init__(self, secret, about):
        self.secret, self.about, self.count = secret, about, 0

    def __call__(self, data):
        nonce = os.urandom(12)
        part = nonce + self.secret.encrypt(nonce, data, f"{self.about} {self.count}".encode())
        self.count += 1
        return len(part).to_bytes(4, "big") + part
