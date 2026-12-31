// The gift from Elvo when every step of a plan is finished: a box to tap open, with one of twelve little things to collect. Which one it is comes from the server, see gifts() in store.py.
// It needs no AI. How it moves is in kids.css.
(root => {
  const INK = '#402b5f', clay = (colour, ...paths) => root.clay(paths.map(d => `<path d="${d}"/>`).join(''), colour);
  const svg = (inside, box = '0 0 120 120') => `<svg viewBox="${box}" aria-hidden="true">${inside}</svg>`;
  const face = (x, y, size = 1) => `<g transform="translate(${x} ${y}) scale(${size})" fill="${INK}"><ellipse cx="-10" cy="0" rx="3.200" ry="3.400"/><ellipse cx="10" cy="0" rx="3.200" ry="3.400"/><g fill="#fff"><circle cx="-9" cy="-1.200" r="1.100"/><circle cx="11" cy="-1.200" r="1.100"/></g><path d="M-5 6.500q5 4.500 10 0" fill="none" stroke="${INK}" stroke-width="2.200" stroke-linecap="round"/><g fill="#f08fb4" opacity=".5"><ellipse cx="-17" cy="6" rx="3.600" ry="2.200"/><ellipse cx="17" cy="6" rx="3.600" ry="2.200"/></g></g>`;
  const oval = (x, y, rx, ry = rx) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0z`;
  // The order is the order in which a child gets them. New ones go at the end, because the server only knows the number.
  const PRIZES = {
    rocket: clay('#f9b48f', 'M50 92q10 24 20 0z') + clay('#fbe08c', 'M54 92q6 14 12 0z') + clay('#efa9cf', 'M42 62C24 70 20 84 22 98c8-8 16-11 24-11z', 'M78 62c18 8 22 22 20 36-8-8-16-11-24-11z') + clay('#d9c6f3', 'M60 8c20 16 25 36 21 58q-2 16-7 26H46q-5-10-7-26C35 44 40 24 60 8z') + clay('#a987dc', 'M60 8c9 7 15 15 18 24H42c3-9 9-17 18-24z') + clay('#fff6d8', oval(60, 56, 17)) + face(60, 54, 0.72),
    crown: clay('#fbd873', 'M18 92 10 40q-1-6 5-3l22 17 19-34q4-6 8 0l19 34 22-17q6-3 5 3l-8 52q-42 12-84 0z') + clay('#f6c04a', 'M18 82q42 12 84 0l-2 14q-40 11-80 0z') + clay('#efa9cf', oval(60, 18, 7)) + clay('#a987dc', oval(11, 36, 6), oval(109, 36, 6)) + face(60, 66, 1),
    planet: clay('#f3b6d6', 'M8 78C-4 66 30 46 66 38s52-4 48 8-34 30-68 38-34 2-38-6zm12-6c8 6 30 2 52-4s36-18 32-22-26-2-44 3-44 17-40 23z') + clay('#c3a8ec', oval(60, 60, 34)) + face(60, 54, 1) + clay('#f3b6d6', 'M10 79c14 10 50 0 72-8s32-17 32-26c6 16-22 30-46 38S14 94 10 79z') + clay('#fbe08c', 'M98 12l3.500 8 8.500 3.500-8.500 3.500-3.500 8-3.500-8-8.500-3.500 8.500-3.500z'),
    whale: '<path d="M52 34q-2-16-14-18M52 34q2-16 14-18" fill="none" stroke="#9cc7f2" stroke-width="6" stroke-linecap="round"/>' + clay('#8fbcf0', 'M88 66c-2-14 0-24 6-28-10-1-14-8-12-15 10-1 17 4 19 11 5-6 12-7 17-4-1 9-7 14-14 14 2 12 2 26-4 36z') + clay('#a9cdf6', 'M8 72c0-26 20-38 44-38s38 14 52 34c0 24-22 38-50 38S8 94 8 72z') + clay('#eef6ff', 'M12 84c20 8 50 10 76 2-8 13-20 19-36 19-20 0-34-8-40-21z') + face(38, 68, 1.05),
    cupcake: clay('#efa9cf', 'M30 68h60l-9 38q-21 7-42 0z') + '<g stroke="#d884b4" stroke-width="3" stroke-linecap="round" opacity=".7"><path d="M44 74l4 30M60 74v32M76 74l-4 30"/></g>' + clay('#fff1e2', 'M22 66c-6-14 6-24 14-24 0-14 12-20 24-20s24 6 24 20c8 0 20 10 14 24-8 12-68 12-76 0z') + clay('#ee7f92', oval(60, 18, 9)) + '<g stroke-width="4" stroke-linecap="round"><path stroke="#a987dc" d="M38 46l5-4"/><path stroke="#fbd15c" d="M76 38l6 4"/><path stroke="#7cc8ab" d="M52 34l6-2"/><path stroke="#8fbcf0" d="M86 58l3-5"/><path stroke="#fbd15c" d="M30 60l3-5"/></g>' + face(60, 56, 0.95),
    bear: clay('#d9a779', oval(30, 30, 15), oval(90, 30, 15)) + clay('#fbd9c0', oval(30, 31, 8), oval(90, 31, 8)) + clay('#d9a779', 'M60 14c28 0 46 20 46 46 0 28-20 46-46 46S14 88 14 60c0-26 18-46 46-46z') + clay('#fdeadb', oval(60, 74, 22, 17)) + `<g fill="${INK}"><circle cx="40" cy="54" r="4.600"/><circle cx="80" cy="54" r="4.600"/><path d="M53 66q7-4 14 0-2 7-7 7t-7-7z"/></g><g fill="#fff"><circle cx="41.500" cy="52.500" r="1.500"/><circle cx="81.500" cy="52.500" r="1.500"/></g><path d="M52 80q8 7 16 0" fill="none" stroke="${INK}" stroke-width="2.800" stroke-linecap="round"/><g fill="#f08fb4" opacity=".5"><ellipse cx="28" cy="68" rx="7" ry="4.500"/><ellipse cx="92" cy="68" rx="7" ry="4.500"/></g>`,
    boat: clay('#c9a27e', 'M57 16h6v64h-6z') + clay('#fff1e2', 'M66 18c22 12 34 32 36 54H66z') + clay('#efa9cf', 'M54 26C38 36 26 52 22 72h32z') + clay('#a987dc', 'M8 76h104c-4 20-18 30-32 30H40C26 106 12 96 8 76z') + '<path d="M4 108q9-8 18.700 0t18.700 0 18.700 0 18.700 0 18.700 0 18.700 0" fill="none" stroke="#8fbcf0" stroke-width="6" stroke-linecap="round"/>' + face(60, 86, 0.95),
    gem: clay('#8fd3ee', 'M32 24h56l24 28-52 56L8 52z') + '<g fill="#fff"><path opacity=".5" d="M32 24h20L40 52H8z"/><path opacity=".28" d="M52 24h16l12 28H40z"/><path opacity=".2" d="M8 52h32l20 56z"/></g><g fill="none" stroke="#fff" stroke-width="2.200" stroke-linejoin="round" opacity=".75"><path d="M8 52h104M52 24 40 52l20 56 20-56-12-28"/></g>' + face(60, 64, 0.8),
    kite: '<path d="M60 88q-16 8-4 16t-6 14" fill="none" stroke="#b69ecb" stroke-width="3.500" stroke-linecap="round"/>' + clay('#fbd873', 'M60 6l38 36-38 48-38-48z') + '<path fill="#efa9cf" opacity=".85" d="M60 6l38 36H60z"/><path fill="#a987dc" opacity=".75" d="M60 42v48L22 42z"/>' + face(60, 40, 0.95) + clay('#f9b48f', 'M52 104l-12-6v12zM56 104l12-6v12z'),
    snail: clay('#fbe6ab', 'M8 98c-2-10 6-14 14-14h70V62c0-10 20-10 20 2v20c0 12-8 20-20 20H14q-5 0-6-6z') + '<path d="M96 58l-5-16M107 58l5-16" stroke="#e8c777" stroke-width="4" stroke-linecap="round"/><g fill="#402b5f"><circle cx="91" cy="41" r="3.600"/><circle cx="112" cy="41" r="3.600"/></g>' + clay('#c3a8ec', oval(50, 58, 34)) + '<path d="M50 60c0-6 10-6 10 2 0 12-20 12-20-3 0-20 32-20 32 4" fill="none" stroke="#7d52bd" stroke-width="5.500" stroke-linecap="round" opacity=".7"/><path d="M97 74q5 5 10 0" fill="none" stroke="#402b5f" stroke-width="2.400" stroke-linecap="round"/>',
    butterfly: () => root.PLAY_PICTURES.butterfly('#efc8e4', '#fff3c4'),
    star: clay('#fbd873', 'M60 8q5 0 8 7l10 22 24 3q14 3 4 13L88 70l5 25q1 14-11 8L60 91l-22 12q-12 6-11-8l5-25L14 53q-10-10 4-13l24-3 10-22q3-7 8-7z') + face(60, 56, 1.15),
  };
  const NAMES = Object.keys(PRIZES);
  root.giftPicture = kind => { const found = PRIZES[NAMES[kind % NAMES.length]]; return typeof found === 'string' ? svg(found) : found(); };
  // The box is in three parts, so the lid can fly off: what is inside comes up between the back and the front.
  const BOX = { back: '<ellipse cx="120" cy="106" rx="86" ry="16" fill="#5a3a96"/>',
    front: clay('#b594e6', 'M34 104q86 26 172 0l-8 92q-1 10-11 12-67 12-134 0-10-2-11-12z') + clay('#fbd873', 'M105 113h30l-1 101h-28z'),
    lid: '<g transform="translate(0 7)">' + clay('#c9aef0', 'M24 72q-2-10 10-11 86-12 172 0 12 1 10 11l-3 28q-93 28-186 0z') + clay('#fbe39a', 'M104 56h32l1 60h-34z') + clay('#fbd873', 'M116 54C96 60 66 58 62 40S86 14 100 26s16 22 16 28z', 'M124 54c20 6 50 4 54-14s-24-26-38-14-16 22-16 28z') + '<g fill="#dba53a" opacity=".45"><path d="M108 50C94 52 78 50 75 41s14-14 21-6 11 12 12 15zM132 50c14 2 30 0 33-9s-14-14-21-6-11 12-12 15z"/></g>' + clay('#f6c04a', oval(120, 52, 11, 12)) + '</g>' };
  root.giftBox = () => ['back', 'front', 'lid'].map(part => `<svg class="gift-${part}" viewBox="0 0 240 220" aria-hidden="true">${BOX[part]}</svg>`);
  root.GIFTS = NAMES;

  const TEXT = {
    en: { ready: 'A gift for you!', tap: 'You finished your whole plan. Tap the box!', box: 'Open the gift', open: 'Ta-da!', mine: 'My gifts', later: 'Finish a plan to get the next one!', thanks: 'Yay!', close: 'Close', hidden: 'Still a surprise',
      names: ['A rocket', 'A crown', 'A planet', 'A whale', 'A cupcake', 'A teddy bear', 'A boat', 'A diamond', 'A kite', 'A snail', 'A butterfly', 'A lucky star'] },
    fr: { ready: 'Un cadeau pour toi !', tap: 'Tu as fini tout ton plan. Touche la boîte !', box: 'Ouvrir le cadeau', open: 'Et voilà !', mine: 'Mes cadeaux', later: 'Finis un plan pour avoir le prochain !', thanks: 'Youpi !', close: 'Fermer', hidden: 'Encore une surprise',
      names: ['Une fusée', 'Une couronne', 'Une planète', 'Une baleine', 'Un petit gâteau', 'Un ours en peluche', 'Un bateau', 'Un diamant', 'Un cerf-volant', 'Un escargot', 'Un papillon', 'Une étoile magique'] },
    ar: { ready: 'هدية لك!', tap: 'أنهيت خطتك كلها. المس العلبة!', box: 'افتح الهدية', open: 'تادا!', mine: 'هداياي', later: 'أنهِ خطة لتحصل على الهدية التالية!', thanks: 'رائع!', close: 'إغلاق', hidden: 'ما زالت مفاجأة',
      names: ['صاروخ', 'تاج', 'كوكب', 'حوت', 'كعكة صغيرة', 'دبدوب', 'قارب', 'ماسة', 'طائرة ورقية', 'حلزون', 'فراشة', 'نجمة الحظ'] },
  };
  root.giftWords = lang => TEXT[lang] || TEXT.en;
  const TAPS = 3; // until the box opens
  const make = (tag, name, text = '') => { const e = document.createElement(tag); e.className = name; e.textContent = text; e.dir = 'auto'; return e; };
  // All gifts: the ones the child has, and a question mark for the others. fresh: the one that just came out of the box.
  function shelf(words, kinds, fresh = -1) {
    const list = make('ul', 'gift-shelf');
    list.append(...NAMES.map((name, i) => {
      const li = make('li', i === fresh ? 'fresh' : ''), count = kinds.filter(kind => kind % NAMES.length === i).length;
      li.style.setProperty('--i', i); li.setAttribute('aria-label', count ? words.names[i] : words.hidden); li.title = count ? words.names[i] : words.hidden;
      if (count) li.innerHTML = root.giftPicture(i) + (count > 1 ? `<b>×${count}</b>` : ''); else { li.className = 'secret'; li.textContent = '?'; }
      return li;
    }));
    return list;
  }
  function windowOf(name, words) {
    const box = make('dialog', `gift ${name}`), close = make('button', 'toy violet gift-close', words.thanks);
    close.type = 'button'; close.onclick = () => box.close(); box.onclose = () => box.remove();
    document.body.append(box);
    return { box, close };
  }
  // The child looks at what it has.
  root.showGifts = (lang, kinds) => {
    const words = root.giftWords(lang), { box, close } = windowOf('gift-all', words), title = make('h2', '', words.mine);
    title.id = 'gift-title'; box.setAttribute('aria-labelledby', title.id); close.textContent = words.close;
    box.append(title, make('p', '', words.later), shelf(words, kinds), close); box.showModal();
  };
  // Elvo brings the box. kinds: all gifts of this child, kind: the one in the box. sing: a sound, only where the microphone does not hear it. opened: runs when the lid flies off, closed: when the window closes.
  root.openGift = (lang, kind, kinds, { sing = () => {}, opened = () => {}, closed = () => {} } = {}) => {
    if (document.querySelector('dialog.gift')) return false;
    const words = root.giftWords(lang), at = kind % NAMES.length, { box, close } = windowOf('gift-one', words);
    const title = make('h2', '', words.ready), text = make('p', '', words.tap), scene = make('div', 'gift-scene'), elvo = make('div', 'gift-elvo'), lights = make('div', 'gift-lights'), stars = make('div', 'gift-stars'), present = make('button', 'gift-box');
    const [back, front, lid] = root.giftBox();
    title.id = 'gift-title'; title.setAttribute('aria-live', 'polite'); box.setAttribute('aria-labelledby', title.id);
    elvo.innerHTML = root.elvoPicture(); stars.innerHTML = Array.from({ length: 12 }, (_, i) => `<i style="--i:${i};--y:${10 + i * 37 % 78}%">${'★♥♪'[i % 3]}</i>`).join('');
    for (const e of [elvo, lights, stars]) e.ariaHidden = 'true';
    present.type = 'button'; present.setAttribute('aria-label', words.box); present.innerHTML = `${back}<span class="gift-thing">${root.giftPicture(at)}</span>${front}${lid}`;
    close.hidden = true; box.onclose = () => { box.remove(); closed(); };
    let taps = 0;
    const middle = () => { const { left, top, width, height } = present.getBoundingClientRect(); return [left + width / 2, top + height * 0.4]; };
    present.onclick = () => {
      if (taps >= TAPS) return;
      taps++; present.classList.remove('shake'); void present.offsetWidth; present.style.setProperty('--taps', taps);
      if (taps < TAPS) { present.classList.add('shake'); root.party(...middle(), 14, box); sing(440 + taps * 130, 660 + taps * 130, 0.18); return; }
      box.classList.add('opened'); present.disabled = true;
      [0, 260, 620].forEach((wait, i) => setTimeout(() => { if (box.open) root.party(innerWidth * [0.5, 0.25, 0.75][i], innerHeight * [0.45, 0.35, 0.35][i], [90, 45, 45][i], box); }, wait));
      [523, 659, 784, 1047, 1319].forEach((tone, i) => sing(tone, tone, 0.4, 'sine', i * 0.1));
      title.textContent = words.open; text.textContent = `${words.names[at]}!`; text.className = 'gift-name';
      box.append(shelf(words, kinds, at), close); close.hidden = false; close.focus({ preventScroll: true });
      opened();
    };
    scene.append(elvo, present); box.append(lights, stars, title, text, scene, close); box.showModal(); present.focus({ preventScroll: true });
    root.party(innerWidth / 2, innerHeight * 0.3, 40, box);
    return true;
  };
})(globalThis);
