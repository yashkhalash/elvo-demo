// Understands which feeling a child says in the window "How do you feel today?", such as "happy" or "I'm a bit sad". No AI is asked.
(root => {
  const SAYS = {
    happy: /happy|glad|good|fine|joie|joyeu(?:x|se)|contente?|heureu(?:x|se)|bien|سعيده?|سعاده|فرحانه?|مبسوطه?|جيده?|كويسه?/u,
    excited: /great|super|amazing|awesome|رائعه?|excited|energy|energetic|hyper|énergie|excitée?|en forme|متحمسه?|حماس|نشيطه?/u,
    calm: /calm|relaxed|peaceful|chill|ok|okay|calme|tranquille|détendue?|ça va|هاديه?|هادئه?|هدوء|مرتاحه?|بخير|عاديه?/u,
    tired: /tired|sleepy|exhausted|fatigue|fatiguée?|sommeil|crevée?|تعبانه?|متعبه?|تعب|نعسانه?|نعس/u,
    worried: /worried|worry|scared|afraid|nervous|anxious|souci|inqui[eè]te?|inquiétude|peur|stressée?|قلقه?|قلقانه?|خايفه?|خائفه?|خوف/u,
    sad: /sad|unhappy|lonely|crying|bad|triste|tristesse|pleure|seule?|حزينه?|حزن|زعلانه?/u,
    angry: /upset|angry|mad|furious|annoyed|colère|fâchée?|énervée?|furieu(?:x|se)|غضبانه?|غاضبه?|غضب|معصبه?/u,
  };
  const word = pattern => new RegExp(`(?<!\\p{L})(?:ال)?(?:${pattern.source})(?![\\p{L}])`, 'gu');
  const FEELS = Object.entries(SAYS).map(([mood, pattern]) => [mood, word(pattern)]);
  const NOT = word(/not|never|\p{L}+n't|pas|plus|jamais|لست|ليس|مش|مو|غير|لا/u); // then the other feeling may be meant, and the call finds out
  const OWN = word(/i|i'm|my|me|we|je|j'\p{L}+|moi|mon|ma|mes|انا|لست|عندي|اشعر|احس/u), CALL = /^(?:please )?(?:just |only )?(?:call|talk|skip)(?: elvo| now| please)?$|^not now$|^pas maintenant$|^ليس الان$|^(?:juste )?(?:appelle|appeler|parler)(?: elvo)?$|^(?:فقط )?اتصل(?:ي)?(?: فقط)?$/u;
  const SHORT = 6; // more words than this tell something that Elvo should answer

  // { mood, more, call }. mood: the feeling, or '' when it is not sure. more: the child told something, so the call begins with its words. call: it only wants to call.
  root.feelingOf = text => {
    const plain = text.toLowerCase().replace(/’/g, "'").replace(/[\u064b-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^\p{L}\p{M}\p{N}' ]+/gu, ' ').replace(/ +/g, ' ').trim();
    const found = FEELS.filter(([, pattern]) => plain.search(pattern) >= 0).map(([mood]) => mood), own = plain.search(OWN) >= 0, words = plain ? plain.split(' ').length : 0;
    const mood = found.length === 1 && plain.search(NOT) < 0 ? found[0] : '';
    return { mood, more: own && (mood ? words > SHORT : words > 2), call: CALL.test(plain) };
  };
})(globalThis);
