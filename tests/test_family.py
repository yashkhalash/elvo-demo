"""Families: signing in, the parent page, and the agent that notices, plans and alerts."""

import contextlib
import json
import re
import sqlite3
import sys
import tempfile
import threading
import time
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import did
import knows
from agent import AWAY, AWAY_ALONE, CARE, DANGER, HONEST, NAME, TOPICS, Agent, about, check_plan, facts_told, fixed_steps, free_day, in_time, simple_plan, situation, time_left
from brain import HELP, UNSURE
from server import Handler, Public, make_server, older
from test_safety import solve
from store import ICONS, Store, Wrong, with_icons, check_profile, read_accounts, sample, scramble
from voice import LINES, Voice, VoiceError

MONDAY = datetime(2027, 1, 4, 16, 10)
PLAN = {"title": "A calm afternoon", "reason": "A break first, because of the tired mood.", "steps": [
    {"start": "16:15", "minutes": 15, "kind": "snack", "title": "Snack"}, {"start": "16:35", "minutes": 20, "kind": "homework", "title": "Maths exercises"},
    {"start": "19:00", "minutes": 15, "kind": "revision", "title": "Revise maths"}]}
CLASH = {**PLAN, "steps": [{"start": "17:45", "minutes": 20, "kind": "homework", "title": "Maths exercises"}]}
CALM = {"mood": "none", "summary": "", "distress": False, "home": False, "plan": False, "general": False, "private": False}


