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
from agent import AWAY, AWAY_ALONE, CARE, DANGER, HONEST, NAME, TOPICS, Agent, about, check_plan, fixed_steps, simple_plan, time_left
from brain import HELP, UNSURE
from server import Handler, Public, make_server
from store import Store, Wrong, check_profile, read_accounts, sample, scramble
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

    def reply(self, messages, heard="", about="", age="", avoid="", likes="", away=False):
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
        for text in ("أشعر أن لا أحد يريدني", "Personne ne veut de moi", "Nobody wants me"):
            self.assertTrue(DANGER.search(text), text)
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
        self.store.edit_plan(self.demo, first, "Once more", [snack | {"was": 0}, story | {"was": 2}])
        self.assertEqual((now()["status"], now()["decided"]), ("proposed", None))  # it can be approved now
        self.store.decide(self.demo, first, True)
        self.store.tick(self.demo, first, 1, True)
        self.store.edit_plan(self.demo, first, "Once more", [snack | {"was": 0}, story | {"was": 1}])
        self.assertEqual(now()["id"], first)  # nothing changed, so Elvo has nothing to tell
        self.store.edit_plan(self.demo, first, "Once more", [draw, story | {"was": 1}])
        self.assertEqual((now()["status"], [s.get("done", False) for s in now()["steps"]]), ("approved", [False, True]))
        self.assertNotEqual(now()["id"], first)
        with self.assertRaises(Wrong):
            self.store.tick(self.demo, first, 0, True)  # the child's page still had the old steps
        with self.assertRaises(Wrong):
            self.store.edit_plan(self.demo, first, "Old window", [snack])
        self.assertEqual(self.store.progress(self.demo, "2027-01-04")[-1], {"day": "2027-01-04", "done": 1, "total": 2})

    def test_elvo_knows_the_child(self):
        profile = sample(MONDAY) | {"name": "Lina", "age": 7, "likes": "horses", "bed": "20:15"}
        self.store.save_profile(self.demo, profile)
        brain = FakeBrain(reply="Hi CHILDNAME! Ready, Childname?", board="CHILDNAME ⭐")
        chat = [{"role": "assistant", "text": "Hello Lina! Linas are nice."}, {"role": "user", "text": "What is my name?"}]
        reply = Agent(brain, self.store).talk(self.demo, chat, "", "en", MONDAY)
        self.assertEqual((reply["text"], reply["board"]), ("Hi Lina! Ready, Lina?", "Lina ⭐"))
        self.assertEqual([m["text"] for m in brain.messages], [f"Hello {NAME}! Linas are nice.", "What is my name?"])
        self.assertNotIn("Lina", brain.about[0] + json.dumps(brain.asked).replace("Linas", ""))  # the AI services do not get the name
        for known in ('"age": 7', "horses", '"time_now": "16:10"', '"bedtime": "20:15"', '"home_from_school_at": "16:00"', "Football", "Thursday", "Maths exercises", "There is no plan yet"):
            with self.subTest(known):
                self.assertIn(known, brain.about[0])
        self.assertNotIn(NAME, about(profile | {"name": "🦁"}, None, MONDAY))
        self.assertIn("never promise to keep a secret", brain.about[0])  # the parent sees the mood and the alerts
        for language, honest in HONEST.items():
            self.assertIn(honest, about(profile | {"language": language}, None, MONDAY))

    def test_elvo_knows_the_plan(self):
        steps = [{"start": "16:15", "minutes": 15, "kind": "snack", "title": "Snack", "done": True}, {"start": "16:35", "minutes": 20, "kind": "homework", "title": "Read a story"}]
        plan = {"day": "2027-01-04", "status": "approved", "title": "A calm afternoon", "steps": steps, "opened": None}
        today, later = about(sample(MONDAY), plan, MONDAY), about(sample(MONDAY), plan | {"day": "2027-01-05"}, MONDAY)
        self.assertIn('{"start": "16:35", "minutes": 20, "title": "Read a story", "done": false}', today)
        self.assertIn('"for": "today"', today)
        self.assertIn("starts tomorrow", later)
        waiting = about(sample(MONDAY), plan | {"status": "proposed"}, MONDAY)
        self.assertNotIn("A calm afternoon", waiting)  # not allowed yet
        self.assertIn("waiting for the grown-up", waiting)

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
        self.assertEqual([hello()[0][1] for _ in range(3)], [line("open_exam"), line("open_homework"), line("open_again")])  # each once a day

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
        self.assertEqual([ask(path, body)[0] for path in ("/api/active", "/api/reminded", "/api/parent/remind")], [401] * 3)
        ask("/api/child/login", {"name": "demo", "pin": "1234"}); child = dict(self.cookies)
        self.assertEqual((ask("/api/active", body)[0], ask("/api/active", {**body, "seconds": "9"})[0], ask("/api/parent/remind", {})[0], ask("/api/news")[1]["reminder"]), (200, 400, 401, None))
        self.cookies.clear(); ask("/api/login", {"name": "demo", "password": "secret-word"}); parent = dict(self.cookies)
        self.assertEqual((ask("/api/parent/remind", {})[0], ask("/api/active", body)[0]), (200, 401))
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
        for path, data in (("/api/parent", None), ("/api/parent/decide", {"plan": plan["id"], "approve": True}), ("/api/parent/plan", {"plan": plan["id"], "title": "Mine", "steps": plan["steps"]}), ("/api/parent/profile", {"profile": {}}), ("/api/parent/pin", {"pin": "1111"}), ("/api/parent/seen", {"alert": 1}), ("/api/parent/reset", {})):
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
        self.assertEqual(ask("/api/parent/decide", {"plan": plan["id"], "approve": True})[0], 200)
        profile = ask("/api/parent")[1]["profile"]
        self.assertEqual(ask("/api/parent/profile", {"profile": profile | {"languages": ["xx"]}})[0], 400)
        self.assertEqual(ask("/api/parent/profile", {"profile": profile | {"language": "fr", "languages": ["en", "fr"]}})[0], 200)
        self.cookies = child
        self.assertEqual((ask("/api/me")[1]["languages"], ask("/api/news")[1]["languages"]), (["fr", "en"], ["fr", "en"]))
        self.assertEqual(ask("/api/news")[1]["plan"]["status"], "approved")
        self.assertEqual(ask("/api/news")[1]["gifts"], [])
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
        store.edit_plan(self.demo, first, "Calmer", [step | {"was": i} for i, step in enumerate(steps)]); first = store.plan(self.demo)["id"]  # the parent changes only the name: still the same gift
        self.assertEqual(look(), [{"plan": first, "kind": 0}])
        store.complete(self.demo, first); store.complete(self.demo, first)  # the box is open, so the plan is over
        self.assertEqual([(row["id"], row["title"], len(row["steps"])) for row in store.completed(self.demo, "2027-01-04", 1)], [(first, "Calmer", 2)]); self.assertTrue(store.plan(self.demo)["opened"])
        for change in (lambda: store.tick(self.demo, first, 1, False), lambda: store.edit_plan(self.demo, first, "Mine", steps)):
            self.assertRaises(Wrong, change)
        had = 1; second = finish("2027-01-04"); self.assertEqual(look()[1], {"plan": second, "kind": 1})  # another plan on the same day brings another gift
        self.assertEqual([(row["done"], row["total"]) for row in store.progress(self.demo, "2027-01-04", 1)], [(4, 4)])  # and the complete one still counts
        store.add_plan(self.demo, "2027-01-04", "Third", "", steps); self.assertRaises(Wrong, store.complete, self.demo, store.plan(self.demo)["id"])
        had = 2; third = finish("2027-01-05"); self.assertEqual(look("2027-01-05")[2], {"plan": third, "kind": 2})
        self.assertEqual(store.gifts(self.demo, None), look("2027-01-05")); self.assertEqual(store.gifts(self.demo + 999, None), [])
        store.reset(self.demo); self.assertEqual(store.gifts(self.demo, None), [])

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
            self.assertEqual(ask("/api/child/login", {"name": name, "pin": pin}, host="elvo.example")[0], 200)
            self.assertTrue(all("Secure" in line for line in self.headers))
            self.assertEqual([ask("/api/chat", chat, host="elvo.example")[0] for _ in range(2)], [200, 429])


if __name__ == "__main__":
    unittest.main()
