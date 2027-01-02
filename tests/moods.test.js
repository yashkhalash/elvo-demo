// Run with: node tests/moods.test.js. What a child says in the window "How do you feel today?"
const assert = require('node:assert'); require('../web/moods.js');
const is = (text, mood, more = false, call = false) => assert.deepEqual(feelingOf(text), { mood, more, call }, text);
for (const [mood, ...texts] of [
  ['happy', 'Happy', "I'm happy!", 'I feel good today.', 'Joie', 'Je suis contente', 'سعيدة', 'أنا سعيد!', 'السعادة'], ['excited', 'Great', "I'm great", 'Super', 'رائع', 'Excited!', "I'm so excited", "J'ai plein d'énergie", 'Énergie', 'حماس', 'أنا متحمس'],
  ['calm', 'Okay', 'بخير', 'calm', "I'm okay", 'Calme', 'ça va', 'هدوء', 'أنا هادئة'], ['tired', 'Tired.', 'I am a little bit tired', 'Fatigue', "J'ai sommeil", 'تعب', 'أنا تعبان'],
  ['worried', 'worried', "I'm scared", 'Je suis inquiète', "J'ai peur", 'قلق', 'أنا خائف'], ['sad', 'Sad', "I'm unhappy", 'Tristesse', 'Je suis triste', 'حزن', 'أنا حزينة'], ['angry', 'Upset', "I'm upset", 'Angry!', "I'm mad", 'Colère', 'Je suis fâché', 'غضب', 'أنا غاضب'],
]) for (const text of texts) is(text, mood);
is("I'm sad because my friend went away", 'sad', true); is("I'm not happy", '', true); is('Je ne suis pas content', '', true); is("I'm happy and a bit sad", '', true); is('My brother hits me', '', true); // the call begins with these words
for (const text of ['', 'Hmm', 'yes', 'the weather tomorrow', 'sadly', 'Great, happy, okay', 'madame']) is(text, ''); // nothing to choose, and nothing that is about the child
for (const text of ['Not now', 'Pas maintenant', 'ليس الآن', 'Just call', 'call Elvo', 'Appelle Elvo', 'اتصل']) is(text, '', false, true);
console.log('Elvo understands the feelings.');
