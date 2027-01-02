"""What the app remembers for each family: its sign-in, profile, moods, plans and alerts. One SQLite file, no packages.
What the child says is never saved here, only the mood, a short summary, and the topics of a talk with short notes of what the child asked. Answers of Elvo to general questions are kept, so the same question costs nothing the next time."""

import base64
import contextlib
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import threading
import time
import zlib
from contextlib import contextmanager
from datetime import datetime, timedelta
from pathlib import Path

from voice import ROOT, read_env

DAY = 86400
SIGNED_IN = {"child": 30 * DAY, "parent": DAY / 2}  # seconds until the visitor signs in again. The parent page closes sooner
KEEP = 90 * DAY  # older moods, plans and alerts are deleted
KEEP_ANSWERS, MOST_ANSWERS = 30 * DAY, 200  # answers to general questions, for each family
MOST_SOUND = 100_000_000  # bytes of saved speech for all families together. Then the one that was not used for the longest time goes
SAME_MOOD = 600  # seconds in which the same mood is not written down twice
MOST_NOTES = 60  # notes of what the child asked, for each talk. Then the oldest goes
THIS_TALK = 600  # seconds after its last sign of life in which a topic still belongs to a talk
MORE = 5  # minutes that a child gets when a step needs more time
SAME_ALERT = 600  # seconds in which more signs of distress belong to the same alert
NAME = re.compile(r"[a-z0-9_-]{2,30}")  # what an account can be called
TRIES, TRIES_TIME = {"password": 20, "pin": 10}, 900  # wrong ones for one family, and the seconds until they are forgotten
TRIES_DAY = {"password": 100, "pin": 40}  # the same for a whole day: a PIN has only 10,000 possibilities, so a patient guesser would find it. A new PIN from the parent counts from zero
KINDS = ("snack", "rest", "homework", "revision", "sport", "play", "family")
LANGUAGES = ("en", "fr", "ar")
# The picture of a step, drawn in web/buttons.js: by the words of its title, in English, French and Arabic. The first that fits counts. Without one, its kind has a picture.
ICONS = {name: re.compile(words, re.I) for name, words in {
    "bag": r"\bbag\b|backpack|\bpack\b|cartable|\bsac\b|حقيبة",
    "maths": r"\bmath|\bsums?\b|\bcount|multipl|algebra|calcul|رياضيات|حساب|ضرب",
    "science": r"\bscien|experiment|expérience|chemi|chimi|physi|biolog|علوم|تجربة|كيمياء|فيزياء",
    "space": r"\bspace\b|planet|planète|\bstars?\b|rocket|fusée|\bmoon\b|\blune\b|espace|étoile|فضاء|كوكب|كواكب|نجوم|صاروخ",
    "world": r"geogra|géogra|histor|histoire-géo|\bmaps?\b|countr|\bpays\b|جغرافيا|تاريخ|خريطة",
    "music": r"music|musique|piano|guitar|violin|violon|drum|\bsing|chant|\bsongs?\b|موسيقى|بيانو|غيتار|غناء|أغنية",
    "swim": r"\bswim|natation|\bnager|piscine|سباحة",
    "wash": r"\bwash|shower|\bbath\b|\bteeth\b|\blaver?\b|douche|\bbain\b|\bdents\b|اغسل|استحم|أسنان",
    "clothes": r"clothes|\bshoes\b|\bshirt|uniform|\bdress(ed)?\b|\bkit\b|vêtement|habille|chaussure|\btenue\b|ملابس|حذاء",
    "move": r"\bwarm|stretch|\bjump|\brun(ning)?\b|échauff|étire|\bsaut|\bcourir\b|إحماء|تمدد|تمارين الإطالة|اقفز",
    "cricket": r"cricket|\bbat(ting|s)?\b|\bbowl(ing|er)\b|\bwicket|كريكيت",
    "football": r"foot|soccer|كرة القدم",
    "ball": r"basket|volley|tennis|handball|سلة|كرة الطائرة|تنس",
    "animals": r"anima(l|ux)|\bpets?\b|\bdogs?\b|\bcats?\b|chien|\bchatons?\b|حيوان|قطة|كلب",
    "words": r"spelling|dictation|dictée|orthographe|grammar|grammaire|vocabular|\benglish\b|\bfrench\b|\barabic\b|anglais|français|arabe|language|langue|إملاء|نحو|لغة|الإنجليزية|الفرنسية|العربية",
    "reading": r"\bread|\bbooks?\b|\bstory|\bstories|\blire\b|lecture|\blivre|histoire|قراءة|اقرأ|كتاب|قصة",
    "water": r"\bwater\b|\bdrink|\bboire\b|verre d|ماء|اشرب",
    "game": r"\bgames?\b|puzzle|lego|\bblocks?\b|\bjeux?\b|لعبة|ألعاب|أحجية",
    "nature": r"\bwalk|garden|\bplants?\b|nature|\bpark\b|\bjardin|promenade|\bparc\b|نزهة|حديقة|طبيعة|نبات",
    "computer": r"comput|coding|ordinateur|informatique|robot|حاسوب|برمجة|روبوت",
}.items()}
NOTICED = re.compile(r"(told|plan):\d{1,12}|pin")
OLDEST = 130  # any age is allowed, only not a slip of the finger such as 700
CURRENT = "(base is null or status in ('approved', 'deleted'))"  # the plan of now. A change of it that waits, or that the parent did not want, is never the plan
TOLD = ("exam", "homework", "activity", "like")  # what the child may tell about itself, and the parent adds to the details
MOST_ROWS = 10  # steps in a plan that the parent changed
ACTIVE = 35  # the most seconds that a call reports at once. It does so every 30 seconds and when it ends
REMINDER = DAY  # seconds after which a reminder that the child did not see is forgotten
PIN = re.compile(r"[0-9]{4}")
EMAIL = re.compile(r"[^\s@<>\"]+@[^\s@<>\"]+\.[^\s@<>\".]+")
SHORTEST, LONGEST = {True: 12, False: 6}, 128  # letters in a password: online, and on your own computer
PHONE = re.compile(r"\+?[0-9 ()./-]{7,24}")
TIME = re.compile(r"([01]\d|2[0-3]):[0-5]\d")
TABLES = """
create table if not exists families (id integer primary key, name text unique not null, password text not null, pin text, profile text, language text, given text, parent text, login text);
create table if not exists sessions (token text primary key, family integer not null, kind text not null, until real not null);
create table if not exists moods (id integer primary key, family integer not null, at real not null, mood text not null, summary text not null);
create table if not exists plans (id integer primary key, family integer not null, at real not null, day text not null, status text not null,
  title text not null, reason text not null, steps text not null, decided real, opened real, base integer, why text not null default '');
create table if not exists alerts (id integer primary key, family integer not null, at real not null, home integer not null, times integer not null, seen real);
create table if not exists answers (family integer not null, question text not null, at real not null, answer text not null, primary key (family, question));
create table if not exists sounds (family integer not null, words text not null, used real not null, voice text, size integer not null default 0, sound blob, primary key (family, words));
create table if not exists activity (family integer not null, day text not null, at real not null, seconds integer not null, talks integer not null default 0,
  voice integer not null default 0, text integer not null default 0, primary key (family, day));
create table if not exists talks (id integer primary key, family integer not null, day text not null, at real not null, until real not null, seconds integer not null, voice integer not null, text integer not null, topics text not null, notes text not null default '[]');
create table if not exists gifts (family integer not null, plan integer not null, day text not null, kind integer not null, primary key (plan, day));
create table if not exists noticed (family integer not null, name text not null, at real not null, primary key (family, name));
create table if not exists told (id integer primary key, family integer not null, at real not null, kind text not null, title text not null, more text not null, status text not null, decided real);
create table if not exists reminders (family integer primary key, at real not null);
create table if not exists concepts (id integer primary key, family integer not null, at real not null, began real not null, name text not null, state text not null, times integer not null, way text not null default '');
create table if not exists digests (family integer not null, day text not null, at real not null, mark text not null, text text not null, primary key (family, day));
create table if not exists settings (name text primary key, value text not null);
"""


