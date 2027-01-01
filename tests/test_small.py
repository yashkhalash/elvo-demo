"""The voice on its way to the page: smaller, in pieces, recorded lines that the browser keeps, and the voice of an answer that begins early."""

import array
import base64
import json
import math
import subprocess
import shutil
import sys
import tempfile
import threading
import time
import unittest
import wave
from http.client import HTTPConnection
from pathlib import Path
from unittest.mock import patch
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT), str(ROOT / "tests")]
from server import Ahead, Handler, Public, make_server
from small import LETTERS, MOVES, STEPS, Squeezer, smaller
from store import Store
from test_family import FakeBrain
from voice import FIXED, RECORDED, Voice, VoiceError

LINE = "Can you jump like a frog? Hop, hop, hop!"


def unpack(text):
    last = before = at = 0
    samples = []
    for letter in text:
        number = LETTERS.index(letter)
        size, guess = number & 31, (44 * last - 14 * before) >> 5
        move = (2 * size + 1) * STEPS[at] >> 5
        before, last = last, max(-32768, min(32767, guess - move if number & 32 else guess + move))
        at = max(0, min(len(STEPS) - 1, at + MOVES[size]))
        samples.append(last)
    return samples


def part(samples, rate=24000, mouths=((0.0, "aa"),)):
    return {"audio": base64.b64encode(array.array("h", samples).tobytes()).decode(), "format": f"pcm_{rate}", "mouths": list(mouths)}


class SmallTest(unittest.TestCase):
    def test_the_sound_stays_clear(self):
        with wave.open(str(sorted(FIXED.glob("*.wav"))[0])) as file:
            sound = array.array("h", file.readframes(48000))
        half = len(sound) // 3
        found = list(smaller([part(sound[:half]), part(sound[half:], mouths=((0.0, "aa"), (1.0, "oh")))]))
        text = "".join(one["audio"] for one in found)
        self.assertEqual((len(text), found[0]["format"], [len(one.get("mouths", ())) for one in found][0]), (len(sound), "small_24000", 1))
        self.assertLess(len(found[0]["audio"]), 24000)  # the first piece is short
        back = unpack(text)
        noise = sum((a - b) ** 2 for a, b in zip(sound, back))
        self.assertGreater(10 * math.log10(sum(a * a for a in sound) / noise), 30)
        for hard in ([32767, -32768] * 500, [0] * 500, [-32768] * 500, [1]):
            self.assertEqual(len(unpack(Squeezer().squeeze(hard))), len(hard))

    def test_what_is_not_raw_sound_stays(self):
        whole = {"audio": "AAAA", "format": "file", "mouths": []}
        self.assertEqual(list(smaller([whole])), [whole]); self.assertEqual(list(smaller([part([])])), [])

    @unittest.skipUnless(shutil.which("node"), "needs node")
    def test_the_page_reads_the_same(self):
        source = (ROOT / "web/app.js").read_text("utf-8")
        code = source[source.index("  const STEPS = [7];"):source.index("  async function decode(")]
        sound = [int(20000 * math.sin(i / 9) * math.sin(i / 700)) for i in range(5000)] + [32767, -32768] * 50
        text = Squeezer().squeeze(sound)
        script = f"{code}; const read = unpacker(), t = {json.dumps(text)}; console.log(JSON.stringify([...read(t.slice(0, 777)), ...read(t.slice(777))].map(x => Math.round(x * 32768))))"
        self.assertEqual(json.loads(subprocess.run(["node", "-e", script], capture_output=True, check=True, text=True).stdout), unpack(text))

    def test_ahead(self):
        now, go = [0], threading.Event()
        ahead = Ahead(lambda: now[0])
        def speech():
            yield 1
            go.wait(5)
            yield 2
        ahead.start("a", speech())
        found = ahead.take("a"); self.assertEqual(next(found), 1); go.set(); self.assertEqual(list(found), [2])  # it comes while it is made
        self.assertIsNone(ahead.take("a")); self.assertIsNone(ahead.take("b"))
        def broken():
            raise VoiceError("No credits", 502); yield
        ahead.start("c", broken())
        with self.assertRaisesRegex(VoiceError, "No credits"):
            next(ahead.take("c"))
        ahead.start("d", iter([1])); now[0] = Ahead.LASTS; self.assertIsNone(ahead.take("d"))


class PageTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(); self.addCleanup(folder.cleanup)
        self.bought = bought = []
        class Speaker(Voice):
            def _new(self, text, mood, language):
                bought.append((text, mood))
                yield {"audio_base64": part([5] * 24000)["audio"], "format": "pcm_24000", "mouths": [[0.0, "aa"]]}
        self.voice = Speaker("key"); self.voice.kept[LINE] = [part([9] * 60000)]
        self.store = Store(Path(folder.name) / "elvo.db", [("demo", "secret-word", "1234")]); self.addCleanup(self.store.db.close)
        self.public = Public("elvo.example", "", families=True, daily=3)
        server = make_server(0, voice=self.voice, brain=FakeBrain(reply="Cats purr!"), store=self.store, public=self.public); self.port = server.server_port
        threading.Thread(target=server.serve_forever, daemon=True).start(); self.addCleanup(server.server_close); self.addCleanup(server.shutdown)
        quiet = patch.object(Handler, "log_message"); quiet.start(); self.addCleanup(quiet.stop)
        self.cookie = f"elvo_child={self.store.child_sign_in('demo', '1234')}"

    def ask(self, path, data=None, cookie=True):
        line = HTTPConnection("127.0.0.1", self.port, timeout=10)
        line.request("GET" if data is None else "POST", path, data and json.dumps(data), {"Host": "elvo.example", "Content-Type": "application/json"} | ({"Cookie": self.cookie} if cookie else {}))
        reply = line.getresponse(); body = reply.read(); line.close()
        return reply, body

    def test_recorded_lines_are_kept_by_the_browser(self):
        self.assertIn(LINE, RECORDED); path = f"/api/line?v=1&text={quote(LINE)}"
        reply, body = self.ask(path)
        self.assertEqual(reply.status, 200); self.assertIn("max-age", reply.headers["Cache-Control"]); self.assertIn("private", reply.headers["Cache-Control"])
        found = [json.loads(line) for line in body.splitlines()]
        self.assertEqual((sum(len(one["audio"]) for one in found), len(found) > 1, self.bought, self.public.counts), (60000, True, [], {}))
        self.assertEqual(self.ask(path, cookie=False)[0].status, 401)
        for text in ("my own words", "", "Hi!"):
            self.assertEqual(self.ask(f"/api/line?text={quote(text)}")[0].status, 404)
        self.assertRegex(json.loads(self.ask("/api/status")[1])["recordings"], r"^[0-9a-f]{12}$")

    def test_the_voice_of_an_answer_begins_early(self):
        chat = {"messages": [{"role": "user", "text": "Why do cats purr?"}], "lang": "en", "speak": True}
        reply = json.loads(self.ask("/api/chat", chat)[1]); self.assertEqual(reply["text"], "Cats purr!")
        for _ in range(100):
            if self.bought: break
            time.sleep(0.01)
        self.assertEqual(self.bought, [("Cats purr!", "happy")])
        answer, body = self.ask("/api/speak", {"text": reply["text"], "mood": reply["mood"], "small": True})
        self.assertEqual((answer.status, answer.headers["X-Accel-Buffering"], len(self.bought)), (200, "no", 1))  # not bought twice
        self.assertTrue(all(json.loads(line)["format"] == "small_24000" for line in body.splitlines()))
        self.assertEqual([used for (path, *_), (_, used) in self.public.counts.items() if path == "/api/speak"], [1, 1])  # and counted once
        old = [json.loads(line)["format"] for line in self.ask("/api/speak", {"text": "Something else"})[1].splitlines()]
        self.assertEqual(old, ["pcm_24000"])  # a page from before the update
        self.ask("/api/speak", {"text": "The third"}); count = len(self.bought)
        self.assertEqual(self.ask("/api/chat", {**chat, "messages": [{"role": "user", "text": "Why do dogs bark?"}]})[0].status, 200); self.assertEqual(len(self.bought), count)  # the limit of the day counts here too
        self.assertEqual(self.ask("/api/speak", {"text": "Cats purr!"})[0].status, 429)


if __name__ == "__main__":
    unittest.main()
