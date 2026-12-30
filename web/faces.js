// Drawings used on every page: a face for each mood, Elvo's own face, the pictures of a plan, and the confetti.
(root => {
  const EYES = {
    dots: '<ellipse cx="35" cy="46" rx="6" ry="8"/><ellipse cx="65" cy="46" rx="6" ry="8"/><g fill="#fff"><circle cx="37" cy="43" r="2.3"/><circle cx="67" cy="43" r="2.3"/></g>',
    closed: '<g class="line"><path d="M27 47q8 7 16 0M57 47q8 7 16 0"/></g>',
    joy: '<g class="line"><path d="M27 49q8-11 16 0M57 49q8-11 16 0"/></g>',
  };
  const MOODS = { // colour, eyes, the rest of the face
    happy: ['#ffd45e', EYES.dots, '<path class="line" d="M33 62q17 17 34 0"/>'],
    excited: ['#ff9f8f', EYES.joy, '<path d="M32 59h36a18 18 0 0 1-36 0z"/><ellipse cx="50" cy="72" rx="9" ry="4.500" fill="#f4769a"/>'],
    calm: ['#8fe0bd', EYES.closed, '<path class="line" d="M39 64q11 8 22 0"/>'],
    tired: ['#b9b5f2', EYES.closed, '<ellipse cx="50" cy="67" rx="6" ry="7"/><path class="line" d="M76 22h11l-11 12h11" stroke-width="3.500"/>'],
    worried: ['#ffc49b', EYES.dots, '<g class="line"><path d="M27 35l13-5M73 35l-13-5"/><path d="M36 68q4-6 9 0t9 0 9 0"/></g>'],
    sad: ['#93c5f5', EYES.dots, '<path class="line" d="M37 70q13-12 26 0"/><path d="M71 56q7 9 0 13-7-4 0-13z" fill="#fff"/>'],
    angry: ['#f58b9b', EYES.dots, '<g class="line"><path d="M26 32l15 6M74 32l-15 6"/><path d="M38 68q12-8 24 0"/></g>'],
  };
  root.MOOD_NAMES = Object.keys(MOODS);
  root.moodFace = mood => {
    const [colour, eyes, rest] = MOODS[mood] || MOODS.calm;
    return `<svg class="face" viewBox="0 0 100 100" aria-hidden="true"><path fill="${colour}" d="M50 5c27 0 44 17 44 45S77 95 50 95 6 78 6 50 23 5 50 5z"/><g fill="#fff" opacity=".35"><ellipse cx="33" cy="19" rx="13" ry="6" transform="rotate(-24 33 19)"/></g><g fill="#352a5c">${eyes}${rest}</g></svg>`;
  };
  // Elvo's face, for the pages without the moving character. The eyes and hands are moved by login.html.
  root.elvoFace = () => '<svg class="face elvo" viewBox="0 0 240 230" aria-hidden="true"><circle cx="120" cy="125" r="95" fill="#d9c6f5"/><ellipse cx="84" cy="62" rx="30" ry="14" fill="#fff" opacity=".4" transform="rotate(-24 84 62)"/>'
    + '<g class="eyes"><ellipse cx="89" cy="116" rx="13" ry="17" fill="#352a5c"/><ellipse cx="151" cy="116" rx="13" ry="17" fill="#352a5c"/><circle cx="93" cy="110" r="5" fill="#fff"/><circle cx="155" cy="110" r="5" fill="#fff"/></g>'
    + '<ellipse cx="61" cy="146" rx="13" ry="8" fill="#f9b8d3"/><ellipse cx="179" cy="146" rx="13" ry="8" fill="#f9b8d3"/><path d="M93 152h54a27 27 0 0 1-54 0z" fill="#352a5c"/><ellipse cx="120" cy="171" rx="13" ry="7" fill="#f4769a"/>'
    + '<g class="hands"><ellipse cx="66" cy="222" rx="29" ry="26" fill="#c5aeea"/><ellipse cx="174" cy="222" rx="29" ry="26" fill="#c5aeea"/></g></svg>';

  // Picture, the soft colour for the parent page, and the strong one for the child's path.
  const KINDS = root.PLAN_KINDS = { snack: ['🍎', '#ffd9d2', '#ff9d8a'], rest: ['😌', '#dcd9fb', '#a9a4f5'], homework: ['📚', '#d3e8fc', '#6fb7f5'], revision: ['🧠', '#fbd8e8', '#f79ac0'], sport: ['⚽', '#cdf2e1', '#5fd3a1'], play: ['🎨', '#ffeab3', '#ffcf4d'], family: ['🏡', '#ffe0c7', '#ffb27a'] };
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

  const COLOURS = ['#ffc94d', '#ff8a7a', '#7fdcb5', '#8cc4f7', '#b78cf0', '#f9b8d3'];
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