# What is encrypted when there is a DATA_KEY: everything about a person in words. Ids, days and counts stay readable, because the database looks for them.
SEALED = {"families": ("profile", "parent"), "moods": ("mood", "summary"), "plans": ("title", "reason", "steps", "why"), "concepts": ("name",), "talks": ("topics", "notes"),
          "answers": ("answer",), "told": ("title", "more"), "digests": ("text",), "sounds": ("sound",)}


class Seal:
    """Encrypts what is written in the database with AES-256-GCM, so a stolen copy of the file or of a backup says nothing. Without a key it changes nothing.
    It cannot help when somebody takes over the server itself, because the app needs the key there."""
    SIGN = "enc1:"

    def __init__(self, key=""):
        self.box = None
        if not key:
            return
        try:
            raw = bytes.fromhex(key)
        except ValueError:
            raw = b""
        if len(raw) != 32:
            raise ValueError("DATA_KEY must be 64 letters from 0-9 and a-f. Make one with: python3 -c 'import secrets; print(secrets.token_hex(32))'")
        try:
            from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        except ImportError:
            raise ValueError("DATA_KEY needs the package cryptography. Install it with: sudo apt install python3-cryptography") from None
        self.box = AESGCM(raw)

    def close(self, value):
        """The value encrypted. A text stays a text, and bytes stay bytes."""
        if not self.box or value is None:
            return value
        nonce, text = secrets.token_bytes(12), isinstance(value, str)
        secret = nonce + self.box.encrypt(nonce, value.encode() if text else value, None)
        return self.SIGN + base64.b64encode(secret).decode() if text else self.SIGN.encode() + secret

    def open(self, value):
        """What was encrypted. Anything else comes back as it is."""
        if not self.box:
            return value
        if isinstance(value, str) and value.startswith(self.SIGN):
            secret = base64.b64decode(value[len(self.SIGN):])
            return self.box.decrypt(secret[:12], secret[12:], None).decode()
        if isinstance(value, bytes) and value.startswith(self.SIGN.encode()):
            secret = value[len(self.SIGN):]
            return self.box.decrypt(secret[:12], secret[12:], None)
        return value


def mark(text):
    """A fingerprint of the words, so the words themselves are not saved."""
    return hashlib.sha256(" ".join(re.findall(r"\w+", text.lower())).encode()).hexdigest()


class Wrong(Exception):
    """Something the visitor sent that cannot be used, in words that can be shown."""

    def __init__(self, text, status=400):
        super().__init__(text)
        self.status = status


def minutes(clock):
    return int(clock[:2]) * 60 + int(clock[3:])


def local_now(text, clock=time.time):
    """The time on the visitor's own clock, such as "2027-01-04T16:10". The server may be in another country."""
    server = datetime.fromtimestamp(clock())
    try:
        now = datetime.strptime(text, "%Y-%m-%dT%H:%M")
        return now if abs(now - server) < timedelta(days=2) else server
    except (TypeError, ValueError):
        return server


def age_on(birthday, day):
    """The years of a child that was born on "2021-03-12"."""
    born = datetime.strptime(birthday, "%Y-%m-%d")
    return day.year - born.year - ((day.month, day.day) < (born.month, born.day))


def birthday_in(profile, day):
    """The days until the next birthday, 0 on the day itself, or None without a date of birth. In a year without 29 February it is on the 28th."""
    if not profile.get("birthday"):
        return None
    born, day = datetime.strptime(profile["birthday"], "%Y-%m-%d"), datetime(day.year, day.month, day.day)
    for year in (day.year, day.year + 1):
        try:
            date = born.replace(year=year)
        except ValueError:
            date = datetime(year, 2, 28)
        if date >= day:
            return (date - day).days


def sample(now, language="en"):
    """The family of a test account until the parent saves a profile. Its days are counted from today, so it never gets old."""
    day = lambda days: (now + timedelta(days=days)).strftime("%Y-%m-%d")
    words = {
        "fr": ("Exercices de maths", "Lire une histoire", "Football", "Maths", "les animaux, le dessin, l'espace"),
        "ar": ("تمارين الرياضيات", "قراءة قصة", "كرة القدم", "الرياضيات", "الحيوانات والرسم والفضاء"),
    }.get(language, ("Maths exercises", "Read a story", "Football", "Maths", "animals, drawing, space"))
    return {
        "name": "Adam", "age": 9, "birthday": "", "gender": "", "language": language, "languages": [language], "home": "16:00", "bed": "20:30", "likes": words[4], "avoid": "",
        "homework": [{"title": words[0], "due": day(1)}, {"title": words[1], "due": day(3)}],
        "sports": [{"title": words[2], "days": sorted({now.weekday(), (now.weekday() + 3) % 7}), "start": "17:30", "end": "18:30"}],
        "exams": [{"title": words[3], "date": day(3)}],
    }


def check_parent(data, today):
    """The parent's own details, or Wrong. Everything can stay empty. children: 0 is not filled in, and 6 is 6 or more."""
    first, last = (" ".join(data[name].split()) for name in ("first", "last"))
    email, phone, birthday, children = data["email"].strip(), " ".join(data["phone"].split()), data["birthday"], data["children"]
    if max(len(first), len(last)) > 40:
        raise Wrong("Use at most 40 letters for each name.")
    if email and (len(email) > 100 or not EMAIL.fullmatch(email)):
        raise Wrong("This email address is not right. It looks like name@example.com.")
    if phone and not (PHONE.fullmatch(phone) and 7 <= sum(letter.isdigit() for letter in phone) <= 15):
        raise Wrong("This phone number is not right. It looks like +33 6 12 34 56 78.")
    if birthday:
        try:
            birthday = datetime.strptime(birthday, "%Y-%m-%d").strftime("%Y-%m-%d")
        except ValueError:
            raise Wrong("Choose your date of birth on the calendar.") from None
        if birthday < "1900-01-01" or age_on(birthday, today) < 18:
            raise Wrong("The account is for a parent of 18 years or more.")
    if not 0 <= children <= 6:
        raise Wrong("Choose how many children you have.")
    return {"first": first, "last": last, "email": email, "phone": phone, "birthday": birthday, "children": children}


def check_profile(data, today=None):
    """The profile with only the parts we know, or Wrong. With a date of birth, the age comes from it."""
    def text(value, most, need=False):
        value = " ".join(value.split()) if isinstance(value, str) else ""
        if len(value) > most or need and not value:
            raise Wrong("Fill in every name, and keep the texts short.")
        return value

    def date(value):
        try:
            return datetime.strptime(value, "%Y-%m-%d").strftime("%Y-%m-%d")
        except (TypeError, ValueError):
            raise Wrong("Choose every date, such as 2027-01-20.") from None

    def clock(value):
        if not isinstance(value, str) or not TIME.fullmatch(value):
            raise Wrong("Choose every time, such as 16:00.")
        return value

    def rows(name):
        found = data.get(name)
        if not isinstance(found, list) or len(found) > 12 or not all(isinstance(row, dict) for row in found):
            raise Wrong("Use at most 12 lines in each list.")
        return found

    if not isinstance(data, dict):
        raise Wrong("The profile could not be read.")
    birthday, gender = data.get("birthday") or "", data.get("gender") or ""
    if gender not in ("", "girl", "boy"):
        raise Wrong("Choose girl, boy or not set.")
    if birthday:
        birthday = date(birthday)
    age = age_on(birthday, today or datetime.now()) if birthday else data.get("age")
    if type(age) is not int or not 0 <= age <= OLDEST:
        raise Wrong("Choose an age from 0 to 130, and a date of birth that is not in the future.")
    language = data.get("language")
    languages = data.get("languages", [language])
    if not isinstance(languages, list) or not languages or any(code not in LANGUAGES for code in languages) or language not in languages:
        raise Wrong("Choose at least one language, and the one that Elvo speaks first.")
    profile = {
        "name": text(data.get("name"), 30, True), "age": age, "birthday": birthday, "gender": gender, "language": language, "languages": [code for code in LANGUAGES if code in languages], "home": clock(data.get("home")), "bed": clock(data.get("bed")),
        "likes": text(data.get("likes"), 120), "avoid": text(data.get("avoid"), 120),
        "homework": [{"title": text(row.get("title"), 60, True), "due": date(row.get("due"))} for row in rows("homework")],
        "sports": [], "exams": [{"title": text(row.get("title"), 60, True), "date": date(row.get("date"))} for row in rows("exams")],
    }
    if minutes(profile["bed"]) - minutes(profile["home"]) < 60:
        raise Wrong("Bedtime must be at least an hour after coming home.")
    for row in rows("sports"):
        days = row.get("days")
        if not isinstance(days, list) or not days or any(type(day) is not int or not 0 <= day <= 6 for day in days):
            raise Wrong("Choose at least one day for each activity.")
        start, end = clock(row.get("start")), clock(row.get("end"))
        if start >= end:
            raise Wrong("Each activity must end after it starts.")
        profile["sports"].append({"title": text(row.get("title"), 60, True), "days": sorted(set(days)), "start": start, "end": end})
    return profile


