// Lessons without the AI: Elvo writes on the board and points, like a teacher. Only the opening and the exercise are said, with recorded lines.
// Answers that can be known are checked here, so a lesson needs no AI and no new speech. A tapped answer needs no listening either.
// The lesson follows the child: hints come after two mistakes, or at the first one when the child has a hard time, and then the lesson is shorter too.
// `learned` tells the server how it went, so the parent sees what is hard: the second mistake says so, and the last exercise without a mistake says that it is understood.
// `feeling` gives how the child feels, `show` draws the board, `say` says a recorded line and gives true when it was said to the end.
(root => {
  root.createLessons = ({ lines, words, show, say, gesture, listen, feeling = () => '', learned = (...all) => root.family?.learned?.(...all), setTimer = setTimeout }) => {
    let teaching = null; // the lesson being explained
    let paused = null; // where the explaining stopped, so Next can go on from there
    let exercise = null; // { lesson, lang, prompt, at, wrong, mistakes, solved }
    const SHORTER = { tired: 1, frustrated: 2, discouraged: 2 }, MANY = 4; // exercises for a child who feels like this, and the mistakes after which it is time for a break
    let go = () => {}, spoken = ''; // ends the reading time of this step, and what the loudspeaker button says
    const pick = list => list[Math.floor(Math.random() * list.length)];
    const wait = ms => new Promise(done => setTimer(done, ms));
    const readingTime = text => Math.max(4000, 2500 + text.length * 90); // children read slowly

    function read(text) {
      return new Promise(done => {
        let open = true;
        go = () => { if (open) { open = false; go = () => {}; done(); } };
        const mine = go;
        read.pause = () => { read.paused = mine; };
        setTimer(() => { if (read.paused !== mine) mine(); }, readingTime(text));
      });
    }
    // Stops explaining, for example because the child raises a hand. An exercise stays on the board.
    function stop() {
      if (teaching) {
        const { lesson, lang, at } = paused = teaching, step = lesson.steps[lang][at];
        show({ text: step.board, caption: step.say, aloud: true, next: true });
      }
      teaching = null; go();
    }
    function clear() { teaching = null; go(); exercise = null; paused = null; }

    async function teach(lesson, language, from = 0, at = 0) { // from: the first step, at: the first exercise
      clear();
      const lang = lesson.steps[language] ? language : 'en', steps = lesson.steps[lang], last = steps.at(-1);
      const mine = teaching = { lesson, lang, at: from };
      for (const [i, step] of steps.slice(0, -1).entries()) {
        if (i < from) continue;
        mine.at = i; spoken = step.say;
        show({ text: step.board, caption: step.say, aloud: i > 0, next: i > 0 });
        if (i === 0) { await say(step.say); if (teaching === mine) await wait(900); }
        else { gesture(i % 2 ? 'offer' : 'idea'); await read(step.say); }
        if (teaching !== mine) return;
      }
      teaching = null;
      exercise = { lesson, lang, prompt: last.say, board: last.board, at, wrong: [], mistakes: 0, slips: 0, wrongs: 0, solved: false };
      draw(); await say(at ? prompt() : last.say); listen();
    }

    const current = () => exercise?.lesson.exercises?.[exercise.at];
    const prompt = () => current()?.say?.[exercise.lang] || exercise.prompt; // an exercise without its own question has the one of the lesson
    function draw() {
      const now = current(); spoken = prompt();
      show({ text: now?.board || exercise.board, caption: spoken, aloud: true, choices: now?.choices, wrong: exercise.wrong });
    }

    async function choose(key) {
      const mine = exercise, now = current();
      if (!now || mine.solved) return;
      if (key !== now.right) {
        if (now.choices.includes(key)) mine.wrong.push(key);
        const hint = (now.hint || mine.lesson.hint)?.[mine.lang], help = hint && (++mine.mistakes > 1 || SHORTER[feeling()]);
        mine.slips++; if (++mine.wrongs === 2) learned(mine.lesson.id, mine.lang, false);
        draw(); if (help) { spoken = hint; show({ text: now.board || mine.board, caption: hint, aloud: true, choices: now.choices, wrong: mine.wrong }); }
        gesture(help ? 'offer' : 'lean'); await say(help ? hint : pick(lines.retry[mine.lang]));
        if (exercise === mine) listen();
        return;
      }
      mine.solved = true; show({ text: now.solved }); gesture('cheer');
      const heard = await say(pick(lines.right[mine.lang]));
      if (exercise !== mine) return;
      await wait(900);
      if (exercise !== mine) return;
      const enough = mine.mistakes >= MANY || mine.at + 1 >= SHORTER[feeling()];
      if (mine.at + 1 < mine.lesson.exercises.length && !enough) {
        mine.at++; mine.wrong = []; mine.slips = 0; mine.solved = false; draw(); return listen();
      }
      if (!mine.slips) learned(mine.lesson.id, mine.lang, true);
      exercise = null; show({ text: '⭐ ⭐ ⭐' });
      if (heard) await say(pick((enough ? lines.rest : lines.finished)[mine.lang]));
      listen();
    }

    // The word the child said for one of the answers, such as "it's five", or nothing when it said something else.
    function answerIn(text, lang) {
      const said = text.toLowerCase().match(/[\p{L}\p{M}]+|\d+/gu) || [];
      const found = Object.keys(words).filter(key => said.includes(key) || words[key][lang].some(word => said.includes(word)));
      return said.length <= 5 && found.length === 1 ? found[0] : undefined;
    }

    return {
      teach, stop, clear, choose,
      teaching: () => teaching !== null,
      working: () => exercise !== null, // the child is busy with an exercise
      // Where the lesson is, so teach() can go on from there after a refresh of the page.
      place() {
        const now = exercise || teaching || paused; if (!now) return null;
        return { id: now.lesson.id, lang: now.lang, from: exercise ? now.lesson.steps[now.lang].length - 1 : now.at, at: exercise ? now.at : 0 };
      },
      choosing: () => Boolean(current()), // and its answer can be checked here
      // True when the words were an answer that is checked here. Anything else goes to the AI.
      hears(text) {
        const key = current() && !exercise.solved && answerIn(text, exercise.lang);
        if (!key) return false;
        choose(key); return true;
      },
      // What the AI should know when the child asks something during an exercise.
      about: () => exercise ? `${prompt()} (${current()?.board || exercise.board})` : '',
      next() { if (paused && !teaching) teach(paused.lesson, paused.lang, paused.at); else go(); },
      async aloud() {
        const mine = teaching, here = exercise, end = go;
        if (mine) read.pause?.();
        await say(spoken);
        if (mine && teaching === mine) end(); else if (!teaching && exercise === here) listen();
      },
      // "Teach me shapes": the lesson the child asks for, found without the AI.
      wanted(text, lessons, lang) {
        const low = text.toLowerCase();
        if (!/\b(teach|learn|lesson)|appren|leçon|علمني|علميني|درس|أتعلم|نتعلم/u.test(low)) return undefined;
        return lessons.find(lesson => (lesson.ask[lang] || lesson.ask.en).some(word => low.includes(word)));
      },
    };
  };
})(typeof window === 'undefined' ? globalThis : window);
