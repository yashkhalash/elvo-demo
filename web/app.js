// Live call, speech, and the buttons that set the character's moves, moods and mouth shapes.
(async () => {
  buttons.draw();
  const fileUrl = globalThis.fileUrl || (name => name); // see faces.js
  // Asked for at once, together with the sign-in, because each answer of a far server takes a moment.
  const texts = Promise.all(['lines.json', 'lessons.json'].map(file => fetch(fileUrl(file)).then(r => r.json())));
  texts.catch(() => {}); // handled below
  const asked = fetch('api/status').then(r => r.json()).catch(() => ({}));
  const me = await family.ready; // the sign-in, when this server has families. See family.js
  const $ = id => document.getElementById(id);
  const MODES = { idle: 'Resting', listening: 'Listening', thinking: 'Thinking', talking: 'Talking' };
  const MOODS = { happy: 'Happy', excited: 'Excited', caring: 'Caring', surprised: 'Surprised' };
  const MOUTHS = { closed: 'Closed', aa: 'aa', ah: 'ah', ee: 'ee', oh: 'oh', oo: 'oo', fv: 'f v', ll: 'l', ss: 's', rr: 'r', kk: 'k' };
  const TALK = ['ah', 'll', 'oh', 'closed', 'ee', 'ss', 'aa', 'rr', 'oo', 'closed', 'fv', 'aa', 'kk', 'oh', 'closed', 'closed'];
  const TOUR = [ // move, mood, seconds, gesture. The Blender character has a list of its own
    ['idle', 'happy', 2.6, 'wave'], ['listening', 'happy', 2.2], ['thinking', 'happy', 2.2], ['talking', 'happy', 3],
    ['talking', 'excited', 3], ['idle', 'surprised', 2], ['talking', 'caring', 3], ['idle', 'happy', 2.4, 'wave'],
  ];
  const RING = 2300, ONE_RING = 1200; // milliseconds from one ring to the next, and how long one sounds. The call is answered after the first or the second
  const FACE = { x: 20, y: -385, r: 400 }; // the face in the Rive character's picture, measured from its middle
  let character, tourTimer = null;
  // Said on the home page, one after another, until the child calls. The first is the hello. Elvo cannot hear yet, so these are
  // things to play along with, not questions that need an answer. Each is bought from ElevenLabs once and saved in fixed_lines/.
  // Said when the child is quiet for a while in a call, because it may be reading or thinking. Twice at most, then Elvo waits
  // silently. Quiet time costs nothing: no sound is sent anywhere until the child speaks, and these lines are recorded.
  const QUIET = [45000, 180000]; // milliseconds without a word before each of the two waiting lines
  const WORKING = [120000, 300000]; // the same while the child does the exercise of a lesson
  const CODES = { English: 'en', French: 'fr', Arabic: 'ar', Hindi: 'hi', Gujarati: 'gu' };
  const OWN = { en: 'English', fr: 'Français', ar: 'العربية', hi: 'हिन्दी', gu: 'ગુજરાતી' }; // each language in its own words
  let lang = 'en', spoken = ['en'], languages = spoken; // the language chosen for the call, the ones this server speaks, and the ones this child may choose from. The call stays in it, so English is never taken for French
  const RESTS = [5, 12, 25]; // seconds of quiet after a line: the first time through the list, the second, and later
  let sound = null, speech = null, resting = ''; // audio player, the line being fetched or played, the note between lines

  // A silent stand-in for speech: a new mouth shape every 110 ms.
  const pretendTalk = () => TALK[Math.floor(performance.now() / 110) % TALK.length];

  let fullBody = true, walk = null; // walk: Elvo's steps in a call, see walk.js
  const press = (group, name) => { for (const b of $(group).children) b.setAttribute('aria-pressed', String(b.dataset.name === name)); };
  function setMode(name, talk = pretendTalk) {
    stopSmile(); walk?.mode(name);
    character.setMode(name); character.followMouth(name === 'talking' ? talk : null);
    if (name !== 'thinking') dots.remove();
    $('state').textContent = MODES[name]; press('mode', name); press('mouth', name === 'talking' ? null : 'closed');
    if (name === 'idle' || name === 'listening') smileLater();
  }
  let mood = 'happy';
  function setMood(name) { mood = name; character.setMood(name); press('mood', name); }

  // A big smile now and then while Elvo rests or listens, and after talking. After a joke it is a laugh.
  // Never when the talk is about something sad, and not among the test buttons.
  const FUNNY = /haha|هاها|हाहा|હાહા/iu;
  let smiling = false, smileTimer = null;
  function smileLater() { smileTimer = setTimeout(smile, 4000 + Math.random() * 4000); }
  function smile(laugh = false) {
    if (speech || tourTimer || mood === 'caring' || $('stage').dataset.view === 'controls') return;
    stopSmile(); smiling = true;
    const start = performance.now();
    character.setMood('excited'); if (laugh) character.gesture('giggle');
    character.followMouth(() => laugh && performance.now() - start < 1400 && Math.floor((performance.now() - start) / 140) % 2 === 0 ? 'ah' : 'ee');
    smileTimer = setTimeout(() => { stopSmile(); smileLater(); }, laugh ? 3200 : 2200);
  }
  function stopSmile() {
    clearTimeout(smileTimer);
    if (smiling) { smiling = false; character.followMouth(null); character.setMood(mood); }
  }
  function setMouth(name) { setMode('idle'); character.setMouth(name); press('mouth', name); }

  function stopTour() { clearTimeout(tourTimer); tourTimer = null; $('show').textContent = 'Play all moves'; $('show').setAttribute('aria-pressed', 'false'); }
  function tour(step = 0) {
    const steps = character.tour || TOUR;
    if (step === steps.length) return stopTour();
    const [mode, mood, seconds, gesture] = steps[step];
    setMode(mode); setMood(mood); if (gesture) character.gesture(gesture);
    $('show').textContent = 'Stop'; $('show').setAttribute('aria-pressed', 'true');
    tourTimer = setTimeout(tour, seconds * 1000, step + 1);
  }

  let voiceMeter = null, volume = null, speaker = null; // speaker: the button Sound turns only this off, so the mouth of Elvo still moves and its words still show
  let tapeReady = null;
  function wakeSound() {
    if (!sound) { sound = new AudioContext(); voiceMeter = sound.createAnalyser(); volume = sound.createGain(); speaker = sound.createGain(); volume.connect(speaker); speaker.connect(sound.destination); volume.connect(voiceMeter);
      tapeReady = sound.audioWorklet.addModule(fileUrl('tape.js')); tapeReady.catch(() => {}); }
    sound.resume();
  }

  // How loud the sound is now, from 0 to 1.
  function loudness(meter) {
    const wave = new Float32Array(1024); meter.getFloatTimeDomainData(wave);
    return Math.sqrt(wave.reduce((sum, x) => sum + x * x, 0) / wave.length);
  }

  // The mouth shape for this moment of the sound. mouths is [[start second, shape], ...] in time order.
  function mouthAt(mouths, seconds) {
    let shape = 'closed';
    for (const [start, name] of mouths) { if (start > seconds) break; shape = name; }
    return shape;
  }

  // The same while the voice is heard. Without shapes for this moment the loudness moves the mouth, so Elvo never talks with a still face.
  function mouthOf(mouths, seconds) {
    if (mouths.length && seconds <= mouths.at(-1)[0] + 0.3) return mouthAt(mouths, seconds);
    return loudness(voiceMeter) > 0.015 ? pretendTalk() : 'closed';
  }

  // Reads one JSON object per line, as they arrive.
  async function* lines(body) {
    const reader = body.pipeThrough(new TextDecoderStream()).getReader();
    let text = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      text += value;
      const ready = text.split('\n'); text = ready.pop();
      for (const line of ready) yield JSON.parse(line);
    }
  }

  // The small sound of small.py: each letter says how far a sample is from what the two before it promise. One for each line, because a piece goes on where the last one ended.
  const STEPS = [7]; while (STEPS.at(-1) < 32767) STEPS.push(Math.min(32767, Math.floor(STEPS.at(-1) * 11 / 10) + 1));
  const LETTER = new Uint8Array(128); [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'].forEach((letter, i) => { LETTER[letter.charCodeAt(0)] = i; });
  function unpacker() {
    let last = 0, before = 0, at = 0;
    return text => {
      const samples = new Float32Array(text.length);
      for (let i = 0; i < text.length; i++) {
        const letter = LETTER[text.charCodeAt(i)], size = letter & 31, move = (2 * size + 1) * STEPS[at] >> 5, guess = 44 * last - 14 * before >> 5;
        before = last; last = Math.max(-32768, Math.min(32767, letter & 32 ? guess - move : guess + move));
        at = Math.max(0, Math.min(STEPS.length - 1, at + (size < 8 ? -1 : 1 + Math.floor((size - 8) / 3)))); samples[i] = last / 32768;
      }
      return samples;
    };
  }
  async function decode({ audio, format }, unpack) {
    const own = samples => { const result = sound.createBuffer(1, samples.length, Number(format.split('_')[1])); result.copyToChannel(samples, 0); return result; };
    if (format.startsWith('small_')) return own(unpack(audio));
    const { buffer } = Uint8Array.from(atob(audio), c => c.charCodeAt(0));
    if (format === 'file') return sound.decodeAudioData(buffer);
    return own(Float32Array.from(new Int16Array(buffer), x => x / 32768)); // such as pcm_24000
  }

  function stopSpeech(finished = false) {
    if (!speech) return;
    const { request, sources, done, spoken } = speech; speech = null;
    spoken?.(finished); // the words leave
    request.abort(); for (const source of sources) source.stop();
    $('speak').disabled = false; $('stop').disabled = true;
    setMode('idle'); done(finished);
  }

  // Says the text. Gives true when it was said to the end, false when it was stopped or failed.
  // `kept`: an empty list is filled with the sound, and a full one is played again without asking the server.
  // The server also keeps these lines, so ElevenLabs is asked only once for all visits.
  function speak(text, kept, mood) {
    return new Promise(done => { say(text, done, kept, mood); });
  }
  let recordings = ''; // the voice of the recorded lines, from the status. Part of their address, so the browser keeps them for the next visit
  async function* askSpeech(text, signal, keep, mood) {
    let reply = keep && recordings ? await fetch(`api/line?v=${recordings}&text=${encodeURIComponent(text)}`, { signal }).catch(() => null) : null;
    if (!reply?.ok) reply = await fetch('api/speak', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, keep, mood, small: true }), signal,
    }).catch(error => { throw signal.aborted ? error : new Error('Something went wrong'); });
    if (!reply.ok) throw new Error((await reply.json()).error);
    const unpack = unpacker();
    for await (const part of lines(reply.body)) {
      if (part.error) throw new Error(part.error);
      yield { audio: await decode(part, unpack), mouths: part.mouths };
    }
  }
  // Lines that are fetched before they are said, such as the hello while it rings, so the voice begins at once.
  const early = new Map();
  // Gives a promise for the moment when its first sound is here, or when it failed.
  function prepare(text, keep, mood) {
    if (!sound || early.has(text) || keep && said.get(text)?.length) return early.get(text)?.begun;
    const line = { parts: [], over: false, failed: null, stop: new AbortController(), wake() {} };
    early.set(text, line);
    return line.begun = new Promise(begun => (async () => {
      try { for await (const part of askSpeech(text, line.stop.signal, keep, mood)) { line.parts.push(part); line.wake(); begun(); } } catch (error) { line.failed = error; }
      line.over = true; line.wake(); begun();
    })());
  }
  function forget() { for (const line of early.values()) line.stop.abort(); early.clear(); }
  async function* fetchSpeech(text, signal, keep, mood) {
    const line = early.get(text); early.delete(text);
    if (!line || line.failed) { yield* askSpeech(text, signal, keep, mood); return; }
    signal.addEventListener('abort', () => line.stop.abort());
    for (let i = 0; ;) {
      if (i < line.parts.length) yield line.parts[i++];
      else if (line.failed) throw line.failed;
      else if (line.over) return;
      else await new Promise(done => { line.wake = done; });
    }
  }
  // Says several lines as one, such as the hello of a call: recorded lines and lines for this child. The silence at the end of each is cut off, so no break is heard between them.
  function sayAll(parts, mood) { return new Promise(done => { say(parts.map(part => part.text).join(' '), done, null, mood, parts); }); }
  async function* joined(parts, signal, mood) {
    let begin = 0, before = [];
    for (const [i, part] of parts.entries()) {
      const kept = part.fixed ? keptLine(part.text) : null, all = [], last = i === parts.length - 1;
      let mouths = [], held = null, length = 0; part.at = begin;
      const ready = audio => { length += audio.duration; return { audio, mouths: [...before, ...mouths.map(([at, shape]) => [at + begin, shape])] }; };
      for await (const piece of kept?.length ? kept : fetchSpeech(part.text, signal, part.fixed, mood)) {
        all.push(piece); mouths = piece.mouths || mouths;
        if (held) yield ready(held);
        held = piece.audio;
      }
      if (held) yield ready(last ? held : withoutEnd(held));
      if (kept && !kept.length) kept.push(...all);
      before = [...before, ...mouths.filter(([at]) => at <= length).map(([at, shape]) => [at + begin, shape])]; begin += length;
    }
  }
  // The sound without the silence at its end. A short breath stays.
  function withoutEnd(audio) {
    const samples = audio.getChannelData?.(0); if (!samples) return audio;
    let end = samples.length; while (end && Math.abs(samples[end - 1]) < 0.008) end--;
    end = Math.min(samples.length, end + Math.round(audio.sampleRate * 0.12));
    const short = sound.createBuffer(1, end, audio.sampleRate); short.copyToChannel(samples.subarray(0, end), 0); return short;
  }
  async function say(text, done, kept, mood, lines) {
    stopTour(); stopSpeech(); subtitle(text); setMode(call && !kept && !lines ? 'thinking' : 'idle'); // it thinks only about an answer
    const mine = speech = { request: new AbortController(), sources: [], done, text, fixed: Boolean(kept), lines };
    $('speak').disabled = true; $('stop').disabled = false;
    note(); if (!call) $('state').textContent = 'Getting ready';
    try {
      // Started inside the click, because browsers block sound that starts later.
      wakeSound();
      let mouths = [], length = 0, begin = 0, next = 0, playing = 0, complete = false;
      const finish = () => { if (speech === mine && complete && !playing) stopSpeech(true); };
      const parts = [];
      for await (const part of lines ? joined(lines, mine.request.signal, mood) : kept?.length ? kept : fetchSpeech(text, mine.request.signal, Boolean(kept), mood)) {
        if (speech !== mine) return;
        const { audio } = part; mouths = part.mouths || mouths; parts.push(part); // the later parts of a piece have none of their own
        const source = sound.createBufferSource();
        source.buffer = audio; source.connect(volume);
        source.onended = () => { playing--; finish(); };
        const start = Math.max(next, sound.currentTime + (next ? 0.02 : 0.1)); // straight after the piece before
        if (next) begin += start - next; // the next piece came late, so the mouth waits too
        else begin = start + (sound.outputLatency || 0); // when the first sound is heard
        source.start(start); next = start + audio.duration; length += audio.duration; playing++;
        mine.sources.push(source);
        if (mine.sources.length === 1) {
          const time = mine.time = () => sound.currentTime - begin; // the second of the speech that is heard now
          const heard = { time, end: () => complete ? length : 0, mouths: () => mouths }, box = place(text);
          setMode('talking', (ahead = 0) => mouthOf(mouths, time() + ahead)); character.perform(text, heard);
          if (naming) { const name = naming, names = spokenWords.namesOf(text); mine.spoken = spokenWords.each(text, heard, word => name(names[word])); }
          if (box) mine.spoken = spokenWords.follow($(box), text, heard, box === 'board-caption');
        }
      }
      if (kept && !kept.length) kept.push(...parts); // only a whole line is kept
      complete = true; finish();
    } catch (error) {
      if (speech !== mine) return; // stopped on purpose
      const box = place(text); stopSpeech(); note(error.message);
      if (box && box !== 'board-caption') spokenWords.show($(box), text); // without the voice they can still be read
    }
  }

  // ---- live call

  const TICK = 50, SPEECH = 100, INTERRUPT = 150, LONGEST = 15000, BEFORE = 400; // milliseconds
  const PAUSE = 500; // milliseconds of quiet before the words are sent. A child who goes on while they are being read is still heard as one, see watchCutIn
  const EARLY = 150; // milliseconds of silence before the words are already sent, to be read during the rest of the pause. Thrown away if the child goes on
  const VOICE = 0.5; // how clear a voice must be, from 0 to 1. Higher ignores more noise, but may miss a soft voice
  const SOFTEST = 0.003; // the quietest sound that can be a child talking. Many microphones are soft, so noise is told by its pitch instead
  const CHILD = 0.4; // words whose loudest moment is softer than this share of the child's own voice come from somebody further away, such as people in the room or the television. Lower hears a child who moves away, but also more of the others
  const GOES_ON = 0.3; // after the child began, a voice softer than this share of its words is somebody else. Elvo does not wait for them, and they are made silent in what is sent on
  const LOOK = 0.25; // seconds of sound that wait before they are sent, to see if the child goes on. So much before its voice is sent too
  const READY = 'Just talk, I am listening'; // shown while Elvo waits for the child, so nobody looks for a button
  const READING = 'Write to me, I am waiting'; // the same while the child types. The microphone is off then
  let call = null, history = [], turn = null;
  let chat = []; // [who, text] of every message in the chat of this call
  let mic = null; // { stream, meter, muted, levels, floor, near, leak, tape, length }: tape holds the last seconds of sound, near is how loud the child was, best the same without forgetting, and pitch how high its voice is, in Hertz
  let ear = null; // what the child is saying now: { from, spoken, sure, quiet, age, loud, run }. from is its place on the tape, run counts the ticks with a voice in a row
  let cutIn = null; // the same, while the child may be starting to talk over the character
  let hearing = null; // what is being turned into text now
  let holding = null; // what is said while "Hold to talk" is pressed, like ear
  let tongue = ''; // the language the child spoke last in this call. It helps when the next words are short or unclear
  let raised = null; // the timer that lowers the hand when nothing is said
  let echo = 0; // how loud the character was just now
  let ticked = 0, passed = TICK; // when tick() ran last, and the milliseconds since then. On a busy computer it runs late, and the child must not wait longer for that

  // "Stop" in the languages we know. It ends the talking, and gets no answer. Other languages go to the AI.
  const STOP = new Set(('stop stopp wait quiet enough hush shush shh pause shut halt para basta silencio arrête arrêtez chut قف توقف توقفي كفى اسكت اسكتي ' +
    'रुको रुक रुकिए रुकिये बस चुप ठहरो स्टॉप બસ રોકો રોકાઓ થોભો ચૂપ ઊભા ઉભા સ્ટોપ').split(' '));
  const POLITE = new Set(('please talking now it ok okay hey be up just a moment minute no por favor ' +
    'जाओ जाइए करो हो अब प्लीज़ प्लीज જાઓ રહો થાઓ કરો હવે પ્લીઝ').split(' '));
  function meansStop(text) {
    const words = text.toLowerCase().match(/[\p{L}\p{M}]+/gu) || [];
    return words.some(word => STOP.has(word)) && words.every(word => STOP.has(word) || POLITE.has(word));
  }

  function show(view) {
    for (const id of ['home', 'call', 'controls']) $(id).hidden = id !== view;
    $('stage').dataset.view = view;
    $('stage').classList.toggle('full', view === 'call' && fullBody); walk?.home();
  }
  function note(text) { for (const id of ['note', 'call-note']) $(id).textContent = text || resting; }

  // Three dots in the chat while Elvo thinks about its answer, see step(). Not while only its voice is on the way.
  const dots = document.createElement('div');
  dots.className = 'line friend dots'; dots.ariaHidden = 'true'; dots.innerHTML = `<span class="pic">${buttons.picture('elvo')}</span><p><i></i><i></i><i></i></p>`;
  function newest() { $('log').scrollTop = ($('log').lastElementChild?.offsetTop ?? 0) - 14; } // a long message shows from its first word
  function bubble(who, text) {
    const line = document.createElement('div'), face = document.createElement('span'), p = document.createElement('p');
    line.className = `line ${who}`; face.className = 'pic'; face.ariaHidden = 'true'; face.innerHTML = who === 'child' ? buttons.you() : buttons.picture('elvo');
    p.dir = 'auto'; p.textContent = text; line.append(face, p);
    dots.remove(); $('log').append(line); newest(); chat.push([who, text]);
    if (who === 'child') $('said').textContent = text;
    spokenWords.clear($('answer')); // what Elvo says comes there with its voice, see say()
  }

  // In a call everything that Elvo says can be read too, also the waiting lines and the praise in a lesson. Not twice, when it is there already.
  function subtitle(text) {
    const [who, last] = chat.at(-1) || [], there = who === 'friend' && last.includes(text) || !$('board').hidden && $('board-caption').textContent === text;
    if (call?.connected && !there) bubble('friend', text);
  }

  // Where the words of Elvo are shown while it says them: on the board when they are there, in the call, or in the bubble of the home page.
  let naming = null; // gets the number of each thing that Elvo names, while it asks in a window. The window has the words itself, see askAloud()
  function place(text) {
    if (naming) return '';
    if (call) return !$('board').hidden && $('board-caption').textContent === text ? 'board-caption' : 'answer';
    return $('stage').dataset.view === 'home' ? 'invite' : '';
  }

  // The board shows what is easier to see than to hear, such as a sum. It stays until the next one or the end of the call.
  function board(text = '') { lessons?.clear(); drawBoard({ text }); }
  function drawBoard({ text = '', caption = '', aloud = false, next = false, choices = [], wrong = [] }) {
    $('board').hidden = !text; $('board-text').textContent = text; $('board-caption').textContent = caption;
    $('aloud').hidden = !aloud; $('next').hidden = !next;
    $('choices').replaceChildren(...choices.map(key => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = key; b.disabled = wrong.includes(key);
      b.onclick = () => { if (!call?.connected) return; quiet(); wakeSound(); call.silent = 0; lessons.choose(key); };
      return b;
    }));
    newest(); // the chat box gets smaller or bigger with the board
  }

  // Closing the board also ends the lesson on it. An ordinary answer that only shows something there is still said to its end.
  function closeBoard() {
    if (lessons.teaching() || lessons.working()) quiet();
    board(); if (call) { call.silent = 0; listen(); }
  }

  // True when Elvo must not hear the room: without a microphone, when it is muted, and while the child types.
  const deaf = () => !mic || mic.muted || !$('typing').hidden;
  // Stops thinking, talking and listening.
  function quiet() {
    if (turn) { turn.abort(); turn = null; }
    lessons?.stop(); dropEarly(ear); ear = null; holding = null; showHold(); dropCutIn(); stopSpeech(); setMode('idle');
  }

  function showHold() {
    $('hold').setAttribute('aria-pressed', String(!!holding)); buttons.say($('hold-text'), holding ? 'letgo' : 'hold');
  }
  function micReady() {
    if (!call?.connected) return false;
    if (!mic) { note(micHelp()); return false; }
    if (!$('typing').hidden) typing(false); // the child wants to talk now
    if (mic.muted) mute();
    return true;
  }
  // Hold to talk: listens from the press until the button is let go, however noisy the room is.
  // Nobody has to use it: Elvo listens by itself all the time, also after a hold.
  function holdStart() {
    if (holding || !micReady()) return;
    lowerHand(); quiet(); note(); wakeSound();
    holding = begin(); showHold(); setMode('listening');
  }
  function holdEnd() {
    const mine = holding;
    if (!mine || mine.over) return;
    mine.over = true;
    setTimeout(() => { // the end of the last word is still on its way
      if (holding !== mine) return;
      holding = null; showHold();
      if (mine.age < 400) return listen(); // only a tap: just go on listening
      hear(mine, true);
    }, 200);
  }

  // Raise hand: Elvo stops, looks at the child and listens to one thing. The hand goes down when the child has spoken.
  function raiseHand() {
    if (raised) return lowerHand();
    if (!micReady()) return;
    if (speech || turn || lessons.teaching()) quiet();
    note(); wakeSound(); character.gesture('nod');
    raised = setTimeout(() => { if (!ear?.spoken) lowerHand(); }, 10000);
    $('raise').setAttribute('aria-pressed', 'true');
    listen(); $('state').textContent = 'Yes? I am listening';
  }
  function lowerHand() {
    if (raised && ear) $('state').textContent = READY;
    clearTimeout(raised); raised = null; $('raise').setAttribute('aria-pressed', 'false');
  }

  async function post(path, type, body, signal, headers) {
    const reply = await fetch(path, { method: 'POST', headers: { 'Content-Type': type, ...headers }, body, signal })
      .catch(error => { throw signal.aborted ? error : new Error('Something went wrong'); });
    const answer = await reply.json();
    if (!reply.ok) throw Object.assign(new Error(answer.error), { status: reply.status, wait: answer.wait });
    return answer;
  }

  // A line that is recorded. When a group has more of them, they take turns, so Elvo does not say the same thing each time.
  const turns = {};
  function fixedLine(group, code = language()) { const all = LINES[group]?.[code] || LINES[group]?.en || []; turns[group] = (turns[group] ?? -1) + 1; return all[turns[group] % all.length]; }

  // True for a problem that is not the fault of the question: the AI is busy, its limit is reached or the internet is away.
  const passes = error => !error.status || error.status === 429 || error.status >= 500;
  // Runs one step of the call that Stop can cancel. Gives nothing if it was cancelled or failed. `failed` says what happens then in a call, see rests().
  async function step(work, failed) {
    const mine = turn = new AbortController(); asking = null;
    note(); setMode('thinking'); $('log').append(dots); newest();
    try {
      const result = await work(mine.signal);
      if (turn === mine) { turn = null; return result; }
    } catch (error) {
      if (turn !== mine) return; // stopped on purpose
      turn = null; setMode('idle');
      const words = fixedLine('sorry'), passing = passes(error);
      if (failed && passing && call?.connected) { console.warn(error.message); return failed(); }
      if (words && passing && call?.connected && !missed++) { console.warn(error.message); await sayFixed(words); listen(); return; }
      note(error.message); setTimeout(listen, 1500);
    }
  }
  let missed = 0; // how often the words of the child could not be read since the last answer. After the first time Elvo only asks the child to say it again, then the problem is shown too

  // When the AI does not answer, the child has done nothing wrong and need not ask again. Elvo says that it thinks a little more, and asks the AI once more by itself.
  const PATIENCE = 15, SLOW = 3000; // seconds that a child may wait for this: when it takes longer, Elvo rests at once. And the milliseconds of silence after which it says that it still thinks
  let rested = 0; // the questions without an answer since the last one that had one
  async function patiently(ask, signal) {
    let told = null; // said only once for each question
    const think = async () => {
      await sayFixed(fixedLine('thinking'));
      if (!signal.aborted && call?.connected) { setMode('thinking'); $('log').append(dots); newest(); }
    };
    const slow = setTimeout(() => { if (!signal.aborted && call?.connected && !speech && !cutIn) told = think(); }, SLOW);
    try {
      const reply = await ask(signal);
      clearTimeout(slow); await told; return reply;
    } catch (error) {
      clearTimeout(slow);
      if (signal.aborted || !call?.connected || !passes(error) || (error.wait ? error.wait > PATIENCE : rested)) { await told; throw error; }
      console.warn(error.message);
      const ready = new Promise(done => setTimeout(done, (error.wait || 1) * 1000 + 300));
      await (told || think());
      if (signal.aborted) throw error;
      await ready;
      return ask(signal); // a stopped one is not sent
    }
  }
  // No answer for now. Elvo says so kindly, without the words of the problem, and the first time it shows the lessons, which need no AI. A child who does not feel well is not sent to a lesson.
  const LOW = ['tired', 'worried', 'sad', 'angry', 'frustrated', 'discouraged'];
  async function rests() {
    const words = LINES.tired[language()] || LINES.tired.en, mine = call, first = !rested++;
    setMood(LOW.includes(mine.feeling) ? 'caring' : 'happy');
    const finished = await sayFixed(words[first ? 0 : 1]);
    if (call !== mine) return;
    if (first && finished && !turn && !lessons.working() && $('typing').hidden && !LOW.includes(mine.feeling)) pickLesson(); else listen();
  }

  let asking = null; // the question that Elvo is thinking about
  // `language` is known when the child spoke, not when the text was typed.
  async function ask(text, language) {
    text = text.trim().slice(0, 300);
    if (!text) return;
    if (call) call.silent = 0;
    quiet(); wakeSound(); bubble('child', text);
    if (meansStop(text)) return listen();
    if (lessons.hears(text)) return; // an answer that is known here, without the AI
    if (family.unwrap?.(text)) return listen(); // "open the gift": Elvo opens it itself
    const lesson = lessons.wanted(text, LESSONS, CODES[language] || lang);
    if (lesson) return startLesson(lesson);
    history = [...history, { role: 'user', text }].slice(-12); // kept even if the child goes on talking before the answer
    return answer(language);
  }
  // Elvo answers the last thing that the child said. `again`: a noise had stopped the first try, see hear(). That happens only once for each question.
  async function answer(language, again = false) {
    const about = lessons.about(); // sent only with this question, so the chat stays short
    const messages = [...history.slice(0, -1), ...(about ? [{ role: 'assistant', text: about }] : []), history.at(-1)].slice(-12);
    const thinking = step(signal => patiently(stop => post('api/chat', 'application/json', JSON.stringify({ messages, language, lang: CODES[language] || lang, now: family.now(), speak: true, lesson: Boolean(about) || undefined }), stop), signal), rests); // speak: the server begins with the voice at once
    asking = again ? null : { language };
    const reply = await thinking;
    if (!reply) return;
    asking = null; missed = rested = 0;
    if (call && reply.feeling) call.feeling = reply.feeling; // the lessons follow it
    if (reply.planning) family.hurry(); // the agent is making a plan
    if (reply.running) family.ran(reply.running); // the child began a step of the plan, or wants more time for it
    if (reply.step) family.stepped(reply.step, reply.gifts); // the child said that a step of the plan is done
    history = [...history, { role: 'assistant', text: reply.text }];
    bubble('friend', reply.text); setMood(reply.mood); if (reply.board && !lessons.choosing()) board(reply.board);
    const finished = await speak(reply.text, undefined, reply.mood);
    if (reply.step?.done && finished && family.present?.()) return; // the last step: the gift comes after the words
    listen();
    if (finished) smile(FUNNY.test(reply.text));
  }

  // Listens until the child has spoken and then paused.
  function listen() {
    if (!call?.connected || turn || speech || holding) return;
    if (!$('typing').hidden) { if ($('state').textContent !== READING) { setMode('listening'); $('state').textContent = READING; } return; }
    if (deaf() || ear) return;
    ear = cutIn?.sure ? cutIn : begin(); // the child may have begun just before the character finished
    dropCutIn();
    if ($('state').textContent !== READY) { setMode('listening'); $('state').textContent = READY; }
  }
  function begin() { return { from: mic.length, spoken: 0, sure: 0, quiet: 0, age: 0, loud: 0, run: 0, pitches: [] }; }
  function startsNow(talk) { talk.from = Math.max(0, mic.length - BEFORE / 1000 * sound.sampleRate); } // a little earlier, for the first letter

  // The tape from one place until now, as 16-bit samples behind `head` empty bytes. 16,000 samples a second are enough for speech.
  // `talk`: what others say in the pauses of the child is made silent. `wait`: the newest seconds are left for the next piece.
  function samples(from, head = 0, talk = null, wait = 0) {
    const all = new Float32Array(mic.tape.reduce((sum, part) => sum + part.length, 0));
    let at = 0; for (const part of mic.tape) { all.set(part, at); at += part.length; }
    const start = Math.max(0, all.length - (mic.length - from)), begin = mic.length - all.length + start, piece = all.subarray(start, Math.max(start, all.length - Math.round(wait * sound.sampleRate)));
    const said = talk ? onlyChild(talk, piece, begin) : piece;
    const step = Math.max(1, Math.floor(sound.sampleRate / 16000)), rate = Math.round(sound.sampleRate / step), count = Math.floor(said.length / step);
    const file = new DataView(new ArrayBuffer(head + count * 2));
    for (let i = 0; i < count; i++) {
      let sum = 0; for (let j = 0; j < step; j++) sum += said[i * step + j];
      file.setInt16(head + i * 2, Math.max(-1, Math.min(1, sum / step)) * 32767, true);
    }
    return { file, rate, count, next: begin + count * step }; // next is where the piece after it begins
  }
  // A copy of a piece of the tape, which begins at `begin`, where everything is silent except the child. The first and the last sounds of a word have no pitch, so what is close to its voice stays.
  function onlyChild(talk, piece, begin) {
    const near = talk.pitches.map(([, , at], i) => [i ? at - LOOK * sound.sampleRate : talk.from, at + 0.3 * sound.sampleRate]), step = 200 / sound.sampleRate, part = piece.slice(); // on and off in 5 ms, without a click
    let i = 0, gain = -1;
    for (let j = 0; j < part.length; j++) {
      while (near[i]?.[1] < begin + j) i++;
      const on = near[i]?.[0] <= begin + j ? 1 : 0;
      gain = gain < 0 ? on : Math.min(1, Math.max(0, gain + (on ? step : -step))); part[j] *= gain;
    }
    return part;
  }
  function wav(from, talk) {
    const { file, rate, count } = samples(from, 44, talk);
    const words = (place, text) => [...text].forEach((c, i) => file.setUint8(place + i, c.charCodeAt(0)));
    words(0, 'RIFF'); file.setUint32(4, 36 + count * 2, true); words(8, 'WAVEfmt '); file.setUint32(16, 16, true);
    file.setUint16(20, 1, true); file.setUint16(22, 1, true); file.setUint32(24, rate, true); file.setUint32(28, rate * 2, true);
    file.setUint16(32, 2, true); file.setUint16(34, 16, true); words(36, 'data'); file.setUint32(40, count * 2, true);
    return new Blob([file], { type: 'audio/wav' });
  }

  function dropCutIn() { cutIn = null; volume?.gain.setTargetAtTime(1, sound.currentTime, 0.05); }

  // How high the voice is, in Hertz, or 0 when the sound is not a voice. A voice repeats itself 80 to 500 times a second, which is its pitch. Bangs, wind, water,
  // traffic and rustling do not. Children's voices are at about 200 to 450, and adults are heard too.
  function pitchOf(meter) {
    const wave = new Float32Array(2048); meter.getFloatTimeDomainData(wave);
    const step = Math.max(1, Math.round(sound.sampleRate / 8000)), rate = sound.sampleRate / step;
    const x = Array.from({ length: Math.floor(wave.length / step) }, (_, i) => { let sum = 0; for (let j = 0; j < step; j++) sum += wave[i * step + j]; return sum / step; });
    // How much the sound is like itself a little later, from -1 to 1.
    const alike = lag => {
      let both = 0, a = 0, b = 0;
      for (let i = 0; i + lag < x.length; i++) { both += x[i] * x[i + lag]; a += x[i] ** 2; b += x[i + lag] ** 2; }
      return both / (Math.sqrt(a * b) || 1);
    };
    let lowest = 1, best = 0; const found = [];
    for (let lag = 2; lag <= rate / 80; lag++) {
      const now = alike(lag);
      lowest = Math.min(lowest, now);
      if (lag >= rate / 500 && now > VOICE && now - lowest > 0.4) { found.push([lag, now]); best = Math.max(best, now); } // it went away and came back
    }
    // It comes back after two and three times as long too, so the first time that is about as good as the best is the pitch.
    const at = found.findIndex(([, now], i) => now > best * 0.9 && !(found[i + 1]?.[0] === found[i][0] + 1 && found[i + 1][1] > now));
    return at < 0 ? 0 : rate / found[at][0];
  }
  // Louder than the room, not much further away than the child who was heard before, and a voice. Gives its pitch, or a false value.
  function hearsVoice(level) {
    mic.near *= 0.9998; // half forgotten after about three minutes, so a quieter child is heard too
    // The room still sounds of Elvo for a moment after it stops, so that is not taken for the child.
    // While the child talks, and while its words are read, a much softer voice is somebody else, such as the television. It does not keep Elvo waiting.
    return level > Math.max(SOFTEST, mic.floor * 2.5, Math.max(mic.near, (ear || hearing)?.loud || 0) * 0.2, echo * mic.leak * 2) && pitchOf(mic.meter);
  }

  // How sure it is, from 0 to 1, that this is the voice of somebody else, because it is much higher or lower. The same child goes up and down a little, and more when it is excited.
  const other = (pitch, usual = mic.pitch) => pitch && usual ? Math.min(1, Math.max(0, (Math.abs(Math.log2(pitch / usual)) - 0.25) / 0.35)) : 0;
  // The pitch in the middle of all the loud moments of these words
  function usualPitch(talk) { const all = talk.pitches.filter(([level]) => level >= talk.loud / 2).map(([, pitch]) => pitch).sort((a, b) => a - b); return all[all.length >> 1] || 0; }
  function add(talk, level, pitch) { talk.loud = Math.max(talk.loud, level); talk.pitches.push([level, pitch, mic.length]); } // and where on the tape
  // A voice as high as the child's may be softer. Another voice must be about as loud as the child.
  const isChild = (talk, share = CHILD) => talk.loud >= mic.near * share * (1 + 1.25 * other(usualPitch(talk)));
  // How loud the child is, learned from what was heard. One shout does not make the normal voice too soft.
  // `held`: the button was pressed, so this is the child for sure. A voice that is much louder than the one before is the child too, and the one before was somebody in the room.
  function learnChild(talk, held) {
    if (!mic) return;
    const { loud } = talk, pitch = usualPitch(talk), fresh = held || !mic.near || loud > mic.near * 1.6;
    if (pitch) mic.pitch = fresh || !mic.pitch ? pitch : Math.sqrt(mic.pitch * pitch);
    mic.near = mic.best = held || !mic.near ? loud : (mic.near + Math.min(loud, mic.near * 2)) / 2;
    usualChild = { near: mic.near * 0.7, pitch: mic.pitch };
  }
  let usualChild = { near: 0, pitch: 0 }; // for the next call on this page, so somebody who talks first is not taken for the child. Never saved
  // Softer words are left out. When they come again and again it may be the child, further away now, so each time they need to be a little less loud.
  // But only for a voice like the child's, and not without end: a person who goes on talking in the room is never let in.
  function notChild(talk) { if (other(usualPitch(talk)) < 0.5) mic.near = Math.min(mic.near, Math.max(mic.best * 0.7, mic.near * 0.85)); }

  // Lets the child talk over the character, or go on talking while it thinks.
  function watchCutIn(level) {
    if (!call?.connected || deaf() || holding || !(turn || speech?.sources.length)) return cutIn && dropCutIn();
    // The microphone may still hear the character. How much differs between computers, so it is measured while it talks.
    // While Elvo only thinks there is nothing to talk over, so a soft voice that goes on after a pause is heard too.
    const loud = level > Math.max(speech?.sources.length ? 0.012 : SOFTEST, mic.floor * 2.5, echo * mic.leak * 2);
    if (echo > 0.05 && !loud) mic.leak = Math.max(0.03, level / echo, mic.leak * 0.97);
    const pitch = loud && hearsVoice(level);
    if (pitch) {
      if (!cutIn) {
        cutIn = begin(); startsNow(cutIn);
        // Talk softly at once, because the browser mutes the microphone when both are loud.
        volume.gain.setTargetAtTime(0.15, sound.currentTime, 0.01);
      }
      cutIn.spoken += TICK; cutIn.sure += TICK; cutIn.quiet = 0; add(cutIn, level, pitch);
      // Somebody else in the room does not stop Elvo. While Elvo talks the browser makes the child softer, so less is enough then.
      if (cutIn.sure < INTERRUPT || !isChild(cutIn, speech?.sources.length ? CHILD / 2 : CHILD)) return;
      const mine = cutIn;
      mine.asked = hearing ? hearing.asked : turn && asking;
      if (hearing) { mine.from = hearing.from; mine.loud = Math.max(mine.loud, hearing.loud); mine.pitches.unshift(...hearing.pitches); } // the child only paused, so both parts belong together
      quiet(); ear = mine; ear.spoken = SPEECH; setMode('listening'); // even one short word counts, such as "stop"
    } else if (cutIn && (cutIn.quiet += passed) >= 300) dropCutIn(); // a click or a bump: talk on
  }

  function read(talk, signal) { return post('api/listen', 'audio/wav', wav(talk.from, talk.held ? null : talk), signal, { 'X-Language': tongue, 'X-Only': lang }); }

  // Sends the words on while the child still speaks, so they are read almost at once after the last one. One piece goes after the other.
  let canStream = false; // Inworld can do this. The other services get the whole sound at the end
  function sendPiece(live, talk, end = '') {
    const { file, rate, next } = samples(live.at, 0, talk, end ? 0 : LOOK); live.at = next;
    return post('api/listen', 'audio/pcm', file, live.stop.signal, { 'X-Talk': live.id, 'X-Part': live.part++, 'X-Rate': rate, 'X-Language': tongue, 'X-Only': lang, 'X-End': end });
  }
  function stream(talk) {
    const live = talk.live ??= { id: crypto.randomUUID(), at: talk.from, part: 0, stop: new AbortController(), sending: null, failed: false };
    if (live.sending || live.failed || live.part && mic.length - live.at < sound.sampleRate * (LOOK + 0.1)) return;
    live.sending = sendPiece(live, talk).catch(() => { live.failed = true; }).finally(() => { live.sending = null; });
  }
  async function endStream(talk, live, signal) {
    await live.sending;
    if (!live.failed) try { return await sendPiece(live, talk, 'yes'); } catch (error) { if (signal.aborted) throw error; }
    if (signal.aborted || !mic) throw new Error('stopped');
    return read(talk, signal); // it did not work, so the whole sound is sent
  }
  function readEarly(talk) {
    const live = talk.live, stop = live?.stop || new AbortController(), words = live ? endStream(talk, live, stop.signal) : read(talk, stop.signal);
    words.catch(() => {}); // handled in hear(), if it is still wanted then
    talk.live = null; talk.early = { stop, words }; talk.tries = (talk.tries || 0) + 1;
  }
  function dropEarly(talk) {
    talk?.early?.stop.abort();
    if (talk?.live?.part) fetch('api/listen', { method: 'POST', headers: { 'Content-Type': 'audio/pcm', 'X-Talk': talk.live.id, 'X-Part': talk.live.part, 'X-Rate': 16000, 'X-End': 'drop' }, body: '' }).catch(() => {});
    talk?.live?.stop.abort();
    if (talk) talk.early = talk.live = null;
  }

  // True when nobody is talking, so Elvo may tell some news.
  const free = () => Boolean(call?.connected && !speech && !turn && !holding && !hearing && !raised && !ear?.spoken && !cutIn?.spoken && !lessons.teaching() && !lessons.working() && !$('question').value);
  // Elvo tells news about the plan: a recorded line, then `more`, which is about this plan.
  async function announce(group, more = '') {
    if (!free()) return;
    const words = fixedLine(group), mine = call;
    if (!words) return;
    dropEarly(ear); ear = null; dropCutIn(); call.silent = 0;
    setMood(['plan_no', 'plan_kept'].includes(group) ? 'caring' : 'excited'); character.gesture(['plan_no', 'plan_kept'].includes(group) ? 'nod' : ['plan_asking', 'plan_change'].includes(group) ? 'idea' : 'cheer');
    const tell = text => { bubble('friend', text); history = [...history, { role: 'assistant', text }].slice(-12); };
    tell(words);
    const finished = await sayFixed(words);
    if (more && finished && call === mine) { tell(more); await speak(more, undefined, 'happy'); }
    if (call === mine) listen();
  }

  const borrowed = []; // the windows and cards that Elvo is in now, see lendElvo()
  // Something to celebrate, such as the gift for a finished plan: Elvo stops what it was saying, and cheers. It works in a call and on the home page.
  async function celebrate(group) {
    const mine = call; if (!character || mine && !mine.connected) return;
    const words = fixedLine(group, mine ? language() : lang); if (!words) return;
    if (mine) { quiet(); mine.silent = 0; bubble('friend', words); history = [...history, { role: 'assistant', text: words }].slice(-12); }
    else { inviting++; stopSpeech(); spokenWords.show($('invite'), words); }
    const here = inviting;
    wakeSound(); clicked = true; setMood('excited'); character.gesture('cheer');
    if (mine || voice) await sayFixed(words);
    if (mine) { if (call === mine) listen(); } else if (!call && here === inviting) invite(6);
  }

  async function hear(talk, held = false) {
    hearing = talk; talk.held = held; lowerHand();
    const heard = await step(signal => {
      if (!talk.early) readEarly(talk);
      signal.addEventListener('abort', () => dropEarly(talk));
      return talk.early.words;
    });
    if (hearing === talk) hearing = null;
    if (!heard) return;
    if (!heard.text && talk.asked) return answer(talk.asked.language, true); // it was only a noise, so the child still waits for the answer
    if (!heard.text) { listen(); if (held) note('I did not hear you. Please say it again.'); return; }
    learnChild(talk, held);
    tongue = heard.language || tongue; call?.count?.('voice');
    ask(heard.text, heard.language);
  }

  // ---- lessons, see lessons.js
  let lessons = null;
  const language = () => CODES[tongue] || lang;
  function pickLesson() {
    if (!call?.connected) return;
    quiet(); note(); // no talking behind the question
    $('lesson-list').replaceChildren(...LESSONS.map(lesson => {
      const b = document.createElement('button'), name = document.createElement('b');
      b.type = 'button'; b.className = 'pick'; b.dir = 'auto'; name.textContent = `${lesson.icon} ${lesson.title[language()] || lesson.title.en}`;
      b.append(name); b.onclick = () => { $('lessons').close('picked'); startLesson(lesson); };
      return b;
    }));
    $('lessons').returnValue = ''; $('lessons').showModal(); character.gesture('idea');
  }
  function startLesson(lesson) {
    if (!call?.connected) return;
    quiet(); wakeSound(); setMood('happy'); call.silent = 0; call.waits = 0;
    $('said').textContent = ''; spokenWords.clear($('answer'));
    lessons.teach(lesson, language());
  }

  // Counts the quiet time while Elvo listens, and says one of the waiting lines when it gets long.
  async function waiting() {
    if (family.busy?.()) { call.silent = 0; return; } // a step of the plan runs, and the child works
    call.silent += passed;
    if (!(call.silent >= (lessons.working() ? WORKING : QUIET)[call.waits]) || !$('typing').hidden) return; // nobody is interrupted while typing
    const words = LINES.waiting[language()] || LINES.waiting.en;
    dropEarly(ear); ear = null; setMood('happy');
    await sayFixed(words[call.waits++]); listen();
  }

  // Watches the microphone and moves the sound meters.
  function tick() {
    const now = performance.now(); passed = Math.min(150, Math.max(TICK, now - ticked)); ticked = now; // at most 150, so a pause is always heard more than once
    const voice = speech?.sources.length ? loudness(voiceMeter) : 0;
    echo = Math.max(voice, echo * 0.85);
    $('stage').style.setProperty('--talking', speech?.sources.length ? Math.min(1, voice * 5).toFixed(2) : 0);
    const level = deaf() ? 0 : loudness(mic.meter);
    $('you').style.setProperty('--mic', ear || holding ? Math.min(1, level * 7).toFixed(2) : 0);
    $('you').className = `you ${deaf() ? 'off' : ear || holding ? 'on' : ''}`;
    $('mute').style.setProperty('--mic', ear || holding ? Math.min(1, level * 7).toFixed(2) : 0); showEars(Boolean((ear || holding) && !speech && !turn && !deaf()));
    $('hold').style.setProperty('--mic', holding ? Math.min(1, level * 7).toFixed(2) : 0);
    if (!deaf()) { // the quietest moment of the last 3 seconds is the noise of the room
      mic.levels = [...mic.levels, level].slice(-60);
      mic.floor = Math.min(...mic.levels);
    }
    if (holding) { holding.age += passed; const pitch = hearsVoice(level); if (pitch) add(holding, level, pitch); if (holding.age >= LONGEST) holdEnd(); return; }
    if (!ear) { if (!$('typing').hidden && !turn && !speech) call.silent += passed; return watchCutIn(level); }
    ear.age += passed;
    const pitch = hearsVoice(level), began = ear.spoken >= SPEECH && isChild(ear);
    if (pitch && (!began || level >= ear.loud * GOES_ON * (1 + other(pitch, mic.pitch || usualPitch(ear))))) { // when the child has finished, Elvo does not wait for the others
      if (ear.spoken >= 300 && !began && isChild({ loud: level, pitches: [[level, pitch]] })) { dropEarly(ear); Object.assign(ear, { spoken: 0, loud: 0, tries: 0, pitches: [] }); } // others were talking, and now the child begins
      if (!ear.spoken) startsNow(ear);
      ear.spoken += TICK; add(ear, level, pitch);
      if (++ear.run > 1) ear.quiet = 0; // one short blip of noise does not start the pause again
    } else { ear.run = 0; ear.quiet += passed; }
    const enough = ear.spoken >= SPEECH && isChild(ear);
    // Real silence, not only no voice: the "s" at the end of "yes" has no pitch, but it must not be cut off.
    ear.still = level > Math.max(SOFTEST, mic.floor * 2.5, ear.loud * 0.06) ? 0 : (ear.still || 0) + passed;
    if (!ear.still && ear.early) dropEarly(ear); // the child goes on
    // A child who makes many gaps is read a little later, and after six tries only at the end. The words are always sent on, because the whole sound at the end takes a second longer.
    const tries = ear.tries || 0;
    if (enough && !ear.early) { if (tries < 6 && ear.still >= (tries < 3 ? EARLY : EARLY * 2)) readEarly(ear); else if (canStream) stream(ear); }
    if (enough && (ear.quiet >= PAUSE || ear.age >= LONGEST)) { const mine = ear; ear = null; return hear(mine); }
    if (!enough && ear.quiet >= PAUSE) { if (ear.spoken >= SPEECH) notChild(ear); ear.spoken = ear.loud = 0; ear.pitches = []; } // a click, a bump or somebody else
    if (!ear.spoken) { ear.age = 0; if (!raised) waiting(); }
  }

  let heard = false; // the microphone worked in this visit
  // Without autoGainControl: it makes the voices far away louder as soon as the child is quiet, so Elvo could not tell them from the child.
  const askForMic = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false, voiceIsolation: true } });
    heard = true; try { localStorage.setItem('mic', 'yes'); } catch { /* not allowed: then the browser knows it */ }
    return stream;
  };
  const micPermission = async () => { try { return await navigator.permissions.query({ name: 'microphone' }); } catch { return null; } }; // some browsers do not tell
  // Why it did not work: the child closed the question, the browser blocks it, there is no microphone, or another app uses it. See words.mic in family.js.
  async function micTrouble(error) {
    if (!navigator.mediaDevices || ['NotFoundError', 'OverconstrainedError'].includes(error.name)) return 'missing';
    return error.name === 'NotAllowedError' ? { prompt: 'closed', granted: 'busy' }[(await micPermission())?.state] || 'blocked' : 'busy'; // allowed here and still refused: turned off on the device
  }
  let trouble = 'blocked';
  const micHelp = () => family.micProblem?.(trouble) || 'I cannot hear you yet. Turn on the microphone next to the web address, or press Type.';
  // Elvo's own window comes before the question of the browser, and also when the browser allows the microphone already: the child says yes to Elvo once on each device.
  let permission = null, silent = false; // what the browser says now, it changes by itself. silent: the child said "Later" to this call, so the browser does not ask either
  const asksPermission = micPermission().then(found => { permission = found; });
  const saidYes = () => { try { return Boolean(localStorage.getItem('mic')); } catch { return false; } };
  const askElvo = then => { // false when another window is open
    let yes = false;
    return family.askMic(async () => {
      wakeSound(); clicked = true; // the same tap allows the voice of Elvo
      try { (await askForMic()).getTracks().forEach(track => track.stop()); yes = true; return true; } catch (error) { return micTrouble(error); } // only asked, nothing is heard until the child taps to call
    }, () => then(yes), permission);
  };
  // Does the child hear Elvo? Only asked from the button "No sound?" on the home page, so a call begins with fewer windows. `then` runs when it is closed.
  let soundOn = false; try { soundOn = Boolean(localStorage.getItem('sound')); } catch { /* not allowed */ }
  family.showSound?.(soundOn);
  function askHearing(then) {
    if (!family.askSound) return false;
    let turn = 0; // a hello that was stopped does not go on
    return family.askSound(async () => {
      const mine = ++turn; wakeSound(); clicked = true; answerTone(); // three notes, so there is something to hear also when the voice does not work
      await new Promise(done => setTimeout(done, 700));
      if (mine === turn) sayFixed((LINES.hello[lang] || LINES.hello.en)[0]);
    }, () => { turn++; stopSpeech(); }, (heard, silence) => {
      if (heard || silence) { // closed without an answer changes nothing
        soundOn = heard; family.showSound?.(soundOn);
        try { if (heard) localStorage.setItem('sound', 'yes'); else localStorage.removeItem('sound'); } catch { /* only for this visit */ }
      }
      then();
    }, true);
  }
  // Before a call, when the browser would ask or refuse, or the child did not say yes yet. `go` runs after the answer, or at once.
  function micFirst(go) {
    silent = false;
    const needed = family.askMic && navigator.mediaDevices && (permission?.state === 'denied' || !heard && (!saidYes() || permission?.state === 'prompt'));
    if (!needed || !askElvo(yes => { silent = !yes; go(); })) go();
  }
  // The child turns the microphone on during the call: Elvo hears at once, without a new call.
  async function whenAllowed(current) {
    if (!current) return; // only a call
    const permission = await micPermission();
    permission?.addEventListener('change', async () => {
      silent = false;
      if (permission.state !== 'granted' || mic || call !== current || await openMic(current) || call !== current) return;
      note(); typing(false);
    }, { once: true });
  }
  async function openMic(current) {
    if (silent) { trouble = 'later'; whenAllowed(current); return micHelp(); }
    try {
      const stream = await askForMic();
      await tapeReady;
      if (call !== current) return stream.getTracks().forEach(track => track.stop());
      const meter = sound.createAnalyser();
      const source = sound.createMediaStreamSource(stream), mine = { stream, meter, muted: false, levels: [], floor: 0, near: usualChild.near, best: usualChild.near, pitch: usualChild.pitch, leak: 0.12, tape: [], length: 0 };
      const clean = sound.createBiquadFilter(); clean.type = 'highpass'; clean.frequency.value = 120; // no rumble or hum
      source.connect(clean).connect(meter);
      const recorder = new AudioWorkletNode(sound, 'tape', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
      recorder.port.onmessage = ({ data }) => {
        mine.tape.push(data); mine.length += data.length;
        while (mine.tape.length * data.length > sound.sampleRate * (LONGEST / 1000 + 5)) mine.tape.shift();
      };
      clean.connect(recorder);
      mic = mine;
    } catch (error) {
      trouble = await micTrouble(error); whenAllowed(current);
      return micHelp();
    }
  }

  function answerTone() {
    for (const [at, pitch] of [[0, 523], [0.18, 659], [0.36, 784]]) {
      const tone = sound.createOscillator(), fade = sound.createGain(), start = sound.currentTime + at;
      tone.frequency.value = pitch; tone.connect(fade).connect(sound.destination);
      fade.gain.setValueAtTime(0.08, start); fade.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
      tone.start(start); tone.stop(start + 0.3);
    }
  }

  // One "ring-ring", like the sound a caller hears on a phone.
  function ringOnce(out) {
    for (const at of [0, 0.6]) for (const pitch of [400, 425]) {
      const tone = sound.createOscillator(), fade = sound.createGain(), start = sound.currentTime + at;
      tone.frequency.value = pitch; tone.connect(fade).connect(out);
      fade.gain.setValueAtTime(0, start); fade.gain.linearRampToValueAtTime(0.06, start + 0.02);
      fade.gain.setValueAtTime(0.06, start + 0.38); fade.gain.linearRampToValueAtTime(0, start + 0.4);
      tone.start(start); tone.stop(start + 0.4);
    }
  }

  // Puts the round picture around the character's face, wherever the face is on this screen.
  function placeRing() {
    const canvas = $(MODELS[shown]?.canvas || 'character'), { clientWidth: width, clientHeight: height } = $('stage');
    const size = Math.min(canvas.offsetWidth / 1536, canvas.offsetHeight / 1618); // screen pixels for one picture pixel
    const face = character.face?.() || { x: canvas.offsetWidth / 2 + FACE.x * size, y: canvas.offsetHeight / 2 + FACE.y * size, r: FACE.r * size };
    const r = Math.min(width * 0.27, height * 0.18);
    const places = {
      x: canvas.offsetLeft + face.x, y: canvas.offsetTop + face.y,
      cx: width / 2, cy: height * 0.36, r,
    };
    for (const [name, value] of Object.entries(places)) $('stage').style.setProperty(`--${name}`, `${value}px`);
    $('stage').style.setProperty('--s', r / face.r);
  }

  // Talks to the child on the home page until they call, and again after a call. Browsers block sound until the first click
  // on a page, so until then Elvo only shows the words in a bubble. A click anywhere lets Elvo say them.
  let inviting = 0, line = 0, voice = true; // the newest invite(), the next line, false when the voice does not work
  const said = new Map(); // the sound of each fixed line, only while the page is open
  function keptLine(text) { if (!said.has(text)) said.set(text, []); return said.get(text); }
  function sayFixed(text) { return speak(text, keptLine(text)); }
  let clicked = false, onClick = () => {};
  function firstClick(event) {
    if (event.target.closest('button')) return; // a button does its own thing
    removeEventListener('click', firstClick); wakeSound(); clicked = true; onClick();
  }
  async function invite(pause = 0.4) {
    if (borrowed.length) return; // it goes on when Elvo is home again
    const mine = ++inviting, home = () => mine === inviting && $('stage').dataset.view === 'home' && !call;
    const wait = seconds => new Promise(done => setTimeout(done, seconds * 1000));
    const canSpeak = () => voice && (clicked || sound.state === 'running');
    const own = family.older?.() && LINES.invite_older || LINES.invite, words = own[lang] || own.en;
    spokenWords.clear($('invite')); wakeSound(); await wait(pause);
    while (home()) {
      if (document.hidden) { await wait(0.5); continue; }
      const text = words[line % words.length], round = Math.floor(line / words.length);
      if (!canSpeak()) spokenWords.show($('invite'), text); // with the voice they come one by one, see say()
      if (line % words.length === 0) character.gesture('wave');
      else if (!canSpeak() && FUNNY.test(text)) smile(true);
      else if (!canSpeak()) character.gesture(['open', 'offer', 'lean'][line % 3]);
      if (!canSpeak()) await Promise.race([wait(8), new Promise(done => { onClick = done; })]);
      if (!home()) break;
      if (canSpeak()) {
        const saying = sayFixed(text); prepare(words[(line + 1) % words.length], true); // the next one is fetched meanwhile
        const finished = await saying;
        if (!home()) break;
        if (!finished) voice = false; // no credits or no internet: only the bubble from now on
        else smile(FUNNY.test(text));
      }
      line++;
      await wait(RESTS[Math.min(round, RESTS.length - 1)]);
    }
    if (mine === inviting) spokenWords.clear($('invite'));
  }

  let ringing = null;
  function startRinging() {
    const out = sound.createGain(); out.connect(sound.destination);
    $('ring-state').innerHTML = 'Calling<span>.</span><span>.</span><span>.</span>';
    $('stage').classList.remove('answered'); $('stage').classList.add('ringing');
    placeRing(); addEventListener('resize', placeRing); ringOnce(out);
    ringing = { out, timer: setInterval(ringOnce, RING, out), hint: setTimeout(() => { $('ring-state').textContent = 'Allow the microphone to start'; }, RING * 2 + 600) };
  }
  function stopRinging() {
    if (!ringing) return;
    clearInterval(ringing.timer); clearTimeout(ringing.hint); ringing.out.disconnect(); ringing = null;
    removeEventListener('resize', placeRing); $('stage').classList.remove('ringing');
  }

  // Says what the server put together, see hello() in agent.py. Fixed lines come from their recordings. True when all of it was heard.
  async function sayParts(opening, mine) {
    const text = opening.parts.map(part => part.text).join(' ');
    history = [...history, { role: 'assistant', text }].slice(-12);
    bubble('friend', text); setMood(opening.mood); mine.feeling = opening.feeling;
    if (opening.planning) family.hurry();
    if (opening.birthday) { party(innerWidth / 2, innerHeight * 0.3, 90); character.gesture('cheer'); }
    return await sayAll(opening.parts, opening.mood) && call === mine;
  }
  // The clock, the ears and the minutes of a call that is connected
  function startClock(mine) {
    const clock = () => { $('clock').textContent = `${Math.floor(mine.seconds / 60)}:${String(mine.seconds++ % 60).padStart(2, '0')}`; };
    let counted = Date.now(); // for the minutes on the parent page. Not while the page is hidden, or when the child said nothing for 3 minutes
    mine.count = (how = '') => { // how: the child said something now, by 'voice' or 'text'
      const seconds = document.hidden || mine.silent >= 180000 ? 0 : Math.round((Date.now() - counted) / 1000);
      counted = Date.now(); if (seconds || how) family.active(seconds, false, how);
    };
    clock(); mine.timers = [setInterval(clock, 1000), setInterval(tick, TICK), setInterval(() => mine.count(), 30000)];
  }
  let feeling = null; // the face that the child tapped before the call: { text, mood }. The call begins with it
  async function startCall() {
    stopTour(); quiet(); wakeSound(); show('call'); note();
    const mine = call = { connected: false, seconds: 0, silent: 0, waits: 0, first: feeling }; board();
    stayAwake();
    for (const id of ['log', 'said', 'answer']) $(id).replaceChildren();
    chat = [];
    $('clock').textContent = 'Calling';
    tongue = Object.keys(CODES).find(name => CODES[name] === lang); showTongue();
    setMode('idle'); setMood('happy'); startRinging();
    const first = feeling; feeling = null;
    const known = family.hello(lang, first?.mood); // asked while it rings, so Elvo knows the child when it answers
    const plain = { parts: [{ text: (LINES.hello[lang] || LINES.hello.en)[0], fixed: true }], mood: 'happy', ask: true }; // without accounts, or when the server does not answer
    const ready = known.catch(() => null).then(opening => call === mine && (opening || plain).parts.map(part => prepare(part.text, part.fixed, (opening || plain).mood))[0]);
    // One ring is always heard. Then Elvo answers as soon as its first words are here, after two rings at the latest.
    const wait = ms => new Promise(done => setTimeout(done, ms)), [problem] = await Promise.all([openMic(mine), wait(ONE_RING), Promise.race([ready, wait(RING + 1100)])]);
    if (call !== mine) return;
    mine.connected = true; stopRinging(); $('stage').classList.add('answered'); party(innerWidth / 2, innerHeight * 0.3, 40); answerTone(); navigator.vibrate?.(60);
    family.active(0, true); startClock(mine);
    const opening = await Promise.race([known, new Promise(done => setTimeout(done, 2000))]);
    if (call !== mine || history.length) return; // the child was faster
    const tapped = opening && first?.mood; // without a mood the child told something, and that gets an answer after the hello
    if (tapped) { bubble('child', first.text); history = [{ role: 'user', text: first.text }]; }
    character.gesture('wave');
    if (problem) typing(true);
    const greeting = sayParts(opening || plain, mine), begun = history;
    if (problem) note(problem);
    const finished = await greeting;
    if (call !== mine) return;
    if (first && !tapped && history === begun && !turn && !ear?.spoken) return ask(first.text);
    listen(); if (finished && mood !== 'caring') smile();
  }

  // A refresh does not end the call, only the button End does. When the page goes away, the call is written down in this tab, and the new page goes on with it.
  // It never leaves the device, and it is deleted when it is read, when the call ends, when somebody signs in, and when the tab is closed.
  const BACK = 5 * 60000, alone = self === top; // milliseconds: who comes back later finds the home page, so a microphone never opens by surprise. Not inside screens.html
  const forgetCall = () => { try { sessionStorage.removeItem('call'); } catch { /* not allowed: then a refresh ends the call */ } };
  function keepCall() {
    if (!call || !alone) return;
    const { connected, seconds, waits, first } = call, lesson = lessons.place();
    const kept = {
      at: Date.now(), connected: Boolean(connected && history.length), seconds, waits, first, feeling: call.feeling, lang, tongue, mood, engine: shown, fullBody, history, chat: chat.slice(-40), lesson,
      board: lesson || $('board').hidden ? '' : $('board-text').textContent, typing: !$('typing').hidden, draft: $('question').value, muted: mic ? mic.muted : Boolean(call.muted), voiceOff, saying: speech && { text: speech.text, fixed: speech.fixed, lines: speech.lines?.filter((part, i, all) => !(all[i + 1]?.at <= (speech.time?.() ?? 0))).map(({ text, fixed }) => ({ text, fixed })) },
    };
    try { sessionStorage.setItem('call', JSON.stringify(kept)); } catch { /* not allowed or full */ }
  }
  addEventListener('pagehide', keepCall);
  document.addEventListener('visibilitychange', () => { if (document.hidden) keepCall(); }); // a phone may drop a page in the background without a word
  function leftCall() {
    let kept = null; try { kept = alone && JSON.parse(sessionStorage.getItem('call')); } catch { /* not allowed */ }
    forgetCall();
    return kept && Date.now() - kept.at < BACK ? kept : null;
  }
  async function goOn(kept) {
    if (kept.lang !== lang && languages.includes(kept.lang)) setLanguage(kept.lang);
    if (kept.engine !== shown && MODELS[kept.engine]) await useEngine(kept.engine);
    if (!kept.connected) { feeling = kept.first; startCall(); return askTap(); } // it was still ringing
    stopTour(); quiet(); wakeSound(); show('call'); note();
    const mine = call = { connected: true, seconds: kept.seconds, silent: 0, waits: kept.waits, first: kept.first, feeling: kept.feeling, muted: kept.muted }; hushed(Boolean(kept.voiceOff));
    stayAwake(); $('stage').classList.add('answered'); $('log').replaceChildren(); chat = [];
    for (const [who, text] of kept.chat) bubble(who, text);
    ({ history, tongue } = kept); setMood(kept.mood); board(kept.board); if (!kept.fullBody) zoom();
    startClock(mine); $('question').value = kept.draft; grow(); if (kept.typing) typing(true);
    const opened = openMic(mine), { lesson, saying } = kept, taught = lesson && LESSONS.find(one => one.id === lesson.id);
    askTap();
    if (taught) lessons.teach(taught, lesson.lang, lesson.from, lesson.at);
    else if (history.at(-1).role === 'user') answer(tongue); // the question that was not answered yet
    else if (saying) (saying.lines ? sayAll(saying.lines, mood) : saying.fixed ? sayFixed(saying.text) : speak(saying.text, undefined, mood)).then(listen); // the sentence that was cut off, again from its first word
    else character.gesture('wave');
    const problem = await opened;
    if (call !== mine) return;
    if (problem) { typing(true); note(problem); } else if (kept.muted) mute(); else microphone();
    listen();
  }
  // Some browsers play no sound on a new page before the first tap. Then a big button asks for it, and a tap anywhere is enough.
  function askTap() {
    const wake = () => { if (call) sound.resume(); }, look = () => {
      $('go-on').hidden = !call || sound.state === 'running'; if (call && sound.state !== 'running') return;
      removeEventListener('click', wake, true); removeEventListener('keydown', wake, true); sound.onstatechange = null;
    };
    addEventListener('click', wake, true); addEventListener('keydown', wake, true);
    sound.onstatechange = look; setTimeout(look, 600);
  }

  // Keeps a phone's screen on during a call. The browser drops this when the page is hidden, so it is asked again.
  let awake = null;
  async function stayAwake() {
    if (!call || awake || document.hidden || !navigator.wakeLock) return;
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (!call || awake) return lock.release();
      awake = lock; lock.onrelease = () => { if (awake === lock) awake = null; };
    } catch { /* low battery, or not allowed: the call goes on */ }
  }
  document.addEventListener('visibilitychange', stayAwake);

  function endCall() {
    const old = call; call = null; forgetCall(); forget(); $('go-on').hidden = true;
    awake?.release(); awake = null; navigator.vibrate?.(30);
    lowerHand(); quiet(); setMood('happy'); note();
    old?.timers?.forEach(clearInterval); old?.count?.();
    mic?.stream.getTracks().forEach(track => track.stop()); mic = null;
    showEars(false); showMute(false); hushed(false); stopRinging(); $('stage').classList.remove('answered');
    feeling = null; family.ended(); $('extras').hidden = true; $('more').setAttribute('aria-expanded', 'false'); typing(false); board(); $('lessons').close(); history = []; show('home'); invite(8);
  }

  function zoom() {
    fullBody = !fullBody;
    $('stage').classList.toggle('full', fullBody); walk?.home();
    buttons.say($('zoom-text'), fullBody ? 'closeup' : 'fullbody');
  }

  let known = ''; // what the parent chose last
  // The languages that the parent chose for the child: Elvo begins with the first one, and the child may change to the others. None: the child may choose from all. It also works while the child is here.
  function parentLanguages(codes) {
    codes = codes.filter(code => spoken.includes(code));
    if (codes.join() === known) return;
    const first = codes[0] !== known.split(',')[0], options = codes.length ? codes : spoken, next = codes.length && first || !options.includes(lang) ? options[0] : lang;
    if (next !== lang && call && !free()) return; // not in the middle of a sentence: the next news tries again
    const changed = next !== lang;
    known = codes.join(); languages = options; drawLanguages();
    if (!changed) return showTongue();
    setLanguage(next);
    if (call) { quiet(); listen(); } else if (character && $('stage').dataset.view === 'home') { inviting++; stopSpeech(); line = 0; invite(0.4); }
  }
  function drawLanguages() {
    $('language').replaceChildren();
    addButtons('language', Object.fromEntries(languages.map(code => [code, OWN[code]])), code => { setLanguage(code); if (!character) return; inviting++; stopSpeech(); line = 0; wakeSound(); clicked = true; invite(0.2); });
    for (const b of $('language').children) b.lang = b.dataset.name;
  }
  function showTongue() { family.language(lang); buttons.language(lang); $('language').hidden = languages.length < 2; press('language', lang); }
  function setLanguage(code) {
    lang = code; tongue = Object.keys(CODES).find(name => CODES[name] === code); showTongue();
    try { localStorage.setItem('language', code); } catch { /* not allowed: only for this visit */ }
  }

  // While the child types, the microphone is off, so no sound of the room gets into the chat. Closing the box turns it on again.
  function typing(open) {
    $('typing').hidden = !open; $('type').setAttribute('aria-pressed', String(open)); microphone();
    if (call) call.silent = 0;
    if (open) { newest(); $('question').focus(); if (!speech) character.gesture('look'); }
    if (open && hearing) { // a sound from just before is still being read: it is not written into the chat any more
      const { asked } = hearing; quiet();
      if (asked) return answer(asked.language, true); // the question before it still gets its answer
    }
    listen();
  }
  function microphone() {
    mic?.stream.getTracks().forEach(track => { track.enabled = !deaf(); });
    if (!deaf()) return;
    lowerHand(); dropCutIn();
    if (ear || holding) { dropEarly(ear); ear = null; holding = null; showHold(); setMode('idle'); }
  }
  function showMute(yes) { $('mute').setAttribute('aria-pressed', String(yes)); buttons.say($('mute-text'), yes ? 'talk' : listens ? 'listening' : 'mute'); }
  let listens = false; // the page shows that Elvo listens: the bubble, and sound waves on the button of the microphone
  function showEars(yes) {
    if (yes === listens) return;
    listens = yes; $('stage').classList.toggle('listening', yes); showMute(Boolean(mic?.muted));
  }
  let voiceOff = false; // the child turned the voice of Elvo off. Each new call begins with sound
  function hushed(yes) {
    voiceOff = yes; if (speaker) speaker.gain.value = yes ? 0 : 1;
    $('voice').setAttribute('aria-pressed', String(yes)); buttons.say($('voice-text'), yes ? 'soundoff' : 'sound');
  }
  function mute() {
    if (!mic) return note(micHelp());
    mic.muted = !mic.muted; showMute(mic.muted); microphone(); listen(); if (!speech) character.gesture(mic.muted ? 'shrug' : 'nod');
  }
  // The picture is a wide square with Elvo in the middle, and the rest of it is empty, so there it is the sky. True when Elvo is drawn under this finger.
  function onElvo(x, y) {
    if (shown !== 'rive') return true; // the 3D ones are turned with a finger everywhere
    const canvas = $('character'), { left, top, width, height } = canvas.getBoundingClientRect(), look = document.createElement('canvas'), near = 12; // a finger is not exact
    look.width = look.height = 8;
    const pen = look.getContext('2d'), wide = canvas.width / width, high = canvas.height / height;
    pen.drawImage(canvas, (x - left - near) * wide, (y - top - near) * high, near * 2 * wide, near * 2 * high, 0, 0, 8, 8);
    return pen.getImageData(0, 0, 8, 8).data.some((value, i) => i % 4 === 3 && value > 100); // every fourth number says how solid the point is
  }
  // A tap on Elvo stops its talking, but never the answer that it is still thinking about: the child would wait for nothing. The button Stop talking stops both.
  function tapElvo(event) { if (!turn && onElvo(event.clientX, event.clientY)) interrupt(); }
  function interrupt() { if (call && (speech || turn || lessons.teaching())) { quiet(); listen(); } }

  function addButtons(group, names, choose) {
    for (const [name, label] of Object.entries(names)) {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.name = name; b.textContent = label; b.onclick = () => { stopTour(); choose(name); };
      $(group).append(b);
    }
  }

  // The character is chosen when a call starts, and on the test page. Rive is loaded with the page, the others when they are first needed.
  const MODELS = {
    rive: { canvas: 'character', label: 'Rive character', load: () => createCharacter($('character')) },
    blender: { canvas: 'mascot', label: 'Blender character', load: () => import('./blender/character3d.js').then(file => file.createCharacter3D($('mascot'), characterWords)) },
    '3d': { canvas: 'elvo3d', label: 'still 3D character', load: () => import('./elvo/character3d.js').then(file => file.createCharacter3D($('elvo3d'))) },
  };
  const ready = {}, loading = {};
  let engine = 'rive', shown = 'rive'; // the one that was asked for, and the one on the screen
  function load(name) { return loading[name] ??= MODELS[name].load().catch(error => { loading[name] = null; throw error; }); }
  function gestureButtons() {
    $('gesture').replaceChildren();
    addButtons('gesture', Object.fromEntries(character.gestures.map(name => [name, (name[0].toUpperCase() + name.slice(1)).replaceAll('_', ' ')])), name => character.gesture(name));
  }
  // Gives true when this character is on the screen, false when it did not load or another one was chosen meanwhile.
  async function useEngine(name) {
    engine = name; press('engine', name);
    if (!ready[name]) {
      note(`Loading the ${MODELS[name].label}`);
      try { ready[name] = await load(name); }
      catch (error) {
        console.error(error);
        if (engine === name) { engine = shown; press('engine', shown); note(`The ${MODELS[name].label} did not load. Check the internet and that this browser has WebGL.`); }
        return false;
      }
      if (engine !== name) return false;
    }
    note();
    if (name === shown) return true;
    stopTour(); quiet(); character.show?.(false); // the one that leaves comes to rest
    for (const [key, { canvas }] of Object.entries(MODELS)) $(canvas).hidden = key !== name && key !== 'rive'; // before show(), which measures it. Rive only turns invisible
    $('stage').classList.toggle('blender', name === 'blender'); $('stage').classList.toggle('still', name === '3d');
    character = ready[name]; shown = name; character.show?.(true);
    gestureButtons(); setMode('idle'); setMood(mood);
    return true;
  }

  // "Tap to call" first asks which character to call.
  let picked = null;
  function choose() {
    stopTour(); inviting++; stopSpeech(); spokenWords.clear($('invite')); // no talking behind the question
    load('blender').catch(() => {}); // starts early, so the call does not have to wait
    picked = null; $('choose').showModal();
  }
  async function chosen() {
    if (!picked) { feeling = null; return invite(8); } // closed without a choice
    $('start').disabled = true;
    const here = await useEngine(picked);
    $('start').disabled = false;
    if (call || $('stage').dataset.view !== 'home') return; // the test page was opened while it loaded
    if (here) startCall(); else invite(8);
  }

  $('screens').hidden = self !== top || !new URLSearchParams(location.search).has('test'); // for us, with /?test, and not inside screens.html itself

  // Android and desktop Chrome or Edge offer to install the page as an app. On an iPhone it is Share, then Add to Home Screen.
  let installer = null;
  addEventListener('beforeinstallprompt', event => { event.preventDefault(); installer = event; $('install').hidden = false; });
  addEventListener('appinstalled', () => { $('install').hidden = true; });
  $('install').onclick = () => { installer?.prompt(); installer = null; $('install').hidden = true; };

  // RIVA_ANIMATION in .env: true is only Rive, false is only Blender. Without it, Rive is on the home page and each call asks.
  const status = await asked;
  const [LINES, { words: WORDS, lessons: LESSONS }] = await texts
    .catch(() => [{ hello: { en: ['Hi!'] }, invite: { en: ['Hi!'] }, waiting: { en: [] } }, { words: {}, lessons: [] }]);
  lessons = createLessons({
    lines: LINES, words: WORDS, show: drawBoard, listen, feeling: () => call?.feeling,
    say: text => { dropEarly(ear); ear = null; return sayFixed(text); },
    gesture: name => { stopSpeech(); setMode('idle'); $('state').textContent = 'Teaching'; character.gesture(name); }, // a new step: what was read aloud before is over
  });
  canStream = Boolean(status.live); recordings = status.recordings || '';
  if (status.languages?.length) spoken = status.languages.filter(code => OWN[code]);
  const parents = (me?.languages || []).filter(code => spoken.includes(code));
  known = parents.join(); languages = parents.length ? parents : spoken;
  let before; try { before = localStorage.getItem('language'); } catch { /* not allowed */ }
  lang = [parents[0], before, 'en'] // not the language of the browser: a page in two languages is not clear
    .find(code => languages.includes(code)) || languages[0];
  drawLanguages();
  showTongue();
  let only = { true: 'rive', false: 'blender' }[status.riva_animation];
  $('engine').parentElement.hidden = Boolean(only);
  const SHOW_NAME = false; // true shows the name of the character in the bottom right corner, and a tap on it changes the character
  const nameIt = () => { $('which').textContent = { rive: 'Riva', blender: 'blender' }[only] || ''; $('which').hidden = !SHOW_NAME || !only; }; // to compare the two
  nameIt();
  try {
    if (only === 'blender') {
      $('stage').classList.add('blender'); $('mascot').hidden = false;
      character = ready.blender = await load('blender'); engine = shown = 'blender'; character.show(true);
    } else character = ready.rive = await createCharacter($('character'));
  } catch (error) {
    console.error(error);
    $('state').textContent = 'Not loaded'; $('waiting').firstElementChild.textContent = 'Elvo could not come. Please reload the page.'; $('note').textContent = 'The character did not load. Start the page with "python server.py", then reload. The 3D character also needs a browser with WebGL.'; return;
  }

  // The waiting face leaves when the character has been drawn.
  requestAnimationFrame(() => requestAnimationFrame(() => { $('waiting').classList.add('gone'); setTimeout(() => $('waiting').remove(), 500); }));

  // In the window "How do you feel today?" Elvo asks it aloud, for a child who cannot read yet.
  let asks = 0; // a question that was stopped does not begin later
  const askAloud = {
    async begin(name, ears) {
      hearFeeling(ears);
      const mine = ++asks, text = (LINES.feel_ask[lang] || LINES.feel_ask.en)[0];
      stopSpeech(); naming = name; prepare(text, true);
      await new Promise(done => setTimeout(done, 450)); // the faces hop in first
      if (mine !== asks) return;
      await sayFixed(text);
      if (mine === asks) { naming = null; name(-1); }
    },
    async again() {
      const mine = ++asks; stopSpeech(); naming = () => {};
      await sayFixed((LINES.feel_again[lang] || LINES.feel_again.en)[0]);
      if (mine === asks) naming = null;
    },
    stop() { asks++; naming = null; stopSpeech(); deafen(); },
  };
  // The child may say how it feels, also while Elvo still asks. The microphone is on only while this window is open, for at most LISTENS, and never when the child did not say yes to it.
  // The words are compared on this page, see moods.js, and no AI gets them, unless the child tells more: then the call begins with them.
  const LISTENS = 90000; // milliseconds
  let listener = null; // { stop, timer, ears, tries }
  function deafen() {
    if (!listener) return;
    clearInterval(listener.timer); listener.stop.abort(); listener.ears.level(null); listener = null; ear = null;
    mic?.stream.getTracks().forEach(track => track.stop()); mic = null;
  }
  async function hearFeeling(ears) {
    if (listener || !ears || call || silent || !navigator.mediaDevices || !(heard || saidYes())) return;
    const mine = listener = { stop: new AbortController(), timer: 0, ears, tries: 0 }, began = performance.now();
    const problem = await openMic(null), own = mic;
    if (listener !== mine) { if (!problem && own && !call) { own.stream.getTracks().forEach(track => track.stop()); if (mic === own && !listener) mic = null; } return; } // the window was closed meanwhile
    if (problem) { listener = null; return; } // the faces still work
    tongue = Object.keys(CODES).find(name => CODES[name] === lang); ear = null; echo = 0;
    let before = began, reading = false;
    const look = () => {
      const now = performance.now(), gone = Math.min(150, Math.max(TICK, now - before)); before = now;
      if (now - began > LISTENS || !mic || document.hidden) return deafen();
      const voice = speech?.sources.length ? loudness(voiceMeter) : 0, level = loudness(mic.meter); echo = Math.max(voice, echo * 0.85);
      mic.levels = [...mic.levels, level].slice(-60); mic.floor = Math.min(...mic.levels);
      if (reading) return ears.level(0);
      ear ??= begin();
      const loud = level > Math.max(voice ? 0.012 : SOFTEST, mic.floor * 2.5, echo * mic.leak * 2), pitch = loud && hearsVoice(level); // not Elvo itself
      if (echo > 0.05 && !loud) mic.leak = Math.max(0.03, level / echo, mic.leak * 0.97);
      ears.level(pitch ? Math.min(1, level * 7).toFixed(2) : 0);
      if (ear.spoken) ear.age += gone;
      if (pitch) {
        if (!ear.spoken) startsNow(ear);
        ear.spoken += TICK; add(ear, level, pitch); if (++ear.run > 1) ear.quiet = 0;
        if (speech && ear.spoken >= INTERRUPT) { const talk = ear; const name = naming; asks++; naming = null; stopSpeech(); name?.(-1); ear = talk; } // Elvo stops asking and listens
      } else { ear.run = 0; ear.quiet += gone; }
      if (ear.quiet < PAUSE && ear.age < LONGEST) return;
      const talk = ear; ear = null;
      if (talk.spoken >= SPEECH) { reading = true; understand(talk).catch(() => {}).finally(() => { reading = false; }); }
    };
    const understand = async talk => {
      const { text } = await read(talk, mine.stop.signal);
      if (listener !== mine || !text) return; // it was only a noise
      const { mood, more, call: only } = feelingOf(text);
      if (mood || more || only) { learnChild(talk); return ears.pick(mood, only ? null : { text, more }); }
      if (mine.tries++ < 2) await askAloud.again(); // after that it only listens, and the faces are there
    };
    ears.level(0); mine.timer = setInterval(look, TICK);
  }
  const openCall = only ? () => startCall() : choose;
  // "Tap to call" first asks how the child feels. The answer begins the call.
  // Only once a day: after that a tap calls at once, and Elvo still hears in the call how the child feels.
  const today = () => family.now().slice(0, 10);
  const felt = { get: () => { try { return localStorage.getItem('felt') || felt.now; } catch { return felt.now; } }, set() { felt.now = today(); try { localStorage.setItem('felt', felt.now); } catch { /* only for this visit */ } } };
  function tapCall() {
    if (call || $('start').disabled) return;
    wakeSound(); stopTour(); inviting++; stopSpeech(); spokenWords.clear($('invite')); // no talking behind the question
    micFirst(() => {
      if (call) return;
      if (felt.get() === today()) { feeling = null; return openCall(); }
      const asked = family.askFeeling(answer => { askAloud.stop(); if (answer === undefined) return invite(8); felt.set(); feeling = answer || null; openCall(); }, askAloud);
      if (!asked) invite(8); // another window is open
    });
  }
  $('start').onclick = tapCall; $('start').disabled = false;
  family.start({
    announce, celebrate, free, languages: parentLanguages, calling: () => Boolean(call?.connected), call: tapCall, move: name => act(name),
  });
  // A window or a card borrows the Elvo of this page, so there it moves and talks too. The newest one has it, then the one before, and at last it goes home, see faces.js, gift.js and family.js.
  const elvo = $('character'), home = elvo.parentNode, after = elvo.nextSibling, calm = () => !call && $('stage').dataset.view === 'home';
  const settle = () => { const into = borrowed.at(-1); if (into) into.append(elvo); else home.insertBefore(elvo, after); };
  globalThis.lendElvo = into => {
    if (shown !== 'rive') return null; // the 3D ones stay where they are
    if (calm()) { inviting++; stopSpeech(); spokenWords.clear($('invite')); } // no jokes there
    borrowed.push(into); settle();
    return {
      move(name, face) { if (!speech) character.gesture(name); if (face) character.setMood(face); },
      back() {
        const at = borrowed.indexOf(into); if (at < 0) return;
        borrowed.splice(at, 1); settle(); character.setMood(mood);
        if (!borrowed.length && calm() && !speech) invite(4);
      },
    };
  };
  // It walks only where its legs are seen, and stands still to listen while the child speaks, and close to a sad child. Only the Rive character has these steps.
  walk = globalThis.createWalk?.({
    stage: $('stage'), canvas: elvo, step: name => shown === 'rive' && character.step(name),
    may: () => Boolean(call?.connected && fullBody && shown === 'rive' && !borrowed.length && mood !== 'caring' && !holding && !raised && !hearing && !ear?.spoken && !cutIn?.spoken),
  });
  // Elvo joins in with what happens on the page, when it is not talking.
  const act = name => { if (!speech && !tourTimer && mood !== 'caring') character.gesture(name); };
  $('start').onpointerenter = $('plan-home').onpointerenter = () => act('offer'); // points to the button
  $('hear').onclick = () => { if (call) return; const back = () => { if (!call) invite(2); }; inviting++; stopSpeech(); if (!askHearing(back)) back(); }; // the home page is quiet behind the question
  $('sign-out').onpointerenter = () => act('lean');
  play.start({
    actor: document.querySelector('.actor'), stage: $('stage'), sky: document.querySelector('.sky'), onElvo, place: () => { const view = $('stage').dataset.view; return view === 'home' && !call ? view : view === 'call' && call?.connected && mood !== 'caring' ? view : ''; },
    shelter() { const has = character.gestures.includes('umbrella'); character.gesture(has ? 'umbrella' : 'open'); return has; }, // also while it talks. The 3D ones have no umbrella and feel the drops with open hands
    act, cheer: () => character.gesture('cheer'), laugh: () => { smile(true); character.gesture('giggle'); }, smile: () => smile(true),
  });
  for (const b of document.querySelectorAll('#choose [data-name]')) b.onclick = () => { picked = b.dataset.name; wakeSound(); $('choose').close(); };
  // A tap on the name changes to the other character until the page is reloaded, also during a call.
  $('which').onclick = async () => {
    if (call && !call.connected) return; // the ringing picture is fitted to the face of this one
    const next = only === 'rive' ? 'blender' : 'rive';
    inviting++; wakeSound(); $('which').disabled = $('start').disabled = true;
    if (await useEngine(next)) { only = next; nameIt(); }
    $('which').disabled = $('start').disabled = false;
    if (call) listen(); else if ($('stage').dataset.view === 'home') invite(0.5);
  };
  $('choose-cancel').onclick = () => $('choose').close();
  $('choose').onclose = chosen;
  $('end').onclick = endCall; $('mute').onclick = mute; $('voice').onclick = () => hushed(!voiceOff);
  $('type').onclick = () => typing($('typing').hidden);
  const closeChat = () => { typing(false); $('type').focus({ preventScroll: true }); }; // what is written stays there for the next time
  $('close-chat').onclick = closeChat;
  $('typing').onkeydown = event => { if (event.key === 'Escape' && !event.isComposing) closeChat(); };
  const extras = open => { $('extras').hidden = !open; $('more').setAttribute('aria-expanded', String(open)); }; // what a child seldom needs: Elvo listens by itself, and a tap on it stops its talking
  $('more').onclick = () => extras($('extras').hidden);
  $('zoom').onclick = () => { zoom(); extras(false); };
  $('close-board').onclick = closeBoard;
  $('learn').onclick = pickLesson; for (const name of ['aloud', 'next']) $(name).onclick = () => { if (!call?.connected) return; if (!lessons.teaching()) quiet(); wakeSound(); lessons[name](); }; $('learn').hidden = !LESSONS.length;
  $('lessons-cancel').onclick = () => $('lessons').close();
  $('lessons').onclose = () => { if ($('lessons').returnValue !== 'picked') listen(); };
  const hold = $('hold');
  hold.onpointerdown = event => { if (event.button) return; hold.setPointerCapture(event.pointerId); holdStart(); };
  hold.onpointerup = hold.onpointercancel = hold.onlostpointercapture = holdEnd;
  hold.onkeydown = event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); if (!event.repeat) holdStart(); } };
  hold.onkeyup = hold.onblur = holdEnd;
  hold.oncontextmenu = event => event.preventDefault(); // a long press on a phone
  $('raise').onclick = () => { extras(false); raiseHand(); };
  $('hush').onclick = () => { extras(false); interrupt(); }; $('character').onclick = $('mascot').onclick = tapElvo;
  $('ask').onsubmit = event => { event.preventDefault(); const text = $('question').value; $('question').value = ''; grow(); if (!call?.connected) return; if (text.trim()) call.count('text'); ask(text); };
  // The field grows with a long message, up to four lines. Then it scrolls.
  function grow() { const box = $('question'), high = box.offsetHeight; box.style.height = 'auto'; box.style.height = `${box.scrollHeight + box.offsetHeight - box.clientHeight}px`; if (box.offsetHeight !== high) newest(); }
  $('question').oninput = () => { grow(); if (call) call.silent = 0; };
  $('question').onkeydown = event => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); $('ask').requestSubmit(); } };
  $('open-controls').hidden = !new URLSearchParams(location.search).has('test'); // open /?test to see the link
  if ($('open-controls')) $('open-controls').onclick = () => { stopSpeech(); show('controls'); spent(); }; // the link may be left out of the page
  $('close-controls').onclick = () => { stopTour(); quiet(); useEngine(only || 'rive'); note(); show('home'); invite(8); };

  // How much of the voice came from recordings, which is what decides the cost.
  async function spent() {
    const { letters } = await fetch('api/status').then(r => r.json()).catch(() => ({}));
    if (letters) $('letters').textContent = `Voice since the server started: ${letters.bought} letters bought, ${letters.recorded} from recordings.`;
  }

  const quietly = choose => name => { stopSpeech(); choose(name); };
  addButtons('mode', MODES, quietly(setMode)); addButtons('mood', MOODS, setMood); addButtons('mouth', MOUTHS, quietly(setMouth));
  gestureButtons();
  for (const b of $('engine').children) b.onclick = () => useEngine(b.dataset.name);
  $('show').onclick = () => { if (tourTimer) { stopTour(); setMode('idle'); setMood('happy'); } else { stopSpeech(); tour(); } };
  $('say').onsubmit = event => { event.preventDefault(); speak($('text').value); };
  $('stop').onclick = () => stopSpeech();
  $('text').onkeydown = event => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); if (!speech) $('say').requestSubmit(); } };
  setMode('idle'); setMood('happy');
  const missing = [status.demo && (status.voice || 'ElevenLabs'), status.chat_demo && 'OpenAI'].filter(Boolean);
  if (missing.length) resting = `Demo mode: add your ${missing.join(' and ')} key${missing[1] ? 's' : ''}`;
  if (!speech && !$('note').textContent) note();
  addEventListener('click', firstClick);
  const left = leftCall(); if (left) goOn(left); else if (!inviting && !call) invite();
})();