def check_steps(rows, old):
    """The steps as the parent wrote them, in order of time, or Wrong. The parent may choose any time and length, unlike the AI. `was` is the number of the step before the change, so a finished one stays finished."""
    if not isinstance(rows, list) or not 1 <= len(rows) <= MOST_ROWS:
        raise Wrong(f"A plan needs 1 to {MOST_ROWS} steps.")
    steps = []
    for row in rows:
        row = row if isinstance(row, dict) else {}
        title, start, length, kind, was = " ".join(str(row.get("title", "")).split()), row.get("start"), row.get("minutes"), row.get("kind"), row.get("was")
        if not title or len(title) > 60 or kind not in KINDS:
            raise Wrong("Write a short name for each step.")
        if not isinstance(start, str) or not TIME.fullmatch(start) or type(length) is not int or not 5 <= length <= 480 or minutes(start) + length > 1440:
            raise Wrong(f'"{title}" needs a start time and 5 or more minutes, and must end before midnight.')
        before = old[was] if type(was) is int and 0 <= was < len(old) else {}
        steps.append({"start": start, "minutes": length, "kind": kind, "title": title} | {name: True for name in ("fixed", "done") if before.get(name)} | ({"icon": before["icon"]} if before.get("icon") and before["title"] == title else {}))
    steps.sort(key=lambda step: step["start"])
    for one, two in zip(steps, steps[1:]):
        if minutes(one["start"]) + one["minutes"] > minutes(two["start"]):
            raise Wrong(f'"{one["title"]}" and "{two["title"]}" are at the same time.')
    return steps


def stays(step):
    """True for a step that a change of the plan leaves alone: it is done, or the child does it now."""
    return bool(step.get("done") or "ends" in step)


def changed_steps(old, new):
    """The steps of a plan after its change, in order of time. Nothing that the child did meanwhile is asked again."""
    kept = [step for step in old if stays(step)]
    titles = {step["title"].casefold() for step in kept}
    return sorted(kept + [step for step in new if step["title"].casefold() not in titles], key=lambda step: step["start"])


def with_icons(steps):
    """The steps, each with its picture: one by the words of the title, or else the one that the AI chose. The AI took a basketball for cricket and a rocket for science, so the words come first.
    For a rest or a word that is not known the kind says it."""
    return [step | {"icon": next((name for name, words in ICONS.items() if words.search(step["title"])), step.get("icon") or "")} for step in steps]


def same_thing(one, two):
    one, two = one.casefold().strip(), two.casefold().strip()
    return bool(one and two) and (one in two or two in one)


def with_told(profile, told):
    """The profile with what the child told and the parent has not answered yet. Likes are not in it: they decide what Elvo may talk about, so they need a yes first."""
    rows = lambda kind: [{"title": row["title"]} | row["more"] for row in told if row["kind"] == kind]
    return profile | {"exams": profile["exams"] + rows("exam"), "homework": profile["homework"] + rows("homework"), "sports": profile["sports"] + rows("activity")}


def scramble(secret, salt=None):
    """A password in a form that cannot be read back."""
    salt = salt or secrets.token_hex(16)
    return f"{salt}:{hashlib.scrypt(secret.encode(), salt=salt.encode(), n=2**14, r=8, p=1).hex()}"


def matches(secret, saved):
    return hmac.compare_digest(scramble(secret, saved.partition(":")[0]), saved)


NOBODY = scramble(secrets.token_hex(16))  # checked when there is no such family, so the time of the answer does not say which names exist


def read_accounts(text, public):
    """TEST_ACCOUNTS: "name:password", with commas between accounts. "name:password:1234" also gives the child a first PIN."""
    accounts = []
    for part in filter(None, (part.strip() for part in text.split(","))):
        name, password, pin = (part.split(":") + [""] * 3)[:3] if part.count(":") < 3 else ("", "", "")
        if not NAME.fullmatch(name) or pin and not PIN.fullmatch(pin) or len(password) < SHORTEST[public]:
            raise ValueError(f"Each of TEST_ACCOUNTS must be name:password or name:password:pin, with a small-letter name, a password of {SHORTEST[public]} or more characters without : or , and a PIN of 4 digits.")
        accounts.append((name, password, pin))
    if len({name for name, *_ in accounts}) < len(accounts):
        raise ValueError("Two of TEST_ACCOUNTS have the same name.")
    return accounts


