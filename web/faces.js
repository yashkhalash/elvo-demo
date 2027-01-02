// Drawings used on every page: a face for each mood, Elvo's own picture, the pictures of a plan, and the confetti.
(root => {
  // Everything is made of the same soft clay as Elvo: light from the upper left, a lavender shade at the edge. `shape` is a path without a fill.
  let clays = 0;
  root.clay = (shape, colour) => {
    const id = `clay${clays++}`; // each drawing has its own light, so it stays when another drawing is hidden or removed
    return `<radialGradient id="${id}" cx=".36" cy=".26" r=".82"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset=".48" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-color="#7a55ad" stop-opacity="0"/><stop offset="1" stop-color="#7a55ad" stop-opacity=".42"/></radialGradient>${shape.replaceAll('<path', `<path fill="${colour}"`)}${shape.replaceAll('<path', `<path fill="url(#${id})"`)}`;
  };
  // How Elvo looks with each feeling. The head is Elvo's own picture with an empty face, peek/blank.webp, and only the eyes and the mouth are drawn. They are a little larger than Elvo's, to be seen on a small button.
  const EYES = {
    dots: '<ellipse cx="36.500" cy="41" rx="4.800" ry="4.300"/><ellipse cx="66.500" cy="41" rx="4.800" ry="4.300"/><g fill="#fff"><circle cx="38" cy="39.500" r="1.500"/><circle cx="68" cy="39.500" r="1.500"/></g>',
    closed: '<g class="line"><path d="M31 41q5.500 5 11 0M61 41q5.500 5 11 0"/></g>',
    joy: '<g class="line"><path d="M31 43q5.500-8 11 0M61 43q5.500-8 11 0"/></g>',
  };
  const BLUSH = '<g fill="#f08fb4" opacity=".5"><ellipse cx="28" cy="50" rx="6" ry="3.600"/><ellipse cx="75" cy="50" rx="6" ry="3.600"/></g>', DROP = '#5aa2e8';
  const MOODS = { // the colour behind Elvo, the eyes, the rest of the face
    happy: ['var(--amber-tint)', EYES.dots, `${BLUSH}<path class="line" d="M41 51q10.500 11 21 0"/>`],
    excited: ['var(--glow)', EYES.joy, `${BLUSH}<path d="M40 50h23a11.500 12 0 0 1-23 0z"/><ellipse cx="51.500" cy="58.500" rx="6" ry="3" fill="#f29ab8"/><g class="sparks" fill="#fff6d2"><path d="M14 15l2.500 6 6 2.500-6 2.500-2.500 6-2.500-6-6-2.500 6-2.500z"/><path d="M88 11l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></g>`],
    calm: ['var(--mint-tint)', EYES.closed, '<path class="line" d="M45 53q6.500 5 13 0"/>'],
    tired: ['var(--lilac)', EYES.closed, '<ellipse cx="51.500" cy="55" rx="4.500" ry="5.500"/><g class="line"><path d="M79 9h11L79 22h11"/><path d="M71 1.500h6.500l-6.500 7.500h6.500"/></g>'],
    worried: ['var(--amber-tint)', EYES.dots, `<g class="line"><path d="M30 33l10-4M73 33l-10-4"/><path d="M42 55q3.200-5 6.400 0t6.400 0 6.400 0"/></g><path fill="${DROP}" d="M82 26q6 8 0 11.500-6-3.500 0-11.500z"/>`],
    sad: ['var(--lilac)', EYES.dots, `<g class="line"><path d="M30 34l9-3M73 34l-9-3"/><path d="M42 58q9.500-8.500 19 0"/></g><path fill="${DROP}" stroke="#fff" stroke-width="1.200" d="M70 47q6.500 9 0 13-6.500-4 0-13z"/>`],
    angry: ['var(--coral-tint)', EYES.dots, '<g class="line"><path d="M29 30l13 6M74 30l-13 6"/><path d="M42 58q9.500-7 19 0"/></g>'],
    frustrated: ['var(--coral-tint)', EYES.dots, '<g class="line"><path d="M30 33l12 3M73 33l-12 3"/><path d="M41 55l5-3.500 5 3.500 5-3.500 5 3.500"/></g>'],
    discouraged: ['var(--subtle)', EYES.closed, '<g class="line"><path d="M31 34l9-3M72 34l-9-3"/><path d="M44 57q7.500-5.500 15 0"/></g>'],
  };
  root.MOOD_NAMES = ['excited', 'happy', 'calm', 'sad', 'angry']; // the ones to tap: Great, Happy, Okay, Sad and Upset, as in Figma. Their pictures are in moods/. Elvo notices the others in what the child says
  root.moodFace = mood => {
    const [colour, eyes, rest] = MOODS[mood] || MOODS.calm, id = `head${clays++}`;
    return `<svg class="face" viewBox="0 0 100 100" aria-hidden="true"><g class="behind">${root.clay('<path d="M50 3a47 47 0 1 1 0 94 47 47 0 0 1 0-94z"/>', colour)}</g><clipPath id="${id}"><circle cx="50" cy="50" r="47"/></clipPath><g clip-path="url(#${id})"><image href="peek/blank.webp" x="-1.900" y="7" width="103.400" height="103.400"/></g><g fill="#402b5f">${eyes}${rest}</g></svg>`;
  };
  // The eye in a password field, on the sign-in page and in Change password
  root.EYE = '<svg viewBox="0 0 24 24" aria-hidden="true"><g class="open"><path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7-10-7-10-7z"/><circle class="pupil" cx="12" cy="12" r="3.400"/></g><path class="closed" d="M3 10.500c2.500 4 5.500 5.500 9 5.500s6.500-1.500 9-5.500M5.600 14 4 16.500M12 16v3M18.400 14l1.600 2.500"/></svg>';
  // The picture of the child, on both pages: a girl or a boy when the parent chose it, or else a child.
  root.CHILD_FACES = { girl: '👧', boy: '👦', '': '🧒' };
  // The one picture of Elvo, for every place without the moving character. It is never drawn again in another way: only the whole picture moves.
  root.elvoPicture = () => '<img class="elvo" src="mascot.webp" width="459" height="605" alt="" draggable="false">';

  // Picture, the soft colour for the parent page, and the strong one for the child's path.
  // The emoji is only for the list of kinds in Edit plan, where a page can show nothing but text. Everywhere else buttons.js draws the step.
  const KINDS = root.PLAN_KINDS = { snack: ['🍎', 'var(--coral-tint)', 'var(--coral-tint)'], rest: ['😌', 'var(--lilac)', 'var(--lilac)'], homework: ['📚', 'var(--lilac)', 'var(--lilac)'], revision: ['🧠', 'var(--amber-tint)', 'var(--amber-tint)'], sport: ['⚽', 'var(--mint-tint)', 'var(--mint-tint)'], play: ['🎨', 'var(--amber-tint)', 'var(--amber-tint)'], family: ['🏡', 'var(--coral-tint)', 'var(--coral-tint)'] };
  // Draws the steps of a plan. `onTick` is given when the child may finish them.
  root.drawSteps = (list, steps, { minutes, onTick, finished } = {}) => {
    list.replaceChildren(...steps.map((step, i) => {
      const li = document.createElement('li'), stone = document.createElement('span'), words = document.createElement('div'), title = document.createElement('b'), time = document.createElement('small');
      const [, , colour] = KINDS[step.kind] || KINDS.play;
      li.style.setProperty('--i', i); li.className = step.done ? 'done' : '';
      stone.className = 'stone pic'; stone.style.setProperty('--clay', colour); stone.innerHTML = root.buttons.step(step); stone.ariaHidden = 'true';
      title.dir = 'auto'; title.textContent = step.title; time.textContent = `${step.start} · ${step.minutes} ${minutes || 'min'}`;
      words.append(title, time); li.append(stone, words);
      if (onTick || step.done) {
        const tick = document.createElement('button');
        tick.type = 'button'; tick.className = 'tick'; tick.textContent = '✓'; tick.disabled = !onTick;
        tick.setAttribute('aria-pressed', String(Boolean(step.done))); tick.setAttribute('aria-label', `${finished || 'Finished'}: ${step.title}`);
        if (onTick) tick.onclick = () => onTick(i, !step.done, tick);
        li.append(tick);
      }
      return li;
    }));
  };

  const COLOURS = ['#fbe6ab', '#fad2c0', '#d4bee9', '#e4cff4', '#8870ff', '#efc8e4'];
  // Paper pieces that fly out of a place on the screen.
  root.party = (x = innerWidth / 2, y = innerHeight * 0.4, count = 60, into = document.body) => { // into: an open window, which lies above the page
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div'); box.className = 'party'; box.ariaHidden = 'true';
    for (let i = 0; i < count; i++) {
      const piece = document.createElement('i'), angle = Math.random() * Math.PI * 2, far = 70 + Math.random() * Math.min(innerWidth, 700) * 0.45 * Math.sqrt(count / 60);
      piece.style.background = COLOURS[i % COLOURS.length]; if (i % 3 === 0) piece.style.borderRadius = '50%';
      const dx = Math.cos(angle) * far, dy = Math.sin(angle) * far * 0.7 - 90, turn = Math.random() * 900 - 450;
      piece.animate([
        { transform: `translate(${x}px,${y}px) scale(.2)`, opacity: 1 },
        { transform: `translate(${x + dx}px,${y + dy}px) rotate(${turn / 2}deg)`, opacity: 1, offset: 0.35, easing: 'ease-in' },
        { transform: `translate(${x + dx * 1.2}px,${y + dy + 340}px) rotate(${turn}deg)`, opacity: 0 },
      ], { duration: 1700 + Math.random() * 900, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both' });
      box.append(piece);
    }
    into.append(box); setTimeout(() => box.remove(), 2800);
  };
  // How Elvo joins in with each feeling, in the window before a call: a move, and the look on its face.
  const FEELS = { happy: ['open', 'happy'], excited: ['cheer', 'excited'], calm: ['nod', 'happy'], tired: ['lean', 'caring'], worried: ['look', 'caring'], sad: ['lean', 'caring'], angry: ['shake', 'surprised'] };
  // Puts the Elvo that moves into `into` and lets it do these moves by itself, one after another. Null where it is not on the page, such as on the parent page. See lendElvo() in app.js.
  root.playElvo = (into, moves = [], every = 3600) => {
    const elvo = root.lendElvo?.(into);
    if (!elvo) return null;
    let turn = 0;
    const next = () => elvo.move(moves[turn++ % moves.length]), timer = moves.length ? setInterval(next, every) : null, first = moves.length ? setTimeout(next, 700) : null;
    const stop = () => { clearInterval(timer); clearTimeout(first); };
    into.onclick = () => elvo.move('giggle');
    return { move(...how) { stop(); elvo.move(...how); }, back() { stop(); elvo.back(); } }; // told what to do, it stops choosing by itself
  };
  // A window in which Elvo asks something, with two answers. words.moves: what Elvo does meanwhile.
  let goodbye = null;
  function elvoAsks(words, alone = false) { // alone: only the words and the buttons, and Elvo stays on the page
    const make = (tag, className, text = '') => { const e = document.createElement(tag); e.className = className; e.textContent = text; e.dir = 'auto'; return e; };
    const box = goodbye = make('dialog', 'bye'), scene = make('div', 'bye-scene'), title = make('h2', '', words.title), text = make('p', '', words.text), problem = make('p', 'bye-problem');
    const buttons = make('div', 'bye-buttons'), stay = make('button', 'toy yes', words.stay), go = make('button', 'toy', words.leave);
    const place = make('div', 'elvo alive'), elvo = alone ? null : root.playElvo(place, words.moves);
    scene.ariaHidden = 'true'; scene.innerHTML = `<i>★</i><i>★</i><i>★</i>${elvo || alone ? '' : elvoPicture()}<span></span>`; scene.hidden = alone; if (elvo) scene.append(place);
    title.id = 'bye-title'; box.setAttribute('aria-labelledby', title.id); title.setAttribute('aria-live', 'polite'); problem.setAttribute('role', 'alert');
    stay.type = go.type = 'button'; stay.onclick = () => box.close();
    const closed = then => { box.onclose = () => { elvo?.back(); box.remove(); then?.(); }; }; closed(); // Elvo goes home first, because a call may begin
    buttons.append(stay, go); box.append(scene, title, text, problem, buttons); document.body.append(box); box.showModal();
    return { box, scene, title, text, problem, buttons, stay, go, elvo, closed };
  }
  // The parent asked Elvo to invite the child. `seen` runs with each answer, `call` only when the child wants to talk.
  root.askChild = (words, seen, call) => {
    if (goodbye?.open) return false;
    const { box, stay, go, elvo, closed } = elvoAsks(words);
    stay.onpointerenter = () => elvo?.move('cheer', 'excited'); go.onpointerenter = () => elvo?.move('nod', 'happy');
    stay.onclick = () => { box.close(); call(); }; go.onclick = () => box.close(); closed(seen);
    return true;
  };
  // voice: { begin(named, ears), stop() }. Elvo asks it aloud and names each feeling, and `named` gets its number, so its face jumps and Elvo makes the same one. A tap on Elvo asks again.
  // The child may also say it: ears.pick(mood, said) takes that face as a tap does, and ears.level(loud) moves the microphone beside Elvo while it listens, or hides it with null.
  // Before a call: how does the child feel? `done` gets the feeling, '' for a call without one, or undefined when the window was closed and nobody wants to call.
  root.askFeeling = (words, done, voice) => {
    if (goodbye?.open) return false;
    const { box, scene, title, text, buttons, stay, go, elvo, closed } = elvoAsks(words), faces = document.createElement('div'), shut = document.createElement('button');
    let answer, told = null, chosen = false;
    box.className += ' ask-feeling'; faces.className = 'feelings'; stay.hidden = true;
    faces.append(...MOOD_NAMES.map((mood, i) => {
      const b = document.createElement('button'), name = document.createElement('span');
      b.type = 'button'; b.className = 'feeling'; b.style.setProperty('--i', i); b.innerHTML = `<img src="moods/${mood}.webp" width="280" height="280" alt="" draggable="false">`; name.textContent = words.moods[mood][0]; b.append(name);
      b.onpointerenter = () => { if (!chosen) elvo?.move(...FEELS[mood]); }; // Elvo feels with the child
      b.onclick = (_, said = null) => {
        if (chosen) return;
        told = said; voice?.stop(); named(-1); elvo?.move(...FEELS[mood]);
        chosen = true; box.className += ' chosen'; b.className += ' mine'; root.play?.burst(b, box);
        const then = !told && words.then?.[mood]; // who said it aloud need not tap again
        setTimeout(() => { if (!box.open) return; if (then) return comfort(mood, then, b); answer = mood; box.close(); }, 1000); // time to see it jump
      };
      return b;
    }));
    // A hard feeling that was tapped: Elvo thanks the child, which then chooses to talk or to be cheered up, or changes the face. As in Figma.
    const comfort = (mood, then, face) => {
      const make = (tag, className, text = '') => { const e = document.createElement(tag); e.className = className; e.textContent = text; e.dir = 'auto'; return e; };
      const card = make('div', 'felt-card'), row = make('div', 'felt-row'), picture = make('img', ''), change = make('button', 'felt-change', then.change), both = make('div', 'felt-buttons'), chat = make('button', 'toy yes', then.chat), cheer = make('button', 'toy', then.cheer);
      picture.src = `moods/${mood}.webp`; picture.alt = ''; change.type = chat.type = cheer.type = 'button';
      const ends = cheers => { answer = mood; told = cheers ? { text: then.asks, more: true } : null; box.close(); };
      chat.onclick = () => ends(false); cheer.onclick = () => ends(true);
      change.onclick = () => { card.remove(); title.textContent = words.title; text.hidden = faces.hidden = buttons.hidden = false; chosen = false; now = -1; elvo?.move('offer', 'happy'); face.focus({ preventScroll: true }); };
      box.className = box.className.replace(' chosen', ''); face.className = 'feeling';
      title.textContent = then.title; text.hidden = faces.hidden = buttons.hidden = true;
      row.append(picture, make('b', '', then.felt), change); both.append(chat, cheer); card.append(row, both); box.append(card); chat.focus({ preventScroll: true });
    };
    let now = -1;
    const named = at => {
      if (chosen || at === now) return;
      now = at;
      [...faces.children].forEach((b, i) => b.classList.toggle('named', i === at));
      elvo?.move(...at < 0 ? ['offer', 'happy'] : FEELS[MOOD_NAMES[at]]);
    };
    const ask = () => { if (!chosen) voice?.begin(named, ears); };
    shut.type = 'button'; shut.className = 'shut'; shut.textContent = '✕'; shut.setAttribute('aria-label', words.close); shut.onclick = () => box.close();
    go.onclick = () => { if (chosen) return; answer = ''; box.close(); };
    closed(() => done(answer, told));
    const mic = document.createElement('div'); mic.className = 'hears'; mic.innerHTML = `<svg viewBox="-24 -24 48 48">${SIGNS.mic}</svg>`; mic.hidden = true; scene.append(mic);
    const ears = {
      pick(mood, said) { // '' for a call without a face
        if (chosen || !box.open) return;
        const face = faces.children[MOOD_NAMES.indexOf(mood)];
        if (face) return face.onclick(null, said);
        told = said; answer = mood; box.close(); // a feeling without a face, such as tired, is taken too
      },
      level(loud) { mic.hidden = loud === null; mic.style.setProperty('--loud', loud || 0); },
    };
    box.append(shut, faces, buttons); faces.children[0].focus({ preventScroll: true });
    [...faces.children].forEach(b => { b.onfocus = b.onpointerenter; }); // with the keyboard too
    scene.onclick = ask; ask();
    return true;
  };
  // Small moving pictures of what to do, for a child who cannot read yet: a hand shows where to press. They stand beside Elvo in its window, and how they move is in kids.css.
  const HAND = '<g fill="#f6cfae" stroke="#8a5a3c" stroke-width="2.500" stroke-linejoin="round"><path d="M-5 5a5.500 5.500 0 0 1 11 0v17q3-3 7-1 3-2 7 1 7-1 7 7v9q0 13-13 13H8Q0 51-5 43l-8-12q-3-6 3-7 3 0 5 3z"/></g>';
  const SIGNS = {
    sound: '<path d="M-13-5h6l9-8v26l-9-8h-6z" fill="#4b2dde"/><path d="M7-6q5 6 0 12M12-11q9 11 0 22" fill="none" stroke="#4b2dde" stroke-width="3" stroke-linecap="round"/>',
    mic: '<rect x="-5" y="-14" width="10" height="18" rx="5" fill="#4b2dde"/><path d="M-9-2a9 9 0 0 0 18 0M0 7v6M-5 13H5" fill="none" stroke="#4b2dde" stroke-width="3" stroke-linecap="round"/>',
  };
  const CARD = 'fill="#fff" stroke="#ddd6ff" stroke-width="3"';
  const SHOWS = {
    // the button at the side of a tablet, and the sound that grows
    louder: () => `<rect x="18" y="12" width="112" height="128" rx="16" fill="#8870ff"/><rect x="27" y="22" width="94" height="108" rx="9" fill="#fff"/><path d="M40 68h12l17-15v46L52 84H40z" fill="#4b2dde"/><g fill="none" stroke="#4b2dde" stroke-width="6" stroke-linecap="round"><path class="grow" d="M79 67q7 9 0 18"/><path class="grow" style="--i:1" d="M89 58q14 18 0 36"/><path class="grow" style="--i:2" d="M99 49q21 27 0 54"/></g><g class="pressed"><rect x="130" y="42" width="10" height="34" rx="4" fill="#efb400"/></g><path d="M151 32h14M158 25v14" stroke="#2d206b" stroke-width="5" stroke-linecap="round"/><g transform="translate(143 60) rotate(-72)"><g class="poke">${HAND}</g></g>`,
    // the small picture beside the web address, and the switch that it opens
    site: sign => `<rect x="6" y="8" width="188" height="36" rx="18" ${CARD}/><circle class="glow" cx="27" cy="26" r="13" fill="#fff1c7"/><path d="M20 22h14M20 30h14" stroke="#2d206b" stroke-width="2.500" stroke-linecap="round"/><g fill="#2d206b"><circle cx="30" cy="22" r="3"/><circle cx="24" cy="30" r="3"/></g><path d="M52 26h92" stroke="#e9e6f0" stroke-width="7" stroke-linecap="round"/><g class="opens"><rect x="10" y="54" width="150" height="50" rx="14" ${CARD}/><g transform="translate(38 79)">${SIGNS[sign]}</g><rect x="98" y="66" width="48" height="26" rx="13" fill="#e9e6f0"/><rect class="turns" x="98" y="66" width="48" height="26" rx="13" fill="#4dd9bf"/><circle class="slides" cx="133" cy="79" r="10" fill="#fff"/></g><g transform="translate(131 88)"><g class="walks">${HAND}</g></g>`,
    // the question of the browser
    allow: (sign, word) => `<rect x="14" y="8" width="172" height="118" rx="18" ${CARD}/><g transform="translate(100 34) scale(1.200)">${SIGNS[sign]}</g><g class="pressed"><rect x="32" y="58" width="136" height="30" rx="15" fill="#4b2dde"/><text x="100" y="79" text-anchor="middle" fill="#fff" font-family="Nunito,Nunito,system-ui,sans-serif" font-size="17" font-weight="600">${word}</text></g><rect x="32" y="96" width="136" height="18" rx="9" fill="#f6f5fa"/><g transform="translate(146 80)"><g class="poke">${HAND}</g></g>`,
  };
  // Puts one of these pictures beside Elvo, or takes it away.
  const shower = ({ box, scene }) => {
    const picture = document.createElement('div'); picture.className = 'show-how'; scene.append(picture);
    return (kind, ...how) => { picture.innerHTML = kind ? `<svg viewBox="0 0 200 150">${SHOWS[kind](...how)}</svg>` : ''; box.classList.toggle('helping', Boolean(kind)); };
  };
  // Before the first call: may Elvo use the microphone? The child answers alone. `allow` opens the browser's own question and gives true, or what is wrong: one of words.problems.
  // `permission` is what the browser says about the microphone, or nothing when it does not tell. When it is turned on there, Elvo goes on by itself. `done` runs when the window is closed.
  root.askMic = (words, allow, done, permission) => {
    if (goodbye?.open) return false;
    const open = permission?.state === 'granted'; // the browser will not ask, so nothing about its Allow
    const asks = elvoAsks(open ? { ...words, text: words.short } : words), { box, title, text, problem, buttons, stay, go, elvo, closed } = asks, show = shower(asks);
    stay.onpointerenter = () => elvo?.move('cheer', 'excited'); go.onpointerenter = () => elvo?.move('nod', 'happy');
    const help = kind => { stay.disabled = false; stay.textContent = words.again; text.hidden = true; problem.textContent = words.problems[kind]; show({ closed: 'allow', blocked: 'site' }[kind], 'mic', words.allow); elvo?.move('offer', 'happy'); };
    stay.onclick = async () => {
      if (stay.disabled) return;
      stay.disabled = true; problem.textContent = ''; text.hidden = false; show(); if (permission?.state !== 'granted') { text.textContent = words.wait; show('allow', 'mic', words.allow); } elvo?.move('offer', 'happy');
      const found = await allow();
      if (!box.open) return;
      if (found !== true) return help(found);
      show(); box.classList.add('going'); title.textContent = words.done; text.hidden = buttons.hidden = true;
      elvo?.move('cheer', 'excited'); root.party(undefined, undefined, 40, box); setTimeout(() => box.close(), 1500); // time to cheer
    };
    if (permission?.state === 'denied') help('blocked'); // the browser would not ask, so the help comes at once
    const turned = () => { if (permission.state === 'granted' && box.open) stay.onclick(); };
    permission?.addEventListener('change', turned);
    closed(() => { permission?.removeEventListener('change', turned); done?.(); });
    return true;
  };
  // Can the child hear Elvo? No browser asks for sound, and a page is not told that it is muted, so only the child knows. `play` says hello, `stop` ends it, and `done` gets true after a yes, and as the second value true when the child said no.
  // Each no shows one thing to try, words.help, and then Elvo says hello again. `now`: the child asked for it with a tap, so Elvo says hello at once.
  root.askSound = (words, play, stop, done, now = false) => {
    if (goodbye?.open) return false;
    const asks = elvoAsks(words), { box, scene, title, text, problem, buttons, stay, go, elvo, closed } = asks, show = shower(asks), waves = document.createElement('div');
    let hears = false, tries = 0;
    waves.className = 'waves'; waves.innerHTML = '<b></b><b></b><b></b>'; scene.append(waves);
    // The answers are faces, so a child who cannot read knows them too.
    const answers = (yes, no, faces) => { stay.textContent = yes; go.textContent = no; if (faces) { stay.insertAdjacentHTML('afterbegin', moodFace('happy')); go.insertAdjacentHTML('afterbegin', moodFace('worried')); } buttons.classList.toggle('faces', faces); box.classList.toggle('speaking', faces); };
    const later = () => box.close();
    const hello = () => {
      problem.textContent = ''; text.hidden = false; text.textContent = words.listen; show(); answers(words.yes, words.no, true); elvo?.move('wave', 'happy');
      stay.onclick = () => {
        if (hears) return;
        hears = true; stop(); box.classList.toggle('speaking', false); box.classList.add('going'); title.textContent = words.done; text.hidden = buttons.hidden = true;
        elvo?.move('cheer', 'excited'); root.party(undefined, undefined, 40, box); setTimeout(() => box.close(), 1500); // time to cheer
      };
      go.onclick = () => { const at = tries++ % words.help.length; stop(); text.hidden = true; problem.textContent = words.help[at]; answers(words.again, words.leave, false); show(['louder', 'site'][at], 'sound'); stay.onclick = hello; go.onclick = later; elvo?.move('offer', 'happy'); };
      play();
    };
    stay.onclick = hello; go.onclick = later;
    closed(() => { stop(); done?.(hears, tries > 0); });
    if (now) hello();
    return true;
  };
  // Asks before signing out, as in Figma: Log out is yellow and comes first, Stay here is below it. `leave` signs out, and says no by throwing. `next` opens the sign-in page.
  root.askLeave = (words, leave, next) => {
    if (goodbye?.open) return;
    const { box, title, text, problem, buttons, stay, go } = elvoAsks(words, true);
    box.className += ' log-out'; stay.className = 'toy'; go.className = 'toy yes'; buttons.replaceChildren(go, stay); stay.focus({ preventScroll: true }); // Enter never signs out by mistake
    go.onclick = async () => {
      go.disabled = stay.disabled = true; problem.textContent = '';
      try { await leave(); } catch { problem.textContent = words.failed; go.disabled = stay.disabled = false; return; }
      box.classList.add('going'); title.textContent = words.done; text.hidden = buttons.hidden = true;
      setTimeout(next, 1100); // time to read it
    };
  };
  // The address of a big file with its version, which the server wrote in the page. The browser keeps such a file and never asks for it twice.
  const versions = JSON.parse(root.document?.querySelector?.('meta[name=files]')?.content || '{}');
  root.fileUrl = name => versions[name] ? `${name}?v=${versions[name]}` : name;
  root.namedFiles = () => Object.keys(versions);
  // The clouds in the sky: round and white with a blue edge, big shiny eyes and pink cheeks. How they blink is in theme.css.
  const PUFFS = 'M50 140A35 35 0 0 1 32 74A35 35 0 0 1 74 38A50 50 0 0 1 162 34A37 37 0 0 1 209 76A35 35 0 0 1 190 140A36 36 0 0 1 146 149A44 44 0 0 1 94 149A36 36 0 0 1 50 140z';
  const cloudEye = x => `<g class="cloud-eye"><circle cx="${x}" cy="88" r="14" fill="#1d1b2e"/><path d="M${x - 9} 94a10 10 0 0 0 18 0a12 9 0 0 1-18 0z" fill="#5b6fb0"/><g fill="#fff"><circle cx="${x - 4}" cy="82" r="5.500"/><circle cx="${x + 5}" cy="91" r="2.600"/></g></g><path class="cloud-lid" d="M${x - 12} 88q12 9 24 0" fill="none" stroke="#1d1b2e" stroke-width="4.500" stroke-linecap="round"/>`;
  root.cloud = () => `<svg viewBox="0 0 240 164"><path class="cloud-edge" d="${PUFFS}"/><path class="cloud-top" transform="translate(8.500 4) scale(.93 .9)" d="${PUFFS}"/><g fill="#ffa3b8"><ellipse cx="61" cy="108" rx="13" ry="9.500"/><ellipse cx="179" cy="108" rx="13" ry="9.500"/></g><g fill="#fff" opacity=".75"><ellipse cx="57" cy="104.500" rx="3.600" ry="2.200"/><ellipse cx="175" cy="104.500" rx="3.600" ry="2.200"/></g>${cloudEye(86)}${cloudEye(154)}<path class="cloud-smile" d="M109 100q11 13 22 0" fill="none" stroke="#1d1b2e" stroke-width="4.500" stroke-linecap="round"/><g class="cloud-oh"><path d="M107 98h26a13 17 0 0 1-26 0z" fill="#1d1b2e" stroke="#1d1b2e" stroke-width="3" stroke-linejoin="round"/><ellipse cx="120" cy="110" rx="7" ry="4" fill="#ff8fa8"/></g></svg>`;
  for (const cloud of root.document?.querySelectorAll?.('.sky .cloud') || []) cloud.innerHTML = root.cloud();
  root.localNow = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }; // the time on this device's clock
})(globalThis);
