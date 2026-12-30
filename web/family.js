// The child's part of the agent: the feelings to tap, and the plan that Elvo made and the parent answers.
// app.js talks. This file asks the server for news and draws. Without families on the server it stays out of the way.
(root => {
  const $ = id => document.getElementById(id);
  const TEXT = {
    en: { title: 'Meet Elvo', lead: 'Talk about your day, ask anything, or make a plan together.', start: 'Tap to call', feel: 'How do you feel today?', plan: 'My plan', out: 'Sign out',
      waiting: 'Waiting for your grown-up to say yes', approved: 'Your grown-up said yes! Tap ✓ when a step is done.', declined: 'Not this one. Tell Elvo what you want to do.', thinking: 'Elvo is thinking of a plan', none: 'No plan yet. Tell Elvo about your day!', all: 'You did it all! Elvo is proud of you.', tomorrow: 'For tomorrow', minutes: 'min', finished: 'Finished', first: 'First', close: 'Close', about: 'About Elvo and your privacy',
      moods: { happy: ['Happy', 'I feel happy'], excited: ['Excited', 'I feel excited'], calm: ['Calm', 'I feel calm'], tired: ['Tired', 'I feel tired'], worried: ['Worried', 'I feel worried'], sad: ['Sad', 'I feel sad'], angry: ['Angry', 'I feel angry'] } },
    fr: { title: 'Voici Elvo', lead: 'Raconte ta journée, pose tes questions, ou faites un plan ensemble.', start: 'Appeler Elvo', feel: 'Comment te sens-tu ?', plan: 'Mon plan', out: 'Se déconnecter',
      waiting: 'On attend le oui de ton adulte', approved: 'Ton adulte a dit oui ! Touche ✓ après chaque étape.', declined: 'Pas celui-ci. Dis à Elvo ce que tu veux faire.', thinking: 'Elvo prépare un plan', none: 'Pas encore de plan. Raconte ta journée à Elvo !', all: 'Tu as tout fini ! Elvo est fière de toi.', tomorrow: 'Pour demain', minutes: 'min', finished: 'Terminé', first: "D'abord", close: 'Fermer', about: 'Elvo et ta vie privée',
      moods: { happy: ['Joie', 'Je me sens bien'], excited: ['Énergie', "J'ai plein d'énergie"], calm: ['Calme', 'Je suis calme'], tired: ['Fatigue', "J'ai sommeil"], worried: ['Souci', "Je m'inquiète"], sad: ['Tristesse', 'Je suis triste'], angry: ['Colère', 'Je suis en colère'] } },
    ar: { title: 'تعرّف على إلفو', lead: 'احكِ عن يومك، أو اسأل أي سؤال، أو لنضع خطة معًا.', start: 'اتصل بإلفو', feel: 'كيف تشعر اليوم؟', plan: 'خطتي', out: 'تسجيل الخروج',
      waiting: 'ننتظر موافقة الشخص الكبير', approved: 'وافق الشخص الكبير! اضغط ✓ بعد كل خطوة.', declined: 'ليس هذه الخطة. قل لإلفو ماذا تريد أن تفعل.', thinking: 'إلفو تفكر في خطة', none: 'لا توجد خطة بعد. احكِ لإلفو عن يومك!', all: 'أنهيت كل شيء! إلفو فخورة بك.', tomorrow: 'للغد', minutes: 'دقيقة', finished: 'انتهى', first: 'أولًا', close: 'إغلاق', about: 'عن إلفو وخصوصيتك',
      moods: { happy: ['سعادة', 'أشعر بالسعادة'], excited: ['حماس', 'أشعر بالحماس'], calm: ['هدوء', 'أشعر بالهدوء'], tired: ['تعب', 'أشعر بالتعب'], worried: ['قلق', 'أشعر بالقلق'], sad: ['حزن', 'أشعر بالحزن'], angry: ['غضب', 'أشعر بالغضب'] } },
  };
  let app = null, on = false, plan = null, thinking = false, words = TEXT.en, drawn = '', timer = null, asking = false;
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
      b.append(name); b.onclick = () => app?.feel(words.moods[mood][1]);
      return b;
    }));
  }
  function language(code) {
    words = TEXT[code] || TEXT.en;
    for (const [id, key] of Object.entries({ title: 'title', lead: 'lead', 'start-text': 'start', 'feel-title': 'feel', 'plan-home-text': 'plan', 'plan-call': 'plan', 'plan-name': 'plan', 'sign-out': 'out', about: 'about' })) $(id).textContent = words[key];
    $('plan-close').setAttribute('aria-label', words.close);
    moodButtons($('feelings')); moodButtons($('feelings-call')); drawn = ''; draw();
  }

  const tomorrow = () => plan && plan.day > localNow().slice(0, 10);
  function draw() {
    const now = JSON.stringify([plan, thinking]);
    if (now === drawn) return;
    drawn = now;
    const open = plan?.status === 'approved', shown = plan && (open || plan.status === 'proposed'), finished = open && plan.steps.every(step => step.done);
    $('plan-title').textContent = shown ? plan.title : ''; $('plan-day').textContent = shown && tomorrow() ? words.tomorrow : ''; 
    $('plan-state').textContent = thinking ? words.thinking : finished ? words.all : { proposed: words.waiting, approved: words.approved, declined: words.declined }[plan?.status] || words.none;
    $('plan').dataset.state = thinking ? 'thinking' : plan?.status || 'none';
    $('plan-steps').hidden = !shown;
    if (shown) drawSteps($('plan-steps'), plan.steps, { minutes: words.minutes, finished: words.finished, onTick: open && tick });
    for (const id of ['plan-home', 'plan-call']) $(id).dataset.state = $('plan').dataset.state;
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
    app?.announce('step_done');
  }
  function open(show = $('plan').hidden) { $('plan').hidden = !show; }

  // Asks for news: often while something is about to happen, otherwise now and then.
  async function news() {
    clearTimeout(timer);
    if (!asking && !document.hidden) {
      asking = true;
      try {
        const reply = await fetch(`api/news?now=${localNow()}`);
        if (reply.status === 401) return toSignIn('login.html#child');
        if (reply.ok) { ({ plan, thinking } = await reply.json()); draw(); await tell(); }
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
    greeted() { $('feel-call').hidden = false; }, // the faces stay until the child says something
    heard() { $('feel-call').hidden = true; },
    start(page) {
      app = page;
      for (const id of ['plan-home', 'plan-call']) $(id).onclick = () => open();
      $('plan-close').onclick = () => open(false);
      $('sign-out').onclick = async () => { await fetch('api/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => {}); toSignIn('login.html#child'); };
      if (on) { news(); document.addEventListener('visibilitychange', () => { if (!document.hidden) news(); }); }
    },
  };

  // Small stars where a finger or the mouse touches the page.
  addEventListener('pointerdown', event => { if (event.isPrimary && !event.target.closest('input,textarea,dialog')) party(event.clientX, event.clientY, 5); }, { passive: true });
})(globalThis);