class Store:
    def __init__(self, path, accounts, clock=time.time, public=False, key=""):
        self.seal = Seal(key)
        self.path, self.clock, self.shortest = str(path), clock, SHORTEST[public]
        self.lock, self.wrong = threading.Lock(), {}
        self.db = sqlite3.connect(self.path, check_same_thread=False)
        self.db.row_factory = lambda cursor, row: sqlite3.Row(cursor, tuple(self.seal.open(value) for value in row))  # everything that is read is opened here
        self.db.execute("pragma secure_delete = on")  # what is deleted is also wiped from the file
        with contextlib.suppress(OSError):
            os.chmod(self.path, 0o600)
        with self.open() as db:
            db.executescript(TABLES)
            self._check_key(db)
            if any(column["name"] == "pin" and column["notnull"] for column in db.execute("pragma table_info(families)")):  # made before children had a PIN of their own
                db.executescript("alter table families drop column pin; alter table families add column pin text; delete from sessions;")
            if not any(column["name"] == "language" for column in db.execute("pragma table_info(families)")):
                db.execute("alter table families add column language text")
            has = {column["name"] for column in db.execute("pragma table_info(families)")}
            for name in ("given", "parent", "login"):
                if name not in has:
                    db.execute(f"alter table families add column {name} text")
            has = {column["name"] for column in db.execute("pragma table_info(activity)")}
            for name in ("talks", "voice", "text"):
                if name not in has:
                    db.execute(f"alter table activity add column {name} integer not null default 0")
            if not any(column["name"] == "notes" for column in db.execute("pragma table_info(talks)")):
                db.execute("alter table talks add column notes text not null default '[]'")
            if not any(column["name"] == "opened" for column in db.execute("pragma table_info(plans)")):
                db.execute("alter table plans add column opened real")
            if not any(column["name"] == "base" for column in db.execute("pragma table_info(plans)")):
                db.executescript("alter table plans add column base integer; alter table plans add column why text not null default '';")
            if not any(column["name"] == "plan" for column in db.execute("pragma table_info(gifts)")):  # made when there was one gift for a day, not for a plan
                old = db.execute("select family, (select coalesce(max(id), 0) from plans where family = gifts.family and day = gifts.day and status = 'approved') as plan, day, kind from gifts").fetchall()
                db.execute("drop table gifts")
                db.executescript(TABLES)
                db.executemany("insert or ignore into gifts values (?, ?, ?, ?)", [tuple(row) for row in old])
            found = self._encrypt_old(db)
            for table in ("moods", "plans", "alerts", "activity", "talks", "told", "noticed", "concepts", "digests"):
                db.execute(f"delete from {table} where at < ?", (clock() - KEEP,))
            db.execute("delete from answers where at < ?", (clock() - KEEP_ANSWERS,))
            db.execute("delete from sounds where used < ?", (clock() - KEEP_ANSWERS,))
            db.execute("delete from sessions where until < ?", (clock(),))
            for name, password, pin in accounts:
                old = db.execute("select * from families where name = ?", (name,)).fetchone()
                if not old:
                    db.execute("insert into families (name, password, pin) values (?, ?, ?)", (name, scramble(password), scramble(pin) if pin else None))
                elif not matches(password, old["given"] or old["password"]):  # changed in the settings: everybody signs in again. The PIN stays as the parent chose it
                    db.execute("update families set password = ?, given = null, login = null where id = ?", (scramble(password), old["id"]))
                    db.execute("delete from sessions where family = ?", (old["id"],))
            names = [name for name, *_ in accounts]
            db.execute(f"update families set login = null where login in ({','.join('?' * len(names))})", names)  # a name in the settings belongs to that family
            # an account that was taken out of the settings can no longer be used
            db.execute(f"delete from sessions where family not in (select id from families where name in ({','.join('?' * len(names))}))", names)
        self.names = set(names)
        if found:
            self.db.execute("vacuum")  # a new file, so nothing readable is left between the rows of the old one

    def _check_key(self, db):
        """Stops a start with the wrong key or without one, before anything is mixed up."""
        db.row_factory, rows = sqlite3.Row, db.row_factory
        saved = db.execute("select value from settings where name = 'key'").fetchone()
        db.row_factory = rows
        if saved:
            try:
                good = self.seal.open(saved["value"]) == "elvo"
            except Exception:  # cryptography raises its own kind, which is only known when it is installed
                good = False
            if not good:
                raise ValueError("The saved data is encrypted with another DATA_KEY. Start with the key that was used before.")
        elif self.seal.box:
            db.execute("insert into settings values ('key', ?)", (self.seal.close("elvo"),))

    def _encrypt_old(self, db):
        """Encrypts what was saved before there was a key, all of it or nothing. Gives how many rows that were."""
        count = 0
        for table, columns in SEALED.items() if self.seal.box else ():
            for column in columns:
                plain = f"{column} is not null and {column} not in ('', '[]') and cast(substr({column}, 1, {len(Seal.SIGN)}) as text) != ?"
                for number, in db.execute(f"select rowid from {table} where {plain}", (Seal.SIGN,)).fetchall():
                    value = db.execute(f"select {column} from {table} where rowid = ?", (number,)).fetchone()[0]
                    db.execute(f"update {table} set {column} = ? where rowid = ?", (self.seal.close(value), number))
                    count += 1
        return count

    @classmethod
    def from_env(cls, public, path=ROOT / ".env"):
        """None online without TEST_ACCOUNTS: then the app has only its one password, and no parent's part."""
        values = read_env(path)
        get = lambda name: os.getenv(name) or values.get(name, "")
        accounts = read_accounts(get("TEST_ACCOUNTS"), public)
        if not accounts and public:
            return None
        folder = Path(get("DATA_DIR") or ROOT / "data")
        folder.mkdir(parents=True, exist_ok=True, mode=0o700)
        return cls(folder / "elvo.db", accounts or [("demo", "elvo-demo", "")], public=public, key=get("DATA_KEY").strip())

    @contextmanager
    def open(self):
        """One change at a time, saved whole or not at all."""
        with self.lock, self.db:
            yield self.db

    # ---- signing in

    def _try(self, key, secret, saved):
        now = self.clock()
        with self.lock:  # counted before the slow check, so many tries at once do not help
            recent = [at for at in self.wrong.get(key, []) if now - at < DAY]
            if sum(now - at < TRIES_TIME for at in recent) >= TRIES[key[0]]:
                raise Wrong("Too many tries. Wait 15 minutes, then try again.", 429)
            if len(recent) >= TRIES_DAY[key[0]]:
                raise Wrong("Too many tries today. Your parents can choose a new PIN on their page." if key[0] == "pin" else "Too many tries today. Please come back tomorrow.", 429)
            self.wrong[key] = recent + [now]
        good = matches(secret, saved)
        if good:
            with self.lock:
                self.wrong.pop(key, None)
        return good

    def _start(self, family, kind):
        token = secrets.token_urlsafe(32)
        with self.open() as db:
            db.execute("insert into sessions values (?, ?, ?, ?)", (hashlib.sha256(token.encode()).hexdigest(), family, kind, self.clock() + SIGNED_IN[kind]))
        return token

    def _find(self, name, column="coalesce(login, name)"):
        """The family that signs in with this name: the one the parent chose, or else the one from TEST_ACCOUNTS."""
        with self.open() as db:
            row = db.execute(f"select * from families where {column} = ?", (name,)).fetchone()
        return row if row and row["name"] in self.names else None

    def sign_in(self, name, password):
        """The parent."""
        row = self._find(name.strip().lower())
        if not row:
            matches(password, NOBODY)
        if not row or not self._try(("password", row["name"]), password, row["password"]):
            raise Wrong("That username or password is not right.", 401)
        return self._start(row["id"], "parent")

    def child_sign_in(self, name, pin):
        """The child, with only the PIN that the parent created. The device knows the name of the family, see login.html.
        That name is the one from TEST_ACCOUNTS, so the devices still know the family when the parent chooses another name.
        A PIN is never looked up in all families: two could have the same one, and guessing would be easy."""
        name = name.strip().lower()
        if len(self.names) == 1:
            name, = self.names
        if not name:
            raise Wrong("This device does not know your family yet. Ask your parents to sign in here once.", 409)
        row = self._find(name, "name") or self._find(name)
        if not row or not row["pin"]:
            matches(pin, NOBODY)
        if not row or not row["pin"] or not self._try(("pin", row["name"]), pin, row["pin"]):
            raise Wrong("That PIN is not right. Ask your parents for help.", 401)
        return self._start(row["id"], "child")

    def set_pin(self, family, pin):
        """A new PIN for the child. Whoever used the old one signs in again."""
        if not PIN.fullmatch(pin):
            raise Wrong("The PIN needs exactly 4 digits.")
        with self.open() as db:
            db.execute("update families set pin = ? where id = ?", (scramble(pin), family))
            db.execute("delete from sessions where family = ? and kind = 'child'", (family,))
            name = db.execute("select name from families where id = ?", (family,)).fetchone()["name"]
        with self.lock:
            self.wrong.pop(("pin", name), None)

    def account(self, family):
        """The name for signing in, and True if the child has a PIN."""
        with self.open() as db:
            row = db.execute("select coalesce(login, name) as name, pin from families where id = ?", (family,)).fetchone()
        return row["name"], bool(row["pin"])

    def device(self, family):
        """The name that a device keeps for the child. It never changes, see child_sign_in."""
        with self.open() as db:
            return db.execute("select name from families where id = ?", (family,)).fetchone()["name"]

    def set_password(self, family, old, new, token=""):
        """The parent chooses another password. The other devices of the parent sign in again, this one (token) stays. The child has its PIN, so nothing changes there.
        `given` keeps the one from TEST_ACCOUNTS: a restart must not bring it back, but a new one in the settings still counts, for a parent who forgot theirs."""
        with self.open() as db:
            row = db.execute("select name, password from families where id = ?", (family,)).fetchone()
        if not self._try(("password", row["name"]), old, row["password"]):
            raise Wrong("Your current password is not right.", 403)
        if not self.shortest <= len(new) <= LONGEST:
            raise Wrong(f"The new password needs {self.shortest} to {LONGEST} letters, numbers or signs.")
        if new == old:
            raise Wrong("The new password is the same as the old one.")
        with self.open() as db:
            db.execute("update families set given = coalesce(given, password), password = ? where id = ?", (scramble(new), family))
            db.execute("delete from sessions where family = ? and kind = 'parent' and token != ?", (family, hashlib.sha256(token.encode()).hexdigest()))

    def parent(self, family):
        """The parent's own details, see check_parent. Only the parent page shows them. The AI never gets them."""
        with self.open() as db:
            saved = db.execute("select parent from families where id = ?", (family,)).fetchone()["parent"]
        saved = json.loads(saved or "{}")
        first, _, last = saved.pop("name", "").partition(" ")  # saved when there was one field for the whole name
        return {"first": first, "last": last, "email": "", "phone": "", "birthday": "", "children": 0} | saved

    def save_parent(self, family, data):
        """The details, and with "account" also the name for signing in. Both are saved, or nothing."""
        details = check_parent(data, datetime.fromtimestamp(self.clock()))
        name = data["account"].strip().lower() if "account" in data else None
        if name is not None and not NAME.fullmatch(name):
            raise Wrong("The username needs 2 to 30 letters from a to z, numbers, - or _, without spaces.")
        with self.open() as db:
            if name is not None:
                if db.execute("select 1 from families where id != ? and ? in (name, login)", (family, name)).fetchone():
                    raise Wrong("This username is already used. Choose another one.", 409)
                db.execute("update families set login = nullif(?, name) where id = ?", (name, family))  # empty: the one from TEST_ACCOUNTS
            db.execute("update families set parent = ? where id = ?", (self.seal.close(json.dumps(details, ensure_ascii=False)), family))

    def who(self, token, kind):
        """The family of this sign-in, or None."""
        if not token:
            return None
        with self.open() as db:
            row = db.execute("select family from sessions where token = ? and kind = ? and until > ?", (hashlib.sha256(token.encode()).hexdigest(), kind, self.clock())).fetchone()
        return row and row["family"]

    def sign_out(self, *tokens):
        with self.open() as db:
            db.executemany("delete from sessions where token = ?", [(hashlib.sha256(token.encode()).hexdigest(),) for token in tokens if token])

    # ---- the family

    def languages(self, family):
        """The languages of the child, as the parent chose them. The first one is what Elvo speaks when a call begins. Empty: not chosen yet, so the child may choose."""
        with self.open() as db:
            row = db.execute("select language, profile from families where id = ?", (family,)).fetchone()
        saved = json.loads(row["profile"]) if row["profile"] else {}
        first = row["language"] or saved.get("language", "")
        return [first, *(code for code in saved.get("languages", []) if code != first)] if first else []

    def language(self, family):
        return next(iter(self.languages(family)), "")

    def profile(self, family, now, language="en"):
        """The profile, and True if it is still the sample. `language` is only used when the parent has not chosen one."""
        chosen = self.languages(family) or [language if language in LANGUAGES else "en"]
        with self.open() as db:
            saved = db.execute("select profile from families where id = ?", (family,)).fetchone()["profile"]
        if not saved:
            return sample(now, chosen[0]), True
        profile = {"birthday": "", "gender": ""} | json.loads(saved) | {"language": chosen[0], "languages": [code for code in LANGUAGES if code in chosen]}
        if profile["birthday"]:  # the child gets older without a new save
            profile["age"] = max(0, age_on(profile["birthday"], now))
        return profile, False

    def save_profile(self, family, data):
        profile = check_profile(data, datetime.fromtimestamp(self.clock()))
        with self.open() as db:
            before = db.execute("select profile, language from families where id = ?", (family,)).fetchone()
            if before["profile"] and json.loads(before["profile"]) == profile and before["language"] == profile["language"]:
                return  # nothing changed, so what was saved is still right
            db.execute("update families set profile = ?, language = ? where id = ?", (self.seal.close(json.dumps(profile, ensure_ascii=False)), profile["language"], family))
            for table in ("answers", "sounds"):  # they may have the old name, or a topic that the parent does not want now
                db.execute(f"delete from {table} where family = ?", (family,))

    def reset(self, family):
        with self.open() as db:
            for table in ("moods", "plans", "alerts", "answers", "sounds", "activity", "talks", "reminders", "gifts", "told", "noticed", "concepts", "digests"):
                db.execute(f"delete from {table} where family = ?", (family,))
            db.execute("update families set profile = null, language = null where id = ?", (family,))

    # ---- what was said before. Each family has its own, so nothing about one child can reach another

    def answer(self, family, question):
        """The answer that Elvo gave to this question before, or None."""
        with self.open() as db:
            row = db.execute("select answer from answers where family = ? and question = ? and at > ?", (family, mark(question), self.clock() - KEEP_ANSWERS)).fetchone()
        return json.loads(row["answer"]) if row else None

    def keep_answer(self, family, question, answer):
        with self.open() as db:
            db.execute("insert or replace into answers values (?, ?, ?, ?)", (family, mark(question), self.clock(), self.seal.close(json.dumps(answer, ensure_ascii=False))))
            db.execute("delete from answers where family = ? and question not in (select question from answers where family = ? order by at desc limit ?)", (family, family, MOST_ANSWERS))

    def allow_sound(self, family, text):
        """From now on the speech of these words may be saved. Everything else that Elvo says is never saved."""
        with self.open() as db:
            db.execute("insert or ignore into sounds (family, words, used) values (?, ?, ?)", (family, hashlib.sha256(text.encode()).hexdigest(), self.clock()))

    def shelf(self, family, text):
        """Where the speech of these words is kept, or None when it may not be saved."""
        words = hashlib.sha256(" ".join(text.split()).encode()).hexdigest()
        with self.open() as db:
            return Shelf(self, family, words) if db.execute("select 1 from sounds where family = ? and words = ?", (family, words)).fetchone() else None

    # ---- moods

    def add_mood(self, family, mood, summary):
        now = self.clock()
        with self.open() as db:
            last = db.execute("select * from moods where family = ? order by id desc limit 1", (family,)).fetchone()
            if not last or last["mood"] != mood or now - last["at"] > SAME_MOOD:
                db.execute("insert into moods (family, at, mood, summary) values (?, ?, ?, ?)", (family, now, self.seal.close(mood), self.seal.close(summary)))

    def moods(self, family, most=30):
        with self.open() as db:
            return [dict(row) for row in db.execute("select id, at, mood, summary from moods where family = ? order by id desc limit ?", (family, most))]

    # ---- what the child learns: the concepts that were hard, and the ones it has understood since then

    def learned(self, family, name, state, way=""):
        """Writes down that a concept such as "Fractions" is "hard" now, or "understood". times: how often it was hard. way: what helped, a word from WAYS in agent.py. Never what the child said."""
        now = self.clock()
        with self.open() as db:
            old = next((row for row in db.execute("select * from concepts where family = ? order by id desc", (family,)).fetchall() if row["name"].casefold() == name.casefold()), None)
            if old:
                db.execute("update concepts set at = ?, state = ?, times = times + ?, way = ? where id = ?", (now, state, int(state == "hard"), way, old["id"]))
            else:
                db.execute("insert into concepts (family, at, began, name, state, times, way) values (?, ?, ?, ?, ?, ?, ?)", (family, now, now, self.seal.close(name), state, int(state == "hard"), way))
        return (old["times"] if old else 0) + (state == "hard")

    def concepts(self, family, state="", most=30):
        """The newest first. began: when it was noted for the first time."""
        with self.open() as db:
            return [dict(row) for row in db.execute("select id, at, began, name, state, times, way from concepts where family = ? and (state = ? or ? = '') order by at desc, id desc limit ?", (family, state, state, most))]

    # ---- plans

    def add_plan(self, family, day, title, reason, steps, today=""):
        """Takes the place of a plan the parent has not answered yet. today: there is one plan at a time, so nothing is added, and this gives None, while a plan of today or tomorrow that the parent approved is not complete."""
        with self.open() as db:
            going = db.execute(f"select status, opened, day from plans where family = ? and {CURRENT} order by id desc limit 1", (family,)).fetchone()
            if today and going and going["status"] == "approved" and not going["opened"] and going["day"] >= today:
                return None
            db.execute("update plans set status = 'replaced' where family = ? and status = 'proposed'", (family,))
            return db.execute("insert into plans (family, at, day, status, title, reason, steps) values (?, ?, ?, 'proposed', ?, ?, ?)",
                              (family, self.clock(), day, *map(self.seal.close, (title, reason, json.dumps(steps, ensure_ascii=False))))).lastrowid

    def plan(self, family, today=""):
        """The newest plan, unless its day is over. opened: when the child opened the gift for it. Then it is complete, and only the parent still sees it."""
        with self.open() as db:
            row = db.execute(f"select * from plans where family = ? and day >= ? and {CURRENT} order by id desc limit 1", (family, today)).fetchone()
        return {**{name: row[name] for name in ("id", "at", "day", "status", "title", "reason", "decided", "opened", "base")}, "steps": with_icons(json.loads(row["steps"]))} if row and row["status"] != "deleted" else None

    # ---- a change of the plan that the child follows. It waits beside the plan, which goes on until the parent says yes

    def add_change(self, family, base, why, title, reason, steps):
        """steps: what comes from now on, without the steps that are done or that the child does now. None when the plan is over meanwhile. It takes the place of a change that has no answer yet."""
        with self.open() as db:
            plan = db.execute("select day from plans where id = ? and family = ? and status = 'approved' and opened is null", (base, family)).fetchone()
            if not plan:
                return None
            db.execute("update plans set status = 'replaced' where family = ? and status = 'change'", (family,))
            return db.execute("insert into plans (family, at, day, status, title, reason, steps, base, why) values (?, ?, ?, 'change', ?, ?, ?, ?, ?)",
                              (family, self.clock(), plan["day"], *map(self.seal.close, (title, reason, json.dumps(steps, ensure_ascii=False))), base, self.seal.close(why))).lastrowid

    def change(self, family, today=""):
        """The change that waits for the parent, or None. keeps: the steps that stay as they are, because they are done or the child does them now. drops: what would be gone."""
        with self.open() as db:
            row = db.execute("select * from plans where family = ? and status = 'change' and day >= ? order by id desc limit 1", (family, today)).fetchone()
            plan = row and db.execute("select steps from plans where id = ?", (row["base"],)).fetchone()
        if not plan:
            return None
        old, steps = json.loads(plan["steps"]), json.loads(row["steps"])
        kept, titles = [step for step in old if stays(step)], {step["title"].casefold() for step in steps}
        return {name: row[name] for name in ("id", "at", "day", "title", "reason", "why", "base")} | {
            "steps": with_icons(steps), "keeps": [step["title"] for step in kept], "drops": [step["title"] for step in old if not stays(step) and step["title"].casefold() not in titles]}

    def changes(self, family, day):
        """When the parent was asked to change a plan of this day, and the answer, oldest first."""
        with self.open() as db:
            return [dict(row) for row in db.execute("select id, at, status, base, decided from plans where family = ? and day = ? and base is not null order by id", (family, day))]

    def plans(self, family, today, days=7, most=40):
        """Every plan of the last days, newest first, so the parent can open each one. "replaced" is one that got no answer before a newer one came, and "changed" is one whose change the parent approved. base: this one is a change of that plan, and why. One that waits is not here, see change()."""
        first = (datetime.strptime(today, "%Y-%m-%d") - timedelta(days=days - 1)).strftime("%Y-%m-%d")
        with self.open() as db:
            rows = db.execute("select id, at, day, status, title, reason, steps, decided, opened, base, why from plans where family = ? and status not in ('deleted', 'change') and day >= ? order by id desc limit ?", (family, first, most)).fetchall()
        return [dict(row) | {"steps": with_icons(json.loads(row["steps"]))} for row in rows]

    def last_plan(self, family, today, days=6):
        """The newest plan of the days before today that the parent approved, or None."""
        first = (datetime.strptime(today, "%Y-%m-%d") - timedelta(days=days)).strftime("%Y-%m-%d")
        with self.open() as db:
            row = db.execute("select day, title, steps from plans where family = ? and status = 'approved' and day >= ? and day < ? order by day desc, id desc limit 1", (family, first, today)).fetchone()
        return {"day": row["day"], "title": row["title"], "steps": json.loads(row["steps"])} if row else None

    def progress(self, family, today, days=7):
        """How many steps the child finished on each of the last days, oldest first, and how many of each kind as [done, total]. Only a plan that the parent approved counts: the newest one of a day, and each complete one before it."""
        last = datetime.strptime(today, "%Y-%m-%d")
        dates = [(last - timedelta(days=ago)).strftime("%Y-%m-%d") for ago in reversed(range(days))]
        with self.open() as db:
            rows = db.execute("select day, steps, opened from plans where family = ? and status = 'approved' and day between ? and ? order by id", (family, dates[0], today)).fetchall()
        plans, newest = {}, {}
        for row in rows:
            if row["opened"]:
                plans.setdefault(row["day"], []).extend(json.loads(row["steps"]))
            newest[row["day"]] = [] if row["opened"] else json.loads(row["steps"])
        plans = {day: plans.get(day, []) + steps for day, steps in newest.items()}
        def kinds(steps):
            found = {}
            for step in steps:
                count = found.setdefault(step["kind"], [0, 0])
                count[0] += bool(step.get("done")); count[1] += 1
            return found
        return [{"day": date, "done": sum(bool(step.get("done")) for step in plans.get(date, [])), "total": len(plans.get(date, [])), "kinds": kinds(plans.get(date, []))} for date in dates]

    def complete(self, family, plan):
        """The child opened the gift for a finished plan. Now the plan is over: it leaves the child's page and stays on the parent's."""
        with self.open() as db:
            row = db.execute("select steps, opened from plans where id = ? and family = ? and status = 'approved'", (plan, family)).fetchone()
            if not row or not all(step.get("done") for step in json.loads(row["steps"])):
                raise Wrong("This plan is not finished yet.", 409)
            if not row["opened"]:
                db.execute("update plans set opened = ? where id = ?", (self.clock(), plan))
            self._alone(db, plan)

    def _alone(self, db, plan):
        """This plan is over, so a change of it that still waits becomes a plan of its own."""
        db.execute("update plans set status = 'proposed', base = null where base = ? and status = 'change'", (plan,))

    def completed(self, family, today, days=28):
        """The complete plans of the last days, newest first."""
        first = (datetime.strptime(today, "%Y-%m-%d") - timedelta(days=days - 1)).strftime("%Y-%m-%d")
        with self.open() as db:
            return [dict(row) | {"steps": with_icons(json.loads(row["steps"]))} for row in db.execute("select id, at, day, title, steps, decided, opened from plans where family = ? and status = 'approved' and opened is not null and day >= ? order by opened desc", (family, first))]

    # ---- the child's time with Elvo

    def active(self, family, day, seconds, begins=False, how=""):
        """The child talked with Elvo for some more seconds, or a talk begins. how: the child said one thing now, by "voice" or "text". Only counted, the words are not sent here. Never more than the time that really passed, also when two devices report."""
        now, seconds = self.clock(), max(0, min(seconds, ACTIVE))
        with self.open() as db:
            row = db.execute("select at from activity where family = ? and day = ?", (family, day)).fetchone()
            if row:
                seconds = min(seconds, max(0, int(now - row["at"]) + 1))
            db.execute("insert into activity (family, day, at, seconds, talks, voice, text) values (?, ?, ?, ?, ?, ?, ?) on conflict (family, day) do update set at = excluded.at, "
                       "seconds = seconds + excluded.seconds, talks = talks + excluded.talks, voice = voice + excluded.voice, text = text + excluded.text",
                       (family, day, now, seconds, int(begins), int(how == "voice"), int(how == "text")))
            if begins:
                db.execute("insert into talks (family, day, at, until, seconds, voice, text, topics) values (?, ?, ?, ?, 0, 0, 0, '[]')", (family, day, now, now))
            db.execute("update talks set until = ?, seconds = seconds + ?, voice = voice + ?, text = text + ? where id = (select max(id) from talks where family = ?) and until > ?",
                       (now, seconds, int(how == "voice"), int(how == "text"), family, now - THIS_TALK))

    def call_began(self, family):
        """When the call of now began, to know which feelings belong to it. A face that is tapped on the home page comes just before the call. When the last call is over, everything after it is new."""
        with self.open() as db:
            row = db.execute("select at, until from talks where family = ? order by id desc limit 1", (family,)).fetchone()
        if not row:
            return 0
        return row["at"] - 120 if row["until"] > self.clock() - THIS_TALK else row["until"] + 60

    def add_note(self, family, topic, how, text):
        """What the talk of this moment is about: a word from TOPICS in agent.py, and a short note of what the child asked by "voice" or "text", never the child's own words. Both may be empty."""
        with self.open() as db:
            row = db.execute("select id, topics, notes from talks where family = ? and until > ? order by id desc limit 1", (family, self.clock() - THIS_TALK)).fetchone()
            if not row:
                return
            topics, notes = json.loads(row["topics"]), json.loads(row["notes"])
            topics += [topic] if topic and topic not in topics else []
            notes += [{"at": self.clock(), "how": how, "text": text}] if text else []
            db.execute("update talks set topics = ?, notes = ? where id = ?", (self.seal.close(json.dumps(topics)), self.seal.close(json.dumps(notes[-MOST_NOTES:], ensure_ascii=False)), row["id"]))

    def history(self, family, now, days=7):
        """Each talk of the last days and each feeling, oldest first, for the day that the parent opens. now: the time where the child is."""
        first, clock = (now - timedelta(days=days - 1)).strftime("%Y-%m-%d"), self.clock()
        with self.open() as db:
            talks = [dict(row) for row in db.execute("select day, at, until, seconds, voice, text, topics, notes from talks where family = ? and day >= ? order by id", (family, first))]
            moods = [dict(row) for row in db.execute("select at, mood, summary from moods where family = ? and at > ? order by id", (family, clock - days * DAY))]
        return {"talks": [{name: talk[name] for name in ("day", "at", "until", "voice", "text")} | {"minutes": int(talk["seconds"] / 60 + 0.5), "topics": json.loads(talk["topics"]), "notes": json.loads(talk["notes"])} for talk in talks],
                "moods": [mood | {"day": (now - timedelta(seconds=clock - mood["at"])).strftime("%Y-%m-%d")} for mood in moods]}

    def digest(self, family, day):
        """The short summary of this day for the parent, or None. mark: what it was written from, see Agent.digest()."""
        with self.open() as db:
            row = db.execute("select at, mark, text from digests where family = ? and day = ?", (family, day)).fetchone()
        return {"at": row["at"], "mark": row["mark"]} | json.loads(row["text"]) if row else None

    def save_digest(self, family, day, mark, text, idea):
        with self.open() as db:
            db.execute("insert or replace into digests values (?, ?, ?, ?, ?)", (family, day, self.clock(), mark, self.seal.close(json.dumps({"text": text, "idea": idea}, ensure_ascii=False))))

    def clear_history(self, family, day, now):
        """The parent deletes the talks, notes, feelings and learning notes of one day, so Elvo forgets them too. The minutes in the bars, the plans and the alerts stay. now: the time where the child is."""
        clock = self.clock()
        with self.open() as db:
            felt = [(row["id"],) for row in db.execute("select id, at from moods where family = ?", (family,)).fetchall() if (now - timedelta(seconds=clock - row["at"])).strftime("%Y-%m-%d") == day]
            db.executemany("delete from moods where id = ?", felt)
            if felt:  # a day that is only known by its mood was a day with a talk, and stays one
                db.execute("insert or ignore into activity (family, day, at, seconds) values (?, ?, ?, 0)", (family, day, clock))
            learned = [(row["id"],) for row in db.execute("select id, at from concepts where family = ?", (family,)).fetchall() if (now - timedelta(seconds=clock - row["at"])).strftime("%Y-%m-%d") == day]
            db.executemany("delete from concepts where id = ?", learned)
            db.execute("delete from digests where family = ? and day = ?", (family, day))
            db.execute("delete from talks where family = ? and day = ? and until <= ?", (family, day, clock - THIS_TALK))
            # the child may be in a call now: that talk begins again from nothing, so what comes next is still noted
            db.execute("update talks set at = ?, seconds = 0, voice = 0, text = 0, topics = '[]', notes = '[]' where family = ? and day = ?", (clock, family, day))

    def activity(self, family, now, days=28):
        """The child's talks with Elvo on each of the last days, oldest first, and the first day of all: before it, a day without a talk says nothing.
        A day that only has a mood, from before the minutes were counted, is a day with a talk too. now: the time where the child is."""
        dates, clock = [(now - timedelta(days=ago)).strftime("%Y-%m-%d") for ago in reversed(range(days))], self.clock()
        with self.open() as db:
            found = {row["day"]: row for row in db.execute("select * from activity where family = ?", (family,))}
            felt = {(now - timedelta(seconds=clock - row["at"])).strftime("%Y-%m-%d") for row in db.execute("select at from moods where family = ?", (family,))}
        number = lambda date, name: found[date][name] if date in found else 0
        rows = [{"day": date, "minutes": int(number(date, "seconds") / 60 + 0.5), "talked": date in found or date in felt} | {name: number(date, name) for name in ("talks", "voice", "text", "at")} for date in dates]
        return {"first": min({*found, *felt}, default=""), "days": rows}

    def remind(self, family):
        with self.open() as db:
            db.execute("insert or replace into reminders values (?, ?)", (family, self.clock()))

    def reminder(self, family):
        """When the parent asked Elvo to invite the child, until the child has seen it. Otherwise None."""
        with self.open() as db:
            row = db.execute("select at from reminders where family = ? and at > ?", (family, self.clock() - REMINDER)).fetchone()
        return row and row["at"]

    def reminded(self, family):
        with self.open() as db:
            db.execute("delete from reminders where family = ?", (family,))

    def decide(self, family, plan, approve):
        """The answer to a plan, or to a change of the plan. An approved change is the plan from then on, with the steps that are done already. It has a number of its own, so a page that still shows the old steps cannot finish the wrong one."""
        now = self.clock()
        with self.open() as db:
            made = db.execute("select at, status, base, steps from plans where id = ? and family = ? and status in ('proposed', 'change')", (plan, family)).fetchone()
            if not made:
                raise Wrong("This plan was already answered, or there is a newer one.", 409)
            steps = json.loads(made["steps"])
            if approve and made["status"] == "change":
                old = json.loads(db.execute("select steps from plans where id = ?", (made["base"],)).fetchone()["steps"])
                if all(step.get("done") for step in old):  # all done while the parent was thinking: it is complete, and the change comes after it
                    db.execute("update plans set opened = ? where id = ?", (now, made["base"]))
                else:
                    db.execute("update plans set status = 'changed' where id = ?", (made["base"],))
                    steps = changed_steps(old, steps)
            db.execute("update plans set status = ?, decided = ?, steps = ? where id = ?", ("approved" if approve else "declined", now, self.seal.close(json.dumps(steps, ensure_ascii=False)), plan))
        if approve:  # it was made with what the child told before, so the yes counts for that too. Not for likes, see with_told()
            for row in self.told(family):
                if row["kind"] != "like" and row["at"] <= made["at"]:
                    with contextlib.suppress(Wrong):
                        self.answer_told(family, row["id"], True)

    # ---- what the child told about itself, until the parent says yes or no

    def add_told(self, family, kind, title, more, profile):
        """Keeps an exam, homework, an activity or a like that is not in the details yet. True if it is new. What the parent declined is not asked again."""
        today = datetime.fromtimestamp(self.clock()).strftime("%Y-%m-%d")
        mine = {"exam": [row for row in profile["exams"] if row["date"] == more.get("date") or row["date"] > today], "homework": [row for row in profile["homework"] if row["due"] >= today], "activity": profile["sports"],
                "like": [{"title": thing} for text in (profile["likes"], profile["avoid"]) for thing in re.split(r"[,،;]", text)]}[kind]
        if any(same_thing(title, row["title"]) for row in mine):
            return False
        with self.open() as db:
            for row in db.execute("select title, more, status from told where family = ? and kind = ? and status != 'added'", (family, kind)).fetchall():
                if same_thing(title, row["title"]) and (kind in ("like", "activity") or json.loads(row["more"]) == more or row["status"] == "waiting"):
                    return False
            db.execute("insert into told (family, at, kind, title, more, status) values (?, ?, ?, ?, ?, 'waiting')", (family, self.clock(), kind, self.seal.close(title), self.seal.close(json.dumps(more))))
        return True

    def told(self, family):
        """What waits for the parent, oldest first. An exam or homework of a day that is over is not worth a question any more."""
        yesterday = datetime.fromtimestamp(self.clock() - DAY).strftime("%Y-%m-%d")
        with self.open() as db:
            rows = [dict(row) | {"more": json.loads(row["more"])} for row in db.execute("select id, at, kind, title, more from told where family = ? and status = 'waiting' order by id", (family,))]
        return [row for row in with_icons(rows) if (row["more"].get("date") or row["more"].get("due") or "9") >= yesterday]

    def answer_told(self, family, number, approve):
        """The parent says yes, and it goes into the details of the child. Or no, and Elvo forgets it."""
        row = next((row for row in self.told(family) if row["id"] == number), None)
        if not row:
            raise Wrong("This was already answered.", 409)
        if approve:
            profile, _ = self.profile(family, datetime.fromtimestamp(self.clock()))
            if row["kind"] == "like":
                profile = profile | {"likes": ", ".join(filter(None, (profile["likes"].strip(" ,"), row["title"])))}
                if len(profile["likes"]) > 120:
                    raise Wrong("The list of likes is full. Make it shorter in the details first.")
            else:
                profile = with_told(profile, [row])
            self.save_profile(family, profile)
        with self.open() as db:
            db.execute("update told set status = ?, decided = ? where id = ?", ("added" if approve else "declined", self.clock(), number))

    def edit_plan(self, family, plan, title, rows):
        """The parent changes a plan that waits for the answer. After a yes or a no it stays as it is, see delete_plan()."""
        title = " ".join(title.split())
        if not title or len(title) > 60:
            raise Wrong("Give the plan a short name.")
        with self.open() as db:
            row = db.execute("select * from plans where family = ? and id = ? and status = 'change'", (family, plan)).fetchone() or db.execute(f"select * from plans where family = ? and {CURRENT} order by id desc limit 1", (family,)).fetchone()
            if not row or row["id"] != plan:
                raise Wrong("There is a newer plan. Close this window to see it.", 409)
            if row["status"] not in ("proposed", "change"):
                raise Wrong("You already answered this plan, so it cannot be changed any more.", 409)
            steps = check_steps(rows, json.loads(row["steps"]))
            db.execute("update plans set title = ?, steps = ? where id = ?", (self.seal.close(title), self.seal.close(json.dumps(steps, ensure_ascii=False)), plan))

    def delete_plan(self, family, plan):
        """The parent deletes a plan that has an answer. Its words are gone, and an empty row stays, so an older plan does not come back in its place. The child keeps the gifts."""
        with self.open() as db:
            if db.execute("delete from plans where id = ? and family = ? and status = 'declined' and base is not null", (plan, family)).rowcount:
                return  # a change that the parent did not want was never the plan
            if not db.execute("update plans set status = 'deleted', title = '', reason = '', steps = '[]' where id = ? and family = ? and status in ('approved', 'declined')", (plan, family)).rowcount:
                raise Wrong("Only a plan that you approved or declined can be deleted.", 409)
            self._alone(db, plan)

    def tick(self, family, plan, step, done):
        """The child finished a step. Only in a plan that the parent approved."""
        with self.open() as db:
            row = db.execute("select steps from plans where id = ? and family = ? and status = 'approved' and opened is null", (plan, family)).fetchone()
            steps = json.loads(row["steps"]) if row else []
            if not 0 <= step < len(steps):
                raise Wrong("Your parents need to say yes to this plan first.", 409)
            steps[step] = {name: value for name, value in steps[step].items() if name not in ("began", "ends")} | {"done": done}
            db.execute("update plans set steps = ? where id = ?", (self.seal.close(json.dumps(steps, ensure_ascii=False)), plan))

    def run(self, family, plan, step, today, more=False):
        """The child begins a step of today's plan, and its minutes count from now. One step at a time: another one that was begun stops. more: MORE minutes on top, also when the time is over."""
        now = self.clock()
        with self.open() as db:
            row = db.execute("select steps from plans where id = ? and family = ? and status = 'approved' and opened is null and day = ?", (plan, family, today)).fetchone()
            steps = json.loads(row["steps"]) if row else []
            if not 0 <= step < len(steps) or steps[step].get("done") or more and "ends" not in steps[step]:
                raise Wrong("This step cannot begin now.", 409)
            mine = steps[step]
            if more:
                mine["ends"] = max(now, mine["ends"]) + MORE * 60
            elif "ends" not in mine:  # begun twice, it goes on
                mine |= {"began": now, "ends": now + mine["minutes"] * 60}
            steps = [one if one is mine else {name: value for name, value in one.items() if name not in ("began", "ends")} for one in steps]
            db.execute("update plans set steps = ? where id = ?", (self.seal.close(json.dumps(steps, ensure_ascii=False)), plan))

    def running(self, plan):
        """The step that the child does now, with its seconds: how many are left (0: the time is over) and how many it has in all. None when no step was begun."""
        if not plan or plan["status"] != "approved" or plan["opened"]:
            return None
        return next(({"plan": plan["id"], "step": i, "left": max(0, round(step["ends"] - self.clock())), "total": round(step["ends"] - step["began"])} for i, step in enumerate(plan["steps"]) if "ends" in step and not step.get("done")), None)

    def gifts(self, family, plan):
        """The gifts of the child, oldest first: one for each finished plan, counted from 0. It stays when a step is opened again. web/gift.js draws them.
        plan: the plan of now, which may be finished."""
        with self.open() as db:
            if plan and plan["status"] == "approved" and plan["steps"] and all(step.get("done") for step in plan["steps"]):
                db.execute("insert or ignore into gifts select ?, ?, ?, count(*) from gifts where family = ?", (family, plan["id"], plan["day"], family))
            return [dict(row) for row in db.execute("select plan, kind from gifts where family = ? order by kind", (family,))]

    # ---- alerts

    def add_alert(self, family, home):
        """home: someone at home may be the reason, so the parent's page must not repeat what the child told."""
        now = self.clock()
        with self.open() as db:
            open_one = db.execute("select * from alerts where family = ? and seen is null and at > ? order by id desc limit 1", (family, now - SAME_ALERT)).fetchone()
            if open_one:
                db.execute("update alerts set at = ?, times = times + 1, home = max(home, ?) where id = ?", (now, int(home), open_one["id"]))
            else:
                db.execute("insert into alerts (family, at, home, times) values (?, ?, ?, 1)", (family, now, int(home)))

    def alerts(self, family, most=10):
        with self.open() as db:
            return [dict(row) for row in db.execute("select id, at, home, times, seen from alerts where family = ? order by id desc limit ?", (family, most))]

    def notice(self, family, names):
        """The parent marks things in Alerts as read, such as "plan:7". They still wait for an answer, but are not counted any more. An alert about the child is not one of them, see seen()."""
        if not 1 <= len(names) <= 50 or not all(isinstance(name, str) and NOTICED.fullmatch(name) for name in names):
            raise Wrong("This could not be marked as read.")
        with self.open() as db:
            db.executemany("insert or ignore into noticed (family, name, at) values (?, ?, ?)", [(family, name, self.clock()) for name in names])

    def noticed(self, family):
        with self.open() as db:
            return [row["name"] for row in db.execute("select name from noticed where family = ? order by at, name", (family,))]

    def seen(self, family, alert):
        with self.open() as db:
            db.execute("update alerts set seen = ? where id = ? and family = ? and seen is null", (self.clock(), alert, family))


