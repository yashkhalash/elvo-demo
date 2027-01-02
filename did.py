"""Understands when the child says that a step of its plan is done, such as "I did it" or "I ate my snack", so it need not press the button. No AI is asked.
It also understands "let's start the next step", "I need more time" and "how much time is left?", see began(), wants_more() and asks_left().
Only clear words count. "I did not do it", "I want to do it" and "Did I do it?" change nothing and go to the AI."""

import re

from knows import simple

BEFORE = {"en": r"yes|yeah|yep|hey|hi|hello|ok|okay|so|and|now|well|look|see|elvo|elmo|alvo|uh|um|hmm|finally|please", "fr": r"oui|ouais|ok|et|alors|voilà|bon|regarde|elvo|euh|ça y est|enfin", "ar": r"نعم|اجل|حسنا|الان|يا|الفو|انا|لقد|قد|و"}
AFTER = {"en": r"now|already|elvo|elmo|alvo|today|too|please|yay|all", "fr": r"maintenant|déjà|elvo|aussi|tout|hourra", "ar": r"الان|يا|الفو|كلها|كله"}
IT = r"(?:it|this|that|them|this one|that one|(?:(?:this|that|the|my) )?(?:(?:current|next|first|last) )?(?:step|task|activity))"
# The child names no step, so it means the one that is next.
ALONE = {
    "en": rf"(?:(?:i|we)(?:'ve| have|'m| am| are)? |(?:it|this|that|{IT})(?:'s| is) )?(?:just |already |all )*(?:did {IT}|(?:done|finished|completed?)(?: (?:with )?{IT})?)|(?:i|we) (?:just |already )*(?:do|finish|complete) {IT} already|(?:please )?mark {IT}(?: as)? (?:done|finished|completed?)|{IT} (?:done|finished|completed?)",
    "fr": r"c'est (?:déjà )?(?:fait|fini|terminé)|je l'ai (?:déjà )?(?:fait|fini|terminé)|ça y est|(?:j'ai )?(?:déjà )?(?:fini|terminé)(?: (?:ça|(?:cette |l'|mon )étape))?|j'ai fait (?:ça|(?:cette |l')étape)|(?:l')?étape (?:finie|terminée|faite)",
    "ar": r"انتهيت(?: منها| منه)?|خلصت(?:ها|ه)?|(?:فعلت|عملت|انجزت|اكملت|انهيت)(?:ها|ه| هذه الخطوه| الخطوه)|(?:انجزت|اكملت|انهيت)|تم",
}
SHORT = {"en": r"i did", "fr": r"je l'ai fait|c'est fait", "ar": r"فعلت"}  # only when Elvo has just asked about the step
# The child names the step: how such a sentence begins or ends. STRONG says clearly that something is over, so more words may follow.
STRONG = {"en": r"did|done|finished|completed", "fr": r"fini|terminé|fait", "ar": r"انهيت|اكملت|انجزت|خلصت|انتهيت|عملت|فعلت"}
OTHER = {"en": r"ate|eaten|had|played|revised|studied|practi[sc]ed|rested|relaxed|trained|read|drew|drawn|made|learned|learnt|took|taken|wrote|written|packed|tidied|cleaned|washed",
         "fr": r"mangé|goûté|pris|joué|révisé|étudié|lu|dessiné|appris|écrit|rangé|lavé", "ar": r"اكلت|قرات|لعبت|راجعت|حللت|رسمت|كتبت|استرحت|درست"}
