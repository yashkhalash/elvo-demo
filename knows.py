"""What Elvo knows by heart about the child: its name, age, likes, birthday, homework, exams, activities, bedtime and plan.
A question about one of these is answered from the details of the parent, without the AI: at once, and also when the AI is busy.
Only a whole question counts, such as "what is my name". "My name is Sam", or a question with anything more in it, goes to the AI as before."""

import re

from voice import LINES

MONTHS = {
    "en": "January February March April May June July August September October November December".split(),
    "fr": "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(),
    "ar": "يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر".split(),
}

# For each language: the words that do not matter before and after, the ways to ask, and for each topic the whole questions | what may follow a way to ask.
QUESTIONS = {
    "en": (r"hello|hi|hey|ok|okay|so|and|but|well|yes|please|uh|um|hmm|elvo|elmo|alvo", r"please|elvo|elmo|alvo|now|again|then|today|for today|my friend",
           r"(?:can you |could you |will you |would you |please )*(?:let me know|tell me|say|remind me(?: of)?|i want to know|do you (?:still |even )?(?:know|remember)|you know|you remember)(?: about)?", {
        "name": (r"what(?:'s| is| was)? my (?:first )?name(?: is)?|who am i|who i am|what am i called", r"my (?:first )?name"),
        "age": (r"how old (?:am i|i am)|what(?:'s| is)? my age(?: is)?", r"my age"),
        "likes": (r"what (?:things )?(?:do )?i (?:really )?(?:like|love|enjoy)(?: to do| doing)?(?: the)?(?: most)?|what(?:'s| is| are) my (?:favou?rite things?|hobby|hobbies|likes|interests)", r"my (?:favou?rite things?|hobby|hobbies|likes|interests)"),
        "birthday": (r"when(?:'s| is)? my birthday(?: is)?|what(?:'s| is) my (?:birthday|birth ?date|date of birth)|how (?:many days|long)(?: is it| are there| are left)? (?:until|till|to|before) my birthday|is (?:it|today) my birthday", r"my birthday"),
        "homework": (r"what(?:'s| is| are)? my homeworks?(?: is)?|(?:what|which) homeworks? (?:do i have|i have|have i got)|do i have (?:any |some )?homeworks?(?: to do)?", r"my homeworks?"),
        "exams": (r"(?:what|when)(?:'s| is| are)? my (?:next )?(?:exam|test)s?(?: is| are)?|(?:what|which) (?:exam|test)s? (?:do i have|i have)|(?:when )?do i have (?:an? |any |my (?:next )?)?(?:exam|test)s?", r"my (?:next )?(?:exam|test)s?"),
        "activities": (r"what(?:'s| is| are)? my (?:activity|activities|sports?|training)(?: is| are)?|(?:what|which) (?:activity|activities|sports?|training) do i have|do i have (?:an? |any )?(?:activity|activities|sports?|training)", r"my (?:activity|activities|sports?|training)"),
        "bed": (r"(?:when|what time)(?:'s| is)? my bed ?time(?: is)?|what(?:'s| is) my bed ?time|(?:when|what time) (?:do|must|should) i (?:have to |need to )?(?:go to (?:bed|sleep)|sleep)", r"my bed ?time"),
        "plan": (r"what(?:'s| is| are)? (?:my|our|the) (?:next )?(?:plan|workflow|work flow|step)s?(?: is)?|do (?:i|we) have a (?:plan|workflow)", r"(?:my|our|the) (?:next )?(?:plan|workflow|work flow|step)s?"),
        "me": (r"what (?:do )?you (?:know|remember) about me|who am i to you", r"me"),
    }),
    "fr": (r"bonjour|salut|coucou|ok|alors|et|euh|dis|elvo|s'il te plaît", r"s'il te plaît|elvo|maintenant|encore|aujourd'hui|pour aujourd'hui",
           r"(?:est ce que )?(?:dis moi|rappelle moi|je veux savoir|(?:est ce que )?tu (?:sais|connais|te souviens de|te rappelles)|sais tu|connais tu|(?:tu )?peux(?: tu)? me (?:dire|rappeler))", {
        "name": (r"comment (?:est ce que )?(?:je m'appelle|m'appelle je)|je m'appelle comment|(?:c'est quoi|quel est) mon (?:pré)?nom|qui suis je|qui je suis", r"mon (?:pré)?nom"),
        "age": (r"quel âge (?:est ce que )?(?:j'ai|ai je)|j'ai quel âge|quel est mon âge", r"mon âge"),
        "likes": (r"qu'est ce que j'aime(?: bien)?(?: faire)?|j'aime quoi|ce que j'aime", r"ce que j'aime"),
        "birthday": (r"(?:c'est )?quand (?:est |c'est )?mon anniversaire|quand est ce (?:que c'est |qu'est )?mon anniversaire|mon anniversaire (?:c'est|est) quand|c'est mon anniversaire", r"mon anniversaire"),
        "homework": (r"(?:quels sont|c'est quoi) mes devoirs|qu'est ce que j'ai comme devoirs|(?:est ce que )?j'ai des devoirs|ai je des devoirs", r"mes devoirs"),
        "exams": (r"(?:c'est )?quand (?:est |c'est )?mon (?:prochain )?(?:examen|contrôle)|(?:est ce que )?j'ai un (?:examen|contrôle)", r"mon (?:prochain )?(?:examen|contrôle)"),
        "activities": (r"(?:quelles sont|c'est quoi) mes activités|quelles activités (?:est ce que )?j'ai|(?:est ce que )?j'ai une activité", r"mes activités"),
        "bed": (r"à quelle heure (?:est ce que )?je (?:me couche|dois me coucher|dois dormir|vais au lit|dors)|(?:quand|à quelle heure) (?:est |c'est )?l'heure de (?:dormir|me coucher)", r"l'heure de (?:dormir|me coucher)"),
        "plan": (r"(?:c'est quoi|quel est) (?:mon|notre|le) (?:plan|programme|workflow)|(?:est ce que )?(?:j'ai|on a) un (?:plan|programme|workflow)", r"(?:mon|notre|le) (?:plan|programme|workflow)"),
        "me": (r"qu'est ce que tu sais (?:de|sur) moi|que sais tu (?:de|sur) moi|tu sais quoi (?:de|sur) moi", r"moi"),
    }),
    "ar": (r"مرحبا|اهلا|طيب|يا|و|الفو|ايلفو|من فضلك|لو سمحت", r"من فضلك|لو سمحت|يا الفو|الفو|الان|اليوم",
           r"(?:هل )?(?:تعرف|تعرفين|تتذكر|تتذكرين|تذكر|تذكرين)|قل لي|قولي لي|اخبرني|اخبريني|ذكرني|ذكريني|اريد ان اعرف", {
        "name": (r"ما (?:هو )?اسمي|ماذا اسمي|شو اسمي|ايش اسمي|من انا", r"اسمي"),
        "age": (r"كم (?:هو )?عمري|ما (?:هو )?عمري", r"عمري"),
        "likes": (r"ماذا احب|ما الذي احبه?|ما (?:هي )?هواياتي", r"هواياتي"),
        "birthday": (r"متي (?:يكون |هو )?(?:عيد )?ميلادي|هل اليوم عيد ميلادي", r"(?:عيد )?ميلادي"),
        "homework": (r"ما (?:هي |هو )?(?:واجباتي|واجبي)|هل (?:عندي|لدي) واجب(?:ات)?", r"واجباتي|واجبي"),
        "exams": (r"متي (?:يكون |هو )?(?:امتحاني|اختباري)|هل (?:عندي|لدي) (?:امتحان|اختبار)", r"امتحاني|اختباري"),
        "activities": (r"ما (?:هي )?(?:انشطتي|نشاطاتي)|هل (?:عندي|لدي) (?:نشاط|تدريب)", r"انشطتي|نشاطاتي"),
        "bed": (r"متي (?:موعد |وقت )?نومي|متي (?:يجب ان )?انام|ما (?:هو )?(?:موعد|وقت) نومي", r"(?:موعد|وقت) نومي"),
        "plan": (r"ما (?:هي )?(?:خطتي|خطتنا)|هل (?:عندي|لدي|لدينا) خطه", r"خطتي|خطتنا"),
        "me": (r"ماذا (?:تعرف|تعرفين|تتذكر|تتذكرين) عني", r"ني"),
    }),
}
ASKED = {(language, topic): re.compile(rf"(?:(?:{before}) )*(?:(?:{whole})|(?:{ways}) (?:(?:{before}) )*(?:{whole}|{rest}))(?: (?:{after}))*")
         for language, (before, after, ways, topics) in QUESTIONS.items() for topic, (whole, rest) in topics.items()}
