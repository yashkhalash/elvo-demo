// The child's part of the agent: the feelings to tap, and the plan that Elvo made and the parent answers.
// app.js talks. This file asks the server for news and draws. Without families on the server it stays out of the way.
(root => {
  const $ = id => document.getElementById(id);
  const TEXT = {
    en: { title: 'Meet Elvo', lead: 'Talk about your day, ask anything, or make a plan together.', start: 'Tap to call', feel: 'How do you feel today?', plan: 'My plan', out: 'Sign out',
      bye: { title: 'Do you want to sign out?', text: 'You need your PIN to come back. Elvo will be here!', stay: 'Stay with Elvo', leave: 'Sign out', done: 'See you soon!', failed: 'That did not work. Try again.' },
      waiting: 'Waiting for your grown-up to say yes', approved: 'Your grown-up said yes! Follow the path.', declined: 'Not this one. Tell Elvo what you want to do.', thinking: 'Elvo is thinking of a plan', none: 'No plan yet. Tell Elvo about your day!', all: 'You did it all! Elvo is proud of you.', tomorrow: 'Tomorrow', later: 'Your grown-up said yes! We start tomorrow.', now: 'Now', next: 'Next', did: 'I did it!', finish: 'Finish', talk: 'Talk to Elvo', stars: 'steps finished', short: { none: 'Tell Elvo about your day', thinking: 'Elvo is thinking', proposed: 'Waiting for a yes', declined: 'Make a new one with Elvo', all: 'All done, superstar!' }, minutes: 'min', finished: 'Finished', first: 'First', close: 'Close', about: 'About Elvo and your privacy',
      moods: { happy: ['Happy', 'I feel happy'], excited: ['Excited', 'I feel excited'], calm: ['Calm', 'I feel calm'], tired: ['Tired', 'I feel tired'], worried: ['Worried', 'I feel worried'], sad: ['Sad', 'I feel sad'], angry: ['Angry', 'I feel angry'] } },
    fr: { title: 'Voici Elvo', lead: 'Raconte ta journée, pose tes questions, ou faites un plan ensemble.', start: 'Appeler Elvo', feel: 'Comment te sens-tu ?', plan: 'Mon plan', out: 'Se déconnecter',
      bye: { title: 'Tu veux te déconnecter ?', text: 'Pour revenir, tape ton code secret. Elvo sera là !', stay: 'Rester avec Elvo', leave: 'Se déconnecter', done: 'À bientôt !', failed: "Ça n'a pas marché. Essaie encore." },
      waiting: 'On attend le oui de ton adulte', approved: 'Ton adulte a dit oui ! Suis le chemin.', declined: 'Pas celui-ci. Dis à Elvo ce que tu veux faire.', thinking: 'Elvo prépare un plan', none: 'Pas encore de plan. Raconte ta journée à Elvo !', all: 'Tu as tout fini ! Elvo est fière de toi.', tomorrow: 'Demain', later: 'Ton adulte a dit oui ! On commence demain.', now: 'Maintenant', next: 'Ensuite', did: "C'est fait !", finish: 'Arrivée', talk: 'Parler à Elvo', stars: 'étapes terminées', short: { none: 'Raconte ta journée à Elvo', thinking: 'Elvo réfléchit', proposed: 'On attend le oui', declined: 'Fais-en un autre avec Elvo', all: 'Tout est fini, superstar !' }, minutes: 'min', finished: 'Terminé', first: "D'abord", close: 'Fermer', about: 'Elvo et ta vie privée',
      moods: { happy: ['Joie', 'Je me sens bien'], excited: ['Énergie', "J'ai plein d'énergie"], calm: ['Calme', 'Je suis calme'], tired: ['Fatigue', "J'ai sommeil"], worried: ['Souci', "Je m'inquiète"], sad: ['Tristesse', 'Je suis triste'], angry: ['Colère', 'Je suis en colère'] } },
    ar: { title: 'تعرّف على إلفو', lead: 'احكِ عن يومك، أو اسأل أي سؤال، أو لنضع خطة معًا.', start: 'اتصل بإلفو', feel: 'كيف تشعر اليوم؟', plan: 'خطتي', out: 'تسجيل الخروج',
      bye: { title: 'هل تريد تسجيل الخروج؟', text: 'ستحتاج إلى رقمك السري للعودة. إلفو ستكون هنا!', stay: 'البقاء مع إلفو', leave: 'تسجيل الخروج', done: 'إلى اللقاء!', failed: 'لم ينجح ذلك. حاول مرة أخرى.' },
      waiting: 'ننتظر موافقة الشخص الكبير', approved: 'وافق الشخص الكبير! اتبع الطريق.', declined: 'ليس هذه الخطة. قل لإلفو ماذا تريد أن تفعل.', thinking: 'إلفو تفكر في خطة', none: 'لا توجد خطة بعد. احكِ لإلفو عن يومك!', all: 'أنهيت كل شيء! إلفو فخورة بك.', tomorrow: 'غدًا', later: 'وافق الشخص الكبير! نبدأ غدًا.', now: 'الآن', next: 'التالي', did: 'أنهيتها!', finish: 'النهاية', talk: 'تحدث مع إلفو', stars: 'خطوات منتهية', short: { none: 'احكِ لإلفو عن يومك', thinking: 'إلفو تفكر', proposed: 'ننتظر الموافقة', declined: 'اصنع خطة جديدة مع إلفو', all: 'انتهى كل شيء يا نجم!' }, minutes: 'دقيقة', finished: 'انتهى', first: 'أولًا', close: 'إغلاق', about: 'عن إلفو وخصوصيتك',
      moods: { happy: ['سعادة', 'أشعر بالسعادة'], excited: ['حماس', 'أشعر بالحماس'], calm: ['هدوء', 'أشعر بالهدوء'], tired: ['تعب', 'أشعر بالتعب'], worried: ['قلق', 'أشعر بالقلق'], sad: ['حزن', 'أشعر بالحزن'], angry: ['غضب', 'أشعر بالغضب'] } },
  };
  let app = null, on = false, plan = null, thinking = false, words = TEXT.en, drawn = '', shownPlan = '', timer = null, asking = false;
  const memory = { get: () => { try { return localStorage.getItem('told'); } catch { return memory.now; } }, set: value => { memory.now = value; try { localStorage.setItem('told', value); } catch { /* only for this visit */ } } };
  const toSignIn = (page = 'login.html') => { location.replace(page); return new Promise(() => {}); }; // nothing goes on while the page changes

  const ready = fetch('api/me').then(r => r.json()).catch(() => ({})).then(me => {
    if (me.accounts && me.role !== 'child') return toSignIn(me.role === 'parent' ? 'parent.html' : 'login.html');
    on = Boolean(me.accounts);
    for (const id of ['plan-home', 'plan-call', 'sign-out']) $(id).hidden = !on;
    return me;
  });

  function moodButtons(box) {
    box.replaceChildren(...MOOD_NAMES.map((mood, i) => {
      const b = document.createElement('button'), name = document.createElement('span');
      b.type = 'button'; b.className = 'feeling'; b.style.setProperty('--i', i); b.innerHTML = moodFace(mood); name.textContent = words.moods[mood][0];
      b.append(name); b.onclick = () => { root.play?.burst(b, box !== $('feelings')); app?.feel(words.moods[mood][1], mood); };
      return b;
    }));
  }
  function language(code) {
    words = TEXT[code] || TEXT.en;
    for (const [id, key] of Object.entries({ title: 'title', lead: 'lead', 'start-text': 'start', 'feel-title': 'feel', 'plan-home-text': 'plan', 'plan-name': 'plan', 'plan-talk-text': 'talk', 'sign-out-text': 'out', about: 'about' })) $(id).textContent = words[key];
    root.play?.title($('title'));
    $('plan-close').setAttribute('aria-label', words.close);
    moodButtons($('feelings')); moodButtons($('feelings-call')); drawn = ''; draw();
  }

  const tomorrow = () => plan && plan.day > localNow().slice(0, 10);
  function draw() {
    const clock = localNow().slice(11), steps = plan?.steps || [], done = steps.filter(step => step.done).length;
    const allowed = plan?.status === 'approved', shown = !thinking && (allowed || plan?.status === 'proposed'), finished = allowed && done === steps.length;
    const at = allowed && !finished ? steps.findIndex(step => !step.done) : -1, today = !tomorrow();
    const when = at < 0 ? '' : !today ? words.tomorrow : steps[at].start > clock ? words.next : words.now; // by the clock of this device
    const state = thinking ? 'thinking' : finished ? 'finished' : plan?.status || 'none';
    const now = JSON.stringify([plan, state, when]);
    if (now === drawn) return;
    drawn = now;
    for (const id of ['plan', 'plan-home', 'plan-call']) $(id).dataset.state = state;

    // The button on the home page tells what comes next.
    const here = steps[at];
    $('plan-badge').innerHTML = here ? buttons.step(here.kind) : buttons.picture({ thinking: 'thinking', proposed: 'waiting', finished: 'trophy' }[state] || 'plan');
    $('plan-badge').style.setProperty('--clay', here ? (PLAN_KINDS[here.kind] || PLAN_KINDS.play)[2] : { thinking: '#c3cdf2', finished: '#ffdc87' }[state] || '#d4bee9');
    $('plan-home-next').textContent = here ? `${when}: ${here.title}, ${here.start}` : words.short[finished ? 'all' : state] || words.short.none;
    $('plan-count').innerHTML = allowed ? `${buttons.star(true)}${done}/${steps.length}` : '';
    $('plan-track').parentElement.hidden = !allowed; $('plan-track').style.width = `${allowed ? done / steps.length * 100 : 0}%`;
    $('plan-call-text').textContent = allowed ? `${words.plan} ${done}/${steps.length}` : words.plan;

    $('plan-title').textContent = shown ? plan.title : '';
    $('plan-state').textContent = finished ? words.all : state === 'approved' && !today ? words.later : words[{ proposed: 'waiting' }[state] || state] || words.none;
    $('plan-stars').hidden = !allowed; $('plan-stars').setAttribute('aria-label', `${done}/${steps.length} ${words.stars}`);
    $('plan-stars').replaceChildren(...steps.map(step => { const star = document.createElement('span'); star.className = step.done ? 'won' : ''; star.innerHTML = buttons.star(step.done); return star; }));
    $('plan-talk').hidden = !['none', 'declined'].includes(state);
    $('plan-path').hidden = !shown;
    if (shown) path(steps, { at, when, finished, canTick: allowed && today });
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
      const li = stop(i, { picture: buttons.step(step.kind), colour, title: step.title, time: `${step.start} · ${step.minutes} ${words.minutes}`, className: step.done ? 'won' : i === at ? 'here' : '' });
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
  async function tick(step, done, button) {
    const { left, top, width, height } = button.getBoundingClientRect();
    try {
      const reply = await fetch('api/step', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan: plan.id, step, done }) });
      if (!reply.ok) return news();
    } catch { return; }
    plan.steps[step].done = done; draw();
    if (!done) return;
    const all = plan.steps.every(s => s.done);
    party(left + width / 2, top + height / 2, all ? 90 : 26);
    if (all) $('plan-path').lastChild.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    app?.announce('step_done');
  }
  const atHome = () => $('stage').dataset.view === 'home';
  // On the home page the plan is a big card in the middle, and in a call it is a small one beside Elvo.
  function open(show = $('plan').hidden) {
    $('plan').hidden = !show; document.querySelector('.talk').inert = show && atHome();
    if (!show) return;
    shownPlan = drawn = ''; draw(); // the stones hop in again
    $('plan-path').querySelector('.here')?.scrollIntoView({ block: 'center' });
    if (atHome()) $('plan-close').focus({ preventScroll: true });
  }

  // Asks for news: often while something is about to happen, otherwise now and then.
  async function news() {
    clearTimeout(timer);
    if (!asking && !document.hidden) {
      asking = true;
      try {
        const reply = await fetch(`api/news?now=${localNow()}`);
        if (reply.status === 401) return toSignIn('login.html#child');
        if (reply.ok) { let languages; ({ plan, thinking, languages } = await reply.json()); app?.languages(languages || []); draw(); await tell(); }
      } catch { /* no internet for a moment: the next try will work */ } finally { asking = false; }
    }
    clearTimeout(timer); timer = setTimeout(news, thinking || app?.calling() ? 2000 : 5000);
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
    hurry() { if (on) { thinking = true; draw(); clearTimeout(timer); timer = setTimeout(news, 1200); } },
    // What Elvo says first in a call, or after a tapped face, from what the server knows about this child. Nothing without a family, or when the server does not answer.
    async hello(lang, mood = '', calling = false) {
      if (!on) return null;
      const told = Boolean(plan) && memory.get() === `${plan.id}:${plan.status}`; // news that the child did not hear yet comes with a party, see tell()
      try {
        const reply = await fetch('api/hello', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mood, lang, told, calling, now: localNow() }) });
        return reply.ok ? await reply.json() : null;
      } catch { return null; }
    },
    greeted() { $('feel-call').hidden = false; }, // the faces stay until the child says something. Only when no feeling is known today
    ended() { open(false); },
    heard() { $('feel-call').hidden = true; },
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
