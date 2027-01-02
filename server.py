"""A live call with the cartoon character, and the page for parents. Needs only Python, no packages. Runs without keys too."""

import base64
import gzip
import hashlib
import hmac
import io
import ipaddress
import json
import os
import queue
import re
import secrets
import sys
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

try:
    from compression import zstd  # Python 3.14: smaller than gzip
except ImportError:
    zstd = None

from agent import Agent
from brain import MOODS, Brain
from ears import DEFAULT, GROQ, KINDS, Ears
from seal import Box
from small import smaller
from store import birthday_in, LANGUAGES, SIGNED_IN, Store, Wrong, local_now
from voice import MAX_LETTERS, RECORDED, ROOT, Voice, VoiceError, read_env

WEB = Path(__file__).resolve().parent / "web"
MAX_BODY = 20_000
MAX_SOUND = 2_000_000
LIVE = "audio/pcm"  # a piece of what a child is still saying
PACKED = {".css", ".glb", ".js", ".json", ".riv", ".wasm"}  # files that get much smaller when they are sent compressed
# What each character needs, so the browser can fetch all of it at once instead of finding one file after another.
MODULE, SCRIPT, DATA = "as=script; crossorigin", "as=script", "as=fetch; crossorigin"
EARLY = {
    "blender": {
        "blender/mascot.glb": DATA, "blender/mascot_clips.json": DATA, "blender/character3d.js": MODULE, "blender/mascot.js": MODULE,
        "elvo/three/three.module.min.js": MODULE, "elvo/three/three.core.min.js": MODULE,
        "elvo/three/loaders/GLTFLoader.js": MODULE, "elvo/three/utils/BufferGeometryUtils.js": MODULE,
    },
    "rive": {"rive/rive.js": SCRIPT, "rive/rive.wasm": DATA, "character.riv": DATA},
}
# Files that the scripts ask for by name. The page tells them the version, see page() and fileUrl() in web/faces.js.
NAMED = {"rive/rive.js", "rive/rive.wasm", "character.riv", "lines.json", "lessons.json", "tape.js"}
PICTURES = {".ico", ".jpg", ".png", ".webp"}
DAY, YEAR = 86400, 31536000
# How often one address on the internet may come: every request, and only the tries to sign in, each with its seconds. Generous, because a school or an office shares one address.
VISITS, SIGN_INS = (3000, 60), (60, 900)
# On every reply. The browser then refuses what this app never needs, so a mistake elsewhere does less harm.
SAFE = {
    "X-Content-Type-Options": "nosniff", "X-Frame-Options": "SAMEORIGIN", "Referrer-Policy": "same-origin",
    "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Resource-Policy": "same-origin",
    "Permissions-Policy": "microphone=(self), autoplay=(self), screen-wake-lock=(self), camera=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), midi=(), display-capture=()",
}


# What the pages of a family may change, with the kind of each value they send.
CHANGES = {
    "/api/login": {"name": str, "password": str}, "/api/child/login": {"name": str, "pin": str}, "/api/logout": {}, "/api/step": {"plan": int, "step": int, "done": bool}, "/api/run": {"plan": int, "step": int, "more": bool, "now": str},
    "/api/parent/pin": {"pin": str}, "/api/parent/password": {"old": str, "new": str}, "/api/parent/me": {"account": str, "first": str, "last": str, "email": str, "phone": str, "birthday": str, "children": int}, "/api/parent/decide": {"plan": int, "approve": bool}, "/api/parent/plan": {"plan": int, "title": str, "steps": list}, "/api/parent/plan/delete": {"plan": int},
    "/api/parent/seen": {"alert": int}, "/api/parent/read": {"items": list}, "/api/parent/profile": {"profile": dict}, "/api/parent/reset": {}, "/api/parent/remind": {}, "/api/parent/clear": {"day": str, "now": str}, "/api/parent/told": {"id": int, "approve": bool}, "/api/active": {"now": str, "seconds": int, "begins": bool, "how": str}, "/api/reminded": {}, "/api/gift": {"plan": int}, "/api/learned": {"lesson": str, "lang": str, "understood": bool},
}


class Puzzle:
    """The hidden captcha. The browser works on a small puzzle by itself while the sign-in page opens, see web/check.js, and nobody has to click anything.
    It costs a visitor a moment, and a robot that tries thousands of passwords the same moment for each one. Nothing is sent to another company.
    Each puzzle counts once and for 10 minutes. It is signed, so only the ones that were used are remembered."""
    PARTS, BITS, LASTS = 8, 13, 600  # several small ones take a more even time than one big one

    def __init__(self, clock=time.time):
        self.key, self.clock, self.lock, self.used = secrets.token_bytes(32), clock, threading.Lock(), {}

    def sign(self, text):
        return hmac.new(self.key, text.encode(), "sha256").hexdigest()[:32]

    def give(self):
        text = f"{int(self.clock()) + self.LASTS}.{secrets.token_hex(12)}"
        return {"puzzle": f"{text}.{self.sign(text)}", "parts": self.PARTS, "bits": self.BITS}

    def solved(self, answer):
        """answer: the puzzle, a colon, and a number for each part with commas between them."""
        if not re.fullmatch(r"\d{1,12}\.[0-9a-f]{24}\.[0-9a-f]{32}:\d{1,12}(,\d{1,12})*", answer, re.ASCII):
            return False
        puzzle, numbers = answer.split(":")
        text, _, signed = puzzle.rpartition(".")
        until, now, numbers = int(text.partition(".")[0]), self.clock(), numbers.split(",")
        if not hmac.compare_digest(signed, self.sign(text)) or until < now or len(numbers) != self.PARTS:
            return False
        for part, number in enumerate(numbers):
            if int.from_bytes(hashlib.sha256(f"{puzzle}:{part}:{number}".encode()).digest()[:4]) >> (32 - self.BITS):
                return False
        with self.lock:
            self.used = {one: end for one, end in self.used.items() if end >= now}
            if puzzle in self.used:
                return False
            self.used[puzzle] = until
        return True


