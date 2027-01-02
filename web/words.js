// The words that Elvo says, big and in the dark blue of the logo, for a child who is only learning to read. Each word comes when it is heard, letter by letter, and the lilac spot behind the word of now opens and closes with Elvo's mouth.
// A long answer comes in short pieces, one after the other, and the words leave when Elvo has said them. The chat behind "Type" keeps everything.
(root => {
  const MOST = 60; // letters in one piece, about three lines
  const LINGER = 900, LEAVES = 350; // milliseconds that the last words stay, and that they need to go
  const EARLY = 0.06; // seconds that a word comes before its sound, because the eye needs a moment
  const OPEN = { aa: 1, ah: 0.9, oh: 0.9, oo: 0.7, ee: 0.6, closed: 0 }; // how far the mouth is open. The other shapes are between
  const LETTERS = /^[\p{Script=Latin}\p{N}\p{P}$+=<>°€£]+$/u; // Arabic and Hindi letters hold hands, so there the whole word moves
  let newest = null; // what is shown now: { box, stop }

  // Each word with its place in the text, its sentence and its piece. The sentences are found as in character.js.
  function wordsOf(text) {
    const sentences = [], words = [];
    let from = 0, piece = 0, used = 0;
    for (const sentence of text.match(/[^.!?।？！。؟]+[.!?।？！。؟]*|[.!?।？！。؟]+/gu) || []) { sentences.push({ from, to: from + sentence.length }); from += sentence.length; }
    const found = [...text.matchAll(/\S+/g)].map(({ 0: word, index }) => ({ word, at: index, sentence: sentences.findIndex(({ to }) => index < to) }));
    sentences.forEach((_, sentence) => {
      const mine = found.filter(one => one.sentence === sentence), long = mine.reduce((sum, { word }) => sum + word.length + 1, 0), parts = Math.ceil(long / MOST);
      if (used && used + long > MOST) { piece++; used = 0; }
      for (const one of mine) {
        if (parts > 1 && used >= long / parts) { piece++; used = 0; } // a long sentence in parts of the same length, so no word stands alone
        words.push({ ...one, piece }); used += one.word.length + 1;
      }
    });
    return { sentences, words };
  }

  // The second in which each word begins.
  function startsOf({ sentences, words }, mouths, end) {
    const times = root.characterTiming.timesOf(sentences, mouths, end);
    return words.map(({ at, sentence }) => { const [start, stop] = times[sentence], { from, to } = sentences[sentence]; return start + (at - from) / (to - from) * (stop - start); });
  }

  function draw(box, words, now) {
    const spans = words.map(({ word }) => {
      const span = document.createElement('span');
      span.className = `spoken ${now}`;
      if (LETTERS.test(word)) {
        const letters = [...word]; span.classList.add('by-letter');
        span.replaceChildren(...letters.map((letter, n) => { const i = document.createElement('i'); i.textContent = letter; i.style.setProperty('--n', (n / letters.length).toFixed(2)); return i; }));
      } else span.textContent = word;
      return span;
    });
    box.replaceChildren(...spans.flatMap((span, i) => i ? [document.createTextNode(' '), span] : [span]));
    return spans;
  }
  function begin(box) { newest?.stop(); box.classList.remove('leaving', 'long'); }

  // All words at once, for when there is no sound. They stay until the next ones.
  function show(box, text) { begin(box); newest = null; draw(box, wordsOf(text).words, 'heard'); box.classList.toggle('long', text.length > MOST * 1.3); } // long: it may scroll, see kids.css

  // The words come with the voice: { time, end, mouths }, as for perform() in character.js. stays: all of the text is there from the start and remains, such as the question on the board.
  // Gives a function for the end of the voice, true when all was said.
  function follow(box, text, voice, stays = false) {
    begin(box);
    const plan = wordsOf(text); if (!plan.words.length) return () => {};
    let known = '', starts, piece = -1, spans = [], first = 0, last = -1;
    const look = () => {
      const mouths = voice.mouths(), end = voice.end(), here = `${mouths.length} ${end}`, now = voice.time() + EARLY;
      if (here !== known) { known = here; starts = startsOf(plan, mouths, end); }
      const word = Math.max(last, starts.findLastIndex(start => start <= now)); // never back, also when more of the sound changes the times
      const part = stays ? 0 : plan.words[Math.max(0, word)].piece;
      if (part !== piece) { piece = part; const mine = stays ? plan.words : plan.words.filter(one => one.piece === part); first = plan.words.indexOf(mine[0]); spans = draw(box, mine, stays ? 'heard' : 'soon'); last = -1; }
      const shape = mouths.findLast(([at]) => at <= now)?.[1] ?? 'closed'; box.style.setProperty('--open', OPEN[shape] ?? 0.35);
      if (word === last) return;
      spans[word - first]?.style.setProperty('--long', `${Math.max(0.12, Math.min((starts[word + 1] ?? Infinity) - starts[word], plan.words[word].word.length * 0.09)).toFixed(2)}s`); // its letters come in the time that the voice needs for it
      last = word; spans.forEach((span, i) => { const at = first + i; span.classList.toggle('soon', !stays && at > word); span.classList.toggle('heard', stays || at <= word); span.classList.toggle('now', at === word); });
    };
    look();
    const timer = setInterval(look, 60), mine = newest = { box, stop() { clearInterval(timer); if (newest === mine) newest = null; if (stays) box.textContent = text; } };
    return said => {
      if (newest !== mine) return;
      clearInterval(timer);
      if (stays) return mine.stop();
      if (said) spans.forEach(span => { span.classList.remove('soon', 'now'); span.classList.add('heard'); });
      setTimeout(() => {
        if (newest !== mine) return;
        box.classList.add('leaving');
        setTimeout(() => { if (newest === mine) { newest = null; box.replaceChildren(); box.classList.remove('leaving'); } }, LEAVES);
      }, said ? LINGER : 0);
    };
  }
  // Tells `work` which word is heard now, by its number, for what moves with the words, such as the faces in the question how the child feels. Gives a function that ends it.
  function each(text, voice, work) {
    const plan = wordsOf(text); let last = -1;
    const look = () => {
      const now = voice.time() + EARLY, word = startsOf(plan, voice.mouths(), voice.end()).findLastIndex(start => start <= now);
      if (word > last) { last = word; work(word); }
    };
    const timer = setInterval(look, 60); return () => clearInterval(timer);
  }
  // For a line that asks and then names things, such as "How are you? Happy, sad, or angry? Tap a face!": the number of the thing that each word belongs to, or -1.
  function namesOf(text) {
    let name = 0;
    return wordsOf(text).words.map(({ word, sentence }) => { if (sentence !== 1) return -1; const mine = name; if (/[,،]$/.test(word)) name++; return mine; });
  }
  function clear(box) { if (newest?.box === box) newest.stop(); box.replaceChildren(); box.classList.remove('leaving'); }

  root.spokenWords = { show, follow, each, namesOf, clear, wordsOf, startsOf };
})(globalThis);