class Shelf:
    """The place of one saved piece of speech in the database."""

    def __init__(self, store, family, words):
        self.store, self.family, self.words = store, family, words

    def has(self, voice):
        with self.store.open() as db:
            return bool(db.execute("select 1 from sounds where family = ? and words = ? and voice = ? and sound is not null", (self.family, self.words, voice)).fetchone())

    def get(self, voice):
        """The speech in this voice, or None."""
        with self.store.open() as db:
            row = db.execute("select sound from sounds where family = ? and words = ? and voice = ? and sound is not null", (self.family, self.words, voice)).fetchone()
            if row:
                db.execute("update sounds set used = ? where family = ? and words = ?", (self.store.clock(), self.family, self.words))
        return json.loads(zlib.decompress(row["sound"])) if row else None

    def put(self, voice, pieces):
        sound = zlib.compress(json.dumps(pieces).encode(), 1)
        with self.store.open() as db:  # only an update: if the parent started again in the meantime, nothing is saved
            db.execute("update sounds set voice = ?, size = ?, sound = ?, used = ? where family = ? and words = ?", (voice, len(sound), self.store.seal.close(sound), self.store.clock(), self.family, self.words))
            while (db.execute("select sum(size) from sounds").fetchone()[0] or 0) > MOST_SOUND:
                db.execute("delete from sounds where rowid = (select rowid from sounds where size > 0 order by used limit 1)")