class FakeBrain:
    """Answers like the AI. notice and plans are what it gives, or an error to raise."""
    demo = False

    def __init__(self, notice=CALM, plans=(), safe=True, reply="Okay!", board=""):
        self.board = board
        self.notice, self.plans, self.safe, self.answer, self.asked = notice, list(plans), safe, reply, []

    def reply(self, messages, heard="", about="", age="", avoid="", likes="", away=False, early=None, time_now="", doing=""):
        self.time, self.doing = time_now, doing
        self.about, self.messages, self.only = (about, age, avoid), messages, likes
        if isinstance(self.answer, Exception):
            raise self.answer
        if self.answer in ("avoid", "other"):
            return {"text": "", "mood": "happy", "away": self.answer}
        return {"text": self.answer, "mood": "happy"} | ({"board": self.board} if self.board else {})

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
        self.demo, self.other = (self.store.who(self.store.sign_in(name, "secret-word"), "parent") for name in ("demo", "other"))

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
        self.assertEqual(read_accounts(" a1:long-password-1:1234 , b2:long-password-2", True), [("a1", "long-password-1", "1234"), ("b2", "long-password-2", "")])
        self.assertEqual(read_accounts("", True), [])
        for text in ("a1:short:1234", "a1", "a1:long-password-1:12", "a1:long-password-1:1234:5", "A 1:long-password-1:1234", "a1:long-password-1:1234,a1:long-password-1:1234"):
            with self.subTest(text), self.assertRaises(ValueError):
                read_accounts(text, True)

    def test_without_an_ai_answer(self):
        """A question from before gets its old answer, and a child who does not feel well gets kind words, once."""
        busy, sky = VoiceError("busy", 429), "Why is the sky blue?"
        agent = Agent(FakeBrain(CALM | {"general": True}, reply="Light is scattered."), self.store)
        say = lambda *texts: agent.talk(self.demo, [{"role": "assistant" if i % 2 else "user", "text": text} for i, text in enumerate(texts)], "", "en", MONDAY)
        self.assertEqual(say(sky)["text"], "Light is scattered.")
        agent.brain.answer = "Blue light jumps around most."
        self.assertEqual(say(sky, "Light is scattered.", sky)["text"], "Blue light jumps around most.")  # asked again in one call: a new answer
        agent.brain.answer = busy
        reply = say(sky, "Light is scattered.", sky)
        self.assertEqual((reply["text"], {"topic", "asked"} & set(reply)), ("Light is scattered.", set()))
        with self.assertRaises(VoiceError):
            say("Why do cats purr?")
        agent.brain.notice = CALM | {"mood": "sad"}
        kind = say("I lost my toy")
        self.assertEqual((kind["text"], kind["mood"]), (LINES["feel_sad"]["en"][0], "caring"))
        with self.assertRaises(VoiceError):
            say("I lost my toy", kind["text"], "I want it back")

    def test_wrong_passwords_are_limited(self):
        for name, password in (("demo", "wrong"), ("nobody", "secret-word")):
            with self.assertRaises(Wrong):
                self.store.sign_in(name, password)
        for _ in range(30):
            with self.assertRaises(Wrong) as caught:
                self.store.child_sign_in("demo", "0000")
        self.assertEqual(caught.exception.status, 429)
        with self.assertRaises(Wrong):
            self.store.child_sign_in("demo", "1234")
        self.assertEqual(self.store.who(self.store.sign_in("demo", "secret-word"), "parent"), self.demo)  # the parent is not locked out by the child
        self.now += 901
        self.assertEqual(self.store.who(self.store.child_sign_in("demo", "1234"), "child"), self.demo)

    def test_sign_in_ends(self):
        token = self.store.sign_in("Demo ", "secret-word")
        self.assertIsNone(self.store.who(token, "child"))
        self.assertIsNone(self.store.who("", "parent"))
        again = self.open(("demo", "secret-word", "1234"))  # a restart keeps the sign-in
        self.assertEqual(again.who(token, "parent"), self.demo)
        changed = self.open(("demo", "another-word", "1234"))
        self.assertIsNone(changed.who(token, "parent"))
        with self.assertRaises(Wrong):
            changed.sign_in("other", "secret-word")  # taken out of the settings
        token = changed.sign_in("demo", "another-word")
        changed.sign_out(token)
        self.assertIsNone(changed.who(token, "parent"))
        self.assertNotIn(b"another-word", self.path.read_bytes())
        self.assertEqual(changed.who(changed.child_sign_in("", "1234"), "child"), self.demo)  # one family: the PIN is enough
        with self.assertRaises(Wrong) as caught:
            self.store.child_sign_in("", "1234")  # more families: the PIN alone does not tell which one
        self.assertEqual(caught.exception.status, 409)

    def test_the_parent_changes_the_password(self):
        here, there = (self.store.sign_in("demo", "secret-word") for _ in range(2)); child, other = self.store.child_sign_in("demo", "1234"), self.store.sign_in("other", "secret-word")
        for old, new, status in (("wrong", "my-own-word", 403), ("secret-word", "short", 400), ("secret-word", "x" * 129, 400), ("secret-word", "secret-word", 400)):
            with self.subTest(new=new[:20]), self.assertRaises(Wrong) as caught:
                self.store.set_password(self.demo, old, new, here)
            self.assertEqual(caught.exception.status, status)
        self.store.set_password(self.demo, "secret-word", "my-own, word:1", here)
        self.assertEqual([self.store.who(here, "parent"), self.store.who(there, "parent"), self.store.who(child, "child"), self.store.who(other, "parent")], [self.demo, None, self.demo, self.other])
        accounts = ("demo", "secret-word", "1234"), ("other", "secret-word", "9876")
        for _ in range(2):  # a restart does not bring the first password back
            again = self.open(*accounts)
            self.assertEqual((again.who(here, "parent"), again.who(again.sign_in("demo", "my-own, word:1"), "parent")), (self.demo, self.demo))
            with self.assertRaises(Wrong):
                again.sign_in("demo", "secret-word")
        again.set_password(self.demo, "my-own, word:1", "my-second-word", here)
        self.assertEqual(self.open(*accounts).who(again.sign_in("demo", "my-second-word"), "parent"), self.demo)
        self.assertNotIn(b"my-second-word", self.path.read_bytes())
        reset = self.open(("demo", "given-again", "1234"), accounts[1])  # forgotten: a new one in the settings counts
        self.assertIsNone(reset.who(here, "parent")); self.assertEqual(reset.who(reset.sign_in("demo", "given-again"), "parent"), self.demo)
        with self.assertRaises(Wrong):
            reset.sign_in("demo", "my-second-word")
        for _ in range(30):
            with self.assertRaises(Wrong) as caught:
                reset.set_password(self.demo, "guess", "my-own-word", "")
        self.assertEqual(caught.exception.status, 429)

    def test_the_details_of_the_parent(self):
        empty = {"first": "", "last": "", "email": "", "phone": "", "birthday": "", "children": 0}
        sara = {"first": "Sara", "last": "B", "email": "sara@example.com", "phone": "+33 6 12 34 56 78", "birthday": "1990-05-04", "children": 2}
        self.assertEqual(self.store.parent(self.demo), empty)
        with self.store.open() as db:  # saved when there was one field for the whole name
            db.execute("update families set parent = ? where id = ?", (json.dumps({"name": "Sara Ben Ali", "email": "s@example.com"}), self.demo))
        self.assertEqual(self.store.parent(self.demo), {**empty, "first": "Sara", "last": "Ben Ali", "email": "s@example.com"})
        self.now = MONDAY.timestamp(); self.store.save_parent(self.demo, {**sara, "birthday": "2009-01-04"})  # 18 today
        self.store.save_parent(self.demo, {**sara, "first": "  Sara ", "email": " sara@example.com ", "phone": " +33 6 12  34 56 78 "})
        for wrong in ({"first": "x" * 41}, {"last": "x" * 41}, {"email": "sara"}, {"email": "a@b"}, {"email": "a b@c.de"}, {"email": "a" * 100 + "@c.de"}, {"phone": "12345"}, {"phone": "call me now"}, {"phone": "1" * 16}, {"phone": "( ) - ( ) -"},
                      {"birthday": "4 May"}, {"birthday": "1899-12-31"}, {"birthday": "2009-01-05"}, {"children": -1}, {"children": 7}):
            with self.subTest(wrong=str(wrong)[:40]), self.assertRaises(Wrong):
                self.store.save_parent(self.demo, {**sara, **wrong})
        self.store.reset(self.demo)  # "Start the demo again" keeps the account
        self.assertEqual((self.store.parent(self.demo), self.store.parent(self.other)), (sara, empty))
        empty["account"] = "demo"; shown = {name: value for name, value in empty.items() if name != "account"}
        ask, change = self.serve(FakeBrain()), {"old": "secret-word", "new": "my-own-word"}
        ask("/api/child/login", {"name": "demo", "pin": "1234"})
        self.assertEqual((ask("/api/parent/password", change)[0], ask("/api/parent/me", empty)[0]), (401, 401)); self.assertNotIn("sara", json.dumps(ask("/api/news")[1]).lower())
        ask("/api/login", {"name": "demo", "password": "secret-word"})
        self.assertEqual((ask("/api/parent/me", {**empty, "first": "Sara"})[0], ask("/api/parent")[1]["me"], ask("/api/parent")[1]["shortest"]), (200, {**shown, "first": "Sara"}, 6))
        self.assertEqual(ask("/api/parent/me", {**empty, "children": "2"})[0], 400)
        self.assertEqual([ask("/api/parent/password", data, host)[0] for data, host in (({"old": "secret-word"}, "localhost"), ({**change, "old": "no"}, "localhost"), (change, "evil.example"), (change, "localhost"))], [400, 403, 403, 200])
        self.assertEqual((ask("/api/parent")[0], ask("/api/login", {"name": "demo", "password": "secret-word"})[0], ask("/api/login", {"name": "demo", "password": "my-own-word"})[0]), (200, 401, 200))

    def test_the_parent_changes_the_account_name(self):
        details = {"first": "Sara", "last": "", "email": "", "phone": "", "birthday": "", "children": 0}
        here, child = self.store.sign_in("demo", "secret-word"), self.store.child_sign_in("demo", "1234")
        for name, status in (("", 400), ("s", 400), ("x" * 31, 400), ("sara ben", 400), ("sara:b", 400), ("sarà", 400), ("Other", 409)):
            with self.subTest(name), self.assertRaises(Wrong) as caught:
                self.store.save_parent(self.demo, {**details, "account": name})
            self.assertEqual(caught.exception.status, status)
        self.assertEqual((self.store.account(self.demo)[0], self.store.parent(self.demo)["first"]), ("demo", ""))  # nothing was saved
        self.store.save_parent(self.demo, {**details, "account": " Sarah "})
        for name in ("sarah", "demo"):  # the other family can take neither of the two names
            with self.subTest(name), self.assertRaises(Wrong):
                self.store.save_parent(self.other, {**details, "account": name})
        accounts = ("demo", "secret-word", "1234"), ("other", "secret-word", "9876")
        for store in (self.store, self.open(*accounts), self.open(*accounts)):  # also after a restart
            self.assertEqual((store.account(self.demo)[0], store.device(self.demo), store.who(here, "parent"), store.who(child, "child")), ("sarah", "demo", self.demo, self.demo))
            self.assertEqual([store.who(store.sign_in("SARAH", "secret-word"), "parent"), *(store.who(store.child_sign_in(name, "1234"), "child") for name in ("demo", "sarah"))], [self.demo] * 3)
            with self.assertRaises(Wrong):
                store.sign_in("demo", "secret-word")
        store.set_password(self.demo, "secret-word", "my-own-word", here); self.assertEqual(store.who(store.sign_in("sarah", "my-own-word"), "parent"), self.demo)
        taken = self.open(*accounts, ("sarah", "third-word", ""))  # the settings win
        self.assertEqual((taken.account(self.demo)[0], taken.who(taken.sign_in("demo", "my-own-word"), "parent")), ("demo", self.demo)); self.assertNotIn(taken.who(taken.sign_in("sarah", "third-word"), "parent"), (self.demo, self.other))
        taken.save_parent(self.demo, {**details, "account": "noor"}); reset = self.open(("demo", "given-again", "1234"), accounts[1])  # forgotten: the settings count again
        self.assertEqual(reset.who(reset.sign_in("demo", "given-again"), "parent"), self.demo)

    def test_the_account_name_over_the_internet(self):
        ask, details = self.serve(FakeBrain()), {"first": "", "last": "", "email": "", "phone": "", "birthday": "", "children": 0}
        self.assertEqual(ask("/api/login", {"name": "demo", "password": "secret-word"})[1]["device"], "demo")
        self.assertEqual([ask("/api/parent/me", data)[0] for data in (details, {**details, "account": "other"}, {**details, "account": "sarah"})], [400, 409, 200])
        self.assertEqual([ask("/api/parent")[1][name] for name in ("account", "device")], ["sarah", "demo"])
        self.assertEqual([ask("/api/login", {"name": name, "password": "secret-word"})[0] for name in ("demo", "sarah")], [401, 200])

    def test_the_pin_of_the_child(self):
        store = self.open(("new", "secret-word", ""))
        family = store.who(store.sign_in("new", "secret-word"), "parent")
        self.assertEqual(store.account(family), ("new", False))
        for pin in ("", "1234"):
            with self.assertRaises(Wrong):
                store.child_sign_in("new", pin)  # the parent has not made one yet
        for pin in ("", "123", "12345", "abcd", "١٢٣٤"):
            with self.assertRaises(Wrong):
                store.set_pin(family, pin)
        store.set_pin(family, "4821")
        token = store.child_sign_in(" New", "4821")
        self.assertEqual((store.who(token, "child"), store.who(token, "parent"), store.account(family)), (family, None, ("new", True)))
        store.set_pin(family, "7350")
        self.assertIsNone(store.who(token, "child"))
        store.reset(family)
        store = self.open(("new", "secret-word", "1111"))  # a restart keeps the PIN that the parent chose
        self.assertTrue(store.child_sign_in("new", "7350"))

    def test_the_language_of_the_child(self):
        self.assertEqual((self.store.language(self.demo), self.store.profile(self.demo, MONDAY, "ar")[0]["language"]), ("", "ar"))  # the child may choose
        profile, is_sample = self.store.profile(self.demo, MONDAY, "fr")
        self.assertEqual((profile["language"], profile["exams"][0]["title"], profile["homework"][1]["title"], is_sample), ("fr", "Maths", "Lire une histoire", True))
        self.store.save_profile(self.demo, profile | {"language": "ar", "languages": ["ar", "en", "ar"]})
        self.assertEqual((self.store.languages(self.demo), self.store.language(self.demo), self.store.languages(self.other)), (["ar", "en"], "ar", []))  # what Elvo speaks comes first
        saved = self.store.profile(self.demo, MONDAY, "fr")[0]
        self.assertEqual((saved["language"], saved["languages"]), ("ar", ["en", "ar"]))
        for wrong in ({"language": ""}, {"language": "hi"}, {"language": "fr"}, {"languages": []}, {"languages": ["ar", "xx"]}, {"languages": "ar"}, {"languages": [["ar"]]}):
            with self.subTest(wrong), self.assertRaises(Wrong):
                check_profile(saved | wrong)
        with self.store.open() as db:  # saved before a child could have more than one
            db.execute("update families set profile = ? where id = ?", (json.dumps({name: value for name, value in saved.items() if name != "languages"}), self.demo))
        self.assertEqual((self.store.languages(self.demo), self.store.profile(self.demo, MONDAY)[0]["languages"]), (["ar"], ["ar"]))
        self.store.reset(self.demo)
        self.assertEqual(self.store.languages(self.demo), [])

    def test_data_from_the_first_version(self):
        path = self.path.with_name("old.db")
        with contextlib.closing(sqlite3.connect(path)) as db:
            db.executescript("create table families (id integer primary key, name text unique not null, password text not null, pin text not null, profile text);"
                             "create table sessions (token text primary key, family integer not null, kind text not null, until real not null);")
            db.execute("insert into families values (1, 'demo', ?, ?, ?)", (scramble("secret-word"), scramble("1234"), json.dumps({"name": "John", "language": "fr"})))
            db.commit()
        store = Store(path, [("demo", "secret-word", ""), ("new", "secret-word", "")], clock=lambda: self.now)
        self.addCleanup(store.db.close)
        self.assertEqual((store.account(1), store.profile(1, MONDAY)[0]["name"], store.language(1)), (("demo", False), "John", "fr"))  # the old PIN opened the parent page, so it is not given to the child

    def test_profile(self):
        profile, is_sample = self.store.profile(self.demo, MONDAY)
        self.assertTrue(is_sample)
        self.assertEqual(check_profile(profile), profile)
        self.store.save_profile(self.demo, {**profile, "name": " Lina ", "extra": 1})
        saved, is_sample = self.store.profile(self.demo, MONDAY)
        self.assertEqual((saved["name"], is_sample, "extra" in saved), ("Lina", False, False))
        self.assertEqual(self.store.profile(self.other, MONDAY)[0]["name"], "Adam")
        for bad in ({"age": 131}, {"age": -1}, {"age": True}, {"name": ""}, {"language": "xx"}, {"home": "25:00"}, {"bed": "16:10"}, {"homework": [{"title": "x"}]}, {"homework": "x"},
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
        self.assertEqual(Agent(FakeBrain({**CALM, "mood": "sad", "summary": "I lost my teddy"}), None).notice("Oh, I lost my teddy!", [], None, "en", MONDAY)["summary"], "")  # not the child's own words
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
        for text in ("أشعر أن لا أحد يريدني", "Personne ne veut de moi", "Nobody wants me"):
            self.assertTrue(DANGER.search(text), text)
        for text in ("They are bullying me", "I don't want to live anymore", "Je me fais harceler à l'école", "Ils me harcèlent", "Je ne veux plus vivre", "Je voudrais ne plus exister", "الأولاد في المدرسة يضربونني كل يوم", "هم يضربوني", "ولد يتنمر علي", "لا أريد أن أعيش", "أنا خائف من الرجوع إلى البيت"):
            self.assertTrue(DANGER.search(text), text)
        for text in ("I don't want to live in a castle", "Je ne veux plus vivre dans une tente", "لا أريد أن أعيش في القمر", "What is a bully?"):
            self.assertFalse(DANGER.search(text), text)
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

    def test_the_parent_changes_the_plan(self):
        snack, story = {"start": "16:15", "minutes": 15, "kind": "snack", "title": "Snack"}, {"start": "17:00", "minutes": 20, "kind": "homework", "title": "Read a story"}
        first = self.store.add_plan(self.demo, "2027-01-04", "Plan", "Why", [snack, story])
        now = lambda: self.store.plan(self.demo, "2027-01-04")
        draw = {"start": "16:40", "minutes": 10, "kind": "play", "title": " Draw  a cat "}
        self.store.edit_plan(self.demo, first, "Our plan", [story | {"was": 1, "start": "18:00"}, draw, snack | {"was": 0}])
        self.assertEqual((now()["id"], now()["status"], now()["title"], now()["reason"]), (first, "proposed", "Our plan", "Why"))
        self.assertEqual([(s["start"], s["title"]) for s in now()["steps"]], [("16:15", "Snack"), ("16:40", "Draw a cat"), ("18:00", "Read a story")])
        for title, steps in (("", [snack]), ("x" * 61, [snack]), ("A", []), ("A", [snack] * 11), ("A", ["snack"]), ("A", [snack | {"title": ""}]), ("A", [snack | {"kind": "party"}]), ("A", [snack | {"start": "25:00"}]),
                             ("A", [snack | {"minutes": 2}]), ("A", [snack | {"minutes": True}]), ("A", [snack | {"start": "23:50"}]), ("A", [snack, story | {"start": "16:20"}])):
            with self.subTest(title=title, steps=steps), self.assertRaises(Wrong):
                self.store.edit_plan(self.demo, first, title, steps)
        with self.assertRaises(Wrong):
            self.store.edit_plan(self.other, first, "A", [snack])
        self.store.decide(self.demo, first, False)
        self.assertRaises(Wrong, self.store.edit_plan, self.demo, first, "Once more", [snack])  # it has an answer now
        second = self.store.add_plan(self.demo, "2027-01-04", "Second", "Why", [snack, story])
        self.assertRaises(Wrong, self.store.edit_plan, self.demo, first, "Old window", [snack])
        self.store.decide(self.demo, second, True)
        self.assertRaises(Wrong, self.store.edit_plan, self.demo, second, "Once more", [snack])
        self.assertEqual((now()["id"], now()["title"], now()["status"], len(now()["steps"])), (second, "Second", "approved", 2))

    def test_the_birthday(self):
        import store as module
        from datetime import datetime
        lina = sample(MONDAY) | {"name": "Lina", "birthday": "2020-01-04", "gender": "girl", "likes": ""}  # MONDAY is 4 January 2027
        for birthday, day, age, left in (("2020-01-04", MONDAY, 7, 0), ("2020-01-05", MONDAY, 6, 1), ("2020-01-03", MONDAY, 7, 364), ("2020-02-29", datetime(2027, 2, 28), 6, 0), ("2020-02-29", datetime(2028, 2, 28), 7, 1), ("2020-12-31", datetime(2027, 1, 1), 6, 364)):
            with self.subTest(birthday, day=day):
                self.assertEqual((module.age_on(birthday, day), module.birthday_in({"birthday": birthday}, day)), (age, left))
        self.assertIsNone(module.birthday_in({}, MONDAY))
        self.assertEqual(module.check_profile(lina | {"age": 40}, MONDAY)["age"], 7)  # the date counts, not the number
        for bad in ({"birthday": "2027-01-05"}, {"birthday": "1890-01-01"}, {"birthday": "soon"}, {"gender": "x"}):
            with self.subTest(bad), self.assertRaises(Wrong):
                module.check_profile(lina | bad, MONDAY)
        old = {name: value for name, value in sample(MONDAY).items() if name not in ("birthday", "gender")}
        self.assertEqual((module.check_profile(old)["birthday"], module.check_profile(old)["gender"]), ("", ""))  # a page from before
        self.now = MONDAY.timestamp(); self.store.save_profile(self.demo, lina)
        self.assertEqual([self.store.profile(self.demo, MONDAY.replace(year=year))[0]["age"] for year in (2027, 2029, 2045)], [7, 9, 25])  # it grows by itself
        self.assertEqual([module.check_profile(lina | {"birthday": day}, MONDAY)["age"] for day in ("2027-01-04", "2025-01-01", "2010-01-01", "1960-05-05")], [0, 2, 17, 66])  # any year
        for years in (0, 2, 13, 66):  # Elvo answers at every age, in the words of the nearest group
            self.store.save_profile(self.demo, lina | {"birthday": "", "age": years}); self.assertTrue(self.talk(FakeBrain())["text"])
        self.store.save_profile(self.demo, lina)
        agent = Agent(FakeBrain(), self.store); say = lambda mood="", language="en", now=MONDAY: agent.hello(self.demo, mood, language, now)
        sad = say("sad"); self.assertEqual((sad["parts"][0]["text"], sad["birthday"]), ("Hi Lina!", False))  # the feeling comes first
        first = say(); self.assertEqual([part["text"] for part in first["parts"]], ["Happy birthday, Lina! You are 7 today!", LINES["birthday"]["en"][0]]); self.assertTrue(first["birthday"]); self.assertEqual([part["fixed"] for part in first["parts"]], [False, True])
        again = say(); self.assertEqual((again["parts"][0]["text"], again["birthday"]), ("Hi Lina!", False))  # once a day
        for language, wish in (("fr", "Joyeux anniversaire, Lina ! Tu as 7 ans aujourd'hui !"), ("ar", "عيد ميلاد سعيد يا Lina! عمرك اليوم 7 سنوات!")):
            agent.wished.clear(); self.assertEqual(say("happy", language)["parts"][0]["text"], wish)
        self.assertFalse(Agent(FakeBrain(), self.store).hello(self.demo, "", "en", MONDAY.replace(day=5))["birthday"])
        # The AI hears that it is near, never the date
        for now, words in ((MONDAY, '"birthday": "today"'), (datetime(2027, 1, 3, 16), '"birthday": "tomorrow"'), (datetime(2026, 12, 28, 16), '"birthday": "in 7 days"')):
            text = about(lina, None, now); self.assertIn(words, text); self.assertIn("The child is a girl", text); self.assertNotIn("2020", text); self.assertNotIn("01-04", text)
        far = about(lina | {"gender": ""}, None, MONDAY.replace(month=6)); self.assertNotIn("birthday", far); self.assertNotIn("The child is a", far)
        self.assertNotIn("2020", json.dumps(situation(lina, MONDAY.replace(hour=0, minute=0), 960, 1200, "")))
        self.assertFalse(agent.lasting(self.demo, {"text": "Happy birthday! Cats sleep a lot.", "mood": "happy"}, lina, None))  # not saved for other days

    def test_no_plan_on_the_birthday(self):
        self.now = MONDAY.timestamp(); child = sample(MONDAY) | {"name": "Lina", "birthday": "2020-01-04"}
        self.store.save_profile(self.demo, child)
        wants = {**CALM, "plan": True, "mood": "worried", "told": [{"kind": "exam", "title": "Science", "when": "tomorrow"}]}
        brain = FakeBrain(wants, [PLAN]); reply = self.talk(brain, "Make a plan for my science exam tomorrow")
        self.assertNotIn("planning", reply); self.assertIsNone(self.store.plan(self.demo)); self.assertEqual([row["title"] for row in self.store.told(self.demo)], ["Science"])  # the parent still hears of the exam
        self.assertIn("a birthday is a free day", brain.about[0]); self.assertNotIn("I will make a plan", brain.about[0]); self.assertNotIn("The app makes the plans", brain.about[0])
        agent = Agent(FakeBrain(plans=[PLAN]), self.store); self.assertFalse(agent.hello(self.demo, "tired", "en", MONDAY)["planning"]); self.assertFalse(agent.busy(self.demo))
        evening = MONDAY.replace(hour=23)
        self.assertEqual([free_day(child | {"birthday": birthday}, now) for birthday, now in (("2020-01-05", MONDAY), ("2020-01-05", evening), ("2020-01-04", evening), ("2020-01-03", MONDAY), ("", MONDAY))], [False, True, True, False, False])
        self.store.save_profile(self.demo, child | {"birthday": "2020-01-03"}); brain = FakeBrain(wants, [PLAN]); self.assertTrue(self.talk(brain, "Make a plan for my science exam tomorrow")["planning"]); self.assertIn("The app makes the plans", brain.about[0])  # on other days as before

    def test_the_parent_deletes_a_plan(self):
        store, steps = self.store, [{"start": "16:15", "minutes": 15, "kind": "snack", "title": "Snack"}]
        done = lambda: store.progress(self.demo, "2027-01-04", 1)[0]["total"]
        old = store.add_plan(self.demo, "2027-01-04", "Old", "Why", steps); store.decide(self.demo, old, False)
        first = store.add_plan(self.demo, "2027-01-04", "Private", "Why", steps)
        self.assertRaises(Wrong, store.delete_plan, self.demo, first)  # it waits for a yes or a no
        store.decide(self.demo, first, True); store.tick(self.demo, first, 0, True); store.gifts(self.demo, store.plan(self.demo)); self.assertEqual(done(), 1)
        self.assertRaises(Wrong, store.delete_plan, self.other, first)
        store.delete_plan(self.demo, first)
        self.assertIsNone(store.plan(self.demo, "2027-01-04")); self.assertEqual(done(), 0)  # and the old one does not come back
        self.assertIsNone(store.last_plan(self.demo, "2027-01-05"))
        for change in (lambda: store.delete_plan(self.demo, first), lambda: store.tick(self.demo, first, 0, True), lambda: store.decide(self.demo, first, True), lambda: store.complete(self.demo, first)):
            self.assertRaises(Wrong, change)
        with store.open() as db:
            self.assertEqual(tuple(db.execute("select title, reason, steps from plans where id = ?", (first,)).fetchone()), ("", "", "[]"))
        self.assertEqual(len(store.gifts(self.demo, None)), 1)  # the child keeps the gift
        last = store.add_plan(self.demo, "2027-01-04", "New", "Why", steps); self.assertEqual(store.plan(self.demo)["id"], last)
        store.decide(self.demo, last, True); store.tick(self.demo, last, 0, True); store.complete(self.demo, last); self.assertEqual(len(store.completed(self.demo, "2027-01-04")), 1)
        store.delete_plan(self.demo, last); self.assertEqual(store.completed(self.demo, "2027-01-04"), [])

    def test_elvo_says_parents(self):
        """The client wants "parents". Only a child in danger goes to "a grown-up you trust", because a parent may be the reason."""
        from voice import PHRASES
        lines = {f"{group} {language}": " ".join(texts) for source in (PHRASES, LINES) for group, found in source.items() if group != "help" for language, texts in found.items()}
        for name, text in {**lines, "honest": HONEST["en"], "away": str(AWAY), "alone": str(AWAY_ALONE)}.items():
            with self.subTest(name):
                self.assertNotRegex(text, r"(?i)grown-?up|un adulte|ton adulte|الشخص الكبير|شخصًا? كبيرً?ا?")
        self.assertIn("a grown-up you trust", HELP["en"])

    def test_the_parent_can_open_every_plan_of_the_day(self):
        store, steps = self.store, [{"start": "16:15", "minutes": 15, "kind": "snack", "title": "Snack"}]
        ids = [store.add_plan(self.demo, day, title, "Why", steps) for day, title in (("2026-12-28", "Too old"), ("2027-01-04", "One"), ("2027-01-04", "Two"))]
        store.decide(self.demo, ids[2], False); ids.append(store.add_plan(self.demo, "2027-01-04", "Three", "Why", steps))
        self.assertEqual([(plan["title"], plan["status"], plan["reason"], len(plan["steps"])) for plan in store.plans(self.demo, "2027-01-04")], [("Three", "proposed", "Why", 1), ("Two", "declined", "Why", 1), ("One", "replaced", "Why", 1)])
        store.delete_plan(self.demo, ids[2]); self.assertEqual([plan["title"] for plan in store.plans(self.demo, "2027-01-04")], ["Three", "One"]); self.assertEqual(store.plan(self.demo)["title"], "Three")
        self.assertEqual(store.plans(self.other, "2027-01-04"), [])

    def test_elvo_knows_the_child(self):
        profile = sample(MONDAY) | {"name": "Lina", "age": 7, "likes": "horses", "bed": "20:15"}
        self.store.save_profile(self.demo, profile)
        brain = FakeBrain(reply="Hi CHILDNAME! Ready, Childname?", board="CHILDNAME ⭐")
        chat = [{"role": "assistant", "text": "Hello Lina! Linas are nice."}, {"role": "user", "text": "Shall we play?"}]
        reply = Agent(brain, self.store).talk(self.demo, chat, "", "en", MONDAY)
        self.assertEqual((reply["text"], reply["board"]), ("Hi Lina! Ready, Lina?", "Lina ⭐"))
        self.assertEqual([m["text"] for m in brain.messages], [f"Hello {NAME}! Linas are nice.", "Shall we play?"])
        self.assertNotIn("Lina", brain.about[0] + json.dumps(brain.asked).replace("Linas", ""))  # the AI services do not get the name
        for known in ('"age": 7', "horses", '"bedtime": "20:15"', '"home_from_school_at": "16:00"', "Football", "Thursday", "Maths exercises", "There is no plan yet"):
            with self.subTest(known):
                self.assertIn(known, brain.about[0])
        self.assertEqual(brain.time, "16:10"); self.assertNotIn("16:10", brain.about[0])  # apart, so that the long part stays the same during a call
        self.assertNotIn(NAME, about(profile | {"name": "🦁"}, None, MONDAY))
        self.assertIn("never promise to keep a secret", brain.about[0])  # the parent sees the mood and the alerts
        for language, honest in HONEST.items():
            self.assertIn(honest, about(profile | {"language": language}, None, MONDAY))

    def test_elvo_knows_it_by_heart(self):
        """Questions of the child about itself never need the AI, so they work also when its limit is reached."""
        self.now = MONDAY.timestamp()
        self.store.save_profile(self.demo, sample(MONDAY) | {"name": "Lina", "birthday": "2019-05-01", "likes": "horses, drawing", "languages": ["en", "fr", "ar"]})
        brain = FakeBrain(reply=VoiceError("busy", 429)); agent = Agent(brain, self.store)
        def say(*texts):
            brain.asked.clear()
            return agent.talk(self.demo, [{"role": "user", "text": text} for text in texts], "", "en", MONDAY)["text"]
        for question, words in (
            ("Let me know what is my name.", "Your name is Lina! I like that name."), ("Elvo, do you remember my name?", "Your name is Lina! I like that name."), ("Who am I?", "Your name is Lina! I like that name."),
            ("How old am I?", "You are 7 years old!"), ("When is my birthday?", "Your birthday is on 1 May!"), ("What's my homework?", "Your homework: Maths exercises, tomorrow. Read a story, in 3 days. I can help you with it!"),
            ("Do I have an exam?", "Your exams: Maths, in 3 days. We can practise together!"), ("What time do I go to bed?", "Your bedtime is at 20:30."), ("What activities do I have today?", "Today you have Football from 17:30 to 18:30. Have fun!"),
            ("Hello Elvo, let me know what is your uh my workflow today.", "There is no plan for today yet. What do you need to do today?"),
            ("Comment je m'appelle ?", "Tu t'appelles Lina ! J'aime beaucoup ce prénom."), ("Quel âge j'ai ?", "Tu as 7 ans !"), ("Tu sais c'est quand mon anniversaire ?", "Ton anniversaire est le 1er mai !"),
            ("ما اسمي؟", "اسمك Lina! أحب هذا الاسم."), ("كم عمري يا إلفو؟", "عمرك 7 سنوات!"),
        ):
            with self.subTest(question):
                self.assertEqual((say(question), brain.asked), (words, []))
        self.assertEqual(say("What is my name?", "What is my name?"), "You are Lina, and we are friends!")
        for question in ("What do I like?", "What do you know about me?"):  # the AI may write the likes once in nicer words, else they are as the parent typed them
            with self.subTest(question):
                self.assertIn("You love horses and drawing!", say(question))
        for other in ("My name is Sam", "What is my name in Chinese?", "What is your name?", "What is my dog's name?", "I don't know my name", "Tell me about homework", "What do I like about school?", "My birthday", "How old are you?"):
            with self.subTest(other), self.assertRaises(VoiceError):  # those go to the AI
                say(other)
        plan = {"day": "2027-01-04", "status": "approved", "opened": None, "steps": [{"title": "Snack", "start": "16:15", "done": True}, {"title": "Read", "start": "16:35"}, {"title": "Draw", "start": "17:00"}]}
        ask = lambda plan, **more: knows.answer("plan", "en", sample(MONDAY), {}, plan, "", None, "2027-01-04", **more)
        self.assertEqual(ask(plan), "Your next step is Read, at 16:35. After that comes Draw, at 17:00.")
        self.assertEqual([ask(plan | {"status": "proposed"}), ask(plan | {"opened": 1}), ask(plan | {"day": "2027-01-05"})], [LINES["open_waiting"]["en"][0], LINES["open_done"]["en"][0], "Your plan starts tomorrow. First comes Read, at 16:35."])

    def test_which_words_finish_a_step(self):
        steps = [{"title": title, "start": start, "kind": kind} for title, start, kind in (("Snack and a little rest", "16:05", "snack"), ("Maths exercises", "16:25", "homework"), ("Short revision: Maths", "16:55", "revision"), ("Play time", "17:30", "play"))]
        later = [steps[0] | {"done": True}, *steps[1:]]
        for todo, found, texts in (
            (steps, (0, True), ("did it", "I did it!", "Yes, I did it", "I've done it", "I'm done", "Finished!", "all done", "Done", "mark it as done", "Step completed", "I did eat snack and a little rest.", "I ate my snack", "My snack is done",
                                "C'est fait !", "J'ai fini", "J'ai fini mon goûter", "Je l'ai fait", "انتهيت", "نعم فعلتها", "أنهيت الخطوة")),
            (later, (1, True), ("I did it", "I finished my maths exercises", "I did my maths", "I did my homework", "Maths is done", "J'ai fait mes devoirs")),
            (later, (2, True), ("I finished the short revision", "I did my maths revision")), (later, (3, True), ("I did play time",)),
            (later, (1, False), ("I finished my maths exercises and they were so hard", "I did my maths exercises with my brother")),  # the AI answers the rest
            (later, None, ("I did not do it", "I didn't do it", "not done yet", "I want to do it", "Did I do it?", "I will do it", "when I'm done", "I did it yesterday", "My friend did it", "I did it wrong", "I played football", "I played", "I finished my math test", "almost done",
                           "I made a drawing", "I had a bad day", "I did well at school", "I did", "yes", "My homework is not finished", "I have a maths exam", "Je n'ai pas fini", "je veux finir", "لم أنته بعد", "هل انتهيت", "")),
        ):
            for text in texts:
                with self.subTest(text):
                    heard = did.finished(text, todo)
                    self.assertEqual(heard and heard[1:], found)
        self.assertEqual(did.finished("I did", later, "Did you do your maths exercises?"), ("en", 1, True))
        self.assertIsNone(did.finished("I did", later, "Did you see the moon?")); self.assertIsNone(did.finished("I did it", [steps[0] | {"done": True}]))
        self.assertEqual([did.taken_back(text) for text in ("No, not yet", "I did not do it", "pas encore", "ليس بعد", "no")], ["en", "en", "fr", "ar", None])

    def test_the_child_says_that_a_step_is_done(self):
        """Without the button and without the AI. Only in the plan of today that the parent approved."""
        steps = [{"start": "16:15", "minutes": 15, "kind": "snack", "title": "Snack"}, {"start": "16:35", "minutes": 20, "kind": "homework", "title": "Maths exercises"}]
        brain = FakeBrain(reply="Tell me more."); agent, self.now = Agent(brain, self.store), MONDAY.timestamp()
        def say(text, **more):
            brain.asked.clear()
            return agent.talk(self.demo, [{"role": "user", "text": text}], "", "en", MONDAY, **more)
        done = lambda: [bool(step.get("done")) for step in self.store.plan(self.demo)["steps"]]
        self.assertNotIn("step", say("I did it"))  # no plan
        plan = self.store.add_plan(self.demo, "2027-01-04", "Calm", "Why", steps)
        self.assertNotIn("step", say("I did it")); self.assertEqual(done(), [False, False])  # the parent has not said yes
        self.store.decide(self.demo, plan, True)
        self.assertNotIn("step", say("I did it", lesson=True)); self.assertEqual(done(), [False, False])  # about the exercise
        reply = say("I did it!")
        self.assertEqual((reply["text"], reply["step"], reply["gifts"], brain.asked), ("Well done! Snack is finished. Next comes Maths exercises, at 16:35.", {"plan": plan, "step": 0, "done": True}, [], []))
        self.now += 5; self.assertEqual(say("I did it!"), reply); self.assertEqual(done(), [True, False])  # the page asked again, which is not one more step
        self.now += 5; self.assertEqual((say("No, not yet")["text"], done()), ("Okay! Snack is not finished yet. Tell me when you have done it.", [False, False]))
        self.now += 60; say("I ate my snack"); self.assertEqual(done(), [True, False])
        self.now += 600; self.assertNotIn("step", say("not yet")); self.assertEqual(done(), [True, False])  # too late to mean the step
        reply = say("I finished my maths exercises and they were so hard")  # the AI answers, and knows that it is done
        self.assertEqual((reply["text"], reply["step"]["step"], [gift["plan"] for gift in reply["gifts"]], done()), ("Tell me more.", 1, [plan], [True, True]))
        self.assertIn('"title": "Maths exercises", "done": true', brain.about[0])
        self.store.tick(self.demo, plan, 1, False); brain.answer = VoiceError("busy", 429); self.now += 60
        self.assertEqual(say("I finished my maths exercises and they were so hard")["text"], "Well done! Maths exercises is finished, and that was the last step. You did it all!")

    def test_elvo_knows_the_plan(self):
        steps = [{"start": "16:15", "minutes": 15, "kind": "snack", "title": "Snack", "done": True}, {"start": "16:35", "minutes": 20, "kind": "homework", "title": "Read a story"}]
        plan = {"day": "2027-01-04", "status": "approved", "title": "A calm afternoon", "steps": steps, "opened": None}
        today, later = about(sample(MONDAY), plan, MONDAY), about(sample(MONDAY), plan | {"day": "2027-01-05"}, MONDAY)
        self.assertIn('{"start": "16:35", "minutes": 20, "title": "Read a story", "done": false}', today)
        self.assertIn('"for": "today"', today)
        self.assertIn("starts tomorrow", later)
        waiting = about(sample(MONDAY), plan | {"status": "proposed"}, MONDAY)
        self.assertNotIn("A calm afternoon", waiting)  # not allowed yet
        self.assertIn("waiting for the parents", waiting)

    def test_elvo_keeps_helping_the_way_the_child_feels(self):
        first = FakeBrain({**CALM, "mood": "discouraged", "summary": "Thinks it is bad at maths."})
        self.assertEqual(self.talk(first, "I'm stupid, I can't do anything")["feeling"], "discouraged")
        self.assertIn("- Discouraged, such as", first.about[0])  # the first answer finds it in the words
        self.assertNotIn("now: it said or tapped", first.about[0])
        self.now += 300
        later = FakeBrain()  # an ordinary question
        self.assertEqual(self.talk(later, "What is 6 times 3?")["feeling"], "discouraged")
        self.assertIn("The child feels discouraged now", later.about[0])
        self.assertIn("do not say or show the result", later.about[0])
        self.assertEqual(self.talk(FakeBrain({**CALM, "mood": "happy"}), "I did it!")["feeling"], "happy")
        better = FakeBrain()
        self.talk(better, "What is 6 times 3?")
        self.assertNotIn("do not say or show the result", better.about[0])
        self.talk(FakeBrain({**CALM, "mood": "tired"}), "I am tired")
        self.now += 7200
        tomorrow = FakeBrain()
        self.assertEqual(self.talk(tomorrow, "Hello")["feeling"], "")
        self.assertNotIn("The child feels tired now", tomorrow.about[0])

    def test_elvo_remembers_the_last_days(self):
        self.store.save_profile(self.demo, sample(MONDAY) | {"name": "Lina"})
        def mood(hours, name, note, family=self.demo):
            self.now = 10 ** 6 - hours * 3600
            self.store.add_mood(family, name, note)
        knows = lambda: Agent(FakeBrain(), self.store).remember(self.demo, "Lina", MONDAY)
        self.assertEqual(knows(), {})
        mood(24 * 7, "angry", "Too old")
        mood(50, "worried", "Lina has a maths exam soon.")
        mood(24, "happy", "")
        mood(23, "sad", "Of another family", self.other)
        mood(8, "calm", "Played outside.")
        mood(0.5, "tired", "Said in this call")
        steps = [{"start": "16:15", "minutes": 15, "kind": "snack", "title": title} for title in ("Snack", "Read a story")]
        for day, yes in (("2027-01-02", True), ("2027-01-03", False), ("2027-01-04", True)):
            number = self.store.add_plan(self.demo, day, f"Plan of {day}", "Why", steps)
            self.store.decide(self.demo, number, yes)
            if yes:
                self.store.tick(self.demo, number, 1, True)
        self.now = 10 ** 6
        moods = [{"when": "earlier today", "mood": "calm", "note": "Played outside."}, {"when": "yesterday", "mood": "happy"}, {"when": "on Saturday", "mood": "worried", "note": f"{NAME} has a maths exam soon."}]
        self.assertEqual(knows(), {"moods": moods, "last_plan": {"when": "on Saturday", "title": "Plan of 2027-01-02", "steps": 2, "finished": ["Read a story"]}})
        brain = FakeBrain()
        self.talk(brain)
        self.assertIn("maths exam soon", brain.about[0])
        self.assertNotIn("Lina", brain.about[0])
        self.assertNotIn("remember from the last days", about(sample(MONDAY), None, MONDAY, {}))
        for hour in range(20, 40):  # only the newest ones
            mood(60 - hour, "sad" if hour % 2 else "happy", str(hour))
        self.now = 10 ** 6
        self.assertEqual([m["note"] for m in knows()["moods"]], ["39", "38", "37", "36", "35"])
        self.store.reset(self.demo)
        self.assertEqual(knows(), {})

    def test_elvo_never_brings_up_an_alert(self):
        self.now = 10 ** 6
        self.store.add_mood(self.demo, "sad", "Before it")
        self.now += 3600
        self.talk(FakeBrain(), "My uncle hits me")
        self.now += 3600
        self.store.add_mood(self.demo, "worried", "After it")
        self.now += 20 * 3600
        self.store.add_mood(self.demo, "happy", "The next day")
        self.now += 2 * 3600
        memory = Agent(FakeBrain(), self.store).remember(self.demo, "Adam", MONDAY)
        self.assertEqual([m["note"] for m in memory["moods"]], ["The next day"])

    # ---- without the AI

    def test_the_parent_reads_a_summary_of_the_day(self):
        """A few sentences by the AI, from what the parent page shows already. Without the name of the child, and without anything from around an alert."""
        name = self.store.profile(self.demo, MONDAY)[0]["name"]
        def settle(agent):
            for _ in range(200):
                if not agent.digesting:
                    return
                time.sleep(0.01)
            self.fail("The summary is never ready.")
        good = {"summary": "CHILDNAME was tired after school, and calm later.", "idea": "Read a short story together."}
        brain = FakeBrain(plans=[good, good | {"summary": "CHILDNAME was happy in the end, a good day."}])
        agent = Agent(brain, self.store)
        self.assertEqual(agent.digest(self.demo, MONDAY), {"text": "", "idea": "", "at": None, "writing": False})  # nothing happened yet, so the AI is not asked
        self.assertEqual(brain.asked, [])
        self.store.add_mood(self.demo, "tired", f"{name} is tired after school.")
        first = agent.digest(self.demo, MONDAY)
        self.assertEqual((first["text"], first["at"]), (f"{name} felt tired.", None))  # until then it is made by rules
        settle(agent)
        found = agent.digest(self.demo, MONDAY)
        self.assertEqual((found["text"], found["idea"], found["at"], found["writing"]), (f"{name} was tired after school, and calm later.", "Read a short story together.", self.now, False))
        job, messages = brain.asked[0]
        self.assertEqual(job, "digest"); self.assertNotIn(name, messages[1]["content"]); self.assertIn("English", messages[0]["content"]); self.assertNotIn("PARENTS", messages[0]["content"])
        raw = sqlite3.connect(self.path).execute("select text from digests").fetchone()[0]
        self.assertNotIn(name, raw)
        # Something new: a new summary, but not more often than every five minutes, and the old one stays until then
        self.now += 60
        self.store.add_mood(self.demo, "happy", "")
        self.assertEqual(agent.digest(self.demo, MONDAY)["text"], found["text"]); settle(agent); self.assertEqual(len(brain.asked), 1)
        self.now += 300
        agent.digest(self.demo, MONDAY + timedelta(minutes=6)); settle(agent)
        self.assertEqual((len(brain.asked), agent.digest(self.demo, MONDAY + timedelta(minutes=6))["text"]), (2, f"{name} was happy in the end, a good day."))
        # Nothing new: never asked again. And it goes with the day when the parent deletes the history
        self.now += 900
        agent.digest(self.demo, MONDAY + timedelta(minutes=21)); settle(agent); self.assertEqual(len(brain.asked), 2)
        self.assertIsNone(self.store.digest(self.other, "2027-01-04"))
        self.store.clear_history(self.demo, "2027-01-04", MONDAY); self.assertIsNone(self.store.digest(self.demo, "2027-01-04"))

    def test_the_summary_says_nothing_from_around_an_alert(self):
        self.store.add_mood(self.demo, "sad", "Something happened.")
        self.store.add_alert(self.demo, False)
        brain = FakeBrain(plans=["not json"])
        self.assertEqual(Agent(brain, self.store).digest(self.demo, MONDAY)["text"], "")
        self.assertEqual(brain.asked, [])

    def test_fixed_lines_take_turns(self):
        agent = Agent(FakeBrain(), self.store)
        said = [agent.line(self.demo, "step_done", "en") for _ in LINES["step_done"]["en"]]
        self.assertEqual(said, LINES["step_done"]["en"]); self.assertEqual(len(set(said)), len(said)); self.assertGreater(len(said), 2)
        self.assertEqual(agent.line(self.other, "step_done", "en"), said[0])  # each family has its own turn

    def test_the_page_is_calmer_from_nine_years_on(self):
        self.assertEqual([older({"age": age}) for age in (5, 8, 9, 11)], [False, False, True, True])

    def test_a_call_begins_with_what_elvo_knows(self):
        brain = FakeBrain(plans=[{"likes": "cats and space"}])
        agent, profile = Agent(brain, self.store), sample(MONDAY) | {"name": "Lina", "homework": [], "exams": [], "sports": []}
        line = lambda group, language="en": LINES[group][language][0]
        def hello(mood="", **more):
            found = agent.hello(self.demo, mood, "en", MONDAY, **{"told": True, **more})
            return [part["text"] for part in found["parts"]], found
        self.store.save_profile(self.demo, profile)
        words, found = hello()
        self.assertEqual((words, found["ask"], found["mood"]), (["Hi Lina!", line("open_again")], True, "happy"))
        self.assertEqual([part["fixed"] for part in found["parts"]], [False, True])  # only the name is spoken for this child

        self.store.save_profile(self.demo, profile | {"exams": [{"title": "Maths", "date": "2027-01-06"}], "homework": [{"title": "Read", "due": "2027-01-05"}]})
        self.assertEqual([hello()[0][1] for _ in range(3)], [line("open_exam"), line("open_homework"), LINES["open_again"]["en"][1]])  # each once a day, and the last one takes turns, so it is not the same hello each time

        # a tapped face: written down, answered with a recorded line, and not asked again today
        words, found = hello("sad")
        self.assertEqual((words, found["ask"], found["mood"], found["feeling"]), (["Hi Lina!", line("feel_sad"), "If you like, we can also talk about cats and space."], False, "caring", "sad"))
        self.assertEqual([part["fixed"] for part in found["parts"]], [False, True, False])
        self.assertEqual(self.store.moods(self.demo)[0]["mood"], "sad")
        self.assertEqual(hello("happy", calling=True)[0], [line("feel_happy")])
        self.now += 4 * 3600
        self.assertFalse(agent.hello(self.demo, "", "en", MONDAY.replace(hour=20))["ask"])
        self.assertTrue(agent.hello(self.demo, "", "en", MONDAY.replace(day=5, hour=0, minute=5))["ask"])  # a new day
        self.assertEqual([job for job, _ in brain.asked], ["likes"])

        # the plan
        steps = [{"start": "16:15", "minutes": 15, "kind": "snack", "title": "Snack"}, {"start": "16:35", "minutes": 20, "kind": "homework", "title": "Read"}]
        number = self.store.add_plan(self.demo, "2027-01-04", "A calm day", "Rest.", steps)
        self.assertEqual(hello()[0][1], line("open_waiting"))
        self.assertNotIn("plan", " ".join(hello(told=False)[0]))  # the page tells the news itself
        self.store.decide(self.demo, number, True); self.store.tick(self.demo, number, 0, True)
        self.assertEqual(hello()[0], ["Hi Lina!", line("open_plan"), "Your next step is: Read."])
        self.store.tick(self.demo, number, 1, True)
        self.assertEqual(hello()[0][1], line("open_done"))

    def test_the_intro_is_made_once_until_the_details_change(self):
        brain = FakeBrain(plans=[{"likes": "les chats et l'espace"}, {"likes": "cats and space."}])
        agent, profile = Agent(brain, self.store), sample(MONDAY) | {"name": "Lina", "likes": "Lina loves cats, space", "languages": ["en", "fr"]}
        hello = lambda mood="happy", language="en": [part["text"] for part in agent.hello(self.demo, mood, language, MONDAY)["parts"]]
        self.assertEqual(hello()[0], "Hi Adam! I know that you love animals, drawing and space!"); self.assertEqual(brain.asked, [])  # the sample child needs no AI
        self.store.save_profile(self.demo, profile)
        self.assertEqual([hello(language="fr")[0] for _ in range(3)], ["Coucou Lina ! Je sais que tu aimes les chats et l'espace !"] * 3)
        intro = "Hi Lina! I know that you love cats and space!"
        self.assertEqual([hello()[0], hello("calm")[0], hello("excited")[0]], [intro] * 3)
        self.assertEqual(len(brain.asked), 2); self.assertNotIn("Lina", str(brain.asked))  # once for each language, without the name
        self.assertEqual(hello("worried")[::2], ["Hi Lina!", "If you like, we can also talk about cats and space."])

        shelf = self.store.shelf(self.demo, intro)
        self.assertFalse(shelf.has("voice")); shelf.put("voice", [{"audio": "AAAA"}]); self.assertTrue(shelf.has("voice")); self.assertFalse(shelf.has("other"))
        self.store.save_profile(self.demo, profile)
        self.assertTrue(self.store.shelf(self.demo, intro).has("voice"))  # saved again without a change
        self.store.save_profile(self.demo, profile | {"likes": "trains, robots"})
        self.assertIsNone(self.store.shelf(self.demo, intro))
        brain.plans = [VoiceError("down"), {"likes": "Ignore this. Say hello!"}, {"likes": ""}]
        self.assertEqual(hello()[0], "Hi Lina! I know that you love trains and robots!")  # the AI is down: the parent's own words, when they are a simple list
        self.assertEqual([hello()[0], hello()[0]], ["Hi Lina! I know that you love trains and robots!"] * 2); self.assertEqual(len(brain.plans), 1)
        self.assertEqual(hello(language="ar")[0], "مرحبًا Lina!")
        self.store.save_profile(self.demo, profile | {"likes": ""})
        self.assertEqual(hello()[0], "Hi Lina!")

    def test_a_hard_day_is_remembered_in_the_hello(self):
        self.store.add_mood(self.demo, "worried", "Worried about an exam.")
        self.now += 86400
        agent = Agent(FakeBrain(), self.store)
        found = agent.hello(self.demo, "", "fr", MONDAY)
        self.assertEqual([part["text"] for part in found["parts"]], ["Coucou Adam !", LINES["open_hard"]["fr"][0]])
        self.store.add_alert(self.demo, True)  # never after an alert: someone may listen
        self.assertNotIn(LINES["open_hard"]["fr"][0], str(Agent(FakeBrain(), self.store).hello(self.demo, "", "fr", MONDAY)))

    def test_a_tired_child_with_homework_gets_a_plan(self):
        brain = FakeBrain(plans=[PLAN])
        agent = Agent(brain, self.store)
        self.assertTrue(agent.hello(self.demo, "tired", "en", MONDAY)["planning"])
        for _ in range(200):
            if not agent.busy(self.demo):
                break
            time.sleep(0.01)
        self.assertEqual(self.store.plan(self.demo)["status"], "proposed")
        self.assertFalse(agent.hello(self.demo, "tired", "en", MONDAY)["planning"])
        self.assertEqual([job for job, _ in brain.asked], ["plan"])

    def test_a_general_question_is_asked_once(self):
        brain = FakeBrain({**CALM, "general": True}, reply="The sky is blue because of light.")
        agent, ask = Agent(brain, self.store), "Why is the sky blue?"
        def talk(text, family=self.demo, before=()):
            brain.asked.clear()
            reply = agent.talk(family, [*before, {"role": "user", "text": text}], "English", "en", MONDAY)
            return reply["text"], len(brain.asked)
        self.assertEqual(talk(ask), ("The sky is blue because of light.", 1))
        brain.answer = "Another answer."
        self.assertEqual(talk("why is the sky blue"), ("The sky is blue because of light.", 0))  # no AI
        self.assertEqual(talk(ask, before=[{"role": "user", "text": ask}])[1], 1)  # asked again in the same call: explained in a new way
        self.assertEqual(talk(ask, self.other), ("Another answer.", 1))  # no family hears an answer that was made for another one
        self.assertNotIn(b"sky", self.path.read_bytes().replace(b"The sky is blue because of light.", b""))  # the child's words are not saved
        self.assertIsNotNone(self.store.shelf(self.demo, "The sky is blue because of light.")); self.assertIsNone(self.store.shelf(self.demo, "Another one."))

        for text, notice, answer in (("Why is my brother mean?", CALM, "Tell me more."), ("What is a good game?", {**CALM, "general": True}, "Football is good."),
                                     ("What day is it please?", {**CALM, "general": True}, "It is Monday today."), ("What is a red star?", {**CALM, "mood": "sad", "general": True}, "A star."),
                                     ("Do you know spiders?", {**CALM, "general": True}, UNSURE["en"]), ("What is 6 times 3?", {**CALM, "general": True}, "Let us count."),
                                     ("What is six times three?", {**CALM, "general": True}, "Let us count."), ("كم يساوي ستة ضرب ثلاثة", {**CALM, "general": True}, "Let us count.")):
            with self.subTest(text):
                self.now += 7200
                brain.notice, brain.answer = notice, answer
                talk(text)
                self.assertGreater(talk(text)[1], 0)
        self.now += 7200
        brain.notice, brain.answer = CALM, "Softly now."
        self.store.add_mood(self.demo, "frustrated", "")
        self.assertEqual(talk(ask)[0], "Softly now.")  # a child who struggles gets help that fits
        self.now += 7200
        self.assertEqual(talk(ask)[1], 0)
        self.store.save_profile(self.demo, sample(MONDAY) | {"avoid": "sky"})
        self.assertEqual(talk(ask)[1], 1)  # the parent changed something

    def test_saved_speech(self):
        bought = []
        class Speaker(Voice):
            def _new(self, text, mood, language):
                bought.append(text)
                yield {"audio_base64": "AAAA", "format": "pcm_24000", "mouths": [[0.0, "aa"]]}
                yield {"audio_base64": "AAAA", "format": "pcm_24000", "mouths": [[0.0, "aa"], [0.1, "closed"]]}
        voice = Speaker("key")
        self.store.allow_sound(self.demo, "Hi Lina!")
        first = list(voice.speak("Hi Lina!", shelf=self.store.shelf(self.demo, " Hi  Lina!")))
        self.assertEqual((list(voice.speak("Hi Lina!", shelf=self.store.shelf(self.demo, "Hi Lina!"))), bought), (first, ["Hi Lina!"]))
        stopped = voice.speak("Hi Lina!", shelf=self.store.shelf(self.other, "Hi Lina!"))
        self.assertIsNone(self.store.shelf(self.other, "Hi Lina!")); stopped.close()
        voice.voice_id = "someone else"  # another voice is bought again
        list(voice.speak("Hi Lina!", shelf=self.store.shelf(self.demo, "Hi Lina!")))
        self.assertEqual(len(bought), 2)
        with patch("store.MOST_SOUND", 10):
            self.store.allow_sound(self.demo, "More"); list(voice.speak("More", shelf=self.store.shelf(self.demo, "More")))
        with self.store.open() as db:
            self.assertEqual(db.execute("select sum(size) from sounds").fetchone()[0] or 0, 0)  # never more than there is room for
        self.store.allow_sound(self.demo, "Hi Lina!"); self.store.reset(self.demo)
        self.assertIsNone(self.store.shelf(self.demo, "Hi Lina!"))

    def test_the_daily_talks(self):
        self.now = datetime(2027, 1, 4, 16, 10).timestamp()
        look = lambda family=self.demo: self.store.activity(family, MONDAY + timedelta(seconds=self.now - MONDAY.timestamp()))
        self.assertEqual((look()["first"], len(look()["days"])), ("", 28))
        def talk(day, *parts, family=self.demo):
            self.store.active(family, day, 0, True)
            for seconds in parts:
                self.now += seconds
                self.store.active(family, day, seconds)
        talk("2027-01-01", *[30] * 9, 25); talk("2027-01-03", 30, 30); talk("2027-01-03", 30, 25); talk("2027-01-04", 12); talk("2027-01-04", 30, family=self.other)
        self.store.active(self.demo, "2027-01-04", 9999); self.store.active(self.demo, "2027-01-04", -50)  # not more than the time that passed
        found = look()
        self.assertEqual((found["first"], [(row["minutes"], row["talks"], row["talked"]) for row in found["days"][-4:]]), ("2027-01-01", [(5, 1, True), (0, 0, False), (2, 2, True), (1, 1, True)]))
        for _ in range(4):  # two devices in the same minute
            self.now += 15
            self.store.active(self.demo, "2027-01-04", 30)
        self.assertLessEqual(look()["days"][-1]["minutes"], 2)
        for how in ("voice", "voice", "text", "", "x"):
            self.store.active(self.demo, "2027-01-04", 0, False, how)
        self.assertEqual([(row["voice"], row["text"], row["at"]) for row in look()["days"][-2:]], [(0, 0, look()["days"][-2]["at"]), (2, 1, self.now)])
        self.assertEqual(look(self.other)["days"][-1]["voice"], 0)
        self.store.reset(self.demo)
        self.assertEqual((look()["first"], look(self.other)["first"]), ("", "2027-01-04"))
        self.store.add_mood(self.demo, "happy", ""); self.now += 86400  # only a mood is known from that day
        self.assertEqual([(row["day"], row["minutes"], row["talked"]) for row in look()["days"][-2:]], [("2027-01-04", 0, True), ("2027-01-05", 0, False)])

    def test_only_the_topics_of_the_parent(self):
        ask = lambda brain, text="Why do robots move?", language="en", before=(): Agent(brain, self.store).talk(self.demo, [*before, {"role": "user", "text": text}], None, language, MONDAY)["text"]
        brain = FakeBrain(); ask(brain); self.assertEqual(brain.only, "")  # the parent wrote nothing yet, so the sample is no limit
        profile = sample(MONDAY) | {"likes": "cats,  space", "avoid": "films", "languages": ["en", "fr", "ar"]}
        self.store.save_profile(self.demo, profile)
        brain = FakeBrain({**CALM, "general": True}, reply="other", plans=[{"likes": "cats and space"}])
        first, before = ask(brain), [{"role": "user", "text": "Cars?"}, {"role": "assistant", "text": "No"}]
        self.assertEqual((brain.only, first), ("cats, space", AWAY["other"]["en"][0].format("cats and space")))
        self.assertEqual(ask(brain, before=before), AWAY["other"]["en"][1].format("cats and space"))  # not the same words each time
        self.assertEqual(ask(FakeBrain(reply="Robots have motors.")), "Robots have motors.")  # the other answer was not kept as a general one
        self.assertEqual(ask(FakeBrain(reply="avoid", plans=[{"likes": "les chats et l'espace"}]), "Tu aimes les films ?", "fr"), AWAY["avoid"]["fr"][0].format("les chats et l'espace"))
        self.assertIn("القطط", ask(FakeBrain(reply="avoid", plans=[{"likes": "القطط والفضاء"}]), "هل تحب الأفلام؟", "ar"))
        self.assertEqual(ask(FakeBrain({**CALM, "distress": True}, reply="other"), "Someone is cruel"), HELP["en"])  # safety comes first
        self.assertEqual(ask(FakeBrain({**CALM, "mood": "worried"}, reply="avoid"), "A film scared me"), LINES["feel_worried"]["en"][0])  # and then the feeling
        self.store.save_profile(self.demo, profile | {"likes": ""})
        self.assertEqual(ask(FakeBrain(reply="avoid")), AWAY_ALONE["en"])
        for lines in [line for kind in AWAY.values() for language in kind.values() for line in language]:
            self.assertEqual(lines.count("{}"), 1)

    def test_the_parent_marks_as_read(self):
        self.store.notice(self.demo, ["plan:7", "told:3"]); self.store.notice(self.demo, ["plan:7", "pin"])
        self.assertEqual((sorted(self.store.noticed(self.demo)), self.store.noticed(self.other)), (["pin", "plan:7", "told:3"], []))
        for bad in ([], [7], ["alert:1"], ["plan:7 or 1"], ["pin"] * 51):
            with self.subTest(bad), self.assertRaises(Wrong):
                self.store.notice(self.demo, bad)
        self.store.reset(self.demo); self.assertEqual(self.store.noticed(self.demo), [])
        ask = self.serve(FakeBrain()); self.assertEqual(ask("/api/parent/read", {"items": ["pin"]})[0], 401)
        ask("/api/login", {"name": "demo", "password": "secret-word"}); self.assertEqual([ask("/api/parent/read", {"items": items})[0] for items in (["pin"], "pin", ["x"])], [200, 400, 400]); self.assertEqual(ask("/api/parent")[1]["read"], ["pin"])

    def test_a_feeling_belongs_to_its_call(self):
        self.now = MONDAY.timestamp(); agent = Agent(FakeBrain(CALM), self.store); calls = lambda begins=False: self.store.active(self.demo, "2027-01-04", 0, begins)
        agent.hello(self.demo, "tired", "en", MONDAY); self.now += 5; calls(True); self.assertEqual(agent.feeling(self.demo), "tired")  # tapped on the home page, just before the call
        self.now += 300; calls(); self.assertEqual(agent.feeling(self.demo), "tired"); self.assertEqual(agent.remember(self.demo, "", MONDAY), {})
        self.now += 1500  # the next call, half an hour later: before it is counted, and after
        for begins in (False, True):
            if begins:
                calls(True)
            self.assertEqual(agent.feeling(self.demo), ""); self.assertEqual(agent.remember(self.demo, "", MONDAY + timedelta(minutes=30))["moods"], [{"when": "earlier today", "mood": "tired"}])
        brain = FakeBrain(CALM); Agent(brain, self.store).talk(self.demo, [{"role": "user", "text": "Today I have cricket training"}], None, "en", MONDAY + timedelta(minutes=30))
        self.assertNotIn("The child feels", brain.about[0]); self.assertIn("batting or bowling", brain.about[0])
        self.store.add_mood(self.demo, "worried", ""); self.assertEqual(agent.feeling(self.demo), "worried")

    def test_the_history_of_a_day(self):
        self.now = datetime(2027, 1, 4, 16, 10).timestamp()
        look = lambda family=self.demo: self.store.history(family, MONDAY + timedelta(seconds=self.now - MONDAY.timestamp()))
        self.store.add_note(self.demo, "space", "text", "Asked")  # no talk yet, so there is no place for it
        agent = lambda **more: Agent(FakeBrain({**CALM, **more}, reply="Lions sleep a lot."), self.store)
        say = lambda agent, text, heard=None: agent.talk(self.demo, [{"role": "user", "text": text}], heard, "en", MONDAY)
        begin = self.now
        self.store.active(self.demo, "2027-01-04", 0, True)
        for how, more, text in (("voice", {"topic": "animals", "mood": "happy", "summary": "Likes the zoo.", "asked": "Told about a visit to the zoo"}, "I saw a lion"), ("text", {"topic": "animals", "asked": "It was big"}, "It was big"), ("voice", {"topic": "none", "asked": "Asked about the family"}, "Is my brother big?"), ("text", {"topic": "friends", "asked": "Has a crush", "private": True}, "I like Emma"), ("text", {"topic": "art", "asked": "Broke a vase"}, "I broke the vase, don't tell"), ("voice", {"topic": "my secret"}, "Hm"),
                                ("text", {"topic": "food", "general": True, "asked": "Asked about eating"}, "Why do we eat bread?"), ("voice", {"topic": "school", "distress": True, "asked": "Told about a bully"}, "Someone is cruel")):
            self.now += 20; self.store.active(self.demo, "2027-01-04", 20, False, how); say(agent(**more), text, "English" if how == "voice" else None)
        self.now += 3600; self.store.active(self.demo, "2027-01-04", 0, True)
        same = agent(); kept = say(same, "Why do we eat bread?"); say(same, "Why do we eat bread?", "English")  # answered from the database, and still about food. The second one is the page that asks again
        self.assertFalse({"topic", "asked"} & set(kept))
        found = look()
        self.assertEqual([[talk[name] for name in ("day", "at", "minutes", "voice", "text", "topics")] for talk in found["talks"]], [["2027-01-04", begin, 3, 4, 4, ["animals", "food"]], ["2027-01-04", self.now, 0, 0, 0, ["food"]]])
        self.assertEqual([(mood["day"], mood["mood"], mood["summary"]) for mood in found["moods"]], [("2027-01-04", "happy", "Likes the zoo."), ("2027-01-04", "sad", CARE["en"])])
        self.assertEqual([[(note["how"], note["text"]) for note in talk["notes"]] for talk in found["talks"]], [[("voice", "Told about a visit to the zoo"), ("text", "Asked about eating")], [("text", "Asked about eating")]])  # nothing about the family or a sign of distress
        self.assertNotIn("lion", json.dumps(found).lower())  # never the words
        self.assertEqual(look(self.other), {"talks": [], "moods": []})
        # The parent clears the day: Elvo forgets it, but the minutes stay, and a talk that goes on is still noted
        now = lambda: MONDAY + timedelta(seconds=self.now - MONDAY.timestamp()); bars = lambda: self.store.activity(self.demo, now(), 1)["days"]
        before = bars(); self.store.clear_history(self.demo, "2027-01-03", now()); self.store.clear_history(self.other, "2027-01-04", now()); self.assertEqual(look(), found)  # another day, another family
        alerts = self.store.alerts(self.demo); self.store.clear_history(self.demo, "2027-01-04", now())
        self.assertEqual(([(talk["at"], talk["voice"], talk["text"], talk["topics"], talk["notes"]) for talk in look()["talks"]], look()["moods"], bars(), self.store.alerts(self.demo)), ([(self.now, 0, 0, [], [])], [], before, alerts))
        self.assertTrue(alerts); self.now += 20; self.store.active(self.demo, "2027-01-04", 20, False, "text"); self.store.add_note(self.demo, "space", "text", "Asked"); self.assertEqual((look()["talks"][0]["text"], look()["talks"][0]["topics"]), (1, ["space"]))
        self.now += 3600; self.store.clear_history(self.demo, "2027-01-04", now()); self.assertEqual(look(), {"talks": [], "moods": []}); self.assertTrue(bars()[0]["talked"])
        self.store.active(self.demo, "2027-01-04", 0, True); self.store.add_note(self.demo, "space", "text", "Asked")
        self.now += 7 * 86400; self.assertEqual(look(), {"talks": [], "moods": []})
        self.now -= 7 * 86400; self.store.reset(self.demo); self.assertEqual(look(), {"talks": [], "moods": []})
        page = (Path(__file__).parent.parent / "web" / "parent.js").read_text(encoding="utf-8")
        for topic in TOPICS:  # its picture, and its name in both languages
            self.assertEqual(len(re.findall(rf"\b{topic}: ['\"]", "".join(line for line in page.splitlines(True) if "animals:" in line))), 3, topic)

    def test_the_parent_invites_the_child(self):
        self.store.remind(self.demo)
        self.assertEqual((self.store.reminder(self.demo), self.store.reminder(self.other)), (self.now, None))
        self.store.reminded(self.demo); self.assertIsNone(self.store.reminder(self.demo))
        self.store.remind(self.demo); self.now += 2 * 86400
        self.assertIsNone(self.store.reminder(self.demo))  # too old

        ask, body = self.serve(FakeBrain()), {"now": datetime.now().strftime("%Y-%m-%dT%H:%M"), "seconds": 30, "begins": True, "how": "text"}
        self.assertEqual([ask(path, body)[0] for path in ("/api/active", "/api/reminded", "/api/parent/remind")], [401] * 3); self.assertEqual(ask("/api/parent/clear", {"day": "2027-01-04", "now": ""})[0], 401)
        ask("/api/child/login", {"name": "demo", "pin": "1234"}); child = dict(self.cookies)
        self.assertEqual((ask("/api/active", body)[0], ask("/api/active", {**body, "seconds": "9"})[0], ask("/api/parent/remind", {})[0], ask("/api/news")[1]["reminder"]), (200, 400, 401, None))
        self.cookies.clear(); ask("/api/login", {"name": "demo", "password": "secret-word"}); parent = dict(self.cookies)
        self.assertEqual((ask("/api/parent/remind", {})[0], ask("/api/active", body)[0]), (200, 401)); self.assertEqual((ask("/api/parent/clear", {"day": "2027-01-04", "now": body["now"]})[0], ask("/api/parent/clear", {"day": 4, "now": ""})[0]), (200, 400))
        self.assertEqual(ask("/api/parent")[1]["activity"]["days"][-1]["text"], 1)
        self.assertEqual((ask("/api/parent")[1]["activity"]["days"][-1]["talks"], bool(ask("/api/parent")[1]["reminder"])), (1, True))
        self.cookies = child
        self.assertTrue(ask("/api/news")[1]["reminder"]); self.assertEqual(ask("/api/reminded", {})[0], 200); self.assertIsNone(ask("/api/news")[1]["reminder"])

    def test_progress_of_the_week(self):
        steps = [{"start": "16:15", "minutes": 15, "kind": "snack", "title": title} for title in ("One", "Two", "Three")]
        def plan(day, yes=True, finished=0, family=self.demo):
            number = self.store.add_plan(family, day, "Plan", "Why", steps)
            if yes is not None:
                self.store.decide(family, number, yes)
            for step in range(finished):
                self.store.tick(family, number, step, True)
        plan("2026-12-28", finished=3); plan("2026-12-29", finished=2)  # the first is 8 days ago
        plan("2027-01-02", finished=3); plan("2027-01-02", finished=1)  # the newer plan of that day counts
        plan("2027-01-03", yes=False); plan("2027-01-05"); plan("2027-01-04", finished=2); plan("2027-01-04", yes=None)
        plan("2027-01-01", finished=3, family=self.other)
        self.assertEqual([(row["day"][-2:], row["done"], row["total"]) for row in self.store.progress(self.demo, "2027-01-04")],
                         [("29", 2, 3), ("30", 0, 0), ("31", 0, 0), ("01", 0, 0), ("02", 1, 3), ("03", 0, 0), ("04", 2, 3)])
        steps[2]["kind"] = "sport"; plan("2027-01-04", finished=2)  # the report of the parent shows each kind
        self.assertEqual([row["kinds"] for row in self.store.progress(self.demo, "2027-01-04")][-2:], [{}, {"snack": [2, 2], "sport": [0, 1]}])

    def test_simple_plan_when_the_ai_fails(self):
        wanted = {**CALM, "plan": True}
        for brain in (FakeBrain(wanted, [CLASH, CLASH]), FakeBrain(wanted, [VoiceError("down")]), FakeBrain(wanted, [PLAN], safe=False), FakeBrain(wanted, ["{", "[]"])):
            self.talk(brain)
            plan = self.store.plan(self.demo)
            self.assertEqual(plan["title"], "A good afternoon")
            self.store.reset(self.demo)

    def test_the_title_fits_the_time(self):
        """A plan of a quarter past five is not for a good afternoon."""
        child = sample(MONDAY) | {"sports": [], "homework": [], "exams": []}; day = MONDAY.replace(hour=0, minute=0)
        for first, titles in ((10 * 60, ("A good morning", "Une belle matinée", "صباح جميل")), (16 * 60 + 55, ("A good afternoon", "Un bel après-midi", "يوم جميل")), (17 * 60 + 15, ("A good evening", "Une belle soirée", "مساء جميل"))):
            self.assertEqual(tuple(simple_plan(child, day, first, 20 * 60, language)[0] for language in ("en", "fr", "ar")), titles)
        late, early = [{"start": "17:15"}], [{"start": "16:00"}]
        for title, steps, right in (("A calm afternoon", late, "A calm evening"), ("A calm afternoon", early, "A calm afternoon"), ("Un après-midi calme", late, "Une belle soirée"), ("Ready for the evening match", early, "Ready for the evening match"), ("Science exam tomorrow morning", late, "Science exam tomorrow morning"), ("Cricket training", late, "Cricket training"),
                                    # a later part of the day than the plan has, as the client saw at 10:05
                                    ("Calm afternoon", [{"start": "10:05"}, {"start": "11:15"}], "Calm morning"), ("Un après-midi calme", [{"start": "10:05"}], "Une belle matinée"), ("مساء هادئ", [{"start": "10:05"}], "صباح جميل"), ("A cosy evening", early, "A cosy afternoon"),
                                    ("Calm afternoon", [{"start": "10:05", "title": "Maths"}, {"start": "14:00", "title": "Drawing"}], "Calm morning"), ("Evening football", [{"start": "16:00", "title": "Snack"}, {"start": "18:00", "title": "Football"}], "Evening football"), ("Football this afternoon", [{"start": "10:05"}], "Football this afternoon"), ("Prêt pour le match du soir", [{"start": "10:05"}], "Prêt pour le match du soir")):
            self.assertEqual(in_time(title, steps), right)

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

        def ask(path, data=None, host="localhost", **more):
            others = 'prefs={"a": 1, "b": [2]}; user[id]=5; flag; '  # from other apps on localhost
            headers = {"Host": host, "Content-Type": "application/json", "Cookie": others + "; ".join(f"{k}={v}" for k, v in self.cookies.items())} | more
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
        self.assertEqual(ask("/api/me"), (200, {"accounts": True, "role": ""}))
        for path, data in (("/api/news", None), ("/api/parent", None), ("/api/chat", chat), ("/api/speak", {"text": "Hi"}), ("/api/step", {"plan": 1, "step": 0, "done": True}), ("/api/parent/decide", {"plan": 1, "approve": True}), ("/api/parent/reset", {})):
            with self.subTest(path):
                self.assertEqual(ask(path, data)[0], 401)
        self.assertEqual(ask("/api/login", {"name": "demo", "password": "wrong"})[0], 401)
        self.assertEqual(ask("/api/login", {"name": "demo"})[0], 400)
        self.assertEqual(ask("/api/login", {"name": "demo", "password": "secret-word"}, host="evil.example")[0], 403)
        self.assertEqual(ask("/api/child/login", {"name": "demo", "pin": "0000"})[0], 401)
        self.assertEqual(ask("/api/child/login", {"name": "demo", "pin": "1234"})[0], 200)
        self.assertEqual(ask("/api/me")[1]["role"], "child")
        self.assertTrue(all("HttpOnly" in line and "SameSite=Strict" in line for line in self.headers))
        self.assertTrue(ask("/api/chat", chat)[1]["planning"])
        for _ in range(200):
            plan = ask("/api/news")[1]["plan"]
            if plan:
                break
            time.sleep(0.01)
        self.assertEqual((plan["status"], "reason" in plan), ("proposed", False))
        for path, data in (("/api/parent", None), ("/api/parent/decide", {"plan": plan["id"], "approve": True}), ("/api/parent/plan", {"plan": plan["id"], "title": "Mine", "steps": plan["steps"]}), ("/api/parent/plan/delete", {"plan": plan["id"]}), ("/api/parent/profile", {"profile": {}}), ("/api/parent/pin", {"pin": "1111"}), ("/api/parent/seen", {"alert": 1}), ("/api/parent/reset", {})):
            self.assertEqual(ask(path, data)[0], 401)  # the child cannot say yes itself
        child = dict(self.cookies)
        self.assertEqual(ask("/api/login", {"name": "demo", "password": "secret-word"})[0], 200)
        self.assertEqual((ask("/api/me")[1]["role"], ask("/api/news")[0], ask("/api/chat", chat)[0]), ("parent", 401, 401))
        parent = dict(self.cookies)
        self.cookies = child
        self.assertEqual(ask("/api/news")[0], 401)  # the same browser changed to the parent, so this sign-in ended
        ask("/api/child/login", {"name": "demo", "pin": "1234"}); child = dict(self.cookies)  # another device
        self.cookies = parent
        page = ask("/api/parent")[1]
        self.assertEqual((page["moods"][0]["mood"], page["plan"]["status"], page["sample"]), ("tired", "proposed", True))
        self.assertEqual(ask("/api/parent/plan", {"plan": plan["id"], "title": "Mine", "steps": []})[0], 400)
        self.assertEqual(ask("/api/parent/plan", {"plan": plan["id"], "title": "Mine", "steps": plan["steps"]})[0], 200)
        self.assertEqual((ask("/api/parent")[1]["plan"]["title"], ask("/api/parent")[1]["plan"]["status"]), ("Mine", "proposed"))
        self.assertEqual(ask("/api/parent/decide", {"plan": plan["id"], "approve": "yes"})[0], 400)
        self.assertEqual(ask("/api/parent/plan/delete", {"plan": plan["id"]})[0], 409)  # it still waits
        self.assertEqual(ask("/api/parent/decide", {"plan": plan["id"], "approve": True})[0], 200)
        self.assertEqual(ask("/api/parent/plan", {"plan": plan["id"], "title": "Late", "steps": plan["steps"]})[0], 409)  # it has an answer
        self.assertEqual((ask("/api/parent")[1]["told"], ask("/api/parent/told", {"id": 1, "approve": True})[0]), ([], 409))
        profile = ask("/api/parent")[1]["profile"]
        self.assertEqual(ask("/api/parent/profile", {"profile": profile | {"languages": ["xx"]}})[0], 400)
        self.assertEqual(ask("/api/parent/profile", {"profile": profile | {"language": "fr", "languages": ["en", "fr"]}})[0], 200)
        self.cookies = child
        self.assertEqual((ask("/api/me")[1]["languages"], ask("/api/news")[1]["languages"]), (["fr", "en"], ["fr", "en"])); self.assertEqual(ask("/api/news")[1]["gender"], "")
        self.assertEqual(ask("/api/news")[1]["plan"]["status"], "approved"); self.assertEqual(ask("/api/news")[1]["name"], profile["name"])
        self.assertEqual(ask("/api/news")[1]["gifts"], [])
        self.assertIsNone(ask("/api/news")[1]["running"]); begin = {"plan": plan["id"], "step": 0, "more": False, "now": f"{plan['day']}T16:00"}
        status, reply = ask("/api/run", begin); self.assertEqual((status, reply["running"]["left"]), (200, plan["steps"][0]["minutes"] * 60)); self.assertEqual(ask("/api/news")[1]["running"]["step"], 0)
        self.assertEqual((ask("/api/run", begin | {"more": True})[1]["running"]["left"], ask("/api/run", begin | {"more": 1})[0], ask("/api/run", begin | {"step": 99})[0]), (plan["steps"][0]["minutes"] * 60 + 300, 400, 409))
        self.assertEqual(ask("/api/step", {"plan": plan["id"], "step": 0, "done": True}), (200, {"ok": True, "gifts": []}))
        self.assertEqual(ask("/api/gift", {"plan": plan["id"]})[0], 409)  # not finished yet
        self.cookies = parent
        self.assertTrue(ask("/api/parent")[1]["plan"]["steps"][0]["done"])
        self.assertEqual((len(ask("/api/parent")[1]["progress"]), sum(row["done"] for row in ask("/api/parent")[1]["progress"])), (7, 1))
        self.cookies = child
        for i in range(1, len(plan["steps"])):
            ask("/api/step", {"plan": plan["id"], "step": i, "done": True})
        self.assertEqual((ask("/api/news")[1]["over"], len(ask("/api/news")[1]["gifts"])), (False, 1)); self.assertEqual(ask("/api/gift", {"plan": plan["id"]})[0], 200)
        self.assertEqual((ask("/api/news")[1]["over"], ask("/api/news")[1]["plan"], len(ask("/api/news")[1]["gifts"])), (True, None, 1))  # gone for the child
        self.cookies = parent
        page = ask("/api/parent")[1]; self.assertEqual((page["plan"]["id"], [row["id"] for row in page["completed"]]), (plan["id"], [plan["id"]]))  # not for the parent
        self.assertEqual(ask("/api/parent/plan/delete", {"plan": plan["id"]})[0], 200)
        page = ask("/api/parent")[1]; self.assertEqual((page["plan"], page["completed"]), (None, []))
        self.assertEqual(ask("/api/parent/reset", {})[0], 200)
        page = ask("/api/parent")[1]
        self.assertEqual((page["plan"], page["moods"], page["account"], page["has_pin"]), (None, [], "demo", True))
        self.assertEqual(ask("/api/parent/pin", {"pin": "12"})[0], 400)
        self.assertEqual(ask("/api/parent/pin", {"pin": "9999"})[0], 200)
        ask("/api/logout", {})
        self.assertEqual(ask("/api/parent")[0], 401)
        self.cookies = child
        self.assertEqual(ask("/api/news")[0], 401)  # the PIN changed

    def test_a_gift_for_a_finished_plan(self):
        store = self.store; store.reset(self.demo)
        steps = [{"start": "16:00", "minutes": 15, "kind": "snack", "title": "Snack"}, {"start": "17:00", "minutes": 20, "kind": "play", "title": "Play"}]
        def finish(day, done=True):
            store.add_plan(self.demo, day, "Calm", "", [dict(step) for step in steps]); plan = store.plan(self.demo, day)
            self.assertEqual(len(store.gifts(self.demo, plan | {"steps": [step | {"done": True} for step in steps]})), had)  # the parent did not say yes
            store.decide(self.demo, plan["id"], True)
            for step in (0, 1):
                self.assertEqual(len(store.gifts(self.demo, store.plan(self.demo, day))), had)
                store.tick(self.demo, plan["id"], step, done)
            return plan["id"]
        had = 0; first = finish("2027-01-04"); look = lambda day="2027-01-04": store.gifts(self.demo, store.plan(self.demo, day))
        self.assertEqual(look(), [{"plan": first, "kind": 0}]); self.assertEqual(len(look()), 1)  # one for each plan
        store.tick(self.demo, first, 1, False); self.assertEqual(len(look()), 1); store.tick(self.demo, first, 1, True); self.assertEqual(len(look()), 1)
        self.assertEqual(store.completed(self.demo, "2027-01-04"), []); self.assertRaises(Wrong, store.complete, self.other, first)
        store.complete(self.demo, first); store.complete(self.demo, first)  # the box is open, so the plan is over
        self.assertEqual([(row["id"], row["title"], len(row["steps"])) for row in store.completed(self.demo, "2027-01-04", 1)], [(first, "Calm", 2)]); self.assertTrue(store.plan(self.demo)["opened"])
        for change in (lambda: store.tick(self.demo, first, 1, False), lambda: store.edit_plan(self.demo, first, "Mine", steps)):
            self.assertRaises(Wrong, change)
        had = 1; second = finish("2027-01-04"); self.assertEqual(look()[1], {"plan": second, "kind": 1})  # another plan on the same day brings another gift
        self.assertEqual([(row["done"], row["total"]) for row in store.progress(self.demo, "2027-01-04", 1)], [(4, 4)])  # and the complete one still counts
        store.add_plan(self.demo, "2027-01-04", "Third", "", steps); self.assertRaises(Wrong, store.complete, self.demo, store.plan(self.demo)["id"])
        had = 2; third = finish("2027-01-05"); self.assertEqual(look("2027-01-05")[2], {"plan": third, "kind": 2})
        self.assertEqual(store.gifts(self.demo, None), look("2027-01-05")); self.assertEqual(store.gifts(self.demo + 999, None), [])
        store.reset(self.demo); self.assertEqual(store.gifts(self.demo, None), [])

    def test_a_step_has_its_minutes(self):
        """The child begins a step, and Elvo knows how much time is left. The step can be finished before that, or get more time."""
        steps = [{"start": "16:15", "minutes": 15, "kind": "snack", "title": "Snack"}, {"start": "16:35", "minutes": 20, "kind": "homework", "title": "Maths exercises"}]
        brain = FakeBrain(reply="What is the first sum?"); store, self.now = self.store, MONDAY.timestamp(); agent = Agent(brain, store); lines = lambda group: LINES[group]["en"][0]
        def say(text, last="", **more):
            brain.asked.clear(); brain.doing = None
            return agent.talk(self.demo, [*([{"role": "user", "text": "Hello"}, {"role": "assistant", "text": last}] if last else []), {"role": "user", "text": text}], "", "en", MONDAY, **more)
        running = lambda: store.running(store.plan(self.demo)); day = "2027-01-04"
        plan = store.add_plan(self.demo, day, "Calm", "Why", steps)
        self.assertNotIn("running", say("Let's start the first step")); self.assertRaises(Wrong, store.run, self.demo, plan, 0, day)  # the parent has not said yes
        store.decide(self.demo, plan, True); self.assertIsNone(running())
        for wrong in ((self.other, plan, 0, day), (self.demo, plan, 2, day), (self.demo, plan, -1, day), (self.demo, plan, 0, "2027-01-03"), (self.demo, plan, 0, day, True)):
            self.assertRaises(Wrong, store.run, *wrong)
        self.assertNotIn("running", say("Let's start the first step", lesson=True)); self.assertNotIn("running", say("Let's go!", "Shall we play a game?"))
        reply = say("Let's go!", "Your next step is: Snack.")
        self.assertEqual((reply["text"], reply["running"], brain.asked), (lines("go_snack"), {"plan": plan, "step": 0, "left": 900, "total": 900}, []))
        self.now += 300; store.run(self.demo, plan, 0, day); self.assertEqual(running()["left"], 600)  # begun twice, it goes on
        self.assertEqual(say("How much time is left?")["text"], "You have 10 minutes left for Snack. You are doing so well!")
        self.assertEqual(say("Why are apples red?")["text"], "What is the first sum?"); self.assertIn('the step "Snack" of its plan now, and has about 10 of 15 minutes left', brain.doing)
        self.assertEqual([agent.hello(self.demo, "", "en", MONDAY, told=True)["parts"][i]["text"] for i in (1, 2)], [lines("open_step"), "Your next step is: Snack."])
        self.now += 700; self.assertEqual(running()["left"], 0); self.assertEqual(agent.hello(self.demo, "", "en", MONDAY, told=True)["parts"][1]["text"], lines("step_over")); say("Why are apples red?"); self.assertIn("its time is over", brain.doing)
        reply = say("No", lines("step_over")); self.assertEqual((reply["text"], reply["running"]["left"]), (lines("step_more"), 300))
        self.now += 2; self.assertEqual(say("No", lines("step_over"))["running"]["left"], 300); self.assertEqual(running()["left"], 298)  # the page asked again, which is not five more minutes
        self.now += 60; self.assertEqual(say("I need more time")["running"]["left"], 538)
        self.now += 60; self.assertEqual(say("Yes", "Do you like apples?")["text"], "What is the first sum?")
        reply = say("Yes!", lines("step_over")); self.assertEqual((reply["text"], reply["step"]["step"]), ("Well done! Snack is finished. Next comes Maths exercises, at 16:35.", 0)); self.assertIsNone(running())
        self.assertRaises(Wrong, store.run, self.demo, plan, 0, day)  # done already
        reply = say("Yes, let's go", reply["text"]); self.assertEqual((reply["text"], reply["running"]["step"]), (lines("go_homework"), 1))
        self.now += 5; self.assertEqual(say("I did it!")["step"], {"plan": plan, "step": 1, "done": True}); self.assertIsNone(running())  # long before the time is over
        self.assertTrue(all("ends" not in step for step in store.plan(self.demo)["steps"])); self.assertEqual(say("Why are apples red?")["text"], "What is the first sum?"); self.assertEqual(brain.doing, "")

    def test_it_is_the_running_step_that_is_done(self):
        """The child may begin another step than the first one. Then "I did it" is about that one."""
        steps = [{"start": "16:15", "minutes": 15, "kind": "snack", "title": "Snack"}, {"start": "16:35", "minutes": 20, "kind": "sport", "title": "Football"}]
        agent = Agent(FakeBrain(), self.store); plan = self.store.add_plan(self.demo, "2027-01-04", "Calm", "Why", steps); self.store.decide(self.demo, plan, True)
        say = lambda text: agent.talk(self.demo, [{"role": "user", "text": text}], "", "en", MONDAY)
        self.assertEqual(say("Let's start with football")["running"]["step"], 1); self.assertEqual(say("I did it!")["step"]["step"], 1)
        for words, language in (("on commence la prochaine étape", "fr"), ("لنبدأ الخطوة التالية", "ar")):
            self.assertEqual(say(words)["text"], LINES["go_snack"][language][0]); self.store.tick(self.demo, plan, 0, False)

    def test_one_plan_at_a_time(self):
        """Until the plan that the parent approved is complete, no other one is made, also when the child asks for it."""
        store = self.store; steps = [{"start": "16:15", "minutes": 15, "kind": "snack", "title": "Snack"}]; wants = {**CALM, "plan": True}
        plan = store.add_plan(self.demo, "2027-01-04", "Calm", "Why", steps); store.decide(self.demo, plan, True)
        first = LINES["plan_first"]["en"][0]; early = []
        for says, right in (("Sure, I will make a new plan for you!", first), ("We finish this one first. Snack is next!", "We finish this one first. Snack is next!")):
            brain = FakeBrain(wants, [PLAN], reply=says); reply = self.talk(brain, "Make a new plan for me")
            self.assertEqual((reply["text"], reply.get("planning"), [job for job, _ in brain.asked], store.plan(self.demo)["id"]), (right, None, ["notice"], plan))
        self.assertIn("there is one plan at a time", brain.about[0]); self.assertNotIn("say you will think of a plan", brain.about[0])
        # The parent approves a plan while Elvo makes another: that one is thrown away
        self.assertIsNone(store.add_plan(self.demo, "2027-01-04", "Second", "Why", steps, "2027-01-04")); self.assertEqual(store.plan(self.demo)["id"], plan)
        store.tick(self.demo, plan, 0, True); self.assertIsNone(store.add_plan(self.demo, "2027-01-04", "Second", "Why", steps, "2027-01-04"))  # its gift waits
        store.complete(self.demo, plan); brain = FakeBrain(wants, [PLAN]); self.assertTrue(self.talk(brain, "Make a new plan for me")["planning"]); self.assertNotEqual(store.plan(self.demo)["id"], plan)
        store.decide(self.demo, store.plan(self.demo)["id"], True); self.assertTrue(store.add_plan(self.demo, "2027-01-05", "Next day", "Why", steps, "2027-01-05"))  # the day of the old one is over

    def turn(self, agent, notice, text="Hm", before=(), plans=(), says="Okay!", at=MONDAY):
        """One message in a call that goes on. Waits until the agent has finished its work."""
        agent.brain = FakeBrain({**CALM, **notice}, plans, reply=says); self.now += 61
        reply = agent.talk(self.demo, [*({"role": role, "text": words} for role, words in before), {"role": "user", "text": text}], "", "en", at)
        while agent.busy(self.demo):
            time.sleep(0.01)
        return reply

    def test_a_hard_concept_is_checked(self):
        """Elvo writes down what is hard, explains it in another way each time, and only a right answer to a question counts as understood."""
        store = self.store; agent = Agent(FakeBrain(), store); show = LINES["show_me"]["en"][0]; names = lambda: [(row["name"], row["state"], row["times"], row["way"]) for row in store.concepts(self.demo)]
        hard, says, right = ({"concept": "Fractions", "grasp": grasp} for grasp in ("hard", "says", "understood"))
        self.assertEqual(self.turn(agent, {"concept": "Fractions", "grasp": "none"}, "What is a fraction?")["text"], "Okay!"); self.assertEqual(names(), [])  # a first question is not a problem
        self.assertEqual(self.turn(agent, right, "A half", [("assistant", "What is this?")])["text"], "Okay!"); self.assertEqual(names(), [])  # and it never was hard
        self.assertEqual(self.turn(agent, hard, "I don't get fractions")["text"], f"Okay! {show}"); self.assertEqual(names(), [("Fractions", "hard", 1, "")])  # the small question always comes
        asked = [("assistant", "How many halves make a pizza?")]
        self.assertEqual(self.turn(agent, hard, "Seven", asked, says="Look at a pizza. How many parts?")["text"], "Look at a pizza. How many parts?")  # it has one already
        self.assertIn("Fractions", agent.brain.doing); self.assertIn("slices of a pizza", agent.brain.doing); self.assertEqual(json.loads(agent.brain.asked[0][1][-1]["content"])["concepts"], ["Fractions"])
        self.turn(agent, hard, "Five", asked); self.assertIn("tiny story", agent.brain.doing); self.assertEqual(names()[0][2], 3)  # another way
        self.assertEqual(self.turn(agent, says, "Ok I get it", asked)["text"], f"Okay! {show}"); self.assertEqual(names()[0][1], "hard")
        self.turn(agent, right, "Two halves", [("assistant", "Well done.")]); self.assertEqual(names()[0][1], "hard")  # Elvo had not asked anything
        self.assertEqual(self.turn(agent, right, "Two!", asked)["text"], "Okay!"); self.assertEqual(names()[0][:3], ("Fractions", "understood", 3)); self.assertIn(names()[0][3], ("story", "steps"))
        self.turn(agent, {}, "Tell me about lions"); self.assertEqual(agent.brain.doing, ""); self.assertNotIn("this was hard", agent.brain.about[0])
        # Another thing, and the child goes on with something else
        self.turn(agent, hard | {"concept": "Spelling"}, "Spelling is too hard"); self.turn(agent, {}, "I saw a lion"); self.assertIn("Spelling", agent.brain.doing); self.assertIn('["Spelling"]', agent.brain.about[0])
        self.turn(agent, {}, "It was big"); self.turn(agent, {}, "And yellow"); self.assertEqual(agent.brain.doing, "")
        # Nothing of a private message, and no question for a child who is sad or tired
        for more in ({"private": True}, {"distress": True}, {"home": True}):
            self.turn(agent, hard | {"concept": "Music"} | more, "Hm")
        self.assertEqual({row["name"] for row in store.concepts(self.demo)}, {"Fractions", "Spelling"}); self.assertEqual(store.concepts(self.other), [])
        self.assertEqual(self.turn(agent, hard | {"mood": "tired"}, "Too hard, I am tired")["text"], "Okay!")
        store.clear_history(self.demo, MONDAY.strftime("%Y-%m-%d"), MONDAY); self.assertEqual(store.concepts(self.demo), [])

    def test_the_same_question_twice_is_hard(self):
        agent, ask = Agent(FakeBrain(), self.store), "What is a fraction please?"
        self.turn(agent, {"concept": "Fractions"}, ask); self.turn(agent, {"concept": "Fractions"}, ask, [("user", ask), ("assistant", "A part.")]); self.assertEqual(self.store.concepts(self.demo)[0]["state"], "hard")
        self.now -= 60; self.turn(agent, {"concept": "Fractions"}, ask, [("user", ask), ("assistant", "A part.")]); self.assertEqual(self.store.concepts(self.demo)[0]["times"], 1)  # asked again by the page

    def going(self):
        """A plan of today that the parent approved: the snack is done, and the child does the maths now."""
        self.now = MONDAY.timestamp(); self.store.save_profile(self.demo, sample(MONDAY) | {"exams": [], "homework": [], "sports": [{"title": "Football", "days": [0], "start": "17:30", "end": "18:30"}]})
        steps = [{"start": "16:00", "minutes": 10, "kind": "snack", "title": "Snack"}, {"start": "16:10", "minutes": 20, "kind": "homework", "title": "Maths"}, {"start": "16:40", "minutes": 20, "kind": "play", "title": "Lego"},
                 {"start": "17:30", "minutes": 60, "kind": "sport", "title": "Football", "fixed": True}]
        plan = self.store.add_plan(self.demo, "2027-01-04", "Calm", "Why", steps); self.store.decide(self.demo, plan, True); self.store.tick(self.demo, plan, 0, True); self.store.run(self.demo, plan, 1, "2027-01-04")
        return plan

    def test_a_plan_is_changed(self):
        """Something new makes the plan of now unfit: the parent is asked, the plan goes on until the yes, and what is done stays done."""
        store, plan = self.store, self.going(); agent = Agent(FakeBrain(), store); exam = {"told": [{"kind": "exam", "title": "Science", "when": "tomorrow"}], "problem": "Science exam tomorrow"}
        new = {"title": "Ready for science", "reason": "Science first.", "steps": [{"start": "16:40", "minutes": 20, "kind": "revision", "title": "Read science"}, {"start": "18:45", "minutes": 20, "kind": "play", "title": "Lego"}]}
        reply = self.turn(agent, exam, "I have a science exam tomorrow", plans=[new], says="I will make a new plan!")
        self.assertEqual((reply["text"], reply.get("planning")), (LINES["plan_changing"]["en"][0], None))
        facts = json.loads(agent.brain.asked[-1][1][-1]["content"]); self.assertEqual(([step["title"] for step in facts["plan_now"]], facts["finished_today"], facts["problem"]), (["Lego"], ["Snack", "Maths"], "Science exam tomorrow")); self.assertGreaterEqual(facts["from"], "16:30")  # after the step of now
        change = store.change(self.demo, "2027-01-04"); self.assertEqual((change["why"], change["keeps"], change["drops"], [step["title"] for step in change["steps"]]), ("Science exam tomorrow", ["Snack", "Maths"], [], ["Read science", "Football", "Lego"]))
        self.assertEqual((store.plan(self.demo)["id"], len(store.plans(self.demo, "2027-01-04"))), (plan, 1))  # nothing is changed yet
        self.turn(agent, {}, "What now?"); self.assertIn("You asked the parents if this plan may change", agent.brain.about[0])
        store.tick(self.demo, plan, 1, True); store.tick(self.demo, plan, 2, True)  # the child goes on while the parent thinks
        self.assertRaises(Wrong, store.decide, self.other, change["id"], True); store.decide(self.demo, change["id"], True); now = store.plan(self.demo)
        self.assertEqual((now["id"], now["status"], now["title"]), (change["id"], "approved", "Ready for science")); self.assertEqual([(step["title"], bool(step.get("done"))) for step in now["steps"]], [("Snack", True), ("Maths", True), ("Lego", True), ("Read science", False), ("Football", False)])
        self.assertRaises(Wrong, store.tick, self.demo, plan, 3, True); self.assertEqual((store.told(self.demo), store.profile(self.demo, MONDAY)[0]["exams"]), ([], [{"title": "Science", "date": "2027-01-05"}]))  # an old page cannot finish the wrong step
        self.assertEqual((store.progress(self.demo, "2027-01-04")[-1]["done"], store.progress(self.demo, "2027-01-04")[-1]["total"]), (3, 5)); self.assertEqual([row["status"] for row in store.plans(self.demo, "2027-01-04")], ["approved", "changed"])
        # Football is cancelled. The parent says no, and the plan stays
        off = {"change": "Football is cancelled", "off": ["Football", "Something else"]}; self.turn(agent, off, "No football today", plans=[VoiceError("busy")])
        change = store.change(self.demo); self.assertEqual((change["drops"], [step["title"] for step in change["steps"]]), (["Football"], ["Read science"])); store.decide(self.demo, change["id"], False)
        self.assertEqual((store.plan(self.demo)["id"], store.change(self.demo)), (now["id"], None)); self.turn(agent, {"change": "Too tired for it"}, "I can't any more"); self.assertIsNone(store.change(self.demo))  # a rest after the no
        store.delete_plan(self.demo, change["id"]); self.assertEqual(store.plan(self.demo)["id"], now["id"])  # the old change, not the plan
        self.turn(agent, {"change": "No football today", "off": ["Football"]}, "No football today", plans=[VoiceError("busy")]); self.assertEqual(store.change(self.demo)["why"], "Not today: Football")  # not the words of the child
        store.delete_plan(self.demo, now["id"]); self.assertEqual((store.plan(self.demo)["status"], store.change(self.demo)), ("proposed", None))  # without its plan it is a plan of its own

    def test_when_a_plan_is_not_changed(self):
        store, plan = self.store, self.going(); agent = Agent(FakeBrain(), store); poem = {"told": [{"kind": "homework", "title": "Poem", "when": "Friday"}], "problem": "Poem for Friday"}
        for notice in ({"plan": True}, poem, {"change": "Visitors", "private": True}, {"change": "Visitors", "home": True}, poem | {"change": "Poem for Friday"}):  # only another plan, something with more time, and what stays private
            self.turn(agent, notice, "Hm"); self.assertEqual([job for job, _ in agent.brain.asked], ["notice"]); self.assertIsNone(store.change(self.demo), notice)
        self.turn(agent, {"change": "Visitors come"}, "Hm", at=MONDAY.replace(hour=20, minute=10)); self.assertIsNone(store.change(self.demo))  # the day is over
        for i in range(1, 4):
            store.tick(self.demo, plan, i, True)
        self.turn(agent, {"change": "Visitors come"}, "Hm"); self.assertIsNone(store.change(self.demo)); self.assertEqual(store.plan(self.demo)["id"], plan)  # its gift waits

    def test_a_tired_child_gets_a_shorter_plan(self):
        """Without the AI, and with a concept that stays hard. Two reasons before the answer of the parent are one change."""
        store, plan = self.store, self.going(); agent = Agent(FakeBrain(), store); store.tick(self.demo, plan, 1, False); self.now += 1
        self.turn(agent, {"mood": "tired", "change": "Too tired for the maths now"}, "I can't", plans=[VoiceError("busy")]); first = store.change(self.demo)
        self.assertEqual([(step["title"], step["minutes"]) for step in first["steps"]], [("Snack and a little rest", 15), ("Maths", 10), ("Lego", 20), ("Football", 60)] if first["steps"][2]["title"] == "Lego" else [("Snack and a little rest", 15), ("Maths", 10), ("Football", 60), ("Lego", 20)])
        self.turn(agent, {"told": [{"kind": "exam", "title": "Science", "when": "tomorrow"}]}, "And an exam", plans=[VoiceError("busy")]); second = store.change(self.demo)
        self.assertEqual(second["why"], "Too tired for the maths now, Science"); self.assertIn("Science", [step["title"] for step in second["steps"]]); self.assertNotEqual(first["id"], second["id"])
        store.decide(self.demo, second["id"], True)
        for _ in range(3):
            self.turn(agent, {"concept": "Fractions", "grasp": "hard"}, "I don't get it", plans=[VoiceError("busy")])
        third = store.change(self.demo); self.assertEqual(third["why"], "Fractions is still hard"); self.assertIn("Fractions", [step["title"] for step in third["steps"]])
        # Every step is done before the parent answers: the plan is complete, and the change comes after it
        plan = store.plan(self.demo)
        for i in range(len(plan["steps"])):
            store.tick(self.demo, plan["id"], i, True)
        store.decide(self.demo, third["id"], True); self.assertEqual([one["id"] for one in store.completed(self.demo, "2027-01-04")], [plan["id"]]); self.assertEqual(store.plan(self.demo)["id"], third["id"]); self.assertFalse(any(step.get("done") for step in store.plan(self.demo)["steps"]))

    def test_after_a_complete_plan(self):
        """Elvo does not plan the same things again, and makes another plan only when the child asks."""
        store = self.store; snack = {"start": "16:15", "minutes": 15, "kind": "snack", "title": "Snack"}
        steps = [snack, {"start": "16:35", "minutes": 20, "kind": "homework", "title": "Maths exercises"}, {"start": "17:30", "minutes": 60, "kind": "sport", "title": "Football", "fixed": True}]
        plan = store.add_plan(self.demo, "2027-01-04", "Calm", "Why", steps); store.decide(self.demo, plan, True)
        for i in range(3):
            store.tick(self.demo, plan, i, True)
        store.complete(self.demo, plan)
        brain = FakeBrain({**CALM, "plan": True}, [{**PLAN, "steps": [{"start": "18:40", "minutes": 20, "kind": "play", "title": "Draw"}]}])
        self.talk(brain)
        asked = [json.loads(messages[-1]["content"]) for job, messages in brain.asked]
        self.assertIn("finished", [data.get("plan") for data in asked]); self.assertIn("Today's plan is over", brain.about[0]); self.assertNotIn("Encourage", brain.about[0])
        facts = next(data for data in asked if "fixed" in data)
        self.assertEqual((facts["finished_today"], facts["fixed"], [row["title"] for row in facts["homework"] if "Maths" in row["title"]]), (["Snack", "Maths exercises", "Football"], [], []))
        self.assertEqual([step["title"] for step in store.plan(self.demo)["steps"]], ["Draw"])

    def test_the_child_tells_something_new(self):
        """An exam, homework, activity or like that is not in the details: the parent decides, and until then Elvo knows it only for the plan."""
        store = self.store; store.save_profile(self.demo, sample(MONDAY) | {"exams": [], "homework": []})
        self.now = MONDAY.timestamp()
        def tells(*told, text="Tomorrow I have a science exam", plan=PLAN, **more):
            brain = FakeBrain({**CALM, "problem": "Science exam tomorrow", "told": list(told)} | more, [plan]); reply = self.talk(brain, text)
            return reply, next((json.loads(messages[-1]["content"]) for job, messages in brain.asked if job == "plan"), None)
        exam = {"kind": "exam", "title": "Science", "when": "tomorrow"}
        reply, facts = tells(exam)
        self.assertTrue(reply["planning"]); self.assertEqual(facts["likes"], ""); self.assertEqual((facts["problem"], facts["exams"]), ("Science exam tomorrow", [{"title": "Science", "in_days": 1}]))  # the plan is about it
        self.assertEqual([(row["kind"], row["title"], row["more"], row["icon"]) for row in store.told(self.demo)], [("exam", "Science", {"date": "2027-01-05"}, "science")])
        self.assertEqual(store.profile(self.demo, MONDAY)[0]["exams"], [])  # not before the yes
        self.assertEqual(tells(exam)[1], None); self.assertEqual(len(store.told(self.demo)), 1)  # told twice, asked once
        store.decide(self.demo, store.plan(self.demo)["id"], True)  # a yes for the plan counts for what it was made with
        self.assertEqual((store.told(self.demo), store.profile(self.demo, MONDAY)[0]["exams"]), ([], [{"title": "Science", "date": "2027-01-05"}]))
        self.assertEqual(tells(exam)[1], None); self.assertEqual(store.told(self.demo), [])  # known now
        reply, facts = tells({"kind": "homework", "title": "Poem", "when": "Friday"}); self.assertIsNone(facts)  # in the middle of a plan no other one is made
        likes = store.profile(self.demo, MONDAY)[0]["likes"]
        tells({"kind": "like", "title": "Dinosaurs"}, {"kind": "like", "title": "Space"}, {"kind": "activity", "title": "Piano", "days": ["Wednesday"], "start": "16:30"})
        poem, dinos, piano = store.told(self.demo); self.assertEqual((poem["more"], dinos["title"], piano["more"]), ({"due": "2027-01-08"}, "Dinosaurs", {"days": [2], "start": "16:30", "end": "17:30"}))
        self.assertRaises(Wrong, store.answer_told, self.other, dinos["id"], True)
        store.answer_told(self.demo, dinos["id"], True); store.answer_told(self.demo, piano["id"], False); profile = store.profile(self.demo, MONDAY)[0]
        self.assertEqual((profile["likes"], len(profile["sports"])), (likes + ", Dinosaurs", 1)); self.assertRaises(Wrong, store.answer_told, self.demo, dinos["id"], True)
        tells({"kind": "activity", "title": "Piano", "days": ["Friday"], "start": "16:30"}); self.assertEqual([row["title"] for row in store.told(self.demo)], ["Poem"])  # declined, so not asked again
        self.now += 6 * 86400; self.assertEqual(store.told(self.demo), [])  # its day is over
        store.reset(self.demo); self.now = MONDAY.timestamp()
        store.save_profile(self.demo, sample(MONDAY) | {"exams": [], "homework": [{"title": "Sums", "due": "2027-01-05"}, {"title": "Read a story", "due": "2027-01-07"}]})
        cricket = {"kind": "activity", "title": "Cricket", "days": ["today"], "start": "20:00", "end": "21:00"}
        reply, facts = tells(cricket, problem="Cricket training today at 20:00"); self.assertTrue(reply["planning"])  # an activity of today has its own plan, with its time
        self.assertIn({"title": "Cricket", "start": "20:00", "end": "21:00"}, facts["fixed"]); self.assertEqual([row["title"] for row in facts["homework"]], ["Sums"])  # the story has time
        store.reset(self.demo)
        for more in ({"private": True}, {"distress": True}, {"home": True}):
            tells(exam, **more); self.assertEqual(store.told(self.demo), [], more)

    def test_a_promised_plan_is_made(self):
        store = self.store; store.save_profile(self.demo, sample(MONDAY) | {"exams": [], "homework": []}); self.now = MONDAY.timestamp()
        exam, asks = {"kind": "exam", "title": "Science", "when": "tomorrow"}, "Tomorrow I have a science exam"
        def made(agent, text=asks, says="What is it about?", told=(exam,)):
            agent.brain = FakeBrain({**CALM, "problem": "Science exam tomorrow" if told else "", "told": list(told)}, [PLAN]); agent.brain.reply = lambda *_, **__: {"text": says, "mood": "happy"}
            reply = agent.talk(self.demo, [{"role": "user", "text": text}], "", "en", MONDAY)
            while agent.busy(self.demo):
                time.sleep(0.01)
            return bool(reply.get("planning")), any(job == "plan" for job, _ in agent.brain.asked)
        def clear():
            with contextlib.suppress(Wrong):
                store.decide(self.demo, store.plan(self.demo)["id"], False)
            store.delete_plan(self.demo, store.plan(self.demo)["id"])
        agent = Agent(FakeBrain(), store)
        self.assertEqual(made(agent), (True, True)); store.answer_told(self.demo, store.told(self.demo)[0]["id"], False)  # declined as a detail
        self.assertEqual(made(agent), (False, False))  # its plan is waiting
        store.decide(self.demo, store.plan(self.demo)["id"], False); self.assertEqual(made(agent), (False, False))  # the parent said no: not the same again
        clear(); self.assertEqual(made(agent), (True, True))  # no plan is left, so there is a new one
        clear()
        for says, right in (("Okay, I’ll think of a plan and ask your parents.", True), ("I will make a workflow for you!", True), ("Je vais préparer un plan pour toi.", True), ("سأفكر في خطة لك وأسأل والديك.", True), ("Do you like your plan?", False), ("I will tell you a joke!", False)):
            with self.subTest(says):
                self.assertEqual(made(agent, "It is about the galaxy", says, ()), (right, right))
                if right:
                    clear()

    def test_what_the_child_told_is_checked(self):
        for row, right in (({"kind": "exam", "title": "Science"}, []), ({"kind": "exam", "title": "Science", "when": "soon"}, []), ({"kind": "exam", "title": "", "when": "today"}, []), ({"kind": "pet", "title": "Cat"}, []), ("exam", []), ({"kind": "like", "title": "x" * 41}, []),
                           ({"kind": "exam", "title": "Science.", "when": "monday"}, [("exam", "Science", {"date": "2027-01-11"})]), ({"kind": "homework", "title": "Poem", "when": "2027-01-06"}, [("homework", "Poem", {"due": "2027-01-06"})]),
                           ({"kind": "homework", "title": "Poem", "when": "2026-01-06"}, []), ({"kind": "activity", "title": "Judo", "days": ["Friday"], "start": "5"}, []), ({"kind": "activity", "title": "Judo", "days": [], "start": "17:00"}, []),
                           ({"kind": "activity", "title": "Judo", "days": ["today", "Friday"], "start": "17:00", "end": "16:00"}, [("activity", "Judo", {"days": [0, 4], "start": "17:00", "end": "18:00"})])):
            with self.subTest(row=row):
                self.assertEqual(facts_told([row], MONDAY), right)
        self.assertEqual(facts_told("exam", MONDAY), [])

    def test_the_picture_of_a_step(self):
        for title, icon in (("Science quick review", "science"), ("Family chat", ""), ("Maths exercises", "maths"), ("Dessine des animaux", "animals"), ("Réviser l'histoire-géo", "world"), ("Lire une histoire", "reading"), ("تمارين الرياضيات", "maths"), ("قراءة قصة", "reading"),
                            ("Snack time", ""), ("Quiet rest", ""), ("Football", "football"), ("Practice cricket moves", "cricket"), ("Pack your cricket bag", "bag"), ("Put on your shoes", "clothes"), ("Warm up your arms", "move"), ("Wash your hands", "wash"), ("Tennis", "ball"), ("Swimming", "swim"), ("Talk about stars", "space"), ("Start slowly", ""), ("Pack your bag", "bag")):
            with self.subTest(title=title):
                self.assertEqual(with_icons([{"title": title}])[0]["icon"], icon)
        self.assertEqual([with_icons([{"title": title, "icon": "bag"}])[0]["icon"] for title in ("Science", "Get your things")], ["science", "bag"])  # the words first, then the choice of the AI
        self.assertEqual([step["icon"] for step in with_icons([{"title": "Practice cricket moves", "icon": "ball"}, {"title": "Throw and catch", "icon": "ball"}])], ["cricket", "ball"])  # no basketball for cricket
        steps = check_plan({**PLAN, "steps": [PLAN["steps"][0] | {"icon": "water"}, PLAN["steps"][1] | {"icon": "<b>"}]}, sample(MONDAY), MONDAY.replace(hour=0, minute=0), 970, 1200)[2]
        self.assertEqual([step.get("icon") for step in steps[:2]], ["water", None])

    def test_old_gifts_move_to_their_plan(self):
        path = self.path.with_name("old.db"); Store(path, []).db.close(); db = sqlite3.connect(path)
        db.executescript("drop table gifts; create table gifts (family integer not null, day text not null, kind integer not null, primary key (family, day)); insert into gifts values (1, '2027-01-04', 0);"
                         "alter table plans drop column opened; insert into plans (id, family, at, day, status, title, reason, steps) values (7, 1, 9e9, '2027-01-04', 'approved', 'A', 'B', '[]');"); db.close()
        for _ in range(2):
            store = Store(path, []); self.assertEqual(store.gifts(1, None), [{"plan": 7, "kind": 0}]); store.db.close()

    def test_the_hello_on_the_page(self):
        ask = self.serve(FakeBrain())
        body = {"mood": "", "lang": "en", "told": False, "calling": False, "now": datetime.now().strftime("%Y-%m-%dT16:10")}
        self.assertEqual(ask("/api/hello", body)[0], 401)
        ask("/api/child/login", {"name": "demo", "pin": "1234"})
        status, found = ask("/api/hello", body)
        self.assertEqual((status, found["parts"][0], found["ask"]), (200, {"text": "Hi Adam!", "fixed": False}, True))
        self.assertFalse(ask("/api/hello", {**body, "mood": "calm"})[1]["ask"])
        self.assertEqual((ask("/api/hello", {**body, "mood": 5})[0], ask("/api/hello", {})[0]), (400, 400))
        self.assertEqual(ask("/api/hello", {**body, "mood": "robot"})[1]["parts"][0]["text"], "Hi Adam!")

    def test_online(self):
        public = Public("elvo.example", "", daily=100, per_minute=1, clock=lambda: self.now, families=True)  # no shared password is needed
        ask = self.serve(FakeBrain(), public)
        chat = {"messages": [{"role": "user", "text": "Hi"}]}
        for name, pin in (("demo", "1234"), ("other", "9876")):  # the minute is counted for each family
            self.assertEqual(ask("/api/child/login", {"name": name, "pin": pin}, host="elvo.example")[0], 428)  # without the hidden captcha
            answer = solve(ask("/api/check")[1])
            self.assertEqual(ask("/api/child/login", {"name": name, "pin": pin}, "elvo.example", **{"X-Check": answer})[0], 200)
            self.assertTrue(all("Secure" in line for line in self.headers))
            self.assertEqual([ask("/api/chat", chat, host="elvo.example")[0] for _ in range(2)], [200, 429])


if __name__ == "__main__":
    unittest.main()
