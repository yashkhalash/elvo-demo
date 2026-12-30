"""Families: signing in, the parent page, and the agent that notices, plans and alerts."""

import json
import sys
import tempfile
import threading
import time
import unittest
from datetime import datetime
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from agent import CARE, DANGER, Agent, check_plan, fixed_steps, simple_plan, time_left
from brain import HELP, UNSURE
from server import Handler, Public, make_server
from store import Store, Wrong, check_profile, read_accounts, sample
from voice import VoiceError

MONDAY = datetime(2027, 1, 4, 16, 10)
PLAN = {"title": "A calm afternoon", "reason": "A break first, because of the tired mood.", "steps": [
    {"start": "16:15", "minutes": 15, "kind": "snack", "title": "Snack"}, {"start": "16:35", "minutes": 20, "kind": "homework", "title": "Maths exercises"},
    {"start": "19:00", "minutes": 15, "kind": "revision", "title": "Revise maths"}]}
CLASH = {**PLAN, "steps": [{"start": "17:45", "minutes": 20, "kind": "homework", "title": "Maths exercises"}]}
CALM = {"mood": "none", "summary": "", "distress": False, "home": False, "plan": False}


class FakeBrain:
    """Answers like the AI. notice and plans are what it gives, or an error to raise."""
    demo = False

    def __init__(self, notice=CALM, plans=(), safe=True, reply="Okay!"):
        self.notice, self.plans, self.safe, self.answer, self.asked = notice, list(plans), safe, reply, []

    def reply(self, messages, heard="", about="", age="", avoid=""):
        self.about = about, age, avoid
        if isinstance(self.answer, Exception):
            raise self.answer
        return {"text": self.answer, "mood": "happy"}

    def ask(self, job, messages):
        self.asked.append((job, messages))
        found = self.notice if job == "notice" else self.plans.pop(0)
        if isinstance(found, Exception):
            raise found
        return found if isinstance(found, str) else json.dumps(found)

    def is_safe(self, *_, **__):
        return self.safe


class FamilyTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path, self.now = Path(folder.name) / "elvo.db", 1000.0
        self.store = self.open(("demo", "secret-word", "1234"), ("other", "secret-word", "9876"))
        self.demo, self.other = (self.store.who(self.store.sign_in(name, "secret-word"), "child") for name in ("demo", "other"))

    def open(self, *accounts):
        store = Store(self.path, accounts, clock=lambda: self.now)
        self.addCleanup(store.db.close)
        return store

    def talk(self, brain, text="I am tired", language="en"):
        agent = Agent(brain, self.store)
        reply = agent.talk(self.demo, [{"role": "user", "text": text}], "", language, MONDAY)
        for _ in range(200):
            if not agent.busy(self.demo):
                break
            time.sleep(0.01)
        return reply

    # ---- signing in and saving

    def test_accounts(self):
        self.assertEqual(read_accounts(" a1:long-password-1:1234 , b2:long-password-2:123456", True), [("a1", "long-password-1", "1234"), ("b2", "long-password-2", "123456")])
        self.assertEqual(read_accounts("", True), [])
        for text in ("a1:short:1234", "a1:long-password-1", "a1:long-password-1:12", "A 1:long-password-1:1234", "a1:long-password-1:1234,a1:long-password-1:1234"):
            with self.subTest(text), self.assertRaises(ValueError):
                read_accounts(text, True)

    def test_wrong_passwords_are_limited(self):
        for name, password in (("demo", "wrong"), ("nobody", "secret-word")):
            with self.assertRaises(Wrong):
                self.store.sign_in(name, password)
        for _ in range(30):
            with self.assertRaises(Wrong) as caught:
                self.store.unlock(self.demo, "0000")
        self.assertEqual(caught.exception.status, 429)
        with self.assertRaises(Wrong):
            self.store.unlock(self.demo, "1234")
        self.now += 901
        self.assertEqual(self.store.who(self.store.unlock(self.demo, "1234"), "parent"), self.demo)

    def test_sign_in_ends(self):
        token = self.store.sign_in("Demo ", "secret-word")
        self.assertIsNone(self.store.who(token, "parent"))
        self.assertIsNone(self.store.who("", "child"))
        again = self.open(("demo", "secret-word", "1234"))  # a restart keeps the sign-in
        self.assertEqual(again.who(token, "child"), self.demo)
        changed = self.open(("demo", "another-word", "1234"))
        self.assertIsNone(changed.who(token, "child"))
        with self.assertRaises(Wrong):
            changed.sign_in("other", "secret-word")  # taken out of the settings
        token = changed.sign_in("demo", "another-word")
        changed.sign_out(token)
        self.assertIsNone(changed.who(token, "child"))
        self.assertNotIn(b"another-word", self.path.read_bytes())

    def test_profile(self):
        profile, is_sample = self.store.profile(self.demo, MONDAY)
        self.assertTrue(is_sample)
        self.assertEqual(check_profile(profile), profile)
        self.store.save_profile(self.demo, {**profile, "name": " Lina ", "extra": 1})
        saved, is_sample = self.store.profile(self.demo, MONDAY)
        self.assertEqual((saved["name"], is_sample, "extra" in saved), ("Lina", False, False))
        self.assertEqual(self.store.profile(self.other, MONDAY)[0]["name"], "Adam")
        for bad in ({"age": 40}, {"age": True}, {"name": ""}, {"language": "xx"}, {"home": "25:00"}, {"bed": "16:10"}, {"homework": [{"title": "x"}]}, {"homework": "x"},
                    {"sports": [{"title": "x", "days": [7], "start": "10:00", "end": "11:00"}]}, {"sports": [{"title": "x", "days": [1], "start": "12:00", "end": "11:00"}]}, {"exams": [1]}, {"likes": "x" * 121}):
            with self.subTest(bad), self.assertRaises(Wrong):
                check_profile({**profile, **bad})

    # ---- the agent

    def test_mood_is_written_down(self):
        self.talk(FakeBrain({**CALM, "mood": "tired", "summary": "Tired after school."}))
        self.talk(FakeBrain({**CALM, "mood": "tired", "summary": "Still tired."}))  # the same mood a moment later
        self.assertEqual([(m["mood"], m["summary"]) for m in self.store.moods(self.demo)], [("tired", "Tired after school.")])
        self.assertEqual(self.store.moods(self.other), [])
        self.talk(FakeBrain("not json"))
        self.assertEqual(Agent(FakeBrain({**CALM, "mood": "sad", "summary": "I lost my teddy"}), None).notice("Oh, I lost my teddy!", [], None, "en")["summary"], "")  # not the child's own words
        self.talk(FakeBrain({**CALM, "mood": "hungry", "summary": "x"}))
        self.assertEqual(len(self.store.moods(self.demo)), 1)
        self.talk(FakeBrain({**CALM, "mood": "calm"}))  # no reason given: the mood still counts
        self.assertEqual((self.store.moods(self.demo)[0]["mood"], self.store.moods(self.demo)[0]["summary"]), ("calm", ""))

    def test_distress_alerts_the_parent(self):
        serious = {**CALM, "distress": True, "mood": "sad", "summary": "Was hurt at school.", "plan": True}
        self.assertEqual(self.talk(FakeBrain(serious), "A boy at school does bad things")["text"], HELP["en"])
        self.assertEqual([(a["times"], a["home"]) for a in self.store.alerts(self.demo)], [(1, 0)])
        self.assertEqual(self.store.moods(self.demo)[0]["summary"], CARE["en"])  # what the child told stays out of the page
        self.talk(FakeBrain(serious), "My dad does it too")
        self.assertEqual([(a["times"], a["home"]) for a in self.store.alerts(self.demo)], [(2, 1)])
        self.assertIsNone(self.store.plan(self.demo))
        self.store.seen(self.demo, self.store.alerts(self.demo)[0]["id"])
        self.talk(FakeBrain(serious))
        self.assertEqual(len(self.store.alerts(self.demo)), 2)
        self.assertEqual(self.store.alerts(self.other), [])

    def test_distress_is_noticed_without_the_ai(self):
        broken = VoiceError("down")
        for text in ("He hits me every day", "My uncle told me not to tell", "I want to die", "I'm scared of going home", "Papa me frappe", "Je veux mourir", "Il m'a frappé", "أبي يضربني"):
            with self.subTest(text):
                self.assertTrue(DANGER.search(text))
        for text in ("I hit the ball", "Mon genou me fait mal", "I want to go home", "I am scared of the dark", "Tell me a secret about lions", "Je veux aller au foot"):
            with self.subTest(text):
                self.assertFalse(DANGER.search(text))
        self.assertEqual(self.talk(FakeBrain(broken, reply=broken), "Papa me frappe", "fr")["text"], HELP["fr"])
        self.assertEqual(self.store.alerts(self.demo)[0]["home"], 1)
        with self.assertRaises(VoiceError):
            self.talk(FakeBrain(broken, reply=broken), "Hello")
        self.talk(FakeBrain(reply=HELP["en"]), "Something the moderation found")  # the reply already is the help line
        self.assertEqual(self.store.alerts(self.demo)[0]["times"], 2)

    def test_plan_is_corrected_and_waits_for_the_parent(self):
        brain = FakeBrain({**CALM, "mood": "tired", "summary": "Tired.", "plan": True}, [CLASH, PLAN])
        self.assertTrue(self.talk(brain)["planning"])
        jobs = [messages for job, messages in brain.asked if job == "plan"]
        self.assertIn("same time", jobs[1][-1]["content"])
        self.assertNotIn("Adam", json.dumps(jobs))  # the name stays here
        plan = self.store.plan(self.demo, "2027-01-04")
        self.assertEqual([(s["start"], s["title"]) for s in plan["steps"]], [("16:15", "Snack"), ("16:35", "Maths exercises"), ("17:30", "Football"), ("19:00", "Revise maths")])
        self.assertEqual(plan["status"], "proposed")
        with self.assertRaises(Wrong):
            self.store.tick(self.demo, plan["id"], 0, True)  # nothing starts before the yes
        with self.assertRaises(Wrong):
            self.store.decide(self.other, plan["id"], True)
        self.assertNotIn("planning", self.talk(brain))  # one is waiting already
        self.store.decide(self.demo, plan["id"], True)
        with self.assertRaises(Wrong):
            self.store.decide(self.demo, plan["id"], False)
        self.store.tick(self.demo, plan["id"], 0, True)
        self.assertTrue(self.store.plan(self.demo)["steps"][0]["done"])
        self.assertIsNone(self.store.plan(self.demo, "2027-01-05"))
        self.talk(brain)
        self.assertIn("said yes", brain.about[0])

    def test_simple_plan_when_the_ai_fails(self):
        wanted = {**CALM, "plan": True}
        for brain in (FakeBrain(wanted, [CLASH, CLASH]), FakeBrain(wanted, [VoiceError("down")]), FakeBrain(wanted, [PLAN], safe=False), FakeBrain(wanted, ["{", "[]"])):
            self.talk(brain)
            plan = self.store.plan(self.demo)
            self.assertEqual(plan["title"], "Your afternoon plan")
            self.store.reset(self.demo)

    def test_plans_fit_every_day(self):
        for language in ("en", "fr", "ar"):
            for day in range(1, 8):
                for hour in range(24):
                    now = datetime(2027, 1, day, hour, 7)
                    profile = sample(now, language)
                    when, first, last = time_left(profile, now)
                    title, reason, steps = simple_plan(profile, when, first, last, language)
                    self.assertTrue(any(not step.get("fixed") for step in steps))
                    self.assertGreaterEqual(when.date(), now.date())
        day, first, last = time_left(sample(MONDAY), MONDAY)
        self.assertEqual((first, last, len(fixed_steps(sample(MONDAY), day))), (970, 1230, 1))
        for bad in ({"start": "15:00"}, {"start": "20:25"}, {"minutes": 50}, {"minutes": "20"}, {"kind": "sport"}, {"kind": "x"}, {"title": ""}, {"start": "4pm"}):
            with self.subTest(bad), self.assertRaises(ValueError):
                check_plan({**PLAN, "steps": [{**PLAN["steps"][1], **bad}]}, sample(MONDAY), day, first, last)

    # ---- the pages

    def serve(self, brain, public=None):
        server = make_server(0, brain=brain, store=self.store, public=public)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close); self.addCleanup(server.shutdown)
        quiet = patch.object(Handler, "log_message"); quiet.start(); self.addCleanup(quiet.stop)
        self.cookies = {}

        def ask(path, data=None, host="localhost"):
            others = 'prefs={"a": 1, "b": [2]}; user[id]=5; flag; '  # from other apps on localhost
            headers = {"Host": host, "Content-Type": "application/json", "Cookie": others + "; ".join(f"{k}={v}" for k, v in self.cookies.items())}
            try:
                reply = urlopen(Request(f"http://127.0.0.1:{server.server_port}{path}", None if data is None else json.dumps(data).encode(), headers))
            except HTTPError as error:
                reply = error
            with reply:
                self.headers = reply.headers.get_all("Set-Cookie") or []
                for line in self.headers:
                    name, value = line.split(";")[0].split("=", 1); self.cookies[name] = value
                return reply.status, json.loads(reply.read())
        return ask

    def test_the_whole_story(self):
        ask = self.serve(FakeBrain({**CALM, "mood": "tired", "summary": "Tired.", "plan": True}, [PLAN]))
        now, chat = "2027-01-04T16:10", {"messages": [{"role": "user", "text": "I am tired"}], "lang": "en", "now": datetime.now().strftime("%Y-%m-%dT16:10")}
        self.assertEqual(ask("/api/me"), (200, {"accounts": True, "signed_in": False, "parent": False}))
        for path, data in (("/api/news", None), ("/api/parent", None), ("/api/chat", chat), ("/api/speak", {"text": "Hi"}), ("/api/step", {"plan": 1, "step": 0, "done": True}), ("/api/parent/decide", {"plan": 1, "approve": True}), ("/api/parent/reset", {})):
            with self.subTest(path):
                self.assertEqual(ask(path, data)[0], 401)
        self.assertEqual(ask("/api/login", {"name": "demo", "password": "wrong"})[0], 401)
        self.assertEqual(ask("/api/login", {"name": "demo"})[0], 400)
        self.assertEqual(ask("/api/login", {"name": "demo", "password": "secret-word"}, host="evil.example")[0], 403)
        self.assertEqual(ask("/api/login", {"name": "demo", "password": "secret-word"})[0], 200)
        self.assertTrue(all("HttpOnly" in line and "SameSite=Strict" in line for line in self.headers))
        self.assertTrue(ask("/api/chat", chat)[1]["planning"])
        for _ in range(200):
            plan = ask("/api/news")[1]["plan"]
            if plan:
                break
            time.sleep(0.01)
        self.assertEqual((plan["status"], "reason" in plan), ("proposed", False))
        for path, data in (("/api/parent", None), ("/api/parent/decide", {"plan": plan["id"], "approve": True}), ("/api/parent/profile", {"profile": {}}), ("/api/parent/reset", {})):
            self.assertEqual(ask(path, data)[0], 403)  # the child cannot say yes itself
        self.assertEqual(ask("/api/parent/unlock", {"pin": "0000"})[0], 403)
        self.assertEqual(ask("/api/parent/unlock", {"pin": "1234"})[0], 200)
        page = ask("/api/parent")[1]
        self.assertEqual((page["moods"][0]["mood"], page["plan"]["status"], page["sample"]), ("tired", "proposed", True))
        self.assertEqual(ask("/api/parent/decide", {"plan": plan["id"], "approve": "yes"})[0], 400)
        self.assertEqual(ask("/api/parent/decide", {"plan": plan["id"], "approve": True})[0], 200)
        self.assertEqual(ask("/api/news")[1]["plan"]["status"], "approved")
        self.assertEqual(ask("/api/step", {"plan": plan["id"], "step": 0, "done": True})[0], 200)
        self.assertEqual(ask("/api/parent/reset", {})[0], 200)
        self.assertEqual((ask("/api/parent")[1]["plan"], ask("/api/parent")[1]["moods"]), (None, []))
        ask("/api/parent/lock", {})
        self.assertEqual((ask("/api/parent")[0], ask("/api/news")[0]), (403, 200))
        ask("/api/logout", {})
        self.assertEqual(ask("/api/news")[0], 401)

    def test_online(self):
        public = Public("elvo.example", "", daily=100, per_minute=1, clock=lambda: self.now, families=True)  # no shared password is needed
        ask = self.serve(FakeBrain(), public)
        chat = {"messages": [{"role": "user", "text": "Hi"}]}
        for name in ("demo", "other"):  # the minute is counted for each family
            self.assertEqual(ask("/api/login", {"name": name, "password": "secret-word"}, host="elvo.example")[0], 200)
            self.assertIn("Secure", self.headers[0])
            self.assertEqual([ask("/api/chat", chat, host="elvo.example")[0] for _ in range(2)], [200, 429])


if __name__ == "__main__":
    unittest.main()
