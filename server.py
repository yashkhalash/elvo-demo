"""A live call with the cartoon character, and the page for parents. Needs only Python, no packages. Runs without keys too."""

import base64
import gzip
import hmac
import io
import json
import os
import sys
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from agent import Agent
from brain import MOODS, Brain
from ears import DEFAULT, GROQ, KINDS, Ears
from store import birthday_in, LANGUAGES, SIGNED_IN, Store, Wrong, local_now
from voice import MAX_LETTERS, RECORDED, ROOT, Voice, VoiceError, read_env

WEB = Path(__file__).resolve().parent / "web"
MAX_BODY = 20_000
MAX_SOUND = 2_000_000
LIVE = "audio/pcm"  # a piece of what a child is still saying
PACKED = {".glb", ".js", ".json", ".riv", ".wasm"}  # files that get much smaller when they are sent compressed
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


# What the pages of a family may change, with the kind of each value they send.
CHANGES = {
    "/api/login": {"name": str, "password": str}, "/api/child/login": {"name": str, "pin": str}, "/api/logout": {}, "/api/step": {"plan": int, "step": int, "done": bool},
    "/api/parent/pin": {"pin": str}, "/api/parent/password": {"old": str, "new": str}, "/api/parent/me": {"account": str, "first": str, "last": str, "email": str, "phone": str, "birthday": str, "children": int}, "/api/parent/decide": {"plan": int, "approve": bool}, "/api/parent/plan": {"plan": int, "title": str, "steps": list}, "/api/parent/plan/delete": {"plan": int},
    "/api/parent/seen": {"alert": int}, "/api/parent/read": {"items": list}, "/api/parent/profile": {"profile": dict}, "/api/parent/reset": {}, "/api/parent/remind": {}, "/api/parent/clear": {"day": str, "now": str}, "/api/parent/told": {"id": int, "approve": bool}, "/api/active": {"now": str, "seconds": int, "begins": bool, "how": str}, "/api/reminded": {}, "/api/gift": {"plan": int},
}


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


def is_fixed(text):
    """True for a line that is written in our own files, so strangers cannot have their own words saved."""
    return " ".join(text.split()) in RECORDED


def riva_animation(path=ROOT / ".env"):
    """RIVA_ANIMATION in .env: True means only the Rive character, False only the Blender one, None that the page asks.
    It is read for each visit, so a change needs only a reload of the page."""
    value = os.getenv("RIVA_ANIMATION") or read_env(path).get("RIVA_ANIMATION", "")
    return {"true": True, "false": False}.get(value.strip().lower())


packed, packing = {}, threading.Lock()


def pack(path):
    """The file compressed. It is kept in memory, so this is done once for each version of the file."""
    with packing:
        changed = path.stat().st_mtime_ns
        if packed.get(path, (None,))[0] != changed:
            packed[path] = changed, gzip.compress(path.read_bytes(), 6)
        return packed[path][1]


def early_files():
    """The files of the character that the home page shows first."""
    return EARLY["blender" if riva_animation() is False else "rive"]


