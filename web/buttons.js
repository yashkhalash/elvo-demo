// The buttons of the child's page: on the ones under a call there is a big picture of the action, on the others Elvo itself shows what they do, for a child who cannot read yet, and the word below is in the child's language.
// Elvo is always the same picture, cut into pieces in peek/. Only the thing that it holds is drawn, in the same soft clay.
(root => {
  const INK = '#402b5f', RED = '#e86f61';
  const line = (d, colour = INK, width = 6) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const clay = (d, colour) => root.clay(`<path d="${d}"/>`, colour);
  // The buttons under a call are as in Figma: thin lines in one colour, on a 24 grid in the middle of the circle. Muted, a red line goes through it.
  const thin = (d, more = '') => `<g transform="translate(50 50) scale(1.900) translate(-12 -12)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/>${more}</g>`;
  const off = `<g class="slash"><path d="M4 4 20 20" stroke="var(--paper)" stroke-width="5.500"/><path d="M4 4 20 20" stroke="var(--coral)" stroke-width="2.400"/></g>`;
  const MIC = 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6';
  const ACTIONS = { // the buttons under a call, in the chat and at the foot of the home page: only the action, without Elvo
    mute: () => `<g class="mic-sign">${thin(MIC, off)}</g><g class="bars" stroke="currentColor" stroke-width="4.500" stroke-linecap="round">${[10, 22, 34, 46, 34, 22, 10].map((tall, i) => `<path style="--i:${i}" d="M${26 + i * 8} ${50 - tall / 2}v${tall}"/>`).join('')}</g>`, // the bars: Elvo listens, see kids.css
    voice: () => thin('M4 9.500h3.500L12 5.500v13l-4.500-4H4zM15.500 9.500q2 2.500 0 5M18.300 7q4 5 0 10', off),
    type: () => thin('M4.500 6h15A1.500 1.500 0 0 1 21 7.500v9a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 16.500v-9A1.500 1.500 0 0 1 4.500 6zM7 10h.01M10.300 10h.01M13.700 10h.01M17 10h.01M8 14h8'),
    more: () => thin('M5 4h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM15 4h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM5 14h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1zM15 14h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1z'),
    hold: () => thin(`${MIC}M3 7q-1.500 3 0 6M21 7q1.500 3 0 6`),
    raise: () => thin('M8 13V6a1.500 1.500 0 0 1 3 0M11 11V4.500a1.500 1.500 0 0 1 3 0V11M14 6a1.500 1.500 0 0 1 3 0v6M17 9a1.500 1.500 0 0 1 3 0v5a7 7 0 0 1-7 7h-1c-2.500 0-4-1-5.300-3L3.800 14a1.500 1.500 0 0 1 2.500-1.600L8 14.500'),
    sound: () => thin('M4 9.500h3.500L12 5.500v13l-4.500-4H4z', '<g class="waves"><path d="M15.500 9.500q2 2.500 0 5"/><path d="M18.300 7q4 5 0 10"/></g><g class="silent"><path d="M16 9.500l5 5M21 9.500l-5 5" stroke="var(--coral)"/></g>'), // on the home page: waves when the child hears Elvo, or else a cross. kids.css shows one of them
    bye: () => `<g class="waving">${ACTIONS.raise()}</g>`, // on the home page: a hand that waves goodbye
    start: () => '<path transform="translate(50 50) rotate(-135) scale(2.700) translate(-12 -12.500)" d="M3 14c5-5 13-5 18 0l-2.500 3-4-1.500V13a9 9 0 0 0-5 0v2.500L5.500 17z" fill="currentColor" stroke="currentColor" stroke-width="1.200" stroke-linejoin="round"/>',
    lessons: () => thin('M12 7c-2-1.700-5-2.200-8.500-2v12.500c3.500-.2 6.500.3 8.500 2 2-1.700 5-2.200 8.500-2V5c-3.500-.2-6.500.3-8.500 2zM12 7v12.500'),
    path: () => thin('M4 6.500l1.500 1.500L8.500 5M4 12.500l1.500 1.500 3-3M4 18.500l1.500 1.500 3-3M12 6.500h8M12 12.500h8M12 18.500h8'),
    hush: () => thin('M6 5h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-6l-4 4v-4H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM9.500 8l5 5M14.500 8l-5 5'),
    zoom: () => thin('M10.500 4a6.500 6.500 0 1 1 0 13 6.500 6.500 0 0 1 0-13zM15.300 15.300 20 20M10.500 8v5M8 10.500h5'),
    end: () => '<path transform="translate(50 50) scale(2.900) translate(-12 -12.500)" d="M3 14c5-5 13-5 18 0l-2.500 3-4-1.500V13a9 9 0 0 0-5 0v2.500L5.500 17z" fill="#fff" stroke="#fff" stroke-width="1.200" stroke-linejoin="round"/>',
    send: () => `<g transform="translate(47 52) scale(.86) translate(-50 -73)">${clay('M10 70 90 44 66 102 47 84z', '#8870ff')}${line('M47 84 88 46', '#fff', 4.500)}</g>`,
  };
  const THINGS = {
    plan: () => clay('M30 48h40a7 7 0 0 1 7 7v39a7 7 0 0 1-7 7H30a7 7 0 0 1-7-7V55a7 7 0 0 1 7-7z', '#fff8ea') + line('M32 64l5 5 8-9M32 84l5 5 8-9', '#0f8a73', 6) + line('M54 65h13M54 85h13', '#8870ff', 6),
    report: () => clay('M27 45h46a7 7 0 0 1 7 7v43a7 7 0 0 1-7 7H27a7 7 0 0 1-7-7V52a7 7 0 0 1 7-7z', '#fff8ea') + line('M31 56h22', '#8870ff', 5.500) + clay('M30 79h10v15H30z', '#efb400') + clay('M45 70h10v24H45z', '#4dd9bf') + clay('M60 60h10v34H60z', '#8870ff'), // the progress report of the parent
    // The steps of the plan, by their kind, and how the plan stands
    snack: () => clay('M50 58c8-8 27-6 27 13 0 17-12 31-19 31-3 0-5-2-8-2s-5 2-8 2c-7 0-19-14-19-31 0-19 19-21 27-13z', '#e86f61') + line('M50 59q-1-8 4-13', '#7a4b2f', 5) + clay('M55 51q6-11 19-7-4 12-19 7z', '#4dd9bf'),
    rest: () => '<g class="asleep">' + line('M35 29q5 5 10.500 0M57 29q5 5 10.500 0', INK, 3) + line('M48 39.500q4.500 3 9 0', INK, 2.600) + '</g>' + clay('M13 66q37-11 74 0 8 16 0 32-37 9-74 0-8-16 0-32z', '#fff6e4') + line('M24 76q8 2 13 7M76 76q-8 2-13 7', '#d8c4ea', 4) + line('M76 20h12L76 35h12', '#fff', 10) + line('M76 20h12L76 35h12', '#4b2dde', 5),
    homework: () => clay('M28 48h38a6 6 0 0 1 6 6v42a6 6 0 0 1-6 6H28z', '#6c86e6') + clay('M34 54h32v42H34z', '#fffaf0') + line('M40 64h19M40 74h19M40 84h11', '#a9b6ee', 4) + line('M25 56h8M25 68h8M25 80h8M25 92h8', INK, 4) + `<g transform="translate(70 80) rotate(38)">${clay('M-6-28h12v38H-6z', '#fdcf46')}${clay('M-6-28v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3z', '#ef9fbd')}${clay('M-6 10H6L0 21z', '#7a4b2f')}</g>`,
    revision: () => line('M20 60l-8-4M18 76H9M80 60l8-4M82 76h9', '#efb400', 5) + clay('M50 45a22 22 0 0 1 13 40c-3 2-3 4-3 6H40c0-2 0-4-3-6a22 22 0 0 1 13-40z', '#fdcf46') + line('M43 71l4 5 3-5 3 5 4-5', '#b9790c', 3.500) + line('M42 95h16M45 102h10', '#7a6a9c', 5),
    sport: () => clay('M50 46a28 28 0 1 1 0 56 28 28 0 0 1 0-56z', '#fff') + `<g fill="${INK}"><path d="M50 63l10.500 7.600-4 12.300h-13l-4-12.300z"/><path d="M42 47.500q8-3 16 0l-8 6zM76 64l1.800 12-8-3.500zM24 64l-1.800 12 8-3.500zM66 96l-9 5 1-9zM34 96l9 5-1-9z"/></g>` + line('M50 53v10M60.500 70.600l9.500-1M56.500 83l3 9M43.500 83l-3 9M39.500 70.600l-9.500-1', INK, 2.600),
    play: () => clay('M50 50c22 0 37 11 37 26 0 11-8 13-16 12-7-1-9 3-7 7 2 5-4 8-14 8-22 0-37-11-37-27s15-26 37-26z', '#e2a877') + '<g stroke="#fff" stroke-width="2"><circle cx="30" cy="72" r="6.500" fill="#e86f61"/><circle cx="45" cy="61" r="6.500" fill="#fdcf46"/><circle cx="62" cy="62" r="6.500" fill="#4dd9bf"/><circle cx="75" cy="73" r="6.500" fill="#6c9df0"/><circle cx="35" cy="88" r="6.500" fill="#8870ff"/></g>',
    family: () => clay('M26 70h48v32H26z', '#fff3dc') + clay('M50 44 86 73q-4 6-9 3L50 56 23 76q-5 3-9-3z', '#e86f61') + clay('M50 97c-17-10-14-22-7-22 4 0 6 2 7 5 1-3 3-5 7-5 7 0 10 12-7 22z', '#f08fb4'),
    // What a step is about, see ICONS in store.py. The server or the AI chooses one by the words of the step
    maths: () => clay('M18 52h30v44H18z', '#8fb4f2') + clay('M52 52h30v44H52z', '#fdcf46') + line('M33 64v20M23 74h20', '#fff', 6.500) + line('M59 68h16M59 81h16', INK, 6),
    science: () => clay('M42 46h16v20l18 30q3 7-5 7H29q-8 0-5-7l18-30z', '#e4f3ff') + clay('M35 79h30l10 17q2 6-4 6H29q-6 0-4-6z', '#4dd9bf') + line('M38 46h24', '#4b2dde', 6) + '<g fill="#fff" opacity=".85"><circle cx="43" cy="90" r="4"/><circle cx="56" cy="86" r="3"/><circle cx="60" cy="95" r="2.500"/></g>',
    space: () => clay('M50 42c14 11 17 27 13 44H37c-4-17-1-33 13-44z', '#f4ecff') + clay('M50 42c6 5 10 10 12 16H38c2-6 6-11 12-16z', '#e86f61') + clay('M36 70 23 86v12l15-9zM64 70l13 16v12l-15-9z', '#f29ab8') + clay('M43 88h14l-7 15z', '#efb400') + '<circle cx="50" cy="70" r="7" fill="#8fb4f2" stroke="#fff" stroke-width="3"/>',
    world: () => clay('M50 45a28 28 0 1 1 0 56 28 28 0 0 1 0-56z', '#8fc4f2') + clay('M36 53q10-5 13 2 1 7-7 9-3 9-10 7-7-2-6-8 3-7 10-10zM60 66q12-4 15 4-1 14-11 21-8 0-7-10-4-10 3-15z', '#4dd9bf'),
    music: () => line('M40 90V55l34-8v35', '#4b2dde', 7) + clay('M32 81c7-2 12 2 12 8s-5 11-12 11-12-3-12-9 5-9 12-10zM66 73c7-2 12 2 12 8s-5 11-12 11-12-3-12-9 5-9 12-10z', '#8870ff'),
    animals: () => clay('M50 72c13 0 23 12 23 21 0 8-7 10-13 8-7-2-13-2-20 0-6 2-13 0-13-8 0-9 10-21 23-21z', '#d9a066') + clay('M25 62c5 0 8 5 8 10s-3 8-7 8-8-5-8-10 3-8 7-8zM75 62c4 0 7 3 7 8s-4 10-8 10-7-3-7-8 3-10 8-10zM41 47c5 0 8 5 8 11s-3 9-7 9-8-5-8-11 3-9 7-9zM59 47c4 0 7 3 7 9s-4 11-8 11-7-3-7-9 3-11 8-11z', '#d9a066'),
    words: () => clay('M24 46h52a9 9 0 0 1 9 9v27a9 9 0 0 1-9 9H52L37 103V91H24a9 9 0 0 1-9-9V55a9 9 0 0 1 9-9z', '#fff8ea') + line('M27 81l8-22 8 22M30 74h10', '#e86f61', 5) + line('M54 60v21M54 71q7-5 11 0t0 10q-6 2-11-1', '#6c86e6', 5),
    reading: () => clay('M50 62C41 53 26 51 11 55v38c15-4 30-2 39 6z', '#6fc7b4') + clay('M50 62c9-9 24-11 39-7v38c-15-4-30-2-39 6z', '#93d8c8') + line('M20 65q12-2 21 4M20 77q12-2 21 4M80 65q-12-2-21 4M80 77q-12-2-21 4', '#fff', 4),
    bag: () => line('M40 52v-3q0-9 10-9t10 9v3', '#4b2dde', 6) + clay('M34 50h32c10 0 14 8 14 18v26q0 8-8 8H28q-8 0-8-8V68c0-10 4-18 14-18z', '#f0954f') + clay('M30 76h40v18q0 4-4 4H34q-4 0-4-4z', '#f9c27a') + line('M44 84h12', '#fff', 5),
    water: () => clay('M28 48h44l-6 49q-1 5-6 5H40q-5 0-6-5z', '#eef8ff') + clay('M31 66q9-6 19 0t19 0l-4 29q-1 4-5 4H40q-4 0-5-4z', '#7fc3f3') + line('M58 60 67 38', '#e86f61', 5),
    game: () => clay('M20 62h18c-5-10 1-16 8-16s13 6 8 16h18v14c10-5 15 1 15 7s-5 12-15 7v12H20z', '#8870ff') + '<g fill="#fff" opacity=".9"><circle cx="35" cy="82" r="4"/><circle cx="57" cy="82" r="4"/></g>' + line('M41 89q5 5 10 0', '#fff', 4),
    nature: () => line('M50 102V72', '#a9713f', 7) + clay('M50 80C30 80 20 68 20 52c18-2 30 8 30 28z', '#4dd9bf') + clay('M50 88c0-18 11-29 31-29 1 18-11 29-31 29z', '#93d684') + line('M30 60q12 5 20 20M72 67q-13 5-22 21', '#fff', 3),
    ball: () => clay('M50 45a28 28 0 1 1 0 56 28 28 0 0 1 0-56z', '#f0954f') + line('M50 45v56M22 73h56M31 53q13 20 0 40M69 53q-13 20 0 40', '#7a4b2f', 3.500),
    wash: () => clay('M50 58c9 13 17 21 17 31a17 14 0 0 1-34 0c0-10 8-18 17-31z', '#7fc3f3') + line('M42 90q2 6 8 7', '#fff', 4) + '<g fill="#fff" stroke="#a9d6f5" stroke-width="3"><circle cx="22" cy="66" r="9"/><circle cx="79" cy="62" r="11"/><circle cx="82" cy="90" r="7"/><circle cx="20" cy="91" r="6"/></g>',
    clothes: () => clay('M37 48q13 11 26 0l20 10-7 17-9-4v31H33V71l-9 4-7-17z', '#6fa8ee') + line('M37 49q13 13 26 0', '#fff', 4) + line('M34 84h32', '#fff', 6),
    move: () => clay('M16 58q10 5 19-4 5-4 10 3 9 13 28 15 14 2 14 14v6H16z', '#e86f61') + clay('M13 90h76v5q0 6-7 6H20q-7 0-7-6z', '#fff') + line('M45 63l-7 6M52 70l-7 6M60 75l-6 6', '#fff', 4),
    cricket: () => `<g transform="translate(43 73) rotate(38)">${clay('M-4-38h8v24h-8z', '#7a5bb5')}${clay('M-4-16h8q5 1 5 7v32q0 8-9 8t-9-8V-9q0-6 5-7z', '#f0c98a')}</g>` + clay('M75 78a12 12 0 1 1 0 24 12 12 0 0 1 0-24z', '#d8484f') + line('M69 82q6 8 5 17', '#fff', 2.500),
    football: () => line('M10 101q40-9 80 0', '#4dd9bf', 9) + `<g transform="translate(50 72) scale(.88) translate(-50 -74)">${THINGS.sport()}</g>`,
    swim: () => clay('M50 46a23 23 0 1 1 0 46 23 23 0 0 1 0-46zm0 13a10 10 0 1 0 0 20 10 10 0 0 0 0-20z', '#e86f61') + line('M50 47v11M50 80v11M28 69h11M61 69h11', '#fff', 9) + line('M12 94q9.500-8 19 0t19 0 19 0 19 0', '#5fa9ea', 7),
    computer: () => clay('M23 48h54a6 6 0 0 1 6 6v32H17V54a6 6 0 0 1 6-6z', '#7d6bb8') + clay('M24 54h52v26H24z', '#bfe3ff') + clay('M10 86h80l-4 11q-1 3-5 3H19q-4 0-5-3z', '#d8c9f0') + line('M41 62l-7 6 7 6M59 62l7 6-7 6', '#4a3a86', 4.500),
    waiting: () => clay('M34 52h32c0 14-11 17-11 24s11 10 11 24H34c0-14 11-17 11-24S34 66 34 52z', '#e9f4ff') + clay('M39 60h22c-2 7-8 9-11 13-3-4-9-6-11-13z', '#efb400') + clay('M38 98c1-7 8-9 12-11 4 2 11 4 12 11z', '#efb400') + clay('M29 46h42v8H29zM29 97h42v8H29z', '#a9713f'),
    thinking: () => clay('M30 97c-11 0-17-7-16-15 1-7 6-11 13-11 2-10 11-15 20-14 8 0 13 4 16 9 10-2 20 4 22 13 1 10-6 18-17 18z', '#fff') + `<g fill="${INK}"><circle cx="35" cy="81" r="4.500"/><circle cx="50" cy="81" r="4.500"/><circle cx="65" cy="81" r="4.500"/></g>`,
    trophy: () => line('M33 55H21q0 18 17 21M67 55h12q0 18-17 21', '#d08c12', 5) + clay('M32 48h36v14c0 13-7 21-13 22v7h9a4 4 0 0 1 4 4v7H32v-7a4 4 0 0 1 4-4h9v-7c-6-1-13-9-13-22z', '#f9c338') + '<path d="M50 54l3.200 6.600 7.300 1-5.300 5.100 1.300 7.200-6.500-3.400-6.500 3.400 1.300-7.200-5.300-5.100 7.300-1z" fill="#fff8dc"/>',
  };
  root.STEP_ICONS = ['maths', 'science', 'space', 'world', 'music', 'swim', 'wash', 'clothes', 'move', 'cricket', 'football', 'ball', 'animals', 'words', 'reading', 'bag', 'water', 'game', 'nature', 'computer'];
  const piece = (name, more = '') => `<img src="peek/${name}.webp" alt="" draggable="false"${more}>`;
  const ELVO = {
    rest: `<span class="bust">${piece('bare')}${piece('blank', ' class="blank"')}</span>`, // an empty face, because this one sleeps
  };
  const star = won => `<svg class="prize" viewBox="0 0 100 100" aria-hidden="true">${clay('M50 7c5 0 8 4 11 11 3 8 5 10 13 11 9 1 16 2 18 7 2 6-3 10-9 16-6 5-7 8-6 16 1 9 2 15-3 18-5 4-11 1-18-3-5-3-7-3-12 0-7 4-13 7-18 3-5-3-4-9-3-18 1-8 0-11-6-16-6-6-11-10-9-16 2-5 9-6 18-7 8-1 10-3 13-11 3-7 6-11 11-11z', won ? '#fbc93f' : '#ddcdf0')}</svg>`; // for a finished step
  // The child in the chat and in the corner of a call: a girl, a boy or a child, as in the details that the parent wrote.
  let kid = root.CHILD_FACES[''];
  const you = () => `<svg class="prize" viewBox="0 0 100 100"><text class="kid" x="50" y="76" font-size="76" text-anchor="middle">${kid}</text></svg>`;
  // Everything on it is ours, never words of the child or the parent, because it is written as HTML.
  const picture = name => ACTIONS[name] ? `<svg viewBox="0 0 100 100">${ACTIONS[name]()}</svg>` : `<span class="pic-elvo">${ELVO[name] || `<span class="bust">${piece('bare')}</span>`}</span>${THINGS[name] ? `<svg viewBox="0 0 100 100">${THINGS[name]()}</svg>` : ''}`;

  const WORDS = {
    en: { goon: 'Tap to go on', mute: 'Mute', talk: 'Tap to talk', listening: "I'm listening", hearing: "I'm listening…", sound: 'Sound', soundoff: 'Sound off', type: 'Type', hold: 'Noisy? Hold', letgo: 'Let go to send', raise: 'Raise hand', hush: 'Stop talking', more: 'More', end: 'End', closeup: 'Close up', fullbody: 'Full body', learn: 'Lessons', send: 'Send', here: 'Type here', what: 'What shall we learn?', notnow: 'Not now', shut: 'Close the board', shutchat: 'Close the chat', aloud: 'Read it to me', next: 'Next' },
    fr: { goon: 'Touche pour continuer', mute: 'Muet', talk: 'Touche pour parler', listening: "Je t'écoute", hearing: "Je t'écoute…", sound: 'Son', soundoff: 'Son coupé', type: 'Écrire', hold: 'Du bruit ? Appuie', letgo: 'Lâche pour envoyer', raise: 'Lever la main', hush: 'Chut, Elvo !', more: 'Plus', end: 'Finir', closeup: 'De près', fullbody: 'En entier', learn: 'Leçons', send: 'Envoyer', here: 'Écris ici', what: "Qu'est-ce qu'on apprend ?", notnow: 'Pas maintenant', shut: 'Fermer le tableau', shutchat: 'Fermer le chat', aloud: 'Lis-le-moi', next: 'Suivant' },
    ar: { goon: 'اضغط للمتابعة', mute: 'كتم', talk: 'اضغط لتتحدث', listening: 'أنا أستمع', hearing: 'أنا أستمع…', sound: 'الصوت', soundoff: 'الصوت مغلق', type: 'اكتب', hold: 'ضجيج؟ اضغط', letgo: 'اترك للإرسال', raise: 'ارفع يدك', hush: 'توقف عن الكلام', more: 'المزيد', end: 'إنهاء', closeup: 'عن قرب', fullbody: 'الجسم كله', learn: 'دروس', send: 'أرسل', here: 'اكتب هنا', what: 'ماذا نتعلم؟', notnow: 'ليس الآن', shut: 'إغلاق اللوح', shutchat: 'إغلاق الدردشة', aloud: 'اقرأه لي', next: 'التالي' },
  };
  let words = WORDS.en;
  const put = e => { // data-word is the text itself, data-say is only read aloud or shown when the mouse waits, and data-hint is in an empty field
    const { word, say, hint } = e.dataset;
    if (word) e.textContent = words[word];
    if (say) { e.setAttribute('aria-label', words[say]); e.title = words[say]; }
    if (hint) e.placeholder = words[hint];
  };
  root.buttons = {
    picture, star, you, WORDS,
    child(gender) { kid = root.CHILD_FACES[gender] || root.CHILD_FACES['']; for (const e of document.querySelectorAll('.kid')) if (e.textContent !== kid) e.textContent = kid; }, // also the ones that are on the page already
    step: ({ icon, kind }) => picture(root.STEP_ICONS.includes(icon) ? icon : root.PLAN_KINDS[kind] ? kind : 'play'), // a step of the plan: what it is about, or else its kind
    draw() { for (const e of document.querySelectorAll('[data-pic]')) { e.ariaHidden = 'true'; e.innerHTML = picture(e.dataset.pic); } },
    language(code) { words = WORDS[code] || WORDS.en; for (const e of document.querySelectorAll('[data-word],[data-say],[data-hint]')) put(e); },
    say(e, word) { e.dataset.word = word; put(e); }, // the word changes with what the button does now
  };
})(globalThis);
