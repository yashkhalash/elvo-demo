// The child's part of the agent: the question how the child feels, and the plan that Elvo made and the parent answers.
// app.js talks. This file asks the server for news and draws. Without families on the server it stays out of the way.
(root => {
  const $ = id => document.getElementById(id);
  // What Elvo does in each window, one move after another. The names are in character.js.
  const PARTY = ['cheer', 'open', 'giggle'], INVITES = ['wave', 'offer', 'nod'], ASKS = ['look', 'open', 'wink', 'offer'];
  // And beside the plan, by how it stands
  const BESIDE = { thinking: ['idea', 'look'], proposed: ['look', 'nod', 'wink'], approved: ['offer', 'nod', 'open'], finished: ['cheer', 'open', 'giggle'], declined: ['lean', 'shrug', 'nod'], over: ['cheer', 'wink'], none: ['open', 'offer'] };
  const TEXT = {
    en: { title: 'Meet Elvo', lead: 'Talk about your day, ask anything, or plan your day with me.', start: 'Tap to call', feel: 'How do you feel today?', tap: 'Say it, or tap a face!', skip: 'Not now', plan: 'My Plan with Elvo', planShort: 'My Plan', out: 'Log out',
      birthday: { moves: PARTY, title: 'Happy birthday! 🎂', text: 'Today is your day! Elvo wants to celebrate with you.', stay: 'Call Elvo', leave: 'Later' },
      remind: { moves: INVITES, title: 'Your parents say hi!', text: 'They would love you to spend a little time with Elvo. Shall we talk?', stay: 'Call Elvo', leave: 'Later' },
      bye: { title: 'Log out?', text: name => `You can come back any time${name ? `, ${name}` : ''}.`, stay: 'Stay here', leave: 'Log out', done: 'See you soon!', failed: 'That did not work. Try again.' },
      mic: { moves: INVITES, title: 'Can I hear your voice? 🎤', text: 'Say yes, so I can hear you and you can hear me! Then press Allow when your browser asks.', short: 'Say yes, so I can hear you and you can hear me!', stay: 'Yes, hear me!', leave: 'Later', wait: 'Now press Allow in the little window.', allow: 'Allow', done: 'Yay! I can hear you!', again: 'Try again', problems: { later: 'I cannot hear you now, but you can write to me! To talk, call again and press Yes.', closed: 'The little window went away. Press the button, then press Allow!', blocked: 'Tap the small picture next to the web address at the top. Turn on Microphone. I am waiting here!', missing: 'I cannot find a microphone. Plug one in, then try again.', busy: 'The microphone is busy or turned off. Close other calls, then try again.' } },
      sound: { moves: INVITES, link: 'No sound?', on: 'Sound on!', title: 'Can you hear me? 🔊', text: 'Press the button and I say hello to you!', stay: 'Say hello!', leave: 'Later', listen: 'Listen… I am saying hello!', yes: 'I hear you!', no: 'I hear nothing', done: 'Yay! Now we can talk!', again: 'Say hello again', help: ['Make it louder! Then press the button.', 'Tap the small picture at the very top. Turn on Sound!'] },
      waiting: 'Waiting for your parents to say yes', approved: 'Your parents said yes! Follow the path.', change: 'I asked your parents if we can change this. Go on until they answer!', declined: 'Not this one. Tell Elvo what you want to do.', thinking: 'Elvo is preparing your plan', making: ['Thinking about what helps you', 'Choosing the best steps', 'Looking at the clock'], free: 'No plan today. It is your birthday, enjoy it!', none: 'No plan yet. Tell Elvo about your day!', all: 'You did it all! Elvo is proud of you.', tomorrow: 'Tomorrow', later: 'Your parents said yes! We start tomorrow.', now: 'Now', next: 'Next', did: 'I did it!', go: 'Start', shall: 'Shall we start?', over: 'Time is over!', help: 'Ask Elvo for help', finish: 'Finish', talk: 'Talk to Elvo', stars: 'steps finished', more: 'Do you want another plan? Ask Elvo!', short: { free: 'Your birthday is a free day!', none: 'Tell Elvo about your day', thinking: 'Preparing…', proposed: 'Waiting for a yes', declined: 'Make a new one with Elvo', all: 'All done, superstar!' }, minutes: 'min', finished: 'Finished', first: 'First', close: 'Close', about: 'About Elvo and your privacy',
      moods: { happy: ['Happy', 'I feel happy'], excited: ['Great', 'I feel great'], calm: ['Okay', 'I feel okay'], tired: ['Tired', 'I feel tired'], worried: ['Worried', 'I feel worried'], sad: ['Sad', 'I feel sad'], angry: ['Upset', 'I feel upset'] },
      then: { title: name => `Thanks for telling me${name ? `, ${name}` : ''}. I'm right here.`, change: 'Change', chat: "Let's chat", cheer: 'Cheer me up', sad: ['You feel a bit sad', 'I feel sad. Can you cheer me up?'], angry: ['You feel a bit upset', 'I feel upset. Can you cheer me up?'] } },
    fr: { title: 'Voici Elvo', lead: 'Raconte ta journée, pose tes questions, ou prépare ta journée avec moi.', start: 'Appeler Elvo', feel: 'Comment te sens-tu ?', tap: 'Dis-le, ou touche un visage !', skip: 'Pas maintenant', plan: 'Mon plan avec Elvo', planShort: 'Mon plan', out: 'Se déconnecter',
      birthday: { moves: PARTY, title: 'Joyeux anniversaire ! 🎂', text: "C'est ton jour ! Elvo veut le fêter avec toi.", stay: 'Appeler Elvo', leave: 'Plus tard' },
      remind: { moves: INVITES, title: 'Tes parents te font coucou !', text: 'Ils aimeraient que tu passes un petit moment avec Elvo. On parle ?', stay: 'Appeler Elvo', leave: 'Plus tard' },
      bye: { title: 'Se déconnecter ?', text: name => `Tu peux revenir quand tu veux${name ? `, ${name}` : ''}.`, stay: 'Rester ici', leave: 'Se déconnecter', done: 'À bientôt !', failed: "Ça n'a pas marché. Essaie encore." },
      mic: { moves: INVITES, title: 'Je peux entendre ta voix ? 🎤', text: "Dis oui, pour que je t'entende et que tu m'entendes ! Puis appuie sur Autoriser.", short: "Dis oui, pour que je t'entende et que tu m'entendes !", stay: 'Oui, écoute-moi !', leave: 'Plus tard', wait: 'Appuie sur Autoriser dans la petite fenêtre.', allow: 'Autoriser', done: "Super ! Je t'entends !", again: 'Réessayer', problems: { later: "Je ne t'entends pas, mais tu peux m'écrire ! Pour parler, rappelle-moi et appuie sur Oui.", closed: 'La petite fenêtre est partie. Appuie sur le bouton, puis sur Autoriser !', blocked: "Touche la petite image à côté de l'adresse, tout en haut. Active le micro. Je t'attends ici !", missing: 'Je ne trouve pas de micro. Branche un micro, puis réessaie.', busy: 'Le micro est occupé ou éteint. Ferme les autres appels, puis réessaie.' } },
      sound: { moves: INVITES, link: 'Pas de son ?', on: 'Son activé !', title: "Est-ce que tu m'entends ? 🔊", text: 'Appuie sur le bouton et je te dis bonjour !', stay: 'Dis bonjour !', leave: 'Plus tard', listen: 'Écoute… je te dis bonjour !', yes: "Je t'entends !", no: "Je n'entends rien", done: 'Super ! On peut parler !', again: 'Redis bonjour', help: ['Monte le volume ! Puis appuie sur le bouton.', 'Touche la petite image tout en haut. Active le son !'] },
      waiting: 'On attend le oui de tes parents', approved: 'Tes parents ont dit oui ! Suis le chemin.', change: 'J’ai demandé à tes parents si on peut changer. En attendant, continue !', declined: 'Pas celui-ci. Dis à Elvo ce que tu veux faire.', thinking: 'Elvo prépare ton plan', making: ['Elvo cherche ce qui peut t’aider', 'Elvo choisit les étapes', 'Elvo regarde l’heure'], free: "Pas de plan aujourd'hui. C'est ton anniversaire, profites-en !", none: 'Pas encore de plan. Raconte ta journée à Elvo !', all: 'Tu as tout fini ! Elvo est fière de toi.', tomorrow: 'Demain', later: 'Tes parents ont dit oui ! On commence demain.', now: 'Maintenant', next: 'Ensuite', did: "C'est fait !", go: 'Commencer', shall: 'On commence ?', over: 'Le temps est fini !', help: "Demander de l'aide à Elvo", finish: 'Arrivée', talk: 'Parler à Elvo', stars: 'étapes terminées', more: 'Tu veux un autre plan ? Demande à Elvo !', short: { free: 'Ton anniversaire, jour de fête !', none: 'Raconte ta journée à Elvo', thinking: 'En préparation…', proposed: 'On attend le oui', declined: 'Fais-en un autre avec Elvo', all: 'Tout est fini, superstar !' }, minutes: 'min', finished: 'Terminé', first: "D'abord", close: 'Fermer', about: 'Elvo et ta vie privée',
      moods: { happy: ['Joie', 'Je me sens bien'], excited: ['Super', 'Je me sens super bien'], calm: ['Ça va', 'Ça va'], tired: ['Fatigue', "J'ai sommeil"], worried: ['Souci', "Je m'inquiète"], sad: ['Tristesse', 'Je suis triste'], angry: ['Colère', 'Je suis en colère'] },
      then: { title: name => `Merci de me l'avoir dit${name ? `, ${name}` : ''}. Je suis là.`, change: 'Changer', chat: 'On parle', cheer: 'Remonte-moi le moral', sad: ['Tu es un peu triste', 'Je suis triste. Tu peux me remonter le moral ?'], angry: ['Tu es un peu en colère', 'Je suis en colère. Tu peux me remonter le moral ?'] } },
    ar: { title: 'تعرّف على إلفو', lead: 'احكِ عن يومك، أو اسأل أي سؤال، أو لنخطط ليومك معًا.', start: 'اتصل بإلفو', feel: 'كيف تشعر اليوم؟', tap: 'قلها، أو اضغط على وجه!', skip: 'ليس الآن', plan: 'خطتي مع إلفو', planShort: 'خطتي', out: 'تسجيل الخروج',
      birthday: { moves: PARTY, title: 'عيد ميلاد سعيد! 🎂', text: 'اليوم يومك! إلفو تريد أن تحتفل معك.', stay: 'اتصل بإلفو', leave: 'لاحقًا' },
      remind: { moves: INVITES, title: 'والداك يسلّمان عليك!', text: 'يحبان أن تقضي وقتًا قصيرًا مع إلفو. هل نتحدث؟', stay: 'اتصل بإلفو', leave: 'لاحقًا' },
      bye: { title: 'تسجيل الخروج؟', text: name => `يمكنك العودة في أي وقت${name ? ` يا ${name}` : ''}.`, stay: 'البقاء هنا', leave: 'تسجيل الخروج', done: 'إلى اللقاء!', failed: 'لم ينجح ذلك. حاول مرة أخرى.' },
      mic: { moves: INVITES, title: 'هل يمكنني سماع صوتك؟ 🎤', text: 'قل نعم، لكي أسمعك وتسمعني! ثم اضغط على السماح عندما يسألك المتصفح.', short: 'قل نعم، لكي أسمعك وتسمعني!', stay: 'نعم، اسمعني!', leave: 'لاحقًا', wait: 'اضغط الآن على السماح في النافذة الصغيرة.', allow: 'السماح', done: 'رائع! أنا أسمعك!', again: 'حاول مرة أخرى', problems: { later: 'لا أسمعك الآن، لكن يمكنك أن تكتب لي! لكي نتحدث، اتصل مرة أخرى واضغط على نعم.', closed: 'اختفت النافذة الصغيرة. اضغط على الزر، ثم اضغط على السماح!', blocked: 'اضغط على الصورة الصغيرة بجانب عنوان الموقع في الأعلى، ثم شغّل الميكروفون. أنا أنتظرك هنا!', missing: 'لا أجد ميكروفونًا. وصّل ميكروفونًا، ثم حاول مرة أخرى.', busy: 'الميكروفون مشغول أو مغلق. أغلق المكالمات الأخرى، ثم حاول مرة أخرى.' } },
      sound: { moves: INVITES, link: 'لا صوت؟', on: 'الصوت يعمل!', title: 'هل تسمعني؟ 🔊', text: 'اضغط على الزر وسأقول لك مرحبًا!', stay: 'قل مرحبًا!', leave: 'لاحقًا', listen: 'استمع… أنا أقول مرحبًا!', yes: 'أسمعك!', no: 'لا أسمع شيئًا', done: 'رائع! الآن يمكننا أن نتحدث!', again: 'قل مرحبًا مرة أخرى', help: ['ارفع الصوت! ثم اضغط على الزر.', 'اضغط على الصورة الصغيرة في الأعلى، ثم شغّل الصوت!'] },
      waiting: 'ننتظر موافقة والديك', approved: 'وافق والداك! اتبع الطريق.', change: 'سألت والديك إن كان يمكننا أن نغيّر هذا. أكمل حتى يجيبا!', declined: 'ليس هذا. قل لإلفو ماذا تريد أن تفعل.', thinking: 'إلفو تحضّر خطتك', making: ['تفكر فيما يساعدك', 'تختار أفضل الخطوات', 'تنظر إلى الساعة'], free: 'لا خطة اليوم. إنه عيد ميلادك، يومًا سعيدًا!', none: 'لا توجد خطة بعد. احكِ لإلفو عن يومك!', all: 'أنهيت كل شيء! إلفو فخورة بك.', tomorrow: 'غدًا', later: 'وافق والداك! نبدأ غدًا.', now: 'الآن', next: 'التالي', did: 'أنهيتها!', go: 'ابدأ', shall: 'هل نبدأ؟', over: 'انتهى الوقت!', help: 'اطلب المساعدة من إلفو', finish: 'النهاية', talk: 'تحدث مع إلفو', stars: 'خطوات منتهية', more: 'هل تريد خطة أخرى؟ اطلبها من إلفو!', short: { free: 'عيد ميلادك يوم حر!', none: 'احكِ لإلفو عن يومك', thinking: 'قيد التحضير…', proposed: 'ننتظر الموافقة', declined: 'اصنع واحدًا جديدًا مع إلفو', all: 'انتهى كل شيء يا نجم!' }, minutes: 'دقيقة', finished: 'انتهى', first: 'أولًا', close: 'إغلاق', about: 'عن إلفو وخصوصيتك',
      moods: { happy: ['سعادة', 'أشعر بالسعادة'], excited: ['رائع', 'أشعر أنني رائع'], calm: ['بخير', 'أنا بخير'], tired: ['تعب', 'أشعر بالتعب'], worried: ['قلق', 'أشعر بالقلق'], sad: ['حزن', 'أشعر بالحزن'], angry: ['غضب', 'أشعر بالغضب'] },
      then: { title: name => `شكرًا لأنك أخبرتني${name ? ` يا ${name}` : ''}. أنا هنا معك.`, change: 'تغيير', chat: 'لنتحدث', cheer: 'أسعدني', sad: ['تشعر ببعض الحزن', 'أشعر بالحزن. هل يمكنك أن تسعدني؟'], angry: ['تشعر ببعض الغضب', 'أشعر بالغضب. هل يمكنك أن تسعدني؟'] } },
  };
  let birthday = false; // it is the child's birthday
  let change = null; // { id, waits }: Elvo asked the parents to change the plan of now. Without waits they said no
  let over = false; // today's plan is complete and its gift is open, so there is no plan to show any more
  let lang = 'en', app = null, on = false, plan = null, thinking = false, words = TEXT.en, gifts = [], drawn = '', shownPlan = '', timer = null, asking = false;
  let running = null; // the step that the child does now: { step, ends, total (milliseconds), half, late }, see run()
  let due = null, waited = ''; // a line that Elvo says as soon as nobody talks, and the step whose time has not come yet
  const memory = { get: () => { try { return localStorage.getItem('told'); } catch { return memory.now; } }, set: value => { memory.now = value; try { localStorage.setItem('told', value); } catch { /* only for this visit */ } } };
  const toSignIn = (page = 'login.html') => { location.replace(page); return new Promise(() => {}); }; // nothing goes on while the page changes

  const ready = fetch('api/me').then(r => r.json()).catch(() => ({})).then(me => {
    if (me.accounts && me.role !== 'child') return toSignIn(me.role === 'parent' ? 'parent.html' : 'login.html');
    on = Boolean(me.accounts); grown(me.older);
    $('sign-out').hidden = !on; // the plan has its buttons only when there is one, see draw()
    return me;
  });

  // From 9 years on the page is calmer, see .older in kids.css, and Elvo has other lines on the home page.
  let older = false;
  let child = ''; // the name that the parents wrote, for the window about the feeling
  function grown(yes) { older = Boolean(yes); $('stage').classList.toggle('older', older); }

  // The button at the foot of the home page: a green speaker after the child said "I hear you!", or else a speaker with a cross.
  let hears = false;
  function showSound(yes = hears) { hears = yes; $('hear').dataset.sound = hears ? 'on' : 'off'; $('hear-text').textContent = hears ? words.sound.on : words.sound.link; }

  function language(code) {
    words = TEXT[code] || TEXT.en;
    for (const [id, key] of Object.entries({ title: 'title', lead: 'lead', 'start-text': 'start', 'plan-home-text': 'plan', 'plan-name': 'plan', 'plan-talk-text': 'talk', 'sign-out-text': 'out', about: 'about' })) $(id).textContent = words[key];
    showSound();
    lang = code; root.play?.title($('title'));
    $('plan-close').setAttribute('aria-label', words.close);
    drawn = ''; draw();
  }

  let met = false; // the child had a call since the page opened. Before it the home page shows no plan, so the only thing to tap is the call
  const tomorrow = () => plan && plan.day > localNow().slice(0, 10);
  function draw() {
    const clock = localNow().slice(11), steps = plan?.steps || [], done = steps.filter(step => step.done).length;
    const allowed = plan?.status === 'approved', shown = !thinking && (allowed || plan?.status === 'proposed'), finished = allowed && done === steps.length;
    const at = allowed && !finished ? steps.findIndex(step => !step.done) : -1, today = !tomorrow();
    if (running && (!allowed || !steps[running.step] || steps[running.step].done)) running = null;
    const doing = running?.step ?? at, when = at < 0 ? '' : !today ? words.tomorrow : running ? running.late ? words.over : words.now : steps[at].start > clock ? words.next : words.now; // by the clock of this device
    const state = thinking ? 'thinking' : finished ? 'finished' : plan?.status || (over ? 'over' : 'none'), rest = birthday && ['none', 'declined'].includes(state); // on the birthday Elvo makes no plan
    met ||= Boolean(app?.calling());
    const now = JSON.stringify([plan, change, state, when, gifts, rest, running?.step, running?.ends, met]);
    if (now === drawn) return;
    drawn = now;
    if (beside && $('plan').dataset.state !== state) beside.move(BESIDE[state][0]); // there is news about it
    for (const id of ['plan', 'plan-home', 'plan-call']) $(id).dataset.state = state;
    $('plan-call').hidden = !shown && !thinking; // nothing to show without a plan
    $('plan-home').hidden = $('plan-call').hidden || !met;

    // The button on the home page tells what comes next.
    const here = steps[doing];
    $('plan-badge').innerHTML = here ? buttons.step(here) : buttons.picture({ thinking: 'thinking', proposed: 'waiting', finished: 'trophy', over: 'trophy' }[state] || 'plan');
    $('plan-badge').style.setProperty('--clay', here ? (PLAN_KINDS[here.kind] || PLAN_KINDS.play)[2] : { thinking: 'var(--lilac)', finished: 'var(--amber-tint)', over: 'var(--amber-tint)' }[state] || 'var(--lilac)');
    $('plan-home-next').textContent = here ? `${when}: ${here.title}, ${here.start}` : words.short[rest ? 'free' : finished || state === 'over' ? 'all' : state] || words.short.none;
    $('plan-count').innerHTML = allowed ? `${buttons.star(true)}${done}/${steps.length}` : '';
    $('plan-track').parentElement.hidden = !allowed; $('plan-track').style.width = `${allowed ? done / steps.length * 100 : 0}%`;
    $('plan-call-text').textContent = allowed ? `${words.planShort} ${done}/${steps.length}` : thinking ? words.short.thinking : words.planShort;

    $('plan-title').textContent = shown ? plan.title : '';
    $('plan-state').textContent = rest ? words.free : finished ? words.all : state === 'over' ? `${words.all} ${words.more}` : state === 'approved' && change?.waits ? words.change : state === 'approved' && !today ? words.later : words[{ proposed: 'waiting' }[state] || state] || words.none;
    if (state === 'approved' && change?.waits) { const asks = document.createElement('span'); asks.className = 'pic asks'; asks.innerHTML = buttons.picture('waiting'); $('plan-state').append(asks); } // a picture too, for a child who cannot read
    $('plan-stars').hidden = !allowed; $('plan-stars').setAttribute('aria-label', `${done}/${steps.length} ${words.stars}`);
    $('plan-stars').replaceChildren(...steps.map(step => { const star = document.createElement('span'); star.className = step.done ? 'won' : ''; star.innerHTML = buttons.star(step.done); return star; }));
    $('plan-talk').hidden = !['none', 'declined', 'over'].includes(state) && !running; $('plan-talk-text').textContent = running ? words.help : words.talk;
    // When the plan is finished, its box waits to be opened. The gifts of earlier ones are not shown again.
    const gift = finished && gifts.find(one => one.plan === plan.id);
    $('gifts').hidden = !gift; $('gifts-few').innerHTML = gift ? `<span class="gift-small">${root.giftBox().join('')}</span>` : '';
    $('gifts-text').textContent = root.giftWords(lang).box; $('gifts').onclick = () => present();
    $('plan-path').hidden = !shown; making();
    if (shown) path(steps, { at: doing, when, finished, canTick: allowed && today });
    showTime();
  }
  // While Elvo prepares the plan: empty stones light up one after another, and a line says what Elvo does now.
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
      if (time) { const small = document.createElement('small'); small.className = 'when'; small.textContent = time; text.append(small); }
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
        if (running) { // the ring round the stone gets shorter, and the time under the name counts down
          li.className += running.late ? ' runs late' : ' runs'; const time = li.children[1].querySelector('.when'); if (time) time.className = 'when left';
        }
        if (canTick) {
          const row = document.createElement('div'), press = (name, text, work) => { const b = document.createElement('button'); b.type = 'button'; b.className = `toy ${name}`; b.textContent = text; b.onclick = () => work(b); row.append(b); };
          row.className = 'step-buttons';
          if (!running) press('yes go', `▶ ${words.go}`, b => begin(i, b));
          press(running ? 'yes did' : 'did', words.did, b => tick(i, true, b)); // at any time, also before the minutes are over
          if (running?.late) press('more', `+5 ${words.minutes}`, b => begin(i, b, true));
          li.children[1].append(row);
        }
      }
      return li;
    }), stop(steps.length, { picture: buttons.picture('trophy'), colour: 'var(--amber-tint)', title: words.finish, className: finished ? 'cup won-cup' : 'cup' }));
  }
  // ---- the minutes of a step. The server keeps when it ends, so a refresh, a new call or another device goes on with it.
  function run(info) {
    const mine = info && info.plan === plan?.id && !plan.steps[info.step]?.done ? info : null;
    if (!mine) { running = null; if (due?.step) due = null; return; }
    const ends = Date.now() + mine.left * 1000, total = mine.total * 1000;
    if (running?.step === mine.step && Math.abs(running.ends - ends) < 4000) return; // the same, only a little later on its way
    running = { step: mine.step, ends, total, half: mine.left * 1000 <= total / 2, late: mine.left <= 0 }; due = null;
  }
  const timeLeft = () => Math.max(0, running.ends - Date.now());
  const clockText = () => { const all = Math.ceil(timeLeft() / 1000); return `${Math.floor(all / 60)}:${String(all % 60).padStart(2, '0')}`; };
  function showTime() {
    if (!running || !plan?.steps[running.step]) return;
    const step = plan.steps[running.step], text = running.late ? words.over : `⏳ ${clockText()}`, li = $('plan-path').querySelector('.runs');
    $('plan-call-text').textContent = text; $('plan-home-next').textContent = `${step.title} ${text}`;
    if (!li) return;
    li.style.setProperty('--left', (timeLeft() / running.total).toFixed(4));
    const time = li.querySelector('.when'); if (time) time.textContent = running.late ? `+5 ${words.minutes}?` : `⏳ ${clockText()}`;
  }
  // Once a second: the clock goes on, and Elvo helps at the right moment. Halfway it cheers, and when the time is over it asks. It also says when the time of the next step has come.
  const LONG = 8 * 60000; // in a shorter step Elvo does not say that half of it is over
  function pulse() {
    if (!met && app?.calling()) draw(); // the first call
    if (plan?.status === 'approved' && !tomorrow()) {
      const at = plan.steps.findIndex(step => !step.done), key = `${plan.id}:${at}`;
      if (running) {
        const left = timeLeft();
        if (!running.half && left <= running.total / 2) { running.half = true; if (running.total >= LONG && left > 60000) due = { group: 'step_half', step: true }; }
        if (!running.late && !left) { running.late = running.half = true; due = { group: 'step_over', step: true }; draw(); if (!document.hidden && (app?.calling() || atHome() && !document.querySelector('dialog[open]')) && $('plan').hidden) open(true); }
        waited = ''; showTime();
      } else if (at >= 0) {
        if (plan.steps[at].start > localNow().slice(11)) waited = key;
        else if (waited === key) { waited = ''; due = { group: 'step_time', more: `${plan.steps[at].title}. ${words.shall}` }; draw(); }
      }
    } else due = null;
    if (due && speaks(due.group, due.more)) due = null;
  }
  // Elvo says a line: in a call when nobody talks, and on the home page at once. False when it has to wait.
  function speaks(group, more) {
    if (app?.calling()) { if (!app.free()) return false; app.announce(group, more); return true; }
    if (atHome()) app?.celebrate(group);
    return true;
  }
  // The child pressed Start, or wants more time. Elvo begins the step together with the child.
  async function begin(step, button, more = false) {
    const { left, top, width, height } = button.getBoundingClientRect(), { kind } = plan.steps[step];
    button.disabled = true;
    try {
      const reply = await fetch('api/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan: plan.id, step, more, now: localNow() }) });
      if (!reply.ok) return news();
      run((await reply.json()).running); draw();
    } catch { button.disabled = false; return; }
    (beside || app)?.move?.('cheer'); party(left + width / 2, top + height / 2, 26);
    app?.celebrate(more ? 'step_more' : `go_${PLAN_KINDS[kind] ? kind : 'play'}`); // the child pressed it, so Elvo stops what it was saying
  }
  // What comes after a finished step. When its time is near Elvo asks if they shall begin, and then "yes" is enough.
  function onward() {
    const next = plan?.steps.find(step => !step.done), soon = new Date(Date.parse(`${localNow()}:00Z`) + 600000).toISOString().slice(11, 16);
    return !next ? '' : next.start <= soon ? `${words.next}: ${next.title}. ${words.shall}` : `${words.next}: ${next.title}, ${next.start}.`;
  }
  // Moves only the inside of the plan. scrollIntoView would move the whole page too.
  function toward(e, place = 'center') {
    const body = $('plan-body'), one = e.getBoundingClientRect(), all = body.getBoundingClientRect();
    body.scrollTo({ top: body.scrollTop + one.top - all.top - (all.height - one.height) * (place === 'center' ? 0.5 : 1), behavior: 'smooth' });
  }
  // Every step is finished: Elvo brings the gift. When the box is open, the plan is complete and leaves this page. The parent still sees it.
  // helped: the child asked Elvo to open it, so Elvo does not ask for a tap.
  function present(helped = false) {
    const gift = gifts.find(one => one.plan === plan?.id);
    if (!gift) return false;
    const sing = (...tone) => { if (!app?.calling()) root.play?.note(...tone); }; // in a call the microphone would hear it
    if (!root.openGift(lang, gift.kind, {
      sing,
      opened() { app?.celebrate('gift_open'); send('gift', { plan: gift.plan }).then(reply => { if (reply?.ok && plan?.id === gift.plan) { plan = null; over = true; draw(); } }); },
      closed() { if (over) open(false); news(); },
    })) return false;
    if (helped) root.helpGift(); else app?.celebrate('gift_ready');
    return true;
  }
  async function tick(step, done, button) {
    const { left, top, width, height } = button.getBoundingClientRect();
    try {
      const reply = await fetch('api/step', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan: plan.id, step, done }) });
      if (!reply.ok) return news();
      gifts = (await reply.json()).gifts || gifts;
    } catch { return; }
    if (!done) return show(step, done);
    if (!show(step, done, [left + width / 2, top + height / 2])) return app?.calling() ? app.announce('step_done', onward()) : app?.celebrate('step_done');
    setTimeout(() => { if (plan?.steps.every(s => s.done) && !present()) app?.announce('step_done'); }, 900); // first the last star
  }
  // Draws a step that was done, or opened again, with a small party at `place`. Gives true when it was the last one.
  function show(step, done, place) {
    plan.steps[step].done = done; if (running?.step === step) run(null); draw();
    (beside || app)?.move?.(done ? 'cheer' : 'shrug');
    if (!done) return false;
    const all = plan.steps.every(s => s.done);
    party(...place, all ? 90 : 26);
    if (all) toward($('plan-path').lastChild, 'end');
    return all;
  }
  // The child said in a call that a step is done, or that it is not done yet. The server marked it already, and Elvo tells it. Where there is room, the card shows the new star.
  function stepped({ plan: id, step, done }, all) {
    if (plan?.id !== id || !plan.steps[step]) return news();
    gifts = all || gifts;
    if ($('plan').hidden && innerWidth > 820) open(true);
    const stone = $('plan').hidden ? null : $('plan-path').children[step]?.getBoundingClientRect();
    show(step, done, stone ? [stone.left + 40, stone.top + 40] : [innerWidth / 2, innerHeight * 0.3]);
  }
  // The child said in a call "let's start" or "I need more time": the server did it already, and Elvo tells it.
  function ran(info) {
    if (plan?.id !== info?.plan) return news();
    run(info); draw(); app?.move?.('cheer');
    if ($('plan').hidden && innerWidth > 820) open(true);
  }
  const atHome = () => $('stage').dataset.view === 'home';
  // On the home page the plan is a big card in the middle, and in a call it is a small one beside Elvo.
  let beside = null; // the Elvo that moves, in the card on the home page
  function open(show = $('plan').hidden) {
    $('plan').hidden = !show; document.querySelector('.talk').inert = $('top-bar').inert = show && atHome();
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
        if (reply.ok) { let languages, reminder, gender, older; let runs; ({ plan, running: runs = null, thinking, languages, reminder, birthday = false, gifts = [], over = false, gender = '', change = null, older = false, name: child = '' } = await reply.json()); buttons.child(gender); grown(older); app?.languages(languages || []); run(runs); prepared(); draw(); if (birthday) congratulate(); invite(reminder); if (!thinking) await tell(); }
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
  // About a change of the plan: that the parents are asked, and that they said no, if the child knows that they were asked. A yes is told with the plan, see tell().
  let asked = '';
  async function tellChange() {
    const before = () => { try { return localStorage.getItem('change') || asked; } catch { return asked; } }, mark = `${change.id}:${change.waits ? 'asked' : 'kept'}`;
    if (before() === mark || !change.waits && before() !== `${change.id}:asked` || !app?.calling() || !app.free()) return false;
    asked = mark; try { localStorage.setItem('change', mark); } catch { /* only for this visit */ }
    if (innerWidth > 820) open(true);
    await app.announce(change.waits ? 'plan_change' : 'plan_kept');
    return true;
  }
  // Elvo says it once, when nobody is talking. If somebody is, the next news tries again.
  async function tell() {
    if (change && await tellChange()) return;
    const group = { proposed: 'plan_asking', approved: plan?.changed ? 'plan_changed' : 'plan_yes', declined: 'plan_no' }[plan?.status], mark = plan && `${plan.id}:${plan.status}`;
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
    stepped, ran, older: () => older,
    learned(lesson, lang, understood) { if (on) send('learned', { lesson, lang, understood }); }, // how a lesson went, for the parent page
    busy: () => Boolean(running) && !running.late, // the child works on a step, so Elvo does not ask if it is still there
    present: () => Boolean(plan?.steps.length && plan.status === 'approved' && plan.steps.every(step => step.done)) && present(), // the gift of a finished plan
    // The child said "open the gift" or "tap the box": Elvo does it. False when no gift waits, or when the child said something else.
    unwrap(text) {
      const shown = Boolean(document.querySelector('dialog.gift'));
      return root.wantsGift(text, shown) && (shown ? root.helpGift() : Boolean(plan?.steps.length && plan.status === 'approved' && plan.steps.every(step => step.done)) && present(true));
    },
    hurry() { if (on) { prepare(); clearTimeout(timer); timer = setTimeout(news, 1200); } },
    // Asks how the child feels. `done` gets { text, mood }, with mood '' when the child told something that Elvo has to answer, '' for a call without a feeling, or undefined for no call. False when another window is open.
    askFeeling(done, voice) {
      open(false); // the card gives Elvo back first
      return root.askFeeling({ moves: ASKS, title: words.feel, text: words.tap, leave: words.skip, close: words.close, moods: words.moods, then: Object.fromEntries(['sad', 'angry'].map(mood => [mood, { ...words.then, title: words.then.title(child), felt: words.then[mood][0], asks: words.then[mood][1] }])) }, (mood, said) => done(said?.more ? { text: said.text, mood: '' } : mood && { text: said?.text || words.moods[mood][1], mood }), voice);
    },
    askMic: (allow, done, permission) => root.askMic(words.mic, allow, done, permission), // False when another window is open
    showSound, // true: the child hears Elvo
    askSound: (play, stop, done, now) => root.askSound(words.sound, play, stop, done, now), // the same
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
      $('sign-out').onclick = () => askLeave({ ...words.bye, text: words.bye.text(child) }, async () => {
        const reply = await fetch('api/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        if (!reply.ok) throw new Error('still signed in');
        clearTimeout(timer); // no more news, so Elvo can wave in peace
      }, () => toSignIn('login.html#child'));
      if (on) { news(); setInterval(pulse, 1000); document.addEventListener('visibilitychange', () => { if (!document.hidden) news(); }); }
    },
  };

  // Small stars where a finger or the mouse touches the page.
  addEventListener('pointerdown', event => { if (event.isPrimary && !event.target.closest('input,textarea,dialog')) party(event.clientX, event.clientY, 5); }, { passive: true });
})(globalThis);