class Public:
    """The rules when the app is on the internet: its address, one shared password (not used when families sign in), and limits on spending.
    The counts are kept in memory, so a restart sets them back to zero."""

    def __init__(self, domain, password, daily=500, per_minute=40, clock=time.time, families=False):
        if len(password) < 12 and not families:
            raise ValueError("Set APP_PASSWORD to 12 or more characters before putting the app online.")
        if daily < 1:
            raise ValueError("DAILY_LIMIT must be 1 or more.")
        self.domain, self.password = domain.lower(), password.encode()
        self.daily, self.per_minute, self.clock = daily, per_minute, clock
        self.lock, self.counts = threading.Lock(), {}
        self.visits, self.puzzle = {}, Puzzle(clock)

    @classmethod
    def from_env(cls, path=ROOT / ".env"):
        """None when there is no domain: then the app only works on this computer."""
        values = read_env(path)
        get = lambda name, other="": os.getenv(name) or values.get(name) or other
        domain = get("APP_DOMAIN", os.getenv("RENDER_EXTERNAL_HOSTNAME") or os.getenv("RAILWAY_PUBLIC_DOMAIN", ""))
        return cls(domain, get("APP_PASSWORD"), int(get("DAILY_LIMIT", "500")), families=bool(get("TEST_ACCOUNTS"))) if domain else None

    def knows(self, header):
        """True if the browser sent the right password. Any user name will do."""
        try:
            kind, _, code = header.partition(" ")
            password = base64.b64decode(code, validate=True).partition(b":")[2]
        except ValueError:
            return False
        return kind.lower() == "basic" and hmac.compare_digest(password, self.password)

    def too_often(self, kind, address, most, seconds):
        """Counts one visit from this address, and gives True if there were too many."""
        if not address:
            return False  # the web server in front does not say who it is, and all visitors together must not be stopped
        period = self.clock() // seconds
        with self.lock:
            if len(self.visits) > 5000:  # only the ones of now are needed
                self.visits = {key: value for key, value in self.visits.items() if value[0] == self.clock() // key[2]}
            last, count = self.visits.get((kind, address, seconds), (None, 0))
            count = count + 1 if last == period else 1
            self.visits[kind, address, seconds] = (period, count)
        return count > most

    def spend(self, path, family=None):
        """Counts one paid request: the day for everybody together, the minute for each family. Gives the reason if there may be no more."""
        now = self.clock()
        with self.lock:
            for who, seconds, most, problem in (
                (None, 86400, self.daily, "That is all for today. Please come back tomorrow."),
                (family, 60, self.per_minute, "I need a little rest. Wait a minute, then try again."),
            ):
                period, used = self.counts.get((path, who, seconds), (None, 0))
                if period == now // seconds and used >= most:
                    return problem
            for who, seconds in ((None, 86400), (family, 60)):
                period, used = self.counts.get((path, who, seconds), (None, 0))
                self.counts[path, who, seconds] = (now // seconds, used + 1 if period == now // seconds else 1)
        return None


LESSONS = {lesson["id"]: lesson["title"] for lesson in json.loads((ROOT / "web/lessons.json").read_text("utf-8"))["lessons"]}


def older(profile):
    """From 9 years on, the child's page is calmer: no balloons, no singing flowers and no faces on the clouds."""
    return profile["age"] >= 9


def is_fixed(text):
    """True for a line that is written in our own files, so strangers cannot have their own words saved."""
    return " ".join(text.split()) in RECORDED


def riva_animation(path=ROOT / ".env"):
    """RIVA_ANIMATION in .env: True means only the Rive character, False only the Blender one, None that the page asks.
    It is read for each visit, so a change needs only a reload of the page."""
    value = os.getenv("RIVA_ANIMATION") or read_env(path).get("RIVA_ANIMATION", "")
    return {"true": True, "false": False}.get(value.strip().lower())


class Ahead:
    """Buys the voice of an answer as soon as its words are written, while the words are still on the way to the page. The page then asks for the same words, and the voice is there
    already. Without this it would wait for the whole way to the server and back once more."""
    LASTS = 30  # seconds until a voice that nobody asked for is forgotten

    def __init__(self, clock=time.monotonic):
        self.lines, self.lock, self.clock = {}, threading.Lock(), clock

    def start(self, key, speech):
        parts, now = queue.Queue(), self.clock()
        with self.lock:
            self.lines = {one: line for one, line in self.lines.items() if now - line[0] < self.LASTS}
            self.lines[key] = now, parts

        def work():
            try:
                for part in speech:
                    parts.put(part)
            except Exception as error:
                parts.put(error if isinstance(error, VoiceError) else VoiceError("Something went wrong with the voice. Try again."))
            parts.put(None)
        threading.Thread(target=work, daemon=True).start()

    def has(self, key):
        with self.lock:
            return key in self.lines and self.clock() - self.lines[key][0] < self.LASTS

    def take(self, key):
        """The pieces of this voice, as they arrive, or None. Only once."""
        with self.lock:
            at, parts = self.lines.pop(key, (0, None))
        if parts is None or self.clock() - at >= self.LASTS:
            return None

        def pieces():
            while (part := parts.get(timeout=40)) is not None:
                if isinstance(part, VoiceError):
                    raise part
                yield part
        return pieces()


recordings = {}  # the recorded lines as they are sent, by voice and words


def recording(voice, text):
    """A line of the page that is recorded already, ready to send, or None."""
    if voice.demo or not is_fixed(text) or (saved := voice.recorded(text)) is None:
        return None
    key = voice.who, text
    if key not in recordings:
        recordings[key] = b"".join(json.dumps(part).encode() + b"\n" for part in smaller(saved))
    return recordings[key]


packed, packing = {}, threading.Lock()


def once(path, kind, work):
    """What `work` makes of the file. It is kept in memory, so this is done once for each version of the file."""
    with packing:
        changed = path.stat().st_mtime_ns
        if packed.get((path, kind), (None,))[0] != changed:
            packed[path, kind] = changed, work(path.read_bytes())
        return packed[path, kind][1]


def squeeze(data, coding):
    return zstd.compress(data, 19) if coding == "zstd" else gzip.compress(data, 6)


def pack(path, coding="gzip"):
    """The file compressed."""
    return once(path, coding, lambda data: squeeze(data, coding))


def version(file):
    """A short fingerprint of a file of the page. It is part of the address, so the browser keeps the file and asks again only when it has changed."""
    return once(WEB / file, "version", lambda data: hashlib.sha256(data).hexdigest()[:12])


def with_version(file):
    return f"{file}?v={version(file)}" if file in NAMED else file


OWN_FILE = re.compile(r'((?:src|href)=")([\w./-]+\.(?:js|css))(?=")')
INLINE = re.compile(r"<script(?![^>]*\ssrc=)[^>]*>(.*?)</script>", re.S)
HTTPS = "<script>if(location.protocol==='http:')location.replace('https:'+location.href.slice(5))</script>"


def page(path, public):
    """A page with the versions of its files in it, and the rules that the browser must follow on it: only our own scripts run."""
    named = {file: version(file) for file in sorted(NAMED & ({*early_files()} | {"lines.json", "lessons.json", "tape.js"}))}
    text = OWN_FILE.sub(lambda found: f"{found[1]}{found[2]}?v={version(found[2])}" if (WEB / found[2]).is_file() else found[0], path.read_text("utf-8"))
    first = '<meta charset="utf-8">'
    text = text.replace(first, f"{first}{HTTPS if public else ''}<meta name=\"files\" content='{json.dumps(named)}'>", 1)
    scripts = " ".join(f"'sha256-{base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()}'" for script in INLINE.findall(text))
    rules = (f"default-src 'none'; script-src 'self' 'wasm-unsafe-eval' {scripts}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' data: blob:; "
             "media-src 'self' data: blob:; worker-src 'self'; manifest-src 'self'; frame-src 'self'; frame-ancestors 'self'; form-action 'self'; base-uri 'none'" + ("; upgrade-insecure-requests" if public else ""))
    return text.encode(), rules


def early_files():
    """The files of the character that the home page shows first."""
    return EARLY["blender" if riva_animation() is False else "rive"]


class Handler(SimpleHTTPRequestHandler):
    box = None
    timeout = 60  # seconds without any data, so a stuck visitor does not hold the server
    # Set here because Windows can report the wrong type for some of these.
    extensions_map = SimpleHTTPRequestHandler.extensions_map | {
        ".js": "text/javascript",
        ".webp": "image/webp",
        ".wasm": "application/wasm",
        ".riv": "application/octet-stream",
        ".glb": "model/gltf-binary",
        ".webmanifest": "application/manifest+json",
    }

    def log_request(self, code="-", size="-"):
        """The open pages ask for news every few seconds. That is only shown when it goes wrong."""
        if not (code == 200 and getattr(self, "path", "").partition("?")[0] in ("/api/news", "/api/parent")):
            super().log_request(code, size)

    def __init__(self, *args, voice, brain, ears, public=None, store=None, agent=None, ahead=None, box=None, **kwargs):
        self.box = box
        self.public, self.store, self.agent, self.ahead = public, store, agent, ahead
        self.voice, self.brain, self.ears = voice, brain, ears
        super().__init__(*args, **kwargs)

    def send_response(self, code, message=None):
        super().send_response(code, message)
        if code in (200, 304) and self.command == "GET" and self.path.partition("?")[0] in ("/", "/index.html"):
            self.send_header("Link", ", ".join(f"<{with_version(file)}>; rel=preload; {kind}" for file, kind in early_files().items()))

    def version_string(self):
        return "Elvo"  # nobody needs to know which Python this is

    rules, keeping = "default-src 'none'; frame-ancestors 'self'", "no-cache"  # for everything that is not a page

    def end_headers(self):
        if self.command in ("GET", "HEAD") and not self.path.startswith("/api/"):
            self.send_header("Cache-Control", self.keeping)
        for name, value in SAFE.items():
            self.send_header(name, value)
        self.send_header("Content-Security-Policy", self.rules)
        if self.public:  # from the first visit on, the browser only comes by https
            self.send_header("Strict-Transport-Security", f"max-age={YEAR}")
        super().end_headers()

    def keep(self, path):
        """How long the browser may keep this file. A file with its version in the address never changes. The others are asked for each time, so old and new files are never mixed, only a picture may be a day old."""
        file, asked = path.relative_to(WEB).as_posix(), self.path.partition("?")[2]
        if path.suffix == ".woff2" or asked and asked == f"v={version(file)}":
            return f"max-age={YEAR}, immutable"
        return f"max-age={DAY}" if path.suffix in PICTURES else "no-cache"

    def send_head(self):
        """Sends the pages with their rules, and the big files compressed when the browser can read that. Everything else goes the usual way."""
        path = Path(self.translate_path(self.path))
        if path == WEB:
            path = WEB / "index.html"
        if not path.is_file() or not path.is_relative_to(WEB) or any(part.startswith(".") for part in path.relative_to(WEB).parts):
            self.send_error(404)  # also for a folder: what is in it is not shown
            return None
        codings = self.headers.get("Accept-Encoding", "").lower().replace(" ", "").split(",")
        coding = "zstd" if zstd and "zstd" in codings else "gzip" if "gzip" in codings else ""
        if path.suffix == ".html":
            body, self.rules = page(path, self.public)
            tag = f'"{hashlib.sha256(body).hexdigest()[:20]}"'
            same = tag in self.headers.get("If-None-Match", "")
            if coding and not same:
                body, coding = gzip.compress(body, 6) if "gzip" in codings else squeeze(body, "zstd"), "gzip" if "gzip" in codings else "zstd"
            return self.send_body(path, body, coding, same, ("ETag", tag))
        self.keeping = self.keep(path)
        if path.suffix not in PACKED or not coding:
            return super().send_head()
        changed = self.date_time_string(path.stat().st_mtime)
        same = self.headers.get("If-Modified-Since") == changed  # the browser still has this version
        return self.send_body(path, b"" if same else pack(path, coding), coding, same, ("Last-Modified", changed))

    def send_body(self, path, body, coding, same, mark):
        self.send_response(304 if same else 200)
        if not same:
            self.send_header("Content-Type", "text/html; charset=utf-8" if path.suffix == ".html" else self.guess_type(str(path)))
            if coding:
                self.send_header("Content-Encoding", coding)
            self.send_header("Content-Length", str(len(body)))
        self.send_header("Vary", "Accept-Encoding")
        self.send_header(*mark)
        self.end_headers()
        return None if same else io.BytesIO(body)

    def address(self):
        """Where the visitor is on the internet. The web server in front of the app adds it at the end of X-Forwarded-For. What the visitor wrote there itself comes before, so it is not used. Empty when it is not known."""
        if not ipaddress.ip_address(self.client_address[0]).is_loopback:
            return self.client_address[0]
        for part in reversed(",".join(self.headers.get_all("X-Forwarded-For") or []).split(",")):
            try:
                found = ipaddress.ip_address(part.strip())
            except ValueError:
                return ""
            if found.is_global:  # the ones in between are servers of the host
                return str(ipaddress.ip_network(f"{found}/64", strict=False)) if found.version == 6 else str(found)
        return ""

    def flooded(self):
        """Stops an address that asks for far too much."""
        if not self.public or not self.public.too_often("visit", self.address(), *VISITS):
            return False
        self.close_connection = True
        self.reply(429, {"error": "Too many requests. Wait a minute, then try again."}, {"Retry-After": "60"})
        return True

    def sealed(self):
        """What locks the answer to this request for the page that asked, see seal.py. None for what is not part of /api/, and when the page sent no key."""
        if not self.box or not self.path.startswith("/api/"):
            return None
        return self.box.open(self.headers.get("X-Key", ""), self.path.partition("?")[0])

    def unsealed(self):
        """Refuses a request whose answer could not be encrypted, before anything is looked up or changed. So an address typed into the browser shows nothing."""
        if not self.box or not self.path.startswith("/api/") or self.sealed():
            return False
        self.close_connection = True  # the rest of the request is not read
        self.reply(400, {"error": "Reload the page, then try again."})
        return True

    def door(self, path):
        """The page where this visitor belongs, or nothing when it is this one. Without it the browser would first load all of Elvo and then leave for the sign-in page."""
        if not self.store or path not in ("/", "/index.html", "/parent.html"):
            return ""
        role = "parent" if self.family("parent") else "child" if self.family("child") else ""
        home = {"parent": "/parent.html", "child": "/"}.get(role, "/login.html")
        return "" if home == path or home == "/" and path == "/index.html" else home

    def locked(self):
        """Asks for the password and gives True if the visitor has not sent it."""
        if self.store or not self.public or self.public.knows(self.headers.get("Authorization", "")):
            return False  # with a store, families sign in on a page of the app instead
        self.close_connection = True
        self.reply(401, {"error": "Reload the page and enter the password."}, {"WWW-Authenticate": 'Basic realm="Elvo", charset="UTF-8"'})
        return True

    # ---- families

    def token(self, kind):
        """Read by hand: other apps on localhost share their cookies with this one, and Python's own reader gives up at the first unusual one."""
        for part in "; ".join(self.headers.get_all("Cookie") or []).split(";"):
            name, _, value = part.strip().partition("=")
            if name == f"elvo_{kind}":
                return value
        return ""

    def family(self, kind="child"):
        return self.store.who(self.token(kind), kind) if self.store else None

    def cookie(self, kind, token):
        """HttpOnly: no script can read it. Strict: other websites cannot use it."""
        age = int(SIGNED_IN[kind]) if token else 0
        return f"elvo_{kind}={token}; Path=/; Max-Age={age}; HttpOnly; SameSite=Strict{'; Secure' if self.public else ''}"

    def look(self, path, now):
        """What the pages for the child and the parent show. Each has its own sign-in, and neither opens the other's page."""
        child, parent = self.family("child"), self.family("parent")
        if path == "/api/me":
            return self.reply(200, {"accounts": bool(self.store), "role": "parent" if parent else "child" if child else ""} | ({"languages": self.store.languages(child), "older": older(self.store.profile(child, local_now(""))[0])} if child and not parent else {}))
        family, today = child if path == "/api/news" else parent, now.strftime("%Y-%m-%d")
        if not family:
            return self.reply(401, {"error": "Please sign in again."})
        plan, thinking = self.store.plan(family, today), self.agent.busy(family) and not self.agent.changing(family)
        if path == "/api/news":  # the reason is for the parent. A complete plan leaves the child's page, and "over" says why there is none
            over, mine = bool(plan and plan["opened"]), self.store.profile(family, now)[0]
            return self.reply(200, {"over": over, "plan": None if over else plan and {name: plan[name] for name in ("id", "day", "status", "title", "steps")} | {"changed": bool(plan["base"])}, "change": next(({"id": row["id"], "waits": row["status"] == "change"} for row in self.store.changes(family, plan["day"])[-1:] if row["base"] == plan["id"] and row["status"] in ("change", "declined")), None) if plan else None, "running": self.store.running(plan), "thinking": thinking, "languages": self.store.languages(family), "reminder": self.store.reminder(family), "birthday": birthday_in(mine, now) == 0, "gender": mine.get("gender", ""), "older": older(mine), "name": mine["name"], "gifts": self.store.gifts(family, plan)})
        (profile, is_sample), (account, has_pin) = self.store.profile(family, now), self.store.account(family)
        self.reply(200, {"account": account, "device": self.store.device(family), "has_pin": has_pin, "me": self.store.parent(family), "shortest": self.store.shortest, "language": self.store.language(family), "languages": [code for code in LANGUAGES if code in self.ears.languages], "profile": profile, "sample": is_sample, "today": today, "plan": plan, "plans": self.store.plans(family, today), "completed": self.store.completed(family, today), "change": self.store.change(family, today), "concepts": self.store.concepts(family), "told": self.store.told(family), "thinking": thinking,
                         "progress": self.store.progress(family, today), "activity": self.store.activity(family, now), "history": self.store.history(family, now), "reminder": self.store.reminder(family), "moods": self.store.moods(family), "alerts": self.store.alerts(family), "digest": self.agent.digest(family, now), "read": self.store.noticed(family)})

    def change(self, path, data):
        """Signing in, and what the child and the parent change."""
        try:
            if self.public and path in ("/api/login", "/api/child/login"):
                if self.public.too_often("sign-in", self.address(), *SIGN_INS):
                    raise Wrong("Too many tries. Wait 15 minutes, then try again.", 429)
                if not self.public.puzzle.solved(self.headers.get("X-Check", "")):
                    raise Wrong("The safety check did not work. Please try again.", 428)
            if path in ("/api/login", "/api/child/login", "/api/logout"):  # one at a time: when the child signs in, the parent page closes in this browser
                kind = {"/api/login": "parent", "/api/child/login": "child"}.get(path)
                token = self.store.sign_in(data["name"], data["password"]) if kind == "parent" else self.store.child_sign_in(data["name"], data["pin"]) if kind else ""
                self.store.sign_out(self.token("child"), self.token("parent"))
                return self.reply(200, {"ok": True} | ({"device": self.store.device(self.store.who(token, kind))} if kind == "parent" else {}), [("Set-Cookie", self.cookie(name, token if name == kind else "")) for name in SIGNED_IN])
            family = self.family("parent" if path.startswith("/api/parent/") else "child")
            if not family:
                raise Wrong("Please sign in again.", 401)
            if path == "/api/step":
                self.store.tick(family, data["plan"], data["step"], data["done"] is True)
                return self.reply(200, {"ok": True, "gifts": self.store.gifts(family, self.store.plan(family))})
            elif path == "/api/run":
                today = local_now(data["now"]).strftime("%Y-%m-%d")
                self.store.run(family, data["plan"], data["step"], today, data["more"])
                return self.reply(200, {"ok": True, "running": self.store.running(self.store.plan(family, today))})
            elif path == "/api/active":
                self.store.active(family, local_now(data["now"]).strftime("%Y-%m-%d"), data["seconds"], data["begins"], data["how"])
            elif path == "/api/gift":
                self.store.complete(family, data["plan"])
            elif path == "/api/learned":  # only the name of one of our lessons, so nothing that the child said
                if not (title := LESSONS.get(data["lesson"])):
                    raise Wrong("There is no such lesson.")
                self.store.learned(family, title.get(data["lang"]) or title["en"], "understood" if data["understood"] is True else "hard")
            elif path == "/api/reminded":
                self.store.reminded(family)
            elif path == "/api/parent/remind":
                self.store.remind(family)
            elif path == "/api/parent/pin":
                self.store.set_pin(family, data["pin"])
            elif path == "/api/parent/password":
                self.store.set_password(family, data["old"], data["new"], self.token("parent"))
            elif path == "/api/parent/me":
                self.store.save_parent(family, data)
            elif path == "/api/parent/decide":
                self.store.decide(family, data["plan"], data["approve"] is True)
            elif path == "/api/parent/plan":
                self.store.edit_plan(family, data["plan"], data["title"], data["steps"])
            elif path == "/api/parent/plan/delete":
                self.store.delete_plan(family, data["plan"])
            elif path == "/api/parent/told":
                self.store.answer_told(family, data["id"], data["approve"] is True)
            elif path == "/api/parent/clear":
                self.store.clear_history(family, data["day"], local_now(data["now"]))
            elif path == "/api/parent/read":
                self.store.notice(family, data["items"])
            elif path == "/api/parent/seen":
                self.store.seen(family, data["alert"])
            elif path == "/api/parent/profile":
                self.store.save_profile(family, data["profile"])
            else:
                self.agent.forget(family)
            self.reply(200, {"ok": True})
        except Wrong as error:
            self.reply(error.status, {"error": str(error)})

    def do_HEAD(self):
        if not self.flooded() and not self.locked():
            super().do_HEAD()

    def do_GET(self):
        if self.path == "/health":  # the host asks this to see that the app is running
            return self.reply(200, {"ok": True})
        if self.flooded() or self.locked() or self.unsealed():
            return
        path, _, query = self.path.partition("?")
        if path == "/api/check":  # the hidden captcha. Not needed on your own computer
            return self.reply(200, self.public.puzzle.give() if self.public and self.store else {})
        if home := self.door(path):
            self.keeping = "no-store"
            self.send_response(302)
            self.send_header("Location", home)
            self.send_header("Content-Length", "0")
            return self.end_headers()
        if path in ("/api/me", "/api/news", "/api/parent") and (self.store or path == "/api/me"):
            return self.look(path, local_now(query.removeprefix("now=")))
        if path == "/api/line":
            return self.line(parse_qs(query).get("text", [""])[0])
        if self.path == "/api/status":
            self.reply(200, {"demo": self.voice.demo, "chat_demo": self.brain.demo, "max": MAX_LETTERS, "voice": self.voice.speaker.company, "letters": self.voice.letters, "riva_animation": riva_animation(), "languages": self.ears.languages, "live": bool(self.ears.inworld_key), "recordings": "" if self.voice.demo else hashlib.sha256(f"1 {self.voice.who}".encode()).hexdigest()[:12]})
        elif path.startswith("/api/"):
            self.reply(404, {"error": "Not found."})
        else:
            super().do_GET()

    def line(self, text):
        """A recorded line. The address has the voice in it, so the browser keeps the sound and the next visit does not load it again."""
        if self.store and not self.family():
            return self.reply(401, {"error": "Please sign in again."})
        text = " ".join(text.split())
        body = recording(self.voice, text)
        if body is None:
            return self.reply(404, {"error": "Not recorded."})  # the page then asks /api/speak, which records it
        self.voice.count("recorded", text)
        try:
            self.send_response(200)
            if sealed := self.sealed():  # only this page can open it, so it is web/seal.js that keeps the sound
                body = sealed(body)
            self.types("application/x-ndjson", sealed)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store" if sealed else f"private, max-age={30 * DAY}")
            self.end_headers()
            self.wfile.write(body)
        except ConnectionError:
            self.close_connection = True

    def begin_voice(self, family, reply):
        """Starts the voice of this answer, see Ahead. It counts as the request that the page sends next."""
        text, mood = reply["text"], reply["mood"] if reply["mood"] in MOODS else "happy"
        shelf, key = self.store.shelf(family, text), (family, " ".join(text.split()), mood)
        if self.ahead.has(key) or self.voice.demo or shelf and shelf.has(self.voice.who) or self.public and self.public.spend("/api/speak", family):
            return  # nothing to gain, or no more for now: then /api/speak says so
        self.ahead.start(key, self.voice.speak(text, False, mood, shelf))

    def own_page(self):
        """True unless the browser says that another website, or this one without https, sent the request."""
        origin = self.headers.get("Origin")
        if origin is None:
            return True
        try:
            sender = urlsplit(origin)
            return (sender.scheme, sender.hostname) == ("https", self.public.domain) if self.public else sender.hostname in ("localhost", "127.0.0.1")
        except ValueError:
            return False

    def do_POST(self):
        if self.flooded() or self.locked() or self.unsealed():
            return
        routes = {
            "/api/speak": lambda data, keep, shelf: self.voice.speak(data["text"], keep, data.get("mood") if data.get("mood") in MOODS else "happy", shelf),
            "/api/chat": lambda data, **more: self.agent.talk(family, data["messages"], data.get("language"), data.get("lang"), local_now(data.get("now")), lesson=data.get("lesson") is True, **more) if self.store else self.brain.reply(data["messages"], data.get("language")),
        }
        if self.store:
            routes["/api/hello"] = lambda data: self.agent.hello(family, data["mood"], data.get("lang"), local_now(data.get("now")), data.get("told") is True, data.get("calling") is True)
        changing = self.store and CHANGES.get(self.path)
        listening = self.path == "/api/listen"
        if self.path not in routes and not listening and changing is None:
            return self.reply(404, {"error": "Not found."})
        # Other websites must not be able to spend the credits: they cannot send JSON or sound here
        # without the browser asking first, and they cannot pretend to be this address.
        host = self.headers.get("Host", "").rsplit(":", 1)[0].lower()
        if host not in ([self.public.domain] if self.public else ["localhost", "127.0.0.1"]) or not self.own_page() or self.headers.get_content_type() not in ((*KINDS, LIVE) if listening else ["application/json"]):
            return self.reply(403, {"error": "Not allowed."})
        family = self.family()
        if self.store and changing is None and not family:
            self.close_connection = True  # the rest of the request is not read
            return self.reply(401, {"error": "Please sign in again."})
        try:
            size = int(self.headers.get("Content-Length", ""))
            if not 0 <= size <= (MAX_SOUND if listening else MAX_BODY):
                raise ValueError
            data = self.rfile.read(size)
            if listening and self.headers.get_content_type() == LIVE:
                name, part, rate = self.headers.get("X-Talk", ""), int(self.headers.get("X-Part", "")), int(self.headers.get("X-Rate", ""))
                if not 16 <= len(name) <= 64 or part < 0:
                    raise ValueError
                if part == 0 and (problem := self.over_limit()):  # the pieces of one talk count as one request
                    return self.reply(429, {"error": problem})
                return self.answer(lambda: self.ears.live(name, part, data, rate, self.headers.get("X-Language", ""), self.headers.get("X-Only"), self.headers.get("X-End", "")))
            if listening:
                if problem := self.over_limit():
                    return self.reply(429, {"error": problem})
                return self.answer(lambda: self.ears.hear(data, self.headers.get_content_type(), self.headers.get("X-Language", ""), self.headers.get("X-Only")))
            data = json.loads(data)
            if changing is not None:
                if any(type(data[name]) is not kind for name, kind in changing.items()):
                    raise TypeError
                return self.change(self.path, data)
            name, kind = {"/api/speak": ("text", str), "/api/hello": ("mood", str)}.get(self.path, ("messages", list))
            if not isinstance(data[name], kind):
                raise TypeError
        except (ValueError, KeyError, TypeError):
            return self.reply(400, {"error": "The text could not be read."})
        if self.path == "/api/speak" and (ready := self.ahead.take((family, " ".join(data["text"].split()), data.get("mood") if data.get("mood") in MOODS else "happy"))):
            return self.stream(smaller(ready) if data.get("small") is True else ready)  # counted in begin_voice()
        keep = self.path == "/api/speak" and data.get("keep") is True and is_fixed(data["text"])
        shelf = self.store.shelf(family, data["text"]) if self.store and self.path == "/api/speak" and not keep and not self.voice.demo else None
        if not (keep and self.voice.has(data["text"]) or shelf and shelf.has(self.voice.who)):  # a saved line costs nothing
            if problem := self.over_limit():
                return self.reply(429, {"error": problem})
        if self.path == "/api/speak":
            speech = routes[self.path](data, keep, shelf)
            return self.stream(smaller(speech) if data.get("small") is True else speech, keep or shelf is not None)  # a page from before an update does not know the small sound
        if self.path == "/api/chat" and self.store and data.get("speak") is True:
            def work():
                reply = routes[self.path](data, early=lambda written: self.begin_voice(family, written))  # the voice is made while the answer is checked
                self.begin_voice(family, reply)  # the answer may be another one after the check. Then the first voice is never heard
                return reply
            return self.answer(work)
        self.answer(lambda: routes[self.path](data))

    def over_limit(self):
        return self.public and self.public.spend(self.path, self.family())

    def stream(self, pieces, keep=False):
        """Sends each piece of speech as one line of JSON, as soon as it is ready."""
        try:
            first = next(pieces)
        except VoiceError as error:
            self.log_message("%s", error)
            return self.reply(error.status, {"error": str(error)})
        sealed = self.sealed()
        send = lambda data: self.wfile.write((sealed or bytes)(json.dumps(data).encode() + b"\n"))
        self.close_connection = True
        self.send_response(200)
        self.types("application/x-ndjson", sealed)
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Accel-Buffering", "no")  # nginx in front of the app must pass each piece on at once
        try:
            self.end_headers()
            send(first)
            try:
                for piece in pieces:
                    send(piece)
            except VoiceError as error:
                self.log_message("%s", error)
                send({"error": str(error)})
        except ConnectionError:
            if keep:  # the child skipped it, but the line is paid for: get the rest for next time
                try:
                    for _ in pieces:
                        pass
                except VoiceError as error:
                    self.log_message("%s", error)

    def answer(self, work):
        try:
            self.reply(200, work())
        except VoiceError as error:
            self.log_message("%s", error)
            wait = getattr(error, "wait", None)  # seconds, see Brain.ask(). The page then asks once more by itself
            self.reply(error.status, {"error": str(error)} | ({"wait": wait} if wait else {}))

    def types(self, kind, sealed):
        """The headers that say what the answer is. An encrypted one also has the public key of the server, and what is inside."""
        self.send_header("Content-Type", "application/octet-stream" if sealed else kind)
        if sealed:
            self.send_header("X-Sealed", self.box.public)
            self.send_header("X-Type", kind)

    def reply(self, status, data, headers={}):
        body = json.dumps(data).encode()
        if sealed := self.sealed():
            body = sealed(body)
        try:
            self.send_response(status)
            self.types("application/json", sealed)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            for name, value in headers.items() if isinstance(headers, dict) else headers:
                self.send_header(name, value)
            self.end_headers()
            self.wfile.write(body)
        except ConnectionError:
            self.close_connection = True  # Stop was pressed before the answer came


class Server(ThreadingHTTPServer):
    # New connections that may wait. Python's own number is 5: when many visitors came at once, the others were dropped and got stuck.
    request_queue_size = 1024


def make_server(port, voice=None, brain=None, ears=None, public=None, store=None, box=None):
    """box: encrypts the answers of /api/. Without it they are readable, as the tests need it."""
    brain = brain or Brain()
    return Server((os.getenv("LISTEN_ON") or ("0.0.0.0" if public else "127.0.0.1"), port), partial(Handler, directory=WEB, voice=voice or Voice(), brain=brain, ears=ears or Ears(), public=public, store=store, agent=store and Agent(brain, store), ahead=Ahead(), box=box))


if __name__ == "__main__":
    port = int(os.getenv("PORT", "8000"))
    try:
        public, voice, brain = Public.from_env(), Voice.from_env(), Brain.from_env()
        store = Store.from_env(bool(public))
        setting = lambda name: os.getenv(name) or read_env(ROOT / ".env").get(name, "")
        languages = tuple(code.strip().lower() for code in setting("APP_LANGUAGES").split(",") if code.strip()) or DEFAULT
        # Who listens does not depend on who speaks. Groq is the backup of both.
        eleven = setting("ELEVEN_LISTENING").strip().lower()
        if eleven not in ("true", "false", ""):
            raise ValueError("ELEVEN_LISTENING must be true or false.")
        inworld = setting("INWORLD_API_KEY") if eleven == "false" else ""
        if eleven == "false" and not inworld:
            raise ValueError("ELEVEN_LISTENING=false needs INWORLD_API_KEY.")
        ears = Ears(next((key for service, key in brain.services if service is GROQ), ""), scribe_key=setting("ELEVENLABS_API_KEY"), languages=languages, inworld_key=inworld)
        try:
            box = Box()
        except ValueError:
            if public:
                raise  # online never without it
            box = None
    except ValueError as error:
        sys.exit(f"Not started. {error}")
    with make_server(port, voice, brain, ears, public, store, box) as server:
        print("The answers to the pages are encrypted." if box else "The answers to the pages are NOT encrypted. Install the package cryptography: pip install cryptography")
        print(f"Demo mode: add your {voice.speaker.company} key to .env for a real voice." if voice.demo else f"Voice: {voice.speaker.company}, {voice.speaker.model}.")
        print(f"Listening: {'Inworld' if ears.inworld_key else 'ElevenLabs' if ears.scribe_key else 'Groq' if ears.key else 'no key'}.")
        print("Demo chat: add your Groq key to .env for real answers." if brain.demo else f"Chat replies: {', then '.join(brain.names)}.")
        print(f"Families: {', '.join(sorted(store.names))}. Saved in {store.path}." if store else "Families: off. Set TEST_ACCOUNTS to turn on the parent page.")
        print(f"Online at https://{public.domain}, with a password." if public else f"Open http://localhost:{port} in your browser. Press Ctrl+C to stop.")
        # Compressed now, so the first child does not wait for it.
        threading.Thread(target=lambda: [pack(WEB / file, coding) for file in early_files() for coding in ("gzip", "zstd")[:2 if zstd else 1]], daemon=True).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("Stopped.")