ABOUT = {"homework": "school", "exams": "school", "activities": "sports", "plan": "plans"}  # the topic for the history on the parent page

SAYS = {
    "en": {"name": ("Your name is {}! I like that name.", "You are {}, and we are friends!"), "likes": "You love {}! Shall we talk about it?", "bed": "Your bedtime is at {}.",
           "birthday": "Your birthday is {}!", "on": "on {day} {month}",
           "homework": "Your homework: {}. I can help you with it!", "no homework": "I do not know of any homework. Do you have some?",
           "exams": "Your exams: {}. We can practise together!", "no exams": "I do not know of any exam. Do you have one?",
           "activities": "Today you have {}. Have fun!", "no activities": "You have no activity today.", "time": "{} from {} to {}",
           "next": "Your next step is {}, at {}.", "then": "After that comes {}, at {}.", "tomorrow": "Your plan starts tomorrow. First comes {}, at {}.", "no plan": "There is no plan for today yet. What do you need to do today?",
           "free": "Your birthday is a free day, without a plan! What fun thing do you want to do?", "me": "You are {}.", "and likes": "You love {}!", "told": "Your parents told me, and I remember it!"},
    "fr": {"name": ("Tu t'appelles {} ! J'aime beaucoup ce prénom.", "Tu es {}, et on est amis !"), "likes": "Tu aimes {} ! On en parle ?", "bed": "Tu te couches à {}.",
           "birthday": "Ton anniversaire est {} !", "on": "le {day} {month}",
           "homework": "Tes devoirs : {}. Je peux t'aider !", "no homework": "Je ne connais pas de devoirs. Tu en as ?",
           "exams": "Tes examens : {}. On peut s'entraîner ensemble !", "no exams": "Je ne connais pas d'examen. Tu en as un ?",
           "activities": "Aujourd'hui tu as {}. Amuse-toi bien !", "no activities": "Tu n'as pas d'activité aujourd'hui.", "time": "{} de {} à {}",
           "next": "Ta prochaine étape : {}, à {}.", "then": "Après, il y a {}, à {}.", "tomorrow": "Ton plan commence demain. D'abord {}, à {}.", "no plan": "Il n'y a pas encore de plan pour aujourd'hui. Qu'est-ce que tu dois faire aujourd'hui ?",
           "free": "Ton anniversaire est un jour libre, sans plan ! Qu'est-ce que tu veux faire d'amusant ?", "me": "Tu es {}.", "and likes": "Tu aimes {} !", "told": "Tes parents me l'ont dit, et je m'en souviens !"},
    "ar": {"name": ("اسمك {}! أحب هذا الاسم.", "أنت {}، ونحن أصدقاء!"), "likes": "أنت تحب {}! هل نتحدث عن ذلك؟", "bed": "موعد نومك في الساعة {}.",
           "birthday": "عيد ميلادك {}!", "on": "في {day} {month}",
           "homework": "واجباتك: {}. يمكنني أن أساعدك!", "no homework": "لا أعرف أي واجب. هل عندك واجب؟",
           "exams": "امتحاناتك: {}. يمكننا أن نتدرب معًا!", "no exams": "لا أعرف أي امتحان. هل عندك امتحان؟",
           "activities": "اليوم عندك {}. استمتع!", "no activities": "ليس عندك نشاط اليوم.", "time": "{} من {} إلى {}",
           "next": "خطوتك التالية هي {} في الساعة {}.", "then": "وبعدها {} في الساعة {}.", "tomorrow": "خطتك تبدأ غدًا. أولًا {} في الساعة {}.", "no plan": "لا توجد خطة لليوم بعد. ماذا عليك أن تفعل اليوم؟",
           "free": "عيد ميلادك يوم حر بلا خطة! ما الشيء الممتع الذي تريد أن تفعله؟", "me": "أنت {}.", "and likes": "أنت تحب {}!", "told": "والداك أخبراني، وأنا أتذكر ذلك!"},
}


