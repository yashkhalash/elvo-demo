// Things to play with on the child's home page: balloons to pop, flowers that sing, butterflies, and Elvo, who giggles when it is tapped.
// They are only for fun: they need no AI and cost nothing. In a call they are silent, because the microphone would hear them. How they move is in kids.css.
(root => {
  // The colours come from Elvo and the land it stands in: the light and the shade of the body, the pink and peach of the sky, the cream of the glowing flowers.
  const INK = '#402b5f', CLAY = ['#d4bee9', '#fbe6ab', '#efc8e4', '#bfa4e2', '#fad2c0'], NOTES = [523, 587, 659, 784, 880]; // these five notes fit in any order
  const PRIZE = 5; // balloons until Elvo cheers
  const svg = (box, inside) => `<svg viewBox="0 0 ${box}" aria-hidden="true">${inside}</svg>`;
  // The face of Elvo: small eyes far apart, a thin smile.
  const face = (x, y, size = 1) => `<g transform="translate(${x} ${y}) scale(${size})" fill="${INK}"><ellipse cx="-13" cy="0" rx="3.600" ry="3"/><ellipse cx="13" cy="0" rx="3.600" ry="3"/><g fill="#fff"><circle cx="-12" cy="-1" r="1"/><circle cx="14" cy="-1" r="1"/></g><path class="smile" d="M-5 9q5 3.500 10 0" fill="none" stroke="${INK}" stroke-width="1.900" stroke-linecap="round"/><ellipse class="sing" cx="0" cy="11" rx="4" ry="4.600"/></g>`;
  const DRAW = root.PLAY_PICTURES = {
    balloon: (colour, look) => svg('80 150', `<path d="M40 96q-9 14 0 27t0 26" fill="none" stroke="#b69ecb" stroke-width="2.500" stroke-linecap="round"/>${root.clay('<path d="M40 88l-8 11q8 4 16 0z"/>', colour)}${root.clay('<path d="M40 4c22 0 36 17 36 40 0 26-20 50-36 50S4 70 4 44C4 21 18 4 40 4z"/>', colour)}`
      + (look ? face(40, 44, 1.15) : `<path d="M28.500 51 53 45.500a13 13 0 1 0-2.500 13" fill="none" stroke="${INK}" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/>`)),
    // The glowing flowers of the land, with leaves like the ones in the picture behind them.
    flower: colour => svg('100 170', `<path d="M50 70q-6 45 0 96" fill="none" stroke="#b795dd" stroke-width="5" stroke-linecap="round"/><g class="bloom"><circle cx="50" cy="44" r="46" fill="#fff3c4" opacity=".35"/><circle cx="50" cy="44" r="37" fill="#fff3c4" opacity=".55"/>${root.clay('<path d="M50 16a28 28 0 1 1 0 56 28 28 0 0 1 0-56z"/>', '#fdeebd')}${face(50, 42, 0.95)}</g>`
      + root.clay('<path d="M48 170C16 170 4 146 8 122c22 2 40 18 40 48z"/>', colour) + root.clay('<path d="M52 170c32 0 44-20 41-40-22 0-41 14-41 40z"/>', colour) + root.clay('<path d="M50 172c-15-14-15-34 0-50 15 16 15 36 0 50z"/>', '#c9b2df')),
    butterfly: (one, two) => { const wing = () => `${root.clay('<path d="M50 38C40 4 4 2 6 26c1 16 24 20 44 16z"/><path d="M50 42C30 44 12 54 18 68c6 12 28 4 32-22z"/>', one)}<g fill="${two}" opacity=".85"><circle cx="22" cy="24" r="6"/><circle cx="29" cy="58" r="4.500"/></g>`;
      return svg('100 80', `<g class="wing">${wing()}</g><g transform="matrix(-1 0 0 1 100 0)"><g class="wing">${wing()}</g></g><path d="M50 28v30" stroke="#9a7bc4" stroke-width="9" stroke-linecap="round"/><path d="M48 25q-4-11-12-13M52 25q4-11 12-13" fill="none" stroke="#9a7bc4" stroke-width="2.500" stroke-linecap="round"/><circle cx="50" cy="24" r="8" fill="#d4bee9"/><g fill="${INK}"><circle cx="47" cy="23" r="1.300"/><circle cx="53" cy="23" r="1.300"/></g>`); },
    rainbow: () => svg('600 320', ['#c3a8e6', '#d9c6f0', '#f0cde8', '#fcdccb', '#fdeebd'].map((colour, i) => `<path class="arc" style="--i:${i}" d="M${24 + i * 25} 320a${276 - i * 25} ${276 - i * 25} 0 0 1 ${552 - i * 50} 0" fill="none" stroke="${colour}" stroke-width="26"/>`).join('')),
  };

  // Every letter of the title jumps on its own. Arabic letters hold hands, so there each word jumps.
  function title(box) {
    const text = box.textContent;
    let i = 0;
    const make = (name, words = '') => { const e = document.createElement('span'); e.className = name; e.textContent = words; return e; };
    box.setAttribute('aria-label', text); box.dir = 'auto';
    box.replaceChildren(...text.split(/(\s+)/).map(part => {
      if (!part.trim()) return ' ';
      const word = make('word'); word.setAttribute('aria-hidden', 'true');
      word.append(...(/\p{Script=Arabic}/u.test(part) ? [part] : [...part]).map(letter => { const e = make('letter', letter); e.style.setProperty('--i', i++); return e; }));
      return word;
    }));
  }

  // Short, soft sounds. They only follow a tap, as browsers want it.
  let sound = null;
  function note(from, to = from, seconds = 0.5, kind = 'sine', wait = 0) {
    try {
      sound ||= new AudioContext(); sound.resume?.();
      const tone = sound.createOscillator(), volume = sound.createGain(), at = sound.currentTime + wait;
      tone.type = kind; tone.frequency.setValueAtTime(from, at); tone.frequency.exponentialRampToValueAtTime(to, at + seconds);
      volume.gain.setValueAtTime(0.0001, at); volume.gain.exponentialRampToValueAtTime(0.14, at + 0.015); volume.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
      tone.connect(volume).connect(sound.destination); tone.start(at); tone.stop(at + seconds);
    } catch { /* without sound it is still fun */ }
  }

  const middle = e => { const { left, top, width, height } = e.getBoundingClientRect(); return [left + width / 2, top + height / 2]; };
  function burst(e, silent) { root.party(...middle(e), 18); if (!silent) note(660, 990, 0.18); } // a tapped feeling

  // `cheer`, `laugh` and `smile` move Elvo. `place` says where the child is: "home", "call", or "" while nobody should play, such as when Elvo comforts the child.
  function start({ actor, cheer, laugh, smile, place }) {
    const sing = (...tone) => { if (place() === 'home') note(...tone); };
    const layer = document.createElement('div'), rainbow = document.createElement('div');
    layer.className = 'play'; rainbow.className = 'rainbow'; layer.ariaHidden = rainbow.ariaHidden = 'true'; rainbow.innerHTML = DRAW.rainbow();
    const between = (a, b) => a + Math.random() * (b - a);
    const toy = (name, picture, style, tapped) => {
      const e = document.createElement('i');
      e.className = `toy-${name}`; e.innerHTML = picture;
      for (const [key, value] of Object.entries(style)) e.style.setProperty(`--${key}`, value);
      e.onclick = () => { if (place()) tapped(e); };
      return e;
    };
    const again = (e, name) => { e.classList.remove(name); void e.offsetWidth; e.classList.add(name); };

    let popped = 0, balloons = 0;
    function balloon(wait) { // beside Elvo, so its face stays free
      const wide = innerWidth > 820 || innerWidth > innerHeight, number = balloons++, x = number % 2 ? between(80, wide ? 91 : 84) : between(0, wide ? 12 : 5);
      return toy('balloon', DRAW.balloon(CLAY[number % CLAY.length], number % 3), { x: `${x}%`, size: `${between(wide ? 62 : 44, wide ? 88 : 58)}px`, time: `${between(17, 25)}s`, wait: `${wait}s` }, e => {
        if (e.gone) return;
        e.gone = true; e.classList.add('popped'); note(620, 110, 0.13, 'triangle'); root.party(...middle(e), 12);
        if (++popped % PRIZE === 0) { cheer(); root.party(innerWidth / 2, innerHeight * 0.4, 70); NOTES.forEach((tone, i) => note(tone, tone, 0.35, 'sine', 0.1 + i * 0.09)); }
        setTimeout(() => e.replaceWith(balloon(between(0.5, 4))), 260);
      });
    }
    const flowers = [0, 10, 20, 79, 89].map((x, i) => toy('flower', DRAW.flower(['#cdb0ea', '#d4bee9', '#bfa4e2', '#d4bee9', '#cdb0ea'][i]), { x: `${x}%`, i, size: `${[84, 108, 78, 96, 74][i]}px` }, e => { again(e, 'singing'); sing(NOTES[i], NOTES[i], 0.7); }));
    const butterflies = [['#cbb0ea', '#fff3c4'], ['#efc8e4', '#fff8ef']].map((colours, i) => toy('butterfly', DRAW.butterfly(...colours), { i }, e => { again(e, 'twirl'); sing(900, 1500, 0.22); sing(1100, 1800, 0.22, 'sine', 0.12); }));
    layer.append(...flowers, ...[-3, -9, -14, -19, 1].map(balloon), ...butterflies);
    // While Elvo talks in a call, little shapes fly out beside the head. --talking in app.js shows them.
    const song = document.createElement('div'); song.className = 'song';
    song.innerHTML = ['♪', '★', '♥', '♫', '★', '♥'].map((shape, i) => `<b style="--i:${i}">${shape}</b>`).join('');
    actor.prepend(rainbow); actor.append(layer, song); song.ariaHidden = 'true';

    const moves = [laugh, cheer, laugh];
    let taps = 0, from = [0, 0];
    actor.addEventListener('pointerdown', event => { from = [event.clientX, event.clientY]; });
    actor.addEventListener('click', event => { // a drag that turns the 3D Elvo is not a tap
      if (!place() || event.target.tagName !== 'CANVAS' || Math.hypot(event.clientX - from[0], event.clientY - from[1]) > 12) return;
      if (place() === 'home') moves[taps++ % moves.length](); else smile();
      sing(520, 820, 0.14); sing(620, 980, 0.16, 'sine', 0.13);
      root.party(event.clientX, event.clientY, 10);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) event.target.animate([{ translate: '0 0', scale: '1 1' }, { translate: '0 0', scale: '1.04 .95', offset: 0.2 }, { translate: '0 -5%', scale: '.98 1.03', offset: 0.5 }, { translate: '0 0', scale: '1.03 .97', offset: 0.8 }, { translate: '0 0', scale: '1 1' }], { duration: 620, easing: 'ease-in-out' });
    });
  }
  root.play = { title, start, burst, note };
})(globalThis);
