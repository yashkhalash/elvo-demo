// Drawings used on every page: a face for each mood, Elvo's own face, the pictures of a plan, and the confetti.
(root => {
  const EYES = {
    dots: '<ellipse cx="35" cy="46" rx="6" ry="8"/><ellipse cx="65" cy="46" rx="6" ry="8"/><g fill="#fff"><circle cx="37" cy="43" r="2.3"/><circle cx="67" cy="43" r="2.3"/></g>',
    closed: '<g class="line"><path d="M27 47q8 7 16 0M57 47q8 7 16 0"/></g>',
    joy: '<g class="line"><path d="M27 49q8-11 16 0M57 49q8-11 16 0"/></g>',
  };
  const MOODS = { // colour, eyes, the rest of the face
    happy: ['#ffe08c', EYES.dots, '<path class="line" d="M33 62q17 17 34 0"/>'],
    excited: ['#fbb5a5', EYES.joy, '<path d="M32 59h36a18 18 0 0 1-36 0z"/><ellipse cx="50" cy="72" rx="9" ry="4.500" fill="#f4769a"/>'],
    calm: ['#d3c0f2', EYES.closed, '<path class="line" d="M39 64q11 8 22 0"/>'],
    tired: ['#c0c3f2', EYES.closed, '<ellipse cx="50" cy="67" rx="6" ry="7"/><path class="line" d="M76 22h11l-11 12h11" stroke-width="3.500"/>'],
    worried: ['#fccfaf', EYES.dots, '<g class="line"><path d="M27 35l13-5M73 35l-13-5"/><path d="M36 68q4-6 9 0t9 0 9 0"/></g>'],
    sad: ['#b5d2f4', EYES.dots, '<path class="line" d="M37 70q13-12 26 0"/><path d="M71 56q7 9 0 13-7-4 0-13z" fill="#fff"/>'],
    angry: ['#f4a3b8', EYES.dots, '<g class="line"><path d="M26 32l15 6M74 32l-15 6"/><path d="M38 68q12-8 24 0"/></g>'],
  };
  root.MOOD_NAMES = Object.keys(MOODS);
  root.moodFace = mood => {
    const [colour, eyes, rest] = MOODS[mood] || MOODS.calm;
    return `<svg class="face" viewBox="0 0 100 100" aria-hidden="true"><path fill="${colour}" d="M50 5c27 0 44 17 44 45S77 95 50 95 6 78 6 50 23 5 50 5z"/><g fill="#fff" opacity=".35"><ellipse cx="33" cy="19" rx="13" ry="6" transform="rotate(-24 33 19)"/></g><g fill="#352a5c">${eyes}${rest}</g></svg>`;
  };
  // Elvo's face, for the pages without the moving character. login.html moves the eyes, and the hands that wait below the picture.
  let faces = 0; // each drawing has its own colours, because a hidden one cannot lend them
  root.elvoFace = () => {
    const skin = `elvo-face-${++faces}`;
    return `<svg class="face elvo" viewBox="0 0 240 230" aria-hidden="true"><defs><radialGradient id="${skin}" cx=".42" cy=".3" r=".8"><stop offset="0" stop-color="#eadcfa"/><stop offset=".55" stop-color="#d9c6f3"/><stop offset="1" stop-color="#bfa3e2"/></radialGradient></defs><path d="M120 12C170 12 203 48 203 98C203 131 189 152 175 168C168 184 206 190 226 230L14 230C34 190 72 184 65 168C51 152 37 131 37 98C37 48 70 12 120 12Z" fill="url(#${skin})"/><ellipse cx="88" cy="42" rx="26" ry="12" fill="#fff" opacity=".35" transform="rotate(-26 88 42)"/>`
      + '<g class="eyes"><ellipse cx="86" cy="104" rx="10" ry="8.500" fill="#352a5c"/><ellipse cx="154" cy="104" rx="10" ry="8.500" fill="#352a5c"/><circle cx="89" cy="101" r="2.800" fill="#fff"/><circle cx="157" cy="101" r="2.800" fill="#fff"/></g><path d="M107 131q14 8 28-2" fill="none" stroke="#352a5c" stroke-width="4" stroke-linecap="round"/>'
      + '<g class="hands" fill="#d3bdf0" stroke="#b497dc" stroke-width="3"><ellipse cx="74" cy="257" rx="28" ry="25"/><ellipse cx="166" cy="257" rx="28" ry="25"/></g></svg>';
  };

  // Picture, the soft colour for the parent page, and the strong one for the child's path.
  const KINDS = root.PLAN_KINDS = { snack: ['🍎', '#fde0d6', '#f8bdab'], rest: ['😌', '#e6dcfa', '#c6b0ee'], homework: ['📚', '#e0e1fb', '#b4b8f0'], revision: ['🧠', '#fadcec', '#efb2d4'], sport: ['⚽', '#ecdcf8', '#d3aeea'], play: ['🎨', '#fff0c8', '#ffdc87'], family: ['🏡', '#ffe6d2', '#fac59d'] };
  // Draws the steps of a plan. `onTick` is given when the child may finish them.
  root.drawSteps = (list, steps, { minutes, onTick, finished } = {}) => {
    list.replaceChildren(...steps.map((step, i) => {
      const li = document.createElement('li'), stone = document.createElement('span'), words = document.createElement('div'), title = document.createElement('b'), time = document.createElement('small');
      const [picture, colour] = KINDS[step.kind] || KINDS.play;
      li.style.setProperty('--i', i); li.className = step.done ? 'done' : '';
      stone.className = 'stone'; stone.style.setProperty('--stone', colour); stone.textContent = picture; stone.ariaHidden = 'true';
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

  const COLOURS = ['#ffe3a0', '#f8bdab', '#d9c6f3', '#b4b8f0', '#a987dc', '#f3bdd6'];
  // Paper pieces that fly out of a place on the screen.
  root.party = (x = innerWidth / 2, y = innerHeight * 0.4, count = 60) => {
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
    document.body.append(box); setTimeout(() => box.remove(), 2800);
  };
  root.localNow = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }; // the time on this device's clock
})(globalThis);
