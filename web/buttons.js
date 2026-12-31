// The buttons of the child's page: on the ones under a call there is a big picture of the action, on the others Elvo itself shows what they do, for a child who cannot read yet, and the word below is in the child's language.
// Elvo is always the same picture, cut into pieces in peek/. Only the thing that it holds is drawn, in the same soft clay.
(root => {
  const INK = '#402b5f', RED = '#d04a72';
  const line = (d, colour = INK, width = 6) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const clay = (d, colour) => root.clay(`<path d="${d}"/>`, colour);
  const mic = colour => line('M30 70a20 20 0 0 0 40 0M50 90v8M39 99h22') + clay('M50 46a13 13 0 0 1 13 13v13a13 13 0 0 1-26 0V59a13 13 0 0 1 13-13z', colour);
  const phone = (colour, turn, y = 76, size = 3.7) => `<g transform="translate(50 ${y}) rotate(${turn}) scale(${size}) translate(-12 -13.500)">${clay('M3 14c5-5 13-5 18 0l-2.500 3-4-1.500V13a9 9 0 0 0-5 0v2.500L5.500 17z', colour)}</g>`;
  const big = shape => `<g transform="translate(50 51) scale(1.18) translate(-50 -72.500)">${shape}</g>`;
  const finger = (x, top, end) => `M${x} ${end}V${top + 4.8}a4.800 4.800 0 0 1 9.600 0V${end}z`;
  const ACTIONS = { // the buttons under a call and in the chat: only the action, without Elvo
    mute: () => big(mic('#8f68cf') + `<g class="slash">${line('M26 50 74 97', '#fff', 14)}${line('M26 50 74 97', RED, 7.500)}</g>`),
    type: () => line('M22 80q7-7 13 0t13 0 13 0', '#b8705a', 5) + `<g transform="translate(54 45) rotate(42) scale(1.050) translate(-50 -71)">${clay('M41 50h18v38H41z', '#f6cf62')}${clay('M41 50v-5a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v5z', '#ef9fbd')}${clay('M41 88h18l-9 16z', '#fff3dc')}${line('M50 99v3', INK, 5)}</g>`,
    hold: () => big(mic('#f0a02e') + line('M24 55q-8 11 0 22M76 55q8 11 0 22', '#a9781c', 5)),
    raise: () => clay(`${finger(29, 27, 60)}${finger(39.6, 19, 60)}${finger(50.2, 17, 60)}${finger(60.8, 24, 60)}M29 54h41.400v9c3-6 6-12 10-12 5 0 5 5 3 9L74 76c-4 7-11 9-20 9-15 0-25-8-25-22z`, '#ffcf70') + line('M40 68q8 5 17 1', '#c98a2b', 3),
    hush: () => clay('M26 23h48a9 9 0 0 1 9 9v27a9 9 0 0 1-9 9H52L36 82V68H26a9 9 0 0 1-9-9V32a9 9 0 0 1 9-9z', '#fff') + line('M32 39h36M32 52h24', '#8fa0dc', 5.500) + line('M24 76 76 18', '#fff', 14) + line('M24 76 76 18', RED, 7.500),
    end: () => phone('#fff', 0, 50, 4.4),
    send: () => `<g transform="translate(47 52) scale(.86) translate(-50 -73)">${clay('M10 70 90 44 66 102 47 84z', '#8f68cf')}${line('M47 84 88 46', '#fff', 4.500)}</g>`,
  };
  const THINGS = {
    start: () => phone('#6fc78a', -135),
    zoom: () => line('M70 82 88 100', '#7d52bd', 12) + `<circle cx="56" cy="68" r="19" fill="#ffffffb3" stroke="#7d52bd" stroke-width="8"/>` + line('M47 63q3-6 9-7', '#fff', 5),
    learn: () => clay('M50 62C41 53 26 51 11 55v38c15-4 30-2 39 6z', '#f29ab8') + clay('M50 62c9-9 24-11 39-7v38c-15-4-30-2-39 6z', '#f6b9cf') + line('M20 65q12-2 21 4M20 77q12-2 21 4M80 65q-12-2-21 4M80 77q-12-2-21 4', '#fff', 4),
    plan: () => clay('M30 48h40a7 7 0 0 1 7 7v39a7 7 0 0 1-7 7H30a7 7 0 0 1-7-7V55a7 7 0 0 1 7-7z', '#fff8ea') + line('M32 64l5 5 8-9M32 84l5 5 8-9', '#4ba56c', 6) + line('M54 65h13M54 85h13', '#a987dc', 6),
    out: () => clay('M52 44h34a4 4 0 0 1 4 4v52H48V48a4 4 0 0 1 4-4z', '#f6b98f') + `<circle cx="57" cy="74" r="4" fill="${INK}"/>`,
    // The steps of the plan, by their kind, and how the plan stands
    snack: () => clay('M50 58c8-8 27-6 27 13 0 17-12 31-19 31-3 0-5-2-8-2s-5 2-8 2c-7 0-19-14-19-31 0-19 19-21 27-13z', '#ec6a6a') + line('M50 59q-1-8 4-13', '#7a4b2f', 5) + clay('M55 51q6-11 19-7-4 12-19 7z', '#6fc78a'),
    rest: () => '<g class="asleep">' + line('M35 29q5 5 10.500 0M57 29q5 5 10.500 0', INK, 3) + line('M48 39.500q4.500 3 9 0', INK, 2.600) + '</g>' + clay('M13 66q37-11 74 0 8 16 0 32-37 9-74 0-8-16 0-32z', '#fff6e4') + line('M24 76q8 2 13 7M76 76q-8 2-13 7', '#d8c4ea', 4) + line('M76 20h12L76 35h12', '#fff', 10) + line('M76 20h12L76 35h12', '#6a55b5', 5),
    homework: () => clay('M28 48h38a6 6 0 0 1 6 6v42a6 6 0 0 1-6 6H28z', '#6c86e6') + clay('M34 54h32v42H34z', '#fffaf0') + line('M40 64h19M40 74h19M40 84h11', '#a9b6ee', 4) + line('M25 56h8M25 68h8M25 80h8M25 92h8', INK, 4) + `<g transform="translate(70 80) rotate(38)">${clay('M-6-28h12v38H-6z', '#f6cf62')}${clay('M-6-28v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3z', '#ef9fbd')}${clay('M-6 10H6L0 21z', '#7a4b2f')}</g>`,
    revision: () => line('M20 60l-8-4M18 76H9M80 60l8-4M82 76h9', '#e2a21b', 5) + clay('M50 45a22 22 0 0 1 13 40c-3 2-3 4-3 6H40c0-2 0-4-3-6a22 22 0 0 1 13-40z', '#fddb5c') + line('M43 71l4 5 3-5 3 5 4-5', '#b9790c', 3.500) + line('M42 95h16M45 102h10', '#7a6a9c', 5),
    sport: () => clay('M50 46a28 28 0 1 1 0 56 28 28 0 0 1 0-56z', '#fff') + `<g fill="${INK}"><path d="M50 63l10.500 7.600-4 12.300h-13l-4-12.300z"/><path d="M42 47.500q8-3 16 0l-8 6zM76 64l1.800 12-8-3.500zM24 64l-1.800 12 8-3.500zM66 96l-9 5 1-9zM34 96l9 5-1-9z"/></g>` + line('M50 53v10M60.500 70.600l9.500-1M56.500 83l3 9M43.500 83l-3 9M39.500 70.600l-9.500-1', INK, 2.600),
    play: () => clay('M50 50c22 0 37 11 37 26 0 11-8 13-16 12-7-1-9 3-7 7 2 5-4 8-14 8-22 0-37-11-37-27s15-26 37-26z', '#e2a877') + '<g stroke="#fff" stroke-width="2"><circle cx="30" cy="72" r="6.500" fill="#ec6a6a"/><circle cx="45" cy="61" r="6.500" fill="#fddb5c"/><circle cx="62" cy="62" r="6.500" fill="#6fc78a"/><circle cx="75" cy="73" r="6.500" fill="#6c9df0"/><circle cx="35" cy="88" r="6.500" fill="#a987dc"/></g>',
    family: () => clay('M26 70h48v32H26z', '#fff3dc') + clay('M50 44 86 73q-4 6-9 3L50 56 23 76q-5 3-9-3z', '#ec6a6a') + clay('M50 97c-17-10-14-22-7-22 4 0 6 2 7 5 1-3 3-5 7-5 7 0 10 12-7 22z', '#f08fb4'),
    waiting: () => clay('M34 52h32c0 14-11 17-11 24s11 10 11 24H34c0-14 11-17 11-24S34 66 34 52z', '#e9f4ff') + clay('M39 60h22c-2 7-8 9-11 13-3-4-9-6-11-13z', '#f6b93b') + clay('M38 98c1-7 8-9 12-11 4 2 11 4 12 11z', '#f6b93b') + clay('M29 46h42v8H29zM29 97h42v8H29z', '#a9713f'),
    thinking: () => clay('M30 97c-11 0-17-7-16-15 1-7 6-11 13-11 2-10 11-15 20-14 8 0 13 4 16 9 10-2 20 4 22 13 1 10-6 18-17 18z', '#fff') + `<g fill="${INK}"><circle cx="35" cy="81" r="4.500"/><circle cx="50" cy="81" r="4.500"/><circle cx="65" cy="81" r="4.500"/></g>`,
    trophy: () => line('M33 55H21q0 18 17 21M67 55h12q0 18-17 21', '#d08c12', 5) + clay('M32 48h36v14c0 13-7 21-13 22v7h9a4 4 0 0 1 4 4v7H32v-7a4 4 0 0 1 4-4h9v-7c-6-1-13-9-13-22z', '#f9c338') + '<path d="M50 54l3.200 6.600 7.300 1-5.300 5.100 1.300 7.200-6.500-3.400-6.500 3.400 1.300-7.200-5.300-5.100 7.300-1z" fill="#fff8dc"/>',
  };
  const piece = (name, more = '') => `<img src="peek/${name}.webp" alt="" draggable="false"${more}>`;
  const ELVO = {
    rest: `<span class="bust">${piece('bare')}${piece('blank', ' class="blank"')}</span>`, // an empty face, because this one sleeps
  };
  const star = won => `<svg class="prize" viewBox="0 0 100 100" aria-hidden="true">${clay('M50 7c5 0 8 4 11 11 3 8 5 10 13 11 9 1 16 2 18 7 2 6-3 10-9 16-6 5-7 8-6 16 1 9 2 15-3 18-5 4-11 1-18-3-5-3-7-3-12 0-7 4-13 7-18 3-5-3-4-9-3-18 1-8 0-11-6-16-6-6-11-10-9-16 2-5 9-6 18-7 8-1 10-3 13-11 3-7 6-11 11-11z', won ? '#fbc93f' : '#ddcdf0')}</svg>`; // for a finished step
  // The child in the chat: the same star that is the child in a call.
  const you = () => star(true).replace('</svg>', `<g fill="${INK}"><ellipse cx="37" cy="46" rx="5" ry="5"/><ellipse cx="63" cy="46" rx="5" ry="5"/></g>${line('M42 58q8 8 16 0', INK, 4)}</svg>`);
  // Everything on it is ours, never words of the child or the parent, because it is written as HTML.
  const picture = name => ACTIONS[name] ? `<svg viewBox="0 0 100 100">${ACTIONS[name]()}</svg>` : `<span class="pic-elvo">${ELVO[name] || `<span class="bust">${piece('bare')}</span>`}</span>${THINGS[name] ? `<svg viewBox="0 0 100 100">${THINGS[name]()}</svg>` : ''}`;

  const WORDS = {
    en: { mute: 'Mute', type: 'Type', hold: 'Noisy? Hold', letgo: 'Let go to send', raise: 'Raise hand', hush: 'Stop talking', end: 'End', closeup: 'Close up', fullbody: 'Full body', learn: 'Lessons', send: 'Send', here: 'Type here', what: 'What shall we learn?', notnow: 'Not now', tongue: 'Change language', shut: 'Close the board', aloud: 'Read it to me', next: 'Next' },
    fr: { mute: 'Muet', type: 'Écrire', hold: 'Du bruit ? Appuie', letgo: 'Lâche pour envoyer', raise: 'Lever la main', hush: 'Chut, Elvo !', end: 'Finir', closeup: 'De près', fullbody: 'En entier', learn: 'Leçons', send: 'Envoyer', here: 'Écris ici', what: "Qu'est-ce qu'on apprend ?", notnow: 'Pas maintenant', tongue: 'Changer de langue', shut: 'Fermer le tableau', aloud: 'Lis-le-moi', next: 'Suivant' },
    ar: { mute: 'كتم', type: 'اكتب', hold: 'ضجيج؟ اضغط', letgo: 'اترك للإرسال', raise: 'ارفع يدك', hush: 'توقف عن الكلام', end: 'إنهاء', closeup: 'عن قرب', fullbody: 'الجسم كله', learn: 'دروس', send: 'أرسل', here: 'اكتب هنا', what: 'ماذا نتعلم؟', notnow: 'ليس الآن', tongue: 'تغيير اللغة', shut: 'إغلاق اللوح', aloud: 'اقرأه لي', next: 'التالي' },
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
    step: kind => picture(root.PLAN_KINDS[kind] ? kind : 'play'), // a step of the plan
    draw() { for (const e of document.querySelectorAll('[data-pic]')) { e.ariaHidden = 'true'; e.innerHTML = picture(e.dataset.pic); } },
    language(code) { words = WORDS[code] || WORDS.en; for (const e of document.querySelectorAll('[data-word],[data-say],[data-hint]')) put(e); },
    say(e, word) { e.dataset.word = word; put(e); }, // the word changes with what the button does now
  };
})(globalThis);