SAID = {
    "en": rf"(?:(?:i|we)(?:'ve| have|'m| am| are)? )?(?:just |already |now )*(?:{STRONG['en']}|{OTHER['en']})\b.*|.*\b(?:is |are )?(?:all )?(?:done|finished|completed?)",
    "fr": rf"(?:j'ai|on a|nous avons) (?:déjà |bien |tout )*(?:{STRONG['fr']}|{OTHER['fr']})\b.*|je me suis (?:bien )?reposée?.*|(?:fini|terminé)\b.*|.* (?:c'est |est |sont )?(?:faits?|finis?|finies?|terminée?s?)",
    "ar": rf"(?:{STRONG['ar']}|{OTHER['ar']})\b.*",
}
# With one of these words nothing was finished, or not now.
UNSURE = {
    "en": r"not|no|never|nothing|\w+n't|don|yet|want|wants|will|i'll|going|gonna|would|can|could|should|must|need|have to|when|if|how|what|why|who|where|which|did i|did we|did you|have i|before|later|tomorrow|yesterday|almost|nearly|half|until",
    "fr": r"n'\w+|ne|pas|jamais|rien|veux|vais|dois|faut|peux|avant|après|demain|hier|presque|moitié|si|quand|comment|pourquoi|qui|est ce|qu'\w+",
    "ar": r"لم|لن|لا|ليس|ليست|سوف|س\w*افعل|اريد|هل|متي|كيف|لماذا|قبل|بعد|غدا|امس",
}
NOT = {
    "en": rf"(?:i|we) (?:did not|didn't|have not|haven't)(?: yet)?(?: (?:do|done|finish|finished|complete|completed))?(?: {IT})?(?: yet)?|(?:i'm|i am) not (?:done|finished)(?: yet)?|not yet|(?:it|this|that)(?:'s| is)(?: not|n't) (?:done|finished|right|true)(?: yet)?|it isn't (?:done|finished)(?: yet)?|undo(?: {IT})?",
    "fr": r"pas encore|je (?:ne )?l'ai pas (?:encore )?(?:fait|fini|terminé)|(?:ce n'est|c'est) pas (?:encore )?(?:fait|fini|terminé|vrai)|je n'ai pas (?:encore )?(?:fini|terminé)|j'ai pas (?:encore )?(?:fini|terminé)",
    "ar": r"ليس بعد|لم (?:انته|انتهي|افعلها|افعله|انهها|اكملها|اخلص)(?: منها| منه)?(?: بعد)?",
}
NO = {"en": r"no|nope|oh|oops|sorry|wait|but|elvo", "fr": r"non|oups|pardon|attends|mais|elvo", "ar": r"لا|عفوا|انتظر|الفو|يا"}
SMALL = {word for words in ("i we i've i'm have has am is are it's a an the my our some of and with to for in at on it this that was been all just already now today time minutes little bit whole",
                            "j'ai je me suis on nous avons a ai est sont c'est l le la les un une des du de d mon ma mes et avec au aux à petit petite peu tout tous toute déjà bien pour temps",
                            "من في علي مع قليل قليلا كل وقت هذا هذه") for word in words.split()}
KINDS = {name: words.split() for name, words in {  # other words for a kind of step
    "snack": "snack eat ate eaten food fruit drink goûter goûté manger mangé اكلت وجبه خفيفه", "rest": "rest rested relax relaxed nap break repos reposé reposée pause راحه استرحت",
    "homework": "homework exercise exercises devoirs exercice exercices واجب واجبات تمارين حللت", "revision": "revise revised revision study studied practise practised practice practiced learned learnt révision révisé réviser étudié مراجعه راجعت درست",
    "sport": "sport sports training trained entraînement رياضه تدريب", "play": "play played game games jeu joué jouer لعب لعبت", "family": "family famille عائله"}.items()}


def stem(word):
    word = re.sub(r"^(?:وال|ال|بال)(?=..)", "", word) if "\u0600" <= word[0] <= "\u06ff" else re.sub(r"^(?:[ldj]|qu)'", "", word)
    return re.sub(r"(?:ing|ed|es|s|e)$", "", word) if len(word) > 3 and word[0] < "\u0600" else word


def content(text):
    return {stem(word) for word in simple(text).split() if word not in SMALL}


def wrapped(before, core, after="$^"):
    return rf"(?:(?:{before}) )*(?:{core})(?: (?:{after}))*"


