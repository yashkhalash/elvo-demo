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
    happy: ['#fbd873', EYES.dots, `${BLUSH}<path class="line" d="M41 51q10.500 11 21 0"/>`],
    excited: ['#fba48f', EYES.joy, `${BLUSH}<path d="M40 50h23a11.500 12 0 0 1-23 0z"/><ellipse cx="51.500" cy="58.500" rx="6" ry="3" fill="#f29ab8"/><g class="sparks" fill="#fff6d2"><path d="M14 15l2.500 6 6 2.500-6 2.500-2.500 6-2.500-6-6-2.500 6-2.500z"/><path d="M88 11l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></g>`],
    calm: ['#a5dcc5', EYES.closed, '<path class="line" d="M45 53q6.500 5 13 0"/>'],
    tired: ['#9fa3e6', EYES.closed, '<ellipse cx="51.500" cy="55" rx="4.500" ry="5.500"/><g class="line"><path d="M79 9h11L79 22h11"/><path d="M71 1.500h6.500l-6.500 7.500h6.500"/></g>'],
    worried: ['#f9bd8a', EYES.dots, `<g class="line"><path d="M30 33l10-4M73 33l-10-4"/><path d="M42 55q3.200-5 6.400 0t6.400 0 6.400 0"/></g><path fill="${DROP}" d="M82 26q6 8 0 11.500-6-3.500 0-11.500z"/>`],
    sad: ['#8fbcf0', EYES.dots, `<g class="line"><path d="M30 34l9-3M73 34l-9-3"/><path d="M42 58q9.500-8.500 19 0"/></g><path fill="${DROP}" stroke="#fff" stroke-width="1.200" d="M70 47q6.500 9 0 13-6.500-4 0-13z"/>`],
    angry: ['#ee7f92', EYES.dots, '<g class="line"><path d="M29 30l13 6M74 30l-13 6"/><path d="M42 58q9.500-7 19 0"/></g>'],
    frustrated: ['#f2a07c', EYES.dots, '<g class="line"><path d="M30 33l12 3M73 33l-12 3"/><path d="M41 55l5-3.500 5 3.500 5-3.500 5 3.500"/></g>'],
    discouraged: ['#b9b4d2', EYES.closed, '<g class="line"><path d="M31 34l9-3M72 34l-9-3"/><path d="M44 57q7.500-5.500 15 0"/></g>'],
  };
  root.MOOD_NAMES = Object.keys(MOODS).slice(0, 7); // the ones to tap. Elvo notices the others in what the child says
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
  const KINDS = root.PLAN_KINDS = { snack: ['🍎', '#fde0d6', '#f8bdab'], rest: ['😌', '#e6dcfa', '#c6b0ee'], homework: ['📚', '#e0e1fb', '#b4b8f0'], revision: ['🧠', '#fadcec', '#efb2d4'], sport: ['⚽', '#ecdcf8', '#d3aeea'], play: ['🎨', '#fff0c8', '#ffdc87'], family: ['🏡', '#ffe6d2', '#fac59d'] };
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

  const COLOURS = ['#fbe6ab', '#fad2c0', '#d4bee9', '#e4cff4', '#a987dc', '#efc8e4'];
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
  function elvoAsks(words) {
    const make = (tag, className, text = '') => { const e = document.createElement(tag); e.className = className; e.textContent = text; e.dir = 'auto'; return e; };
    const box = goodbye = make('dialog', 'bye'), scene = make('div', 'bye-scene'), title = make('h2', '', words.title), text = make('p', '', words.text), problem = make('p', 'bye-problem');
    const buttons = make('div', 'bye-buttons'), stay = make('button', 'toy yes', words.stay), go = make('button', 'toy', words.leave);
    const place = make('div', 'elvo alive'), elvo = root.playElvo(place, words.moves);
    scene.ariaHidden = 'true'; scene.innerHTML = `<i>★</i><i>★</i><i>★</i>${elvo ? '' : elvoPicture()}<span></span>`; if (elvo) scene.append(place);
    title.id = 'bye-title'; box.setAttribute('aria-labelledby', title.id); title.setAttribute('aria-live', 'polite'); problem.setAttribute('role', 'alert');
    stay.type = go.type = 'button'; stay.onclick = () => box.close();
    const closed = then => { box.onclose = () => { elvo?.back(); box.remove(); then?.(); }; }; closed(); // Elvo goes home first, because a call may begin
    buttons.append(stay, go); box.append(scene, title, text, problem, buttons); document.body.append(box); box.showModal();
    return { box, title, text, problem, buttons, stay, go, elvo, closed };
  }
  // The parent asked Elvo to invite the child. `seen` runs with each answer, `call` only when the child wants to talk.
  root.askChild = (words, seen, call) => {
    if (goodbye?.open) return false;
    const { box, stay, go, elvo, closed } = elvoAsks(words);
    stay.onpointerenter = () => elvo?.move('cheer', 'excited'); go.onpointerenter = () => elvo?.move('nod', 'happy');
    stay.onclick = () => { box.close(); call(); }; go.onclick = () => box.close(); closed(seen);
    return true;
  };
  // Before a call: how does the child feel? `done` gets the feeling, '' for a call without one, or undefined when the window was closed and nobody wants to call.
  root.askFeeling = (words, done) => {
    if (goodbye?.open) return false;
    const { box, buttons, stay, go, elvo, closed } = elvoAsks(words), faces = document.createElement('div'), shut = document.createElement('button');
    let answer, chosen = false;
    box.className += ' ask-feeling'; faces.className = 'feelings'; stay.hidden = true;
    faces.append(...MOOD_NAMES.map((mood, i) => {
      const b = document.createElement('button'), name = document.createElement('span');
      b.type = 'button'; b.className = 'feeling'; b.style.setProperty('--i', i); b.innerHTML = moodFace(mood); name.textContent = words.moods[mood][0]; b.append(name);
      b.onpointerenter = () => { if (!chosen) elvo?.move(...FEELS[mood]); }; // Elvo feels with the child
      b.onclick = () => {
        if (chosen) return;
        elvo?.move(...FEELS[mood]);
        chosen = true; box.className += ' chosen'; b.className += ' mine'; root.play?.burst(b, box);
        setTimeout(() => { if (box.open) { answer = mood; box.close(); } }, 1000); // time to see it jump
      };
      return b;
    }));
    shut.type = 'button'; shut.className = 'shut'; shut.textContent = '✕'; shut.setAttribute('aria-label', words.close); shut.onclick = () => box.close();
    go.onclick = () => { if (chosen) return; answer = ''; box.close(); };
    closed(() => done(answer));
    box.append(shut, faces, buttons); faces.children[0].focus({ preventScroll: true });
    [...faces.children].forEach(b => { b.onfocus = b.onpointerenter; }); // with the keyboard too
    return true;
  };
  // Before the first call: may Elvo use the microphone? The child answers alone. `allow` opens the browser's own question and gives true, or what is wrong: one of words.problems.
  // `permission` is what the browser says about the microphone, or nothing when it does not tell. When it is turned on there, Elvo goes on by itself. `done` runs when the window is closed.
  root.askMic = (words, allow, done, permission) => {
    if (goodbye?.open) return false;
    const open = permission?.state === 'granted'; // the browser will not ask, so nothing about its Allow
    const { box, title, text, problem, buttons, stay, go, elvo, closed } = elvoAsks(open ? { ...words, text: words.short } : words);
    stay.onpointerenter = () => elvo?.move('cheer', 'excited'); go.onpointerenter = () => elvo?.move('nod', 'happy');
    const help = kind => { stay.disabled = false; stay.textContent = words.again; text.hidden = true; problem.textContent = words.problems[kind]; elvo?.move('offer', 'happy'); };
    stay.onclick = async () => {
      if (stay.disabled) return;
      stay.disabled = true; problem.textContent = ''; text.hidden = false; if (permission?.state !== 'granted') text.textContent = words.wait; elvo?.move('offer', 'happy');
      const found = await allow();
      if (!box.open) return;
      if (found !== true) return help(found);
      box.classList.add('going'); title.textContent = words.done; text.hidden = buttons.hidden = true;
      elvo?.move('cheer', 'excited'); setTimeout(() => box.close(), 1500); // time to cheer
    };
    if (permission?.state === 'denied') help('blocked'); // the browser would not ask, so the help comes at once
    const turned = () => { if (permission.state === 'granted' && box.open) stay.onclick(); };
    permission?.addEventListener('change', turned);
    closed(() => { permission?.removeEventListener('change', turned); done?.(); });
    return true;
  };
  // Can the child hear Elvo? No browser asks for sound, and a page is not told that it is muted, so only the child knows. `play` says hello, `stop` ends it, and `done` gets true after a yes.
  root.askSound = (words, play, stop, done) => {
    if (goodbye?.open) return false;
    const { box, title, text, problem, buttons, stay, go, elvo, closed } = elvoAsks(words);
    let hears = false;
    const later = () => box.close();
    const hello = () => {
      problem.textContent = ''; text.hidden = false; text.textContent = words.listen; stay.textContent = words.yes; go.textContent = words.no;
      stay.onclick = () => {
        if (hears) return;
        hears = true; stop(); box.classList.add('going'); title.textContent = words.done; text.hidden = buttons.hidden = true;
        elvo?.move('cheer', 'excited'); setTimeout(() => box.close(), 1500); // time to cheer
      };
      go.onclick = () => { stop(); text.hidden = true; problem.textContent = words.help; stay.textContent = words.again; go.textContent = words.leave; stay.onclick = hello; go.onclick = later; elvo?.move('offer', 'happy'); };
      play();
    };
    stay.onclick = hello; go.onclick = later;
    closed(() => { stop(); done?.(hears); });
    return true;
  };
  // Asks before signing out, with Elvo waving goodbye. `leave` signs out, and says no by throwing. `next` opens the sign-in page.
  root.askLeave = (words, leave, next) => {
    if (goodbye?.open) return;
    const { box, title, text, problem, buttons, stay, go, elvo } = elvoAsks(words);
    stay.onpointerenter = () => elvo?.move('cheer', 'excited'); go.onpointerenter = () => elvo?.move('lean', 'caring');
    go.onclick = async () => {
      go.disabled = stay.disabled = true; problem.textContent = '';
      try { await leave(); } catch { problem.textContent = words.failed; go.disabled = stay.disabled = false; return; }
      box.classList.add('going'); title.textContent = words.done; text.hidden = buttons.hidden = true;
      elvo?.move('wave', 'happy'); setTimeout(next, elvo ? 1700 : 1100); // time to wave
    };
  };
  // The address of a big file with its version, which the server wrote in the page. The browser keeps such a file and never asks for it twice.
  const versions = JSON.parse(root.document?.querySelector?.('meta[name=files]')?.content || '{}');
  root.fileUrl = name => versions[name] ? `${name}?v=${versions[name]}` : name;
  root.namedFiles = () => Object.keys(versions);
  root.localNow = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }; // the time on this device's clock
})(globalThis);