def simple(text):
    """The words as they are compared: small letters, no punctuation, and the Arabic letters in one form."""
    text = re.sub(r"[\u064b-\u0652\u0640]", "", text.lower().replace("’", "'")).translate(str.maketrans("أإآىة", "ااايه"))
    text = re.sub(r"\b(?:your|you're) (?:(?:uh|um|hmm|sorry|no|i mean),? )*my\b", "my", re.sub(r"[^\w\s']", " ", text).replace("  ", " "))  # "what is your, uh, my plan"
    return " ".join(text.split())


def asked(question):
    """(language, topic) when the child asks only for something that Elvo knows by heart, else None."""
    words = simple(question)
    return next((found for found, pattern in ASKED.items() if pattern.fullmatch(words)), None) if len(words) <= 120 else None


def age_words(age, language):
    return {"en": f"{age} year{'s' * (age != 1)} old", "fr": f"{age} an{'s' * (age > 1)}", "ar": f"{age} {'سنوات' if 3 <= age <= 10 else 'سنة'}"}[language]


def when(days, language):
    if days < 2:
        return {"en": ("today", "tomorrow"), "fr": ("aujourd'hui", "demain"), "ar": ("اليوم", "غدًا")}[language][days]
    return {"en": f"in {days} days", "fr": f"dans {days} jours", "ar": "بعد يومين" if days == 2 else f"بعد {days} {'أيام' if days <= 10 else 'يومًا'}"}[language]