def finished(question, steps, last="", now=None):
    """(language, number of the step, True when the child says nothing else) when the child finished one of these steps, else None. steps: those of the plan. last: what Elvo said before. now: the number of the step that was begun, which is the one that "it" means."""
    words, todo = simple(question), [i for i, step in enumerate(steps) if not step.get("done")]
    if not words or not todo or len(words) > 160 or "?" in question or "؟" in question:
        return None
    todo = sorted(todo, key=lambda i: i != now)
    for language in ALONE:
        if re.search(rf"(?<!\w)(?:{UNSURE[language]})(?!\w)", words):
            continue
        if re.fullmatch(wrapped(BEFORE[language], ALONE[language], AFTER[language]), words):
            return language, todo[0], True
        if re.fullmatch(wrapped(BEFORE[language], SHORT[language]), words) and last.rstrip().endswith(("?", "؟")) and content(steps[todo[0]]["title"]) <= content(last):
            return language, todo[0], True
        sentence = re.sub(rf"^(?:(?:{BEFORE[language]}) )+", "", words)
        if not re.fullmatch(SAID[language], sentence):
            continue
        strong = {stem(word) for word in re.findall(r"\w+", STRONG[language])} | {"complet"}
        sentence = re.sub(rf"(?: (?:{AFTER[language]}))+$", "", sentence)
        named, things = content(sentence) - strong, content(re.sub(rf"(?<!\w)(?:{OTHER[language]})(?!\w)", "", sentence)) - strong  # things: without "ate" or "played"
        others = {stem(word) for word in re.findall(r"\w+", OTHER[language])}  # "had" and "took" say nothing about the step
        for i in todo:
            title, kind = content(steps[i]["title"]), {stem(word) for word in KINDS.get(steps[i].get("kind"), ())}
            if named and named <= title | kind | others and (things & title or i == todo[0] and named & (title | kind)):
                return language, i, True
        if re.search(rf"(?<!\w)(?:{STRONG[language]})(?!\w)", sentence):
            for i in todo:
                title = content(steps[i]["title"])
                if title and title <= named:
                    return language, i, False  # the child tells more, so the AI answers that
    return None


def taken_back(question):
    """The language when the child says that the step is not done, else None. It counts only right after a step was marked."""
    words = simple(question)
    return next((language for language in NOT if re.fullmatch(wrapped(NO[language], NOT[language]), words)), None)


SAYS = {
    "en": (("Well done! {} is finished. Next comes {}, at {}.", "You did it! {} is done. After that comes {}, at {}.", "Nice work with {}! Now {} is next, at {}."), "Well done! {} is finished, and that was the last step. You did it all!", "Okay! {} is not finished yet. Tell me when you have done it."),
    "fr": (("Bravo ! {}, c'est fait. Ensuite, il y a {}, à {}.", "Tu as réussi ! {}, c'est fini. Après, il y a {}, à {}.", "Beau travail ! {}, c'est fait. La suite : {}, à {}."), "Bravo ! {}, c'est fait, et c'était la dernière étape. Tu as tout fini !", "D'accord ! {}, ce n'est pas encore fini. Dis-moi quand c'est fait."),
    "ar": (("أحسنت! أنهيت {}. بعدها {} في الساعة {}.", "لقد نجحت! انتهت خطوة {}. ثم تأتي {} في الساعة {}.", "عمل جميل! أنهيت {}. الخطوة التالية هي {} في الساعة {}."), "أحسنت! أنهيت {}، وكانت هذه آخر خطوة. لقد أكملت كل شيء!", "حسنًا! {} لم تنتهِ بعد. أخبرني عندما تنهيها."),
}


def praise(language, steps, step):
    """What Elvo says after this step of the plan was marked as done."""
    following = next((row for row in steps if not row.get("done")), None)
    return SAYS[language][0][step % 3].format(steps[step]["title"], following["title"], following["start"]) if following else SAYS[language][1].format(steps[step]["title"])


def opened_again(language, steps, step):
    return SAYS[language][2].format(steps[step]["title"])


# ---- the minutes of a step: begin it, get more time, and hear how much is left