class Handler(SimpleHTTPRequestHandler):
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

    def __init__(self, *args, voice, brain, ears, public=None, store=None, agent=None, **kwargs):
        self.public, self.store, self.agent = public, store, agent
        self.voice, self.brain, self.ears = voice, brain, ears
        super().__init__(*args, **kwargs)

    def send_response(self, code, message=None):
        super().send_response(code, message)
        if code in (200, 304) and self.command == "GET" and self.path.partition("?")[0] in ("/", "/index.html"):
            self.send_header("Link", ", ".join(f"<{file}>; rel=preload; {kind}" for file, kind in early_files().items()))

    def end_headers(self):
        # The browser asks each time if a file has changed, so it never mixes old and new files of the page.
        if self.command in ("GET", "HEAD") and not self.path.startswith("/api/"):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_head(self):
        """Sends the big files compressed when the browser can read that. Everything else goes the usual way."""
        path = Path(self.translate_path(self.path))
        coding = self.headers.get("Accept-Encoding", "").lower().replace(" ", "").split(",")
        if path.suffix not in PACKED or "gzip" not in coding or not path.is_file():
            return super().send_head()
        changed = self.date_time_string(path.stat().st_mtime)
        same = self.headers.get("If-Modified-Since") == changed  # the browser still has this version
        body = b"" if same else pack(path)
        self.send_response(304 if same else 200)
        if not same:
            self.send_header("Content-Type", self.guess_type(str(path)))
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Content-Length", str(len(body)))
        self.send_header("Vary", "Accept-Encoding")
        self.send_header("Last-Modified", changed)
        self.end_headers()
        return None if same else io.BytesIO(body)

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
            return self.reply(200, {"accounts": bool(self.store), "role": "parent" if parent else "child" if child else ""} | ({"languages": self.store.languages(child)} if child and not parent else {}))
        family, today = child if path == "/api/news" else parent, now.strftime("%Y-%m-%d")
        if not family:
            return self.reply(401, {"error": "Please sign in again."})
        plan, thinking = self.store.plan(family, today), self.agent.busy(family)
        if path == "/api/news":  # the reason is for the parent. A complete plan leaves the child's page, and "over" says why there is none
            over, mine = bool(plan and plan["opened"]), self.store.profile(family, now)[0]
            return self.reply(200, {"over": over, "plan": None if over else plan and {name: plan[name] for name in ("id", "day", "status", "title", "steps")}, "thinking": thinking, "languages": self.store.languages(family), "reminder": self.store.reminder(family), "birthday": birthday_in(mine, now) == 0, "gender": mine.get("gender", ""), "gifts": self.store.gifts(family, plan)})
        (profile, is_sample), (account, has_pin) = self.store.profile(family, now), self.store.account(family)
        self.reply(200, {"account": account, "device": self.store.device(family), "has_pin": has_pin, "me": self.store.parent(family), "shortest": self.store.shortest, "language": self.store.language(family), "languages": [code for code in LANGUAGES if code in self.ears.languages], "profile": profile, "sample": is_sample, "today": today, "plan": plan, "plans": self.store.plans(family, today), "completed": self.store.completed(family, today), "told": self.store.told(family), "thinking": thinking,
                         "progress": self.store.progress(family, today), "activity": self.store.activity(family, now), "history": self.store.history(family, now), "reminder": self.store.reminder(family), "moods": self.store.moods(family), "alerts": self.store.alerts(family), "read": self.store.noticed(family)})

    def change(self, path, data):
        """Signing in, and what the child and the parent change."""
        try:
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
            elif path == "/api/active":
                self.store.active(family, local_now(data["now"]).strftime("%Y-%m-%d"), data["seconds"], data["begins"], data["how"])
            elif path == "/api/gift":
                self.store.complete(family, data["plan"])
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
        if not self.locked():
            super().do_HEAD()

    def do_GET(self):
        if self.path == "/health":  # the host asks this to see that the app is running
            return self.reply(200, {"ok": True})
        if self.locked():
            return
        path, _, query = self.path.partition("?")
        if path in ("/api/me", "/api/news", "/api/parent") and (self.store or path == "/api/me"):
            return self.look(path, local_now(query.removeprefix("now=")))
        if self.path == "/api/status":
            self.reply(200, {"demo": self.voice.demo, "chat_demo": self.brain.demo, "max": MAX_LETTERS, "voice": self.voice.speaker.company, "letters": self.voice.letters, "riva_animation": riva_animation(), "languages": self.ears.languages, "live": bool(self.ears.inworld_key)})
        else:
            super().do_GET()

    def do_POST(self):
        if self.locked():
            return
        routes = {
            "/api/speak": lambda data, keep, shelf: self.voice.speak(data["text"], keep, data.get("mood") if data.get("mood") in MOODS else "happy", shelf),
            "/api/chat": lambda data: self.agent.talk(family, data["messages"], data.get("language"), data.get("lang"), local_now(data.get("now"))) if self.store else self.brain.reply(data["messages"], data.get("language")),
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
        if host not in ([self.public.domain] if self.public else ["localhost", "127.0.0.1"]) or self.headers.get_content_type() not in ((*KINDS, LIVE) if listening else ["application/json"]):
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
        keep = self.path == "/api/speak" and data.get("keep") is True and is_fixed(data["text"])
        shelf = self.store.shelf(family, data["text"]) if self.store and self.path == "/api/speak" and not keep and not self.voice.demo else None
        if not (keep and self.voice.has(data["text"]) or shelf and shelf.has(self.voice.who)):  # a saved line costs nothing
            if problem := self.over_limit():
                return self.reply(429, {"error": problem})
        if self.path == "/api/speak":
            return self.stream(routes[self.path](data, keep, shelf), keep or shelf is not None)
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
        send = lambda data: self.wfile.write(json.dumps(data).encode() + b"\n")
        self.close_connection = True
        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson")
        self.send_header("Cache-Control", "no-store")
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
            self.reply(error.status, {"error": str(error)})

    def reply(self, status, data, headers={}):
        body = json.dumps(data).encode()
        try:
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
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


def make_server(port, voice=None, brain=None, ears=None, public=None, store=None):
    brain = brain or Brain()
    return Server((os.getenv("LISTEN_ON") or ("0.0.0.0" if public else "127.0.0.1"), port), partial(Handler, directory=WEB, voice=voice or Voice(), brain=brain, ears=ears or Ears(), public=public, store=store, agent=store and Agent(brain, store)))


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
    except ValueError as error:
        sys.exit(f"Not started. {error}")
    with make_server(port, voice, brain, ears, public, store) as server:
        print(f"Demo mode: add your {voice.speaker.company} key to .env for a real voice." if voice.demo else f"Voice: {voice.speaker.company}, {voice.speaker.model}.")
        print(f"Listening: {'Inworld' if ears.inworld_key else 'ElevenLabs' if ears.scribe_key else 'Groq' if ears.key else 'no key'}.")
        print("Demo chat: add your Groq key to .env for real answers." if brain.demo else f"Chat replies: {', then '.join(brain.names)}.")
        print(f"Families: {', '.join(sorted(store.names))}. Saved in {store.path}." if store else "Families: off. Set TEST_ACCOUNTS to turn on the parent page.")
        print(f"Online at https://{public.domain}, with a password." if public else f"Open http://localhost:{port} in your browser. Press Ctrl+C to stop.")
        # Compressed now, so the first child does not wait for it.
        threading.Thread(target=lambda: [pack(WEB / file) for file in early_files()], daemon=True).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("Stopped.")