def answer(topic, language, profile, facts, plan, likes, birthday, today, free=False, again=False):
    """What Elvo says, or "" when it does not know it. Then the AI answers.
    facts: see situation() in agent.py. likes: as they can be said. birthday: the days until it, or None. free: no plan is made today. again: asked before in this call, so it says it in another way."""
    says, name, comma = SAYS[language], profile["name"], "، " if language == "ar" else ", "
    both = lambda parts: {"en": " and ", "fr": " et ", "ar": " و"}[language].join(parts)
    if topic == "name":
        return says["name"][again].format(name) if name else ""
    if topic == "age":
        return {"en": "You are {}!", "fr": "Tu as {} !", "ar": "عمرك {}!"}[language].format(age_words(profile["age"], language))
    if topic == "likes":
        return says["likes"].format(likes) if likes else ""
    if topic == "birthday":
        if birthday is None:
            return ""
        month, day = (int(part) for part in profile["birthday"].split("-")[1:])
        on = says["on"].format(day="1er" if language == "fr" and day == 1 else day, month=MONTHS[language][month - 1])
        return says["birthday"].format(when(birthday, language) if birthday <= 30 else on)
    if topic in ("homework", "exams"):
        rows = [f"{row['title']}{comma}{when(row['due_in_days' if topic == 'homework' else 'in_days'], language)}" for row in facts[topic][:3]]
        return says[topic].format(". ".join(rows)) if rows else says[f"no {topic}"]
    if topic == "activities":
        rows = [says["time"].format(row["title"], row["start"], row["end"]) for row in facts["fixed"][:3]]
        return says["activities"].format(both(rows)) if rows else says["no activities"]
    if topic == "bed":
        return says["bed"].format(profile["bed"])
    if topic == "plan":
        if free:
            return says["free"]
        if not plan or plan["status"] == "declined":
            return says["no plan"]
        if plan["status"] == "proposed":
            return LINES["open_waiting"][language][0]
        steps = [(step["title"], step["start"]) for step in plan["steps"] if not step.get("done")]
        if plan["opened"] or not steps:
            return LINES["open_done"][language][0]
        if plan["day"] > today:
            return says["tomorrow"].format(*steps[0])
        return " ".join([says["next"].format(*steps[0])] + [says["then"].format(*step) for step in steps[1:2]])
    if not name:
        return ""
    age = {"en": f"you are {age_words(profile['age'], language)}", "fr": f"tu as {age_words(profile['age'], language)}", "ar": f"عمرك {age_words(profile['age'], language)}"}[language]
    return " ".join([says["me"].format(both([name, age])), *([says["and likes"].format(likes)] if likes else []), says["told"]])