THING = {"en": r"step|timer|plan|workflow|task|activity", "fr": r"étape|minuteur|plan|workflow|activité", "ar": r"خطوه|خطه|مؤقت|نشاط"}
BEGIN = {"en": r"(?:let's|let us|let me|can we|can i|shall we|i want to|we can|i will|i'll|i am|i'm|now) (?:start|begin|starting|beginning)|start|begin|starting", "fr": r"(?:on peut|je peux|je veux|je vais|on va) commencer|commence|commençons|(?:on|je) commence|lance|démarre", "ar": r"(?:هيا |دعنا |دعينا |اريد ان |هل )?(?:لنبدا|فلنبدا|نبدا|ابدا|ابداي)"}
LINK = {"en": r"with|the|my|our|this|that|next|first|current|new", "fr": r"avec|par|la|le|les|l'|mon|ma|mes|notre|cette|ce|prochaine|première|suivante", "ar": r"ب|مع|هذه|هذا|في"}
NOT_NOW = {"en": r"not|no|never|\w+n't|later|tomorrow|after|before|when|why|how|what|who|if|did", "fr": r"n'\w+|ne|non|pas|jamais|après|avant|demain|plus tard|quand|comment|pourquoi|qui|si", "ar": r"لم|لن|لا|ليس|بعد|قبل|غدا|متي|كيف|لماذا"}
YES = {"en": r"yes|yeah|yep|yup|sure|ok|okay|of course|i do|i am|i'm ready|i am ready|we are ready|ready|let's go|let's do it|go|let's start|let's begin|start|begin|now|please|elvo|come on", "fr": r"oui|ouais|ok|d'accord|bien sûr|vas y|allons y|on y va|c'est parti|je suis prête?|prête?|on commence|je commence|commençons|commence|go|maintenant|elvo", "ar": r"نعم|اجل|ايوه|حسنا|طيب|موافق|موافقه|هيا|هيا بنا|يلا|لنبدا|فلنبدا|نبدا|ابدا|انا|جاهز|جاهزه|مستعد|مستعده|الان|الفو|يا"}
MORE = {
    "en": r"(?:(?:(?:i|we) (?:still )?(?:need|want)|can (?:i|we) (?:have|get)|give me|please) )?(?:(?:a|some|just|little|bit|of|five|5|ten|10|few) )*(?:more|extra) (?:time|minutes?)|(?:i|we) (?:still )?need (?:more|longer|a (?:little |bit )+(?:longer|more))|one more minute",
    "fr": r"(?:j'ai (?:encore )?besoin (?:de |d')|je veux |il me faut |donne moi |laisse moi |je peux avoir )?(?:encore |un peu )*(?:plus de temps|de temps|du temps|(?:cinq|5|dix|10|quelques|un peu de) minutes(?: de plus| en plus)?)",
    "ar": r"(?:اريد |احتاج |احتاج الي |اعطني |اعطيني )?(?:المزيد من الوقت|مزيدا من الوقت|وقت(?:ا)? (?:اكثر|اضافي(?:ا)?|اطول)|(?:خمس |5 )?دقائق (?:اخري|اضافيه)|وقتا)",
}
A_LITTLE = {"en": r"(?:a )?(?:little )?(?:bit )?(?:longer|more)", "fr": r"encore(?: un peu)?|un peu", "ar": r"قليلا(?: بعد)?|بعد قليل"}  # only when Elvo has just asked
ASKS_TO_BEGIN = re.compile(r"\b(start|begin|ready|go|commenc\w*|prête?|part\w*)\b|نبدا|جاهز|مستعد|هيا")
LEFT = {"en": r"how (?:much time|many (?:more )?minutes|much longer|long)\b.*(?:left|have|remain\w*|still|more|longer|is it)|(?:is|are) (?:the|my) (?:time|minutes) (?:over|up)", "fr": r"(?:il (?:me )?reste )?combien (?:de|d') ?(?:temps|minutes)\b.*(?:reste|encore|ai je|j'ai).*|il reste (?:combien|encore combien).*|il (?:me )?reste combien.*", "ar": r"كم (?:بقي|تبقي|يتبقي|من الوقت|دقيقه|الوقت المتبقي).*"}
ROOM = {"en": r"yes|ok|okay|and|so|hey|elvo|please|but|no|not yet|wait|sorry|hmm|now", "fr": r"oui|ok|et|alors|elvo|s'il te plaît|mais|non|pas encore|attends|euh|maintenant", "ar": r"نعم|حسنا|و|يا|الفو|من فضلك|لكن|لا|ليس بعد|انتظر|الان"}
MINUTES = {"en": lambda n: f"{n} minute{'s' * (n != 1)}", "fr": lambda n: f"{n} minute{'s' * (n > 1)}", "ar": lambda n: {1: "دقيقة واحدة", 2: "دقيقتان"}.get(n, f"{n} {'دقائق' if n <= 10 else 'دقيقة'}")}
STILL = {"en": "You have {} left for {}. You are doing so well!", "fr": "Il te reste {} pour {}. Tu te débrouilles très bien !", "ar": "بقي لك {} من أجل {}. أنت تقوم بعمل رائع!"}


