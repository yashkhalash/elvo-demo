// The child's part of the agent: the question how the child feels, and the plan that Elvo made and the parent answers.
// app.js talks. This file asks the server for news and draws. Without families on the server it stays out of the way.
(root => {
  const $ = id => document.getElementById(id);
  // What Elvo does in each window, one move after another. The names are in character.js.
  const PARTY = ['cheer', 'open', 'giggle'], INVITES = ['wave', 'offer', 'nod'], LEAVES = ['look', 'lean', 'shrug'], ASKS = ['look', 'open', 'wink', 'offer'];
  // And beside the workflow, by how it stands
  const BESIDE = { thinking: ['idea', 'look'], proposed: ['look', 'nod', 'wink'], approved: ['offer', 'nod', 'open'], finished: ['cheer', 'open', 'giggle'], declined: ['lean', 'shrug', 'nod'], over: ['cheer', 'wink'], none: ['open', 'offer'] };
  const TEXT = {
    en: { title: 'Meet Elvo', lead: 'Talk about your day, ask anything, or make a workflow together.', start: 'Tap to call', feel: 'How do you feel today?', tap: 'Tap a face and Elvo picks up!', skip: 'Just call', plan: 'My workflow', out: 'Sign out',
      birthday: { moves: PARTY, title: 'Happy birthday! 🎂', text: 'Today is your day! Elvo wants to celebrate with you.', stay: 'Call Elvo', leave: 'Later' },
      remind: { moves: INVITES, title: 'Your parents say hi!', text: 'They would love you to spend a little time with Elvo. Shall we talk?', stay: 'Call Elvo', leave: 'Later' },
      bye: { moves: LEAVES, title: 'Do you want to sign out?', text: 'You need your PIN to come back. Elvo will be here!', stay: 'Stay with Elvo', leave: 'Sign out', done: 'See you soon!', failed: 'That did not work. Try again.' },
      mic: { moves: INVITES, title: 'Can I hear your voice? 🎤', text: 'Say yes, so I can hear you and you can hear me! Then press Allow when your browser asks.', short: 'Say yes, so I can hear you and you can hear me!', stay: 'Yes, hear me!', leave: 'Later', wait: 'Now press Allow in the little window.', done: 'Yay! I can hear you!', again: 'Try again', problems: { later: 'I cannot hear you now, but you can write to me! To talk, call again and press Yes.', closed: 'The little window went away. Press the button, then press Allow!', blocked: 'Tap the small picture next to the web address at the top. Turn on Microphone. I am waiting here!', missing: 'I cannot find a microphone. Plug one in, then try again.', busy: 'The microphone is busy or turned off. Close other calls, then try again.' } },
      sound: { moves: INVITES, link: 'Can\'t hear Elvo?', title: 'Can you hear me? 🔊', text: 'Press the button and I say hello to you!', stay: 'Say hello!', leave: 'Later', listen: 'Listen… I am saying hello!', yes: 'Yes, I hear you!', no: 'No, I hear nothing', done: 'Yay! Now we can talk!', again: 'Say hello again', help: 'Tap the small picture next to the web address at the top and turn on Sound. Make your device louder too. Then press the button!' },
      waiting: 'Waiting for your parents to say yes', approved: 'Your parents said yes! Follow the path.', declined: 'Not this one. Tell Elvo what you want to do.', thinking: 'Elvo is preparing your workflow', making: ['Thinking about what helps you', 'Choosing the best steps', 'Looking at the clock'], free: 'No workflow today. It is your birthday, enjoy it!', none: 'No workflow yet. Tell Elvo about your day!', all: 'You did it all! Elvo is proud of you.', tomorrow: 'Tomorrow', later: 'Your parents said yes! We start tomorrow.', now: 'Now', next: 'Next', did: 'I did it!', finish: 'Finish', talk: 'Talk to Elvo', stars: 'steps finished', more: 'Do you want another workflow? Ask Elvo!', short: { free: 'Your birthday is a free day!', none: 'Tell Elvo about your day', thinking: 'Preparing…', proposed: 'Waiting for a yes', declined: 'Make a new one with Elvo', all: 'All done, superstar!' }, minutes: 'min', finished: 'Finished', first: 'First', close: 'Close', about: 'About Elvo and your privacy',
      moods: { happy: ['Happy', 'I feel happy'], excited: ['Excited', 'I feel excited'], calm: ['Calm', 'I feel calm'], tired: ['Tired', 'I feel tired'], worried: ['Worried', 'I feel worried'], sad: ['Sad', 'I feel sad'], angry: ['Angry', 'I feel angry'] } },
    fr: { title: 'Voici Elvo', lead: 'Raconte ta journée, pose tes questions, ou faites un workflow ensemble.', start: 'Appeler Elvo', feel: 'Comment te sens-tu ?', tap: 'Touche un visage et Elvo décroche !', skip: 'Appeler sans choisir', plan: 'Mon workflow', out: 'Se déconnecter',
      birthday: { moves: PARTY, title: 'Joyeux anniversaire ! 🎂', text: "C'est ton jour ! Elvo veut le fêter avec toi.", stay: 'Appeler Elvo', leave: 'Plus tard' },
      remind: { moves: INVITES, title: 'Tes parents te font coucou !', text: 'Ils aimeraient que tu passes un petit moment avec Elvo. On parle ?', stay: 'Appeler Elvo', leave: 'Plus tard' },
      bye: { moves: LEAVES, title: 'Tu veux te déconnecter ?', text: 'Pour revenir, tape ton code secret. Elvo sera là !', stay: 'Rester avec Elvo', leave: 'Se déconnecter', done: 'À bientôt !', failed: "Ça n'a pas marché. Essaie encore." },
      mic: { moves: INVITES, title: 'Je peux entendre ta voix ? 🎤', text: "Dis oui, pour que je t'entende et que tu m'entendes ! Puis appuie sur Autoriser.", short: "Dis oui, pour que je t'entende et que tu m'entendes !", stay: 'Oui, écoute-moi !', leave: 'Plus tard', wait: 'Appuie sur Autoriser dans la petite fenêtre.', done: "Super ! Je t'entends !", again: 'Réessayer', problems: { later: "Je ne t'entends pas, mais tu peux m'écrire ! Pour parler, rappelle-moi et appuie sur Oui.", closed: 'La petite fenêtre est partie. Appuie sur le bouton, puis sur Autoriser !', blocked: "Touche la petite image à côté de l'adresse, tout en haut. Active le micro. Je t'attends ici !", missing: 'Je ne trouve pas de micro. Branche un micro, puis réessaie.', busy: 'Le micro est occupé ou éteint. Ferme les autres appels, puis réessaie.' } },
      sound: { moves: INVITES, link: "Tu n'entends pas Elvo ?", title: "Est-ce que tu m'entends ? 🔊", text: 'Appuie sur le bouton et je te dis bonjour !', stay: 'Dis bonjour !', leave: 'Plus tard', listen: 'Écoute… je te dis bonjour !', yes: "Oui, je t'entends !", no: "Non, je n'entends rien", done: 'Super ! On peut parler !', again: 'Redis bonjour', help: "Touche la petite image à côté de l'adresse, tout en haut, et active le son. Monte aussi le volume. Puis appuie sur le bouton !" },
      waiting: 'On attend le oui de tes parents', approved: 'Tes parents ont dit oui ! Suis le chemin.', declined: 'Pas celui-ci. Dis à Elvo ce que tu veux faire.', thinking: 'Elvo prépare ton workflow', making: ['Elvo cherche ce qui peut t’aider', 'Elvo choisit les étapes', 'Elvo regarde l’heure'], free: "Pas de workflow aujourd'hui. C'est ton anniversaire, profites-en !", none: 'Pas encore de workflow. Raconte ta journée à Elvo !', all: 'Tu as tout fini ! Elvo est fière de toi.', tomorrow: 'Demain', later: 'Tes parents ont dit oui ! On commence demain.', now: 'Maintenant', next: 'Ensuite', did: "C'est fait !", finish: 'Arrivée', talk: 'Parler à Elvo', stars: 'étapes terminées', more: 'Tu veux un autre workflow ? Demande à Elvo !', short: { free: 'Ton anniversaire, jour de fête !', none: 'Raconte ta journée à Elvo', thinking: 'En préparation…', proposed: 'On attend le oui', declined: 'Fais-en un autre avec Elvo', all: 'Tout est fini, superstar !' }, minutes: 'min', finished: 'Terminé', first: "D'abord", close: 'Fermer', about: 'Elvo et ta vie privée',
      moods: { happy: ['Joie', 'Je me sens bien'], excited: ['Énergie', "J'ai plein d'énergie"], calm: ['Calme', 'Je suis calme'], tired: ['Fatigue', "J'ai sommeil"], worried: ['Souci', "Je m'inquiète"], sad: ['Tristesse', 'Je suis triste'], angry: ['Colère', 'Je suis en colère'] } },
    ar: { title: 'تعرّف على إلفو', lead: 'احكِ عن يومك، أو اسأل أي سؤال، أو لنضع سير عمل معًا.', start: 'اتصل بإلفو', feel: 'كيف تشعر اليوم؟', tap: 'اضغط على وجه وسترد إلفو!', skip: 'اتصل فقط', plan: 'سير العمل', out: 'تسجيل الخروج',
      birthday: { moves: PARTY, title: 'عيد ميلاد سعيد! 🎂', text: 'اليوم يومك! إلفو تريد أن تحتفل معك.', stay: 'اتصل بإلفو', leave: 'لاحقًا' },
      remind: { moves: INVITES, title: 'والداك يسلّمان عليك!', text: 'يحبان أن تقضي وقتًا قصيرًا مع إلفو. هل نتحدث؟', stay: 'اتصل بإلفو', leave: 'لاحقًا' },
      bye: { moves: LEAVES, title: 'هل تريد تسجيل الخروج؟', text: 'ستحتاج إلى رقمك السري للعودة. إلفو ستكون هنا!', stay: 'البقاء مع إلفو', leave: 'تسجيل الخروج', done: 'إلى اللقاء!', failed: 'لم ينجح ذلك. حاول مرة أخرى.' },
      mic: { moves: INVITES, title: 'هل يمكنني سماع صوتك؟ 🎤', text: 'قل نعم، لكي أسمعك وتسمعني! ثم اضغط على السماح عندما يسألك المتصفح.', short: 'قل نعم، لكي أسمعك وتسمعني!', stay: 'نعم، اسمعني!', leave: 'لاحقًا', wait: 'اضغط الآن على السماح في النافذة الصغيرة.', done: 'رائع! أنا أسمعك!', again: 'حاول مرة أخرى', problems: { later: 'لا أسمعك الآن، لكن يمكنك أن تكتب لي! لكي نتحدث، اتصل مرة أخرى واضغط على نعم.', closed: 'اختفت النافذة الصغيرة. اضغط على الزر، ثم اضغط على السماح!', blocked: 'اضغط على الصورة الصغيرة بجانب عنوان الموقع في الأعلى، ثم شغّل الميكروفون. أنا أنتظرك هنا!', missing: 'لا أجد ميكروفونًا. وصّل ميكروفونًا، ثم حاول مرة أخرى.', busy: 'الميكروفون مشغول أو مغلق. أغلق المكالمات الأخرى، ثم حاول مرة أخرى.' } },
      sound: { moves: INVITES, link: 'لا تسمع إلفو؟', title: 'هل تسمعني؟ 🔊', text: 'اضغط على الزر وسأقول لك مرحبًا!', stay: 'قل مرحبًا!', leave: 'لاحقًا', listen: 'استمع… أنا أقول مرحبًا!', yes: 'نعم، أسمعك!', no: 'لا، لا أسمع شيئًا', done: 'رائع! الآن يمكننا أن نتحدث!', again: 'قل مرحبًا مرة أخرى', help: 'اضغط على الصورة الصغيرة بجانب عنوان الموقع في الأعلى وشغّل الصوت. ارفع صوت جهازك أيضًا. ثم اضغط على الزر!' },
      waiting: 'ننتظر موافقة والديك', approved: 'وافق والداك! اتبع الطريق.', declined: 'ليس هذا. قل لإلفو ماذا تريد أن تفعل.', thinking: 'إلفو تحضّر سير العمل لك', making: ['تفكر فيما يساعدك', 'تختار أفضل الخطوات', 'تنظر إلى الساعة'], free: 'لا سير عمل اليوم. إنه عيد ميلادك، يومًا سعيدًا!', none: 'لا يوجد سير عمل بعد. احكِ لإلفو عن يومك!', all: 'أنهيت كل شيء! إلفو فخورة بك.', tomorrow: 'غدًا', later: 'وافق والداك! نبدأ غدًا.', now: 'الآن', next: 'التالي', did: 'أنهيتها!', finish: 'النهاية', talk: 'تحدث مع إلفو', stars: 'خطوات منتهية', more: 'هل تريد سير عمل آخر؟ اطلبه من إلفو!', short: { free: 'عيد ميلادك يوم حر!', none: 'احكِ لإلفو عن يومك', thinking: 'قيد التحضير…', proposed: 'ننتظر الموافقة', declined: 'اصنع واحدًا جديدًا مع إلفو', all: 'انتهى كل شيء يا نجم!' }, minutes: 'دقيقة', finished: 'انتهى', first: 'أولًا', close: 'إغلاق', about: 'عن إلفو وخصوصيتك',
      moods: { happy: ['سعادة', 'أشعر بالسعادة'], excited: ['حماس', 'أشعر بالحماس'], calm: ['هدوء', 'أشعر بالهدوء'], tired: ['تعب', 'أشعر بالتعب'], worried: ['قلق', 'أشعر بالقلق'], sad: ['حزن', 'أشعر بالحزن'], angry: ['غضب', 'أشعر بالغضب'] } },
  };
  let birthday = false; // it is the child's birthday
  let over = false; // today's plan is complete and its gift is open, so there is no plan to show any more
  let lang = 'en', app = null, on = false, plan = null, thinking = false, words = TEXT.en, gifts = [], drawn = '', shownPlan = '', timer = null, asking = false;
  const memory = { get: () => { try { return localStorage.getItem('told'); } catch { return memory.now; } }, set: value => { memory.now = value; try { localStorage.setItem('told', value); } catch { /* only for this visit */ } } };
  const toSignIn = (page = 'login.html') => { location.replace(page); return new Promise(() => {}); }; // nothing goes on while the page changes

  const ready = fetch('api/me').then(r => r.json()).catch(() => ({})).then(me => {
    if (me.accounts && me.role !== 'child') return toSignIn(me.role === 'parent' ? 'parent.html' : 'login.html');
    on = Boolean(me.accounts);
    $('sign-out').hidden = !on; // the workflow has its buttons only when there is one, see draw()
    return me;
  });

  function language(code) {
    words = TEXT[code] || TEXT.en;
    for (const [id, key] of Object.entries({ title: 'title', lead: 'lead', 'start-text': 'start', 'plan-home-text': 'plan', 'plan-name': 'plan', 'plan-talk-text': 'talk', 'sign-out-text': 'out', about: 'about' })) $(id).textContent = words[key];
    $('hear-text').textContent = words.sound.link;
    lang = code; root.play?.title($('title'));
    $('plan-close').setAttribute('aria-label', words.close);
    drawn = ''; draw();
  }

  const tomorrow = () => plan && plan.day > localNow().slice(0, 10);
  function draw() {
    const clock = localNow().slice(11), steps = plan?.steps || [], done = steps.filter(step => step.done).length;
    const allowed = plan?.status === 'approved', shown = !thinking && (allowed || plan?.status === 'proposed'), finished = allowed && done === steps.length;
    const at = allowed && !finished ? steps.findIndex(step => !step.done) : -1, today = !tomorrow();
    const when = at < 0 ? '' : !today ? words.tomorrow : steps[at].start > clock ? words.next : words.now; // by the clock of this device
    const state = thinking ? 'thinking' : finished ? 'finished' : plan?.status || (over ? 'over' : 'none'), rest = birthday && ['none', 'declined'].includes(state); // on the birthday Elvo makes no workflow
    const now = JSON.stringify([plan, state, when, gifts, rest]);
    if (now === drawn) return;
    drawn = now;
    if (beside && $('plan').dataset.state !== state) beside.move(BESIDE[state][0]); // there is news about it
    for (const id of ['plan', 'plan-home', 'plan-call']) $(id).dataset.state = state;
    for (const id of ['plan-home', 'plan-call']) $(id).hidden = !shown && !thinking; // nothing to show without a workflow

    // The button on the home page tells what comes next.
    const here = steps[at];
    $('plan-badge').innerHTML = here ? buttons.step(here) : buttons.picture({ thinking: 'thinking', proposed: 'waiting', finished: 'trophy', over: 'trophy' }[state] || 'plan');
    $('plan-badge').style.setProperty('--clay', here ? (PLAN_KINDS[here.kind] || PLAN_KINDS.play)[2] : { thinking: '#c3cdf2', finished: '#ffdc87', over: '#ffdc87' }[state] || '#d4bee9');
    $('plan-home-next').textContent = here ? `${when}: ${here.title}, ${here.start}` : words.short[rest ? 'free' : finished || state === 'over' ? 'all' : state] || words.short.none;
    $('plan-count').innerHTML = allowed ? `${buttons.star(true)}${done}/${steps.length}` : '';
    $('plan-track').parentElement.hidden = !allowed; $('plan-track').style.width = `${allowed ? done / steps.length * 100 : 0}%`;
    $('plan-call-text').textContent = allowed ? `${words.plan} ${done}/${steps.length}` : thinking ? words.short.thinking : words.plan;

    $('plan-title').textContent = shown ? plan.title : '';
    $('plan-state').textContent = rest ? words.free : finished ? words.all : state === 'over' ? `${words.all} ${words.more}` : state === 'approved' && !today ? words.later : words[{ proposed: 'waiting' }[state] || state] || words.none;
    $('plan-stars').hidden = !allowed; $('plan-stars').setAttribute('aria-label', `${done}/${steps.length} ${words.stars}`);
    $('plan-stars').replaceChildren(...steps.map(step => { const star = document.createElement('span'); star.className = step.done ? 'won' : ''; star.innerHTML = buttons.star(step.done); return star; }));
    $('plan-talk').hidden = !['none', 'declined', 'over'].includes(state);
    // When the workflow is finished, its box waits to be opened. The gifts of earlier ones are not shown again.
    const gift = finished && gifts.find(one => one.plan === plan.id);
    $('gifts').hidden = !gift; $('gifts-few').innerHTML = gift ? `<span class="gift-small">${root.giftBox().join('')}</span>` : '';
    $('gifts-text').textContent = root.giftWords(lang).box; $('gifts').onclick = present;
    $('plan-path').hidden = !shown; making();
    if (shown) path(steps, { at, when, finished, canTick: allowed && today });
  }
  // While Elvo prepares the workflow: empty stones light up one after another, and a line says what Elvo does now.
  let busy = null;
  function making() {
    const box = $('plan-making');
    box.hidden = !thinking;
    if (!thinking) { clearInterval(busy); busy = null; return; }
    box.innerHTML = `<b class="making-now" dir="auto">${words.making[0]}</b>${[0, 1, 2, 3].map(i => `<i style="--i:${i};--at:${SWING[i]}"><span>${buttons.star(true)}</span><em></em></i>`).join('')}`; // only our own words
    if (busy) return;
    let turn = 0;
    busy = setInterval(() => { const line = box.querySelector('.making-now'); if (line) line.textContent = words.making[++turn % 3]; if (turn % 2) (beside || app)?.move?.('idea'); }, 1700);
  }
  // The plan as a path of big stones that swings from side to side, with a cup at the end.
  const SWING = [0, 1, 2, 1]; // how far each stone is from the left, again and again
  function path(steps, { at, when, finished, canTick }) {
    const fresh = shownPlan !== `${plan.id}:${plan.status}`; shownPlan = `${plan.id}:${plan.status}`; // hops in only once, not after every tap
    const stop = (i, { picture, colour, title, time, className }) => {
      const li = document.createElement('li'), stone = document.createElement(canTick && i < steps.length ? 'button' : 'span'), text = document.createElement('div'), name = document.createElement('b');
      li.className = className; li.style.setProperty('--i', i); li.style.setProperty('--at', SWING[i % 4]); li.style.setProperty('--turn', SWING[(i + 1) % 4] - SWING[i % 4]);
      stone.className = 'rock'; stone.style.setProperty('--colour', colour); stone.innerHTML = `<span class="pic" aria-hidden="true">${picture}</span>${className === 'won' ? buttons.star(true) : ''}`;
      name.dir = 'auto'; name.textContent = title; text.className = 'stop-words'; text.append(name);
      if (time) { const small = document.createElement('small'); small.textContent = time; text.append(small); }
      li.append(stone, text);
      if (i < steps.length) for (let dot = 0; dot < 3; dot++) { const d = document.createElement('span'); d.className = 'dot'; d.style.setProperty('--d', dot); li.append(d); }
      return li;
    };
    $('plan-path').classList.toggle('fresh', fresh);
    $('plan-path').replaceChildren(...steps.map((step, i) => {
      const [, , colour] = PLAN_KINDS[step.kind] || PLAN_KINDS.play;
      const li = stop(i, { picture: buttons.step(step), colour, title: step.title, time: `${step.start} · ${step.minutes} ${words.minutes}`, className: step.done ? 'won' : i === at ? 'here' : '' });
      if (canTick) {
        const [stone] = li.children; stone.type = 'button'; stone.setAttribute('aria-pressed', String(Boolean(step.done))); stone.setAttribute('aria-label', `${words.finished}: ${step.title}`);
        stone.onclick = () => tick(i, !step.done, stone);
      }
      if (i === at) {
        const flag = document.createElement('span'); flag.className = 'flag'; flag.textContent = when; li.append(flag);
        if (canTick) { const b = document.createElement('button'); b.type = 'button'; b.className = 'toy yes did'; b.textContent = words.did; b.onclick = () => tick(i, true, b); li.children[1].append(b); }
      }
      return li;
    }), stop(steps.length, { picture: buttons.picture('trophy'), colour: '#ffdc87', title: words.finish, className: finished ? 'cup won-cup' : 'cup' }));
  }
  // Moves only the inside of the plan. scrollIntoView would move the whole page too.
  function toward(e, place = 'center') {
    const body = $('plan-body'), one = e.getBoundingClientRect(), all = body.getBoundingClientRect();
    body.scrollTo({ top: body.scrollTop + one.top - all.top - (all.height - one.height) * (place === 'center' ? 0.5 : 1), behavior: 'smooth' });
  }
  // Every step is finished: Elvo brings the gift. When the box is open, the plan is complete and leaves this page. The parent still sees it.
  function present() {
    const gift = gifts.find(one => one.plan === plan?.id);
    if (!gift) return false;
    const sing = (...tone) => { if (!app?.calling()) root.play?.note(...tone); }; // in a call the microphone would hear it
    if (!root.openGift(lang, gift.kind, {
      sing,
      opened() { app?.celebrate('gift_open'); send('gift', { plan: gift.plan }).then(reply => { if (reply?.ok && plan?.id === gift.plan) { plan = null; over = true; draw(); } }); },
      closed() { if (over) open(false); news(); },
    })) return false;
    app?.celebrate('gift_ready');
    return true;
  }
  async function tick(step, done, button) {
    const { left, top, width, height } = button.getBoundingClientRect();
    try {
      const reply = await fetch('api/step', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan: plan.id, step, done }) });
      if (!reply.ok) return news();
      gifts = (await reply.json()).gifts || gifts;
    } catch { return; }
    plan.steps[step].done = done; draw();
    (beside || app)?.move?.(done ? 'cheer' : 'shrug');
    if (!done) return;
    const all = plan.steps.every(s => s.done);
    party(left + width / 2, top + height / 2, all ? 90 : 26);
    if (!all) return app?.announce('step_done');
    toward($('plan-path').lastChild, 'end');
    setTimeout(() => { if (plan?.steps.every(s => s.done) && !present()) app?.announce('step_done'); }, 900); // first the last star
  }
  const atHome = () => $('stage').dataset.view === 'home';
  // On the home page the plan is a big card in the middle, and in a call it is a small one beside Elvo.
  let beside = null; // the Elvo that moves, in the card on the home page
  function open(show = $('plan').hidden) {
    $('plan').hidden = !show; document.querySelector('.talk').inert = show && atHome();
    if (!show) { beside?.back(); beside = null; $('plan-elvo').classList.toggle('alive', false); return; }
    shownPlan = drawn = ''; draw(); // the stones hop in again
    if (!atHome()) app?.move?.('offer left'); // in a call it stands beside the card and points at it
    else if (!beside) { beside = root.playElvo($('plan-elvo'), BESIDE[$('plan').dataset.state], 4200); $('plan-elvo').classList.toggle('alive', Boolean(beside)); }
    const here = $('plan-path').querySelector('.here'); if (here) toward(here);
    if (atHome()) $('plan-close').focus({ preventScroll: true });
  }

  // In a call the card opens by itself while Elvo prepares, where there is room for it. It stays for a moment, so the child sees it, and closes when nothing came of it.
  const SEEN = 3500; // milliseconds
  let since = 0;
  function prepare() {
    const first = !since;
    thinking = true; since ||= Date.now(); draw();
    if (first && app?.calling() && innerWidth > 820) open(true);
  }
  // After each news: is it still being made?
  function prepared() {
    if (thinking || since && Date.now() - since < SEEN) return prepare();
    if (since && app?.calling() && plan?.status !== 'proposed') open(false);
    since = 0;
  }

  // Asks for news: often while something is about to happen, otherwise now and then.
  async function news() {
    clearTimeout(timer);
    if (!asking && !document.hidden) {
      asking = true;
      try {
        const reply = await fetch(`api/news?now=${localNow()}`);
        if (reply.status === 401) return toSignIn('login.html#child');
        if (reply.ok) { let languages, reminder, gender; ({ plan, thinking, languages, reminder, birthday = false, gifts = [], over = false, gender = '' } = await reply.json()); buttons.child(gender); app?.languages(languages || []); prepared(); draw(); if (birthday) congratulate(); invite(reminder); if (!thinking) await tell(); }
      } catch { /* no internet for a moment: the next try will work */ } finally { asking = false; }
    }
    clearTimeout(timer); timer = setTimeout(news, thinking || app?.calling() ? 2000 : 10000);
  }
  const send = (path, body = {}) => fetch(`api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {}); // when it is lost, the next one will work
  // The parent pressed "Remind": Elvo asks on the home page, never in a call. `at` is when.
  let invited = 0;
  function invite(at) {
    if (!at || at === invited || !app || app.calling() || !atHome()) return;
    if (askChild(words.remind, () => send('reminded'), () => app.call())) { invited = at; party(); }
  }
  // On the birthday Elvo congratulates once on the home page, with a party. In the call it says so itself, see hello() in agent.py.
  let wished = '';
  function congratulate() {
    const today = localNow().slice(0, 10), before = () => { try { return localStorage.getItem('birthday') || wished; } catch { return wished; } };
    if (before() === today || !app || app.calling() || !atHome()) return;
    if (!askChild(words.birthday, () => {}, () => app.call())) return;
    wished = today; try { localStorage.setItem('birthday', today); } catch { /* only for this visit */ }
    party(innerWidth / 2, innerHeight * 0.3, 90, document.querySelector('dialog.bye[open]') || document.body); // in front of the window
  }
  // Elvo says it once, when nobody is talking. If somebody is, the next news tries again.
  async function tell() {
    const group = { proposed: 'plan_asking', approved: 'plan_yes', declined: 'plan_no' }[plan?.status], mark = plan && `${plan.id}:${plan.status}`;
    if (!group || memory.get() === mark || !app?.calling()) return;
    const first = plan.steps.find(step => !step.done);
    if (!app.free()) return;
    memory.set(mark);
    if (plan.status === 'approved') { open(true); party(); }
    else if (innerWidth > 820) open(plan.status === 'proposed');
    await app.announce(group, plan.status === 'approved' && first && !tomorrow() ? `${words.first}: ${first.title}.` : '');
  }

  root.family = {
    ready, language, now: () => localNow(),
    hurry() { if (on) { prepare(); clearTimeout(timer); timer = setTimeout(news, 1200); } },
    // Asks how the child feels. `done` gets { text, mood }, '' for a call without a feeling, or undefined for no call. False when another window is open.
    askFeeling(done) {
      open(false); // the card gives Elvo back first
      return root.askFeeling({ moves: ASKS, title: words.feel, text: words.tap, leave: words.skip, close: words.close, moods: words.moods }, mood => done(mood && { text: words.moods[mood][1], mood }));
    },
    askMic: (allow, done, permission) => root.askMic(words.mic, allow, done, permission), // False when another window is open
    askSound: (play, stop, done) => root.askSound(words.sound, play, stop, done), // the same
    micProblem: kind => words.mic.problems[kind],
    // What Elvo says first in a call, from what the server knows about this child. Nothing without a family, or when the server does not answer.
    async hello(lang, mood = '') {
      if (!on) return null;
      const told = Boolean(plan) && memory.get() === `${plan.id}:${plan.status}`; // news that the child did not hear yet comes with a party, see tell()
      try {
        const reply = await fetch('api/hello', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mood, lang, told, calling: false, now: localNow() }) });
        return reply.ok ? await reply.json() : null;
      } catch { return null; }
    },
    active(seconds, begins = false, how = '') { if (on) send('active', { now: localNow(), seconds, begins, how }); }, // the child talks with Elvo, for the parent page. how: one thing was said by 'voice' or 'text', only counted
    ended() { open(false); },
    start(page) {
      app = page;
      for (const id of ['plan-home', 'plan-call']) $(id).onclick = () => open();
      $('plan-close').onclick = () => open(false);
      $('plan-elvo').innerHTML = elvoPicture();
      $('plan-talk').onclick = () => { open(false); app.call(); };
      addEventListener('keydown', event => { if (event.key === 'Escape' && !$('plan').hidden) open(false); });
      $('stage').addEventListener('click', event => { if (atHome() && !$('plan').hidden && !event.target.closest('#plan,#plan-home') && event.target.isConnected) open(false); }); // a tap beside the card
      $('sign-out').onclick = () => askLeave(words.bye, async () => {
        const reply = await fetch('api/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        if (!reply.ok) throw new Error('still signed in');
        clearTimeout(timer); // no more news, so Elvo can wave in peace
      }, () => toSignIn('login.html#child'));
      if (on) { news(); document.addEventListener('visibilitychange', () => { if (!document.hidden) news(); }); }
    },
  };

  // Small stars where a finger or the mouse touches the page.
  addEventListener('pointerdown', event => { if (event.isPrimary && !event.target.closest('input,textarea,dialog')) party(event.clientX, event.clientY, 5); }, { passive: true });
})(globalThis);