def began(question, steps, last=""):
    """(language, number of the step) when the child wants to begin a step of its plan now, else None. "Let's go!" alone counts only when Elvo has just spoken about the step that is next, because it may also mean a game."""
    words, todo = simple(question), [i for i, step in enumerate(steps) if not step.get("done")]
    if not words or not todo or len(words) > 100:
        return None
    for language in BEGIN:
        if re.search(rf"(?<!\w)(?:{NOT_NOW[language]})(?!\w)", words):
            continue
        if re.fullmatch(rf"(?:(?:{YES[language]}|{BEFORE[language]})(?: |$))+", words) and (not last.rstrip().endswith(("?", "؟")) or ASKS_TO_BEGIN.search(simple(last))) and content(steps[todo[0]]["title"]) and content(steps[todo[0]]["title"]) <= content(last):
            return language, todo[0]
        found = re.fullmatch(rf"(?:(?:{YES[language]}|{BEFORE[language]}) )*?(?:{BEGIN[language]}) ?(.*)", words)
        if not found or not found[1]:
            continue
        rest = re.sub(rf"(?: (?:{AFTER[language]}))+$", "", " " + found[1]).strip()
        if re.fullmatch(rf"(?:(?:{LINK[language]}) ?)*(?:ال)?(?:{THING[language]})(?: (?:{LINK[language]}|التاليه|الاولي|suivante))*", rest):
            return language, todo[0]
        named = content(re.sub(rf"(?<!\w)(?:{LINK[language]})(?!\w)", " ", rest) or "-")
        for i in todo:
            if named and named <= content(steps[i]["title"]):
                return language, i
    return None


def wants_more(question, asked=False):
    """The language when the child needs more time for the step that it does now, else None. asked: Elvo has just asked if the step is finished, so "no" means it too."""
    words = simple(question)
    return next((language for language in MORE if words and (re.fullmatch(wrapped(ROOM[language], MORE[language], ROOM[language]), words) or asked and (re.fullmatch(wrapped(NO[language], rf"{NOT[language]}|{A_LITTLE[language]}"), words) or re.fullmatch(rf"(?:(?:{NO[language]})(?: |$))+", words)))), None)


def says_yes(question):
    """The language of a plain yes, for when Elvo has just asked if the step is finished."""
    words = simple(question)
    return next((language for language in YES if words and re.fullmatch(rf"(?:(?:{YES[language]}|{BEFORE[language]}|i did|finished|done|fini|je l'ai fait|انتهيت)(?: |$))+", words)), None)


def asks_left(question):
    words = simple(question)
    return next((language for language in LEFT if 0 < len(words) <= 80 and re.fullmatch(wrapped(ROOM[language], LEFT[language], ROOM[language]), words)), None)


def still(language, title, seconds):
    """How much time is left, in whole minutes."""
    return STILL[language].format(MINUTES[language](max(1, round(seconds / 60))), title)
