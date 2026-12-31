// The parent page: the alert, the plan to answer, the mood, what Elvo did, and the child's week.
(async () => {
  const $ = id => document.getElementById(id);
  const TEXT = {
    en: { bye: { title: 'Do you want to sign out?', text: 'You need your password to open this page again. The plan and the moods stay saved.', stay: 'Stay here', leave: 'Sign out', done: 'See you soon!', failed: 'You are still signed in. Check your connection and try again.' },
      toast: { yes: name => `Plan approved! Elvo will tell ${name}.`, no: name => `Plan declined. ${name} can make a new one with Elvo.`, seen: name => `Thank you for being there for ${name}.`, reset: () => 'The demo starts again from the beginning.', speak: (name, language) => `Saved! Elvo now speaks ${language} with ${name}.`,
        profile: () => 'Saved! Elvo will use the new details.', plan: () => 'Saved! Now approve or decline the plan.', planLive: name => `Saved! ${name} sees the new plan.`, pinNew: name => `PIN created! ${name} can open Elvo now.`, pin: name => `PIN changed. ${name} needs the new one from now on.` },
      close: 'Close', notSent: 'No connection, so nothing was changed. Please try again.', out: 'Sign out', newKey: 'Create a PIN for your child', newKeyText: 'Your child needs it to open Elvo. This page stays closed for your child.', key: 'How your child opens Elvo', keyText: 'On this device, your child chooses Child and types only the PIN. For another device, open the child link there once.', copyLink: 'Copy child link', copied: 'Copied. Open it on the device of your child.', makePin: 'Create PIN', changePin: 'Change PIN', pinTitle: "Your child's PIN", pinText: 'Choose 4 digits that your child can remember, but not your own password or bank PIN.', pinLabel: '4 digits', savePin: 'Save PIN', hello: name => `${name}'s day`,
      seen: 'I am taking care of it', thinking: 'Elvo is making a plan', noPlan: 'No plan yet', noPlanText: 'When your child talks with Elvo about the day, a plan appears here for you to approve.',
      why: 'Why Elvo suggests this', yes: 'Approve', no: 'Decline', proposed: 'Waiting for your answer', approved: 'You approved it', declined: 'You declined it', tomorrow: 'for tomorrow', done: (a, b) => `${a} of ${b} steps finished`,
      editPlan: 'Edit plan', editWaits: 'Save your changes, then approve or decline the plan.', editSaved: 'You approved this plan. Your child sees your changes as soon as you save.', planName: 'Name of the plan', addStep: 'Add a step', kind: 'Type', start: 'Start', minutes: 'Minutes',
      kinds: { snack: 'Snack', rest: 'Rest', homework: 'Homework', revision: 'Revision', sport: 'Activity', play: 'Play', family: 'Family' },
      story: 'What Elvo did', storyNone: 'Nothing yet. Start a call and tell Elvo how you feel.', noticed: 'Noticed the mood', planned: 'Made a plan and asked you', saidYes: 'You approved the plan', saidNo: 'You declined the plan', alerted: 'Alerted you',
      mood: 'How your child feels', noMood: 'Not known yet', noMoodText: 'Elvo writes the mood here after a talk.', edit: 'Edit', sample: 'This is a sample child. Press "Edit details" to write about your own.', nothing: 'Nothing yet',
      forParents: 'For parents', menu: 'Menu', todayTab: 'Today', settings: 'Settings', needsYou: 'Needs you', stepsWeek: 'Finished steps', lately: 'Feelings lately', tileToday: 'Steps in the plan', tileWeek: 'Steps in 7 days', tileHomework: 'Homework to do', tileExam: 'Next exam', none: 'None',
      myChild: 'My child', editChild: 'Edit details', years: n => `${n} years old`, empty: 'Not filled in yet',
      progress: 'Progress', finishedSteps: 'Finished steps', leftSteps: 'Still to do', progressNone: 'A bar appears here for each day with a plan that you approved.', week7: (a, b) => `${a} of ${b} steps finished in the last 7 days`, onDay: (date, a, b) => b ? `${date}: ${a} of ${b} steps finished` : `${date}: no plan`,
      again: 'Start the demo again', againText: 'Deletes the moods, plans and alerts, and brings the sample family back.', againDo: 'Start again', sure: 'Start again?', sureText: 'The moods, plans, alerts and your changes to the family will be deleted.', cancel: 'Cancel', save: 'Save',
      profile: 'My child', profileText: 'Elvo uses this to talk and plan with your child.', child: 'About your child', addHomework: 'Add homework', addSport: 'Add an activity', addExam: 'Add an exam', avoidHint: 'For example: war, scary films', name: 'First name', age: 'Age', knows: 'Languages your child knows', knowsText: 'Tap every language that your child speaks. Elvo begins in the one with the star, and your child can change to the others.', isFirst: '⭐ Default', makeFirst: 'Make default', isDefault: name => `${name} (default)`, oneLanguage: 'Your child needs at least one language.', home: 'Home from school', bed: 'Bedtime', likes: 'Likes', avoid: 'Topics Elvo should avoid', homework: 'Homework', sports: 'Sports and activities', exams: 'Exams', what: 'What', due: 'Due', date: 'Date', from: 'From', to: 'To', remove: 'Remove',
      due_on: 'due', offline: 'No connection. Trying again.',
      alert: [name => `${name} may need you now`, 'Elvo noticed signs of serious distress and told your child to go to a trusted grown-up. Stay calm, sit together and listen. If anyone is in danger, call the emergency number.'],
      calm: [name => `${name} seems upset`, 'A calm moment without questions would help. Your child may also want to talk to another trusted grown-up, such as a teacher.'],
      moods: { happy: 'Happy', excited: 'Excited', calm: 'Calm', tired: 'Tired', worried: 'Worried', sad: 'Sad', angry: 'Angry', frustrated: 'Frustrated', discouraged: 'Discouraged' } },
    fr: { bye: { title: 'Voulez-vous vous déconnecter ?', text: 'Il faudra votre mot de passe pour rouvrir cette page. Le plan et les humeurs restent enregistrés.', stay: 'Rester ici', leave: 'Se déconnecter', done: 'À bientôt !', failed: 'Vous êtes encore connecté·e. Vérifiez la connexion et réessayez.' },
      toast: { yes: name => `Plan accepté ! Elvo le dira à ${name}.`, no: name => `Plan refusé. ${name} peut en faire un autre avec Elvo.`, seen: name => `Merci d'être là pour ${name}.`, reset: () => 'La démo recommence depuis le début.', speak: (name, language) => `Enregistré ! Elvo parle maintenant en ${language} avec ${name}.`,
        profile: () => 'Enregistré ! Elvo utilisera les nouveaux détails.', plan: () => 'Enregistré ! Acceptez ou refusez maintenant le plan.', planLive: name => `Enregistré ! ${name} voit le nouveau plan.`, pinNew: name => `Code créé ! ${name} peut maintenant ouvrir Elvo.`, pin: name => `Code changé. ${name} doit utiliser le nouveau.` },
      close: 'Fermer', notSent: "Pas de connexion : rien n'a changé. Veuillez réessayer.", out: 'Se déconnecter', newKey: 'Créez un code pour votre enfant', newKeyText: "Votre enfant en a besoin pour ouvrir Elvo. Cette page reste fermée pour lui ou elle.", key: 'Comment votre enfant ouvre Elvo', keyText: "Sur cet appareil, votre enfant choisit Enfant et tape seulement le code. Pour un autre appareil, ouvrez-y une fois le lien enfant.", copyLink: 'Copier le lien enfant', copied: "Copié. Ouvrez-le sur l'appareil de votre enfant.", makePin: 'Créer le code', changePin: 'Changer le code', pinTitle: 'Le code de votre enfant', pinText: "Choisissez 4 chiffres faciles à retenir pour votre enfant, mais pas votre code bancaire.", pinLabel: '4 chiffres', savePin: 'Enregistrer', hello: name => `La journée de ${name}`,
      seen: "Je m'en occupe", thinking: 'Elvo prépare un plan', noPlan: 'Pas encore de plan', noPlanText: 'Quand votre enfant raconte sa journée à Elvo, un plan apparaît ici pour votre accord.',
      why: 'Pourquoi Elvo propose cela', yes: 'Accepter', no: 'Refuser', proposed: 'En attente de votre réponse', approved: 'Vous avez accepté', declined: 'Vous avez refusé', tomorrow: 'pour demain', done: (a, b) => `${a} étape(s) sur ${b} terminée(s)`,
      editPlan: 'Modifier le plan', editWaits: 'Enregistrez vos changements, puis acceptez ou refusez le plan.', editSaved: 'Vous avez accepté ce plan. Votre enfant voit vos changements dès que vous enregistrez.', planName: 'Nom du plan', addStep: 'Ajouter une étape', kind: 'Type', start: 'Début', minutes: 'Minutes',
      kinds: { snack: 'Goûter', rest: 'Repos', homework: 'Devoirs', revision: 'Révision', sport: 'Activité', play: 'Jeu', family: 'Famille' },
      story: "Ce qu'Elvo a fait", storyNone: "Rien pour l'instant. Commencez un appel et dites à Elvo comment vous vous sentez.", noticed: "A remarqué l'humeur", planned: 'A préparé un plan et vous a demandé', saidYes: 'Vous avez accepté le plan', saidNo: 'Vous avez refusé le plan', alerted: 'Vous a alerté',
      mood: 'Comment va votre enfant', noMood: 'Pas encore connu', noMoodText: "Elvo note l'humeur ici après une discussion.", edit: 'Modifier', sample: "Voici un enfant d'exemple. Touchez « Modifier les détails » pour décrire le vôtre.", nothing: "Rien pour l'instant",
      forParents: 'Pour les parents', menu: 'Menu', todayTab: "Aujourd'hui", settings: 'Réglages', needsYou: 'À voir', stepsWeek: 'Étapes terminées', lately: 'Humeurs récentes', tileToday: 'Étapes du plan', tileWeek: 'Étapes en 7 jours', tileHomework: 'Devoirs à faire', tileExam: 'Prochain contrôle', none: 'Aucun',
      myChild: 'Mon enfant', editChild: 'Modifier les détails', years: n => `${n} ans`, empty: 'Pas encore rempli',
      progress: 'Progrès', finishedSteps: 'Étapes terminées', leftSteps: 'Encore à faire', progressNone: 'Une barre apparaît ici pour chaque jour avec un plan que vous avez accepté.', week7: (a, b) => `${a} étape(s) sur ${b} terminée(s) ces 7 derniers jours`, onDay: (date, a, b) => b ? `${date} : ${a} étape(s) sur ${b} terminée(s)` : `${date} : pas de plan`,
      again: 'Recommencer la démo', againText: "Efface les humeurs, les plans et les alertes, et remet la famille d'exemple.", againDo: 'Recommencer', sure: 'Recommencer ?', sureText: 'Les humeurs, les plans, les alertes et vos changements seront effacés.', cancel: 'Annuler', save: 'Enregistrer',
      profile: 'Mon enfant', profileText: 'Elvo utilise ces informations pour parler et faire des plans avec votre enfant.', child: 'Votre enfant', addHomework: 'Ajouter un devoir', addSport: 'Ajouter une activité', addExam: 'Ajouter un contrôle', avoidHint: 'Par exemple : la guerre, les films qui font peur', name: 'Prénom', age: 'Âge', knows: 'Les langues de votre enfant', knowsText: "Touchez chaque langue que votre enfant parle. Elvo commence dans celle qui a l'étoile, et votre enfant peut passer aux autres.", isFirst: '⭐ Par défaut', makeFirst: 'Choisir par défaut', isDefault: name => `${name} (par défaut)`, oneLanguage: 'Votre enfant a besoin d’au moins une langue.', home: "Retour de l'école", bed: 'Coucher', likes: 'Aime', avoid: 'Sujets à éviter', homework: 'Devoirs', sports: 'Sports et activités', exams: 'Contrôles', what: 'Quoi', due: 'Pour le', date: 'Date', from: 'De', to: 'À', remove: 'Enlever',
      due_on: 'pour', offline: 'Pas de connexion. Nouvel essai.',
      alert: [name => `${name} a peut-être besoin de vous`, "Elvo a remarqué des signes de détresse et a dit à votre enfant d'aller voir un adulte de confiance. Restez calme, asseyez-vous ensemble et écoutez. Si quelqu'un est en danger, appelez les urgences."],
      calm: [name => `${name} semble bouleversé·e`, "Un moment calme, sans questions, l'aiderait. Votre enfant peut aussi vouloir parler à un autre adulte de confiance, comme un enseignant."],
      moods: { happy: 'Joie', excited: 'Énergie', calm: 'Calme', tired: 'Fatigue', worried: 'Souci', sad: 'Tristesse', angry: 'Colère', frustrated: 'Frustration', discouraged: 'Découragement' } },
  };
  const TONGUES = { en: ['Hello!', 'English', '#ebebfc'], fr: ['Bonjour !', 'Français', '#fbe4ee'], ar: ['مرحبًا!', 'العربية', '#fff3d6'] }; // each language in its own words
  const lang = navigator.language.startsWith('fr') ? 'fr' : 'en'; // the language of the browser
  const VIEWS = { today: 'todayTab', child: 'myChild', progress: 'progress', settings: 'settings' }, LISTS = ['homework', 'sports', 'exams'];
  const t = TEXT[lang];
  let view = 'today', data = null, drawn = '', timer = null, known = null, asked = false;

  async function send(path, body = {}) {
    const reply = await fetch(`api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { throw new Error(t.notSent); });
    if (reply.ok) return;
    if (reply.status === 401) location.replace('login.html');
    throw new Error((await reply.json()).error);
  }
  const time = at => new Date(at * 1000).toLocaleString(lang, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  const tongue = code => new Intl.DisplayNames([lang], { type: 'language' }).of(code);
  const day = date => new Date(`${date}T12:00`).toLocaleDateString(lang, { weekday: 'short', day: 'numeric', month: 'short' });
  const make = (tag, text, name = '') => { const e = document.createElement(tag); e.className = name; e.textContent = text; return e; };

  function translate() {
    document.documentElement.lang = lang;
    for (const e of document.querySelectorAll('[data-t]')) e.textContent = t[e.dataset.t];
    for (const e of document.querySelectorAll('[data-label]')) e.setAttribute('aria-label', t[e.dataset.label]);
    for (const e of document.querySelectorAll('[data-hint]')) e.placeholder = t[e.dataset.hint];
    for (const list of LISTS) $(`edit-${list}`).setAttribute('aria-label', `${t.edit}: ${t[list]}`);
  }

  // Elvo tells what a button did: it hops, or shakes its head when something went wrong. A new message takes the place of the old one.
  function toast(picture, text, oops = false) {
    const box = make('div', '', `toast${oops ? ' oops' : ''}`), elvo = make('span', '', 'toast-elvo'), words = make('b', text), shut = make('button', '✕', 'shut'), badge = make('i', picture);
    let wait;
    const close = () => { clearTimeout(wait); box.classList.add('gone'); setTimeout(() => box.remove(), 300); }, start = () => { wait = setTimeout(close, oops ? 8000 : 4500); };
    elvo.innerHTML = elvoPicture(); badge.ariaHidden = 'true'; words.dir = 'auto'; shut.type = 'button'; shut.setAttribute('aria-label', t.close); shut.onclick = close;
    box.onpointerenter = () => clearTimeout(wait); box.onpointerleave = start; // it waits while somebody points at it
    box.append(elvo, badge, words, shut); $('toasts').replaceChildren(box); start();
  }
  const tell = (picture, name, ...more) => toast(picture, t.toast[name](data.profile.name, ...more));

  function ping() { // two soft notes. Browsers allow sound only after a click on the page
    try {
      const sound = new AudioContext();
      for (const [i, note] of [660, 880].entries()) {
        const tone = sound.createOscillator(), volume = sound.createGain(), at = sound.currentTime + i * 0.22;
        tone.frequency.value = note; volume.gain.setValueAtTime(0.15, at); volume.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
        tone.connect(volume).connect(sound.destination); tone.start(at); tone.stop(at + 0.5);
      }
      setTimeout(() => sound.close(), 1200);
    } catch { /* the alert is still on the screen */ }
  }

  // The menu shows one part of the page. The address remembers it, so a reload stays there.
  function show(name) {
    view = VIEWS[name] ? name : 'today';
    for (const part of Object.keys(VIEWS)) {
      $(`view-${part}`).hidden = part !== view;
      if (part === view) $(`go-${part}`).setAttribute('aria-current', 'page'); else $(`go-${part}`).removeAttribute('aria-current');
    }
    title();
  }
  function open(part) { history.replaceState(null, '', `#${part}`); show(part); scrollTo(0, 0); }
  function title() { if (data) $('hello').textContent = view === 'today' ? t.hello(data.profile.name) : t[VIEWS[view]]; }

  // One bar for each of the last 7 days. Pointing at a bar, or tapping it, tells its numbers in words.
  function drawProgress(days) {
    const sum = name => days.reduce((all, row) => all + row[name], 0), total = sum('total'), most = Math.max(...days.map(row => row.total), 1);
    const text = total ? t.week7(sum('done'), total) : t.progressNone, say = words => { $('progress-text').textContent = words; };
    say(text); $('progress-box').hidden = !total;
    $('bars').replaceChildren(...days.map(row => {
      const li = make('li', ''), bar = make('button', '', `bar${row.day === data.today ? ' now' : ''}`), track = make('span', '', 'track'), date = new Date(`${row.day}T12:00`);
      const words = t.onDay(date.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' }), row.done, row.total);
      bar.type = 'button'; bar.setAttribute('aria-label', words);
      track.style.setProperty('--high', row.total / most); track.style.setProperty('--done', row.total ? row.done / row.total : 0); track.append(make('span', '', 'fill'));
      bar.append(make('span', row.total ? `${row.done}/${row.total}` : ''), track, make('span', date.toLocaleDateString(lang, { weekday: 'short' }), 'day'));
      bar.onpointerenter = bar.onfocus = bar.onclick = () => say(words); bar.onpointerleave = bar.onblur = () => say(text);
      li.append(bar);
      return li;
    }));
  }

  function draw() {
    const now = JSON.stringify(data);
    if (now === drawn) return;
    drawn = now;
    const { profile, plan, moods, alerts } = data, alert = alerts.find(a => !a.seen);
    title();
    $('dot-today').hidden = !alert && (data.thinking || plan?.status !== 'proposed'); $('dot-settings').hidden = data.has_pin;
    $('today').textContent = new Date(`${data.today}T12:00`).toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' });
    document.title = `${alert ? '❗ ' : ''}Elvo: ${t.hello(profile.name)}`;

    $('alert').hidden = !alert;
    if (alert) { const [title, text] = alert.home ? t.calm : t.alert; $('alert-title').textContent = title(profile.name); $('alert-text').textContent = text; }

    $('thinking').hidden = !data.thinking; $('plan-none').hidden = Boolean(plan) || data.thinking; $('plan-one').hidden = !plan || data.thinking;
    $('plan').dataset.state = plan?.status || 'none';
    if (plan) {
      const done = plan.steps.filter(step => step.done).length;
      $('plan-status').textContent = plan.status === 'approved' && done ? t.done(done, plan.steps.length) : t[plan.status] || '';
      $('plan-title').textContent = plan.title + (plan.day > data.today ? ` (${t.tomorrow})` : ''); $('plan-reason').textContent = plan.reason;
      drawSteps($('plan-steps'), plan.steps); $('answer').hidden = plan.status !== 'proposed';
    }

    $('child-name').textContent = profile.name; $('child-age').textContent = t.years(profile.age);
    $('details').replaceChildren(...[['likes', profile.likes, '#fff3d6'], ['avoid', profile.avoid, '#fce9f3'], ['home', profile.home, '#ffeee2'], ['bed', profile.bed, '#ebebfc'], ['knows', [...profile.languages].sort((a, b) => (b === profile.language) - (a === profile.language)).map(code => code === profile.language && profile.languages.length > 1 ? t.isDefault(tongue(code)) : tongue(code)).join(', '), '#e6d8f8']].map(([name, value, colour]) => {
      const box = make('div', '', value ? '' : 'empty'), words = make('dd', value || t.empty);
      box.style.setProperty('--tint', colour); words.dir = 'auto'; box.append(make('dt', t[name]), words);
      return box;
    }));
    drawProgress(data.progress || []);
    const count = rows => rows.some(row => row.total) ? ['done', 'total'].map(name => rows.reduce((all, row) => all + row[name], 0)).join(' / ') : t.none;
    $('count-today').textContent = plan?.steps.length && plan.status !== 'declined' ? `${plan.steps.filter(step => step.done).length} / ${plan.steps.length}` : t.none; $('count-week').textContent = count(data.progress || []);
    $('count-homework').textContent = profile.homework.filter(h => h.due >= data.today).length || t.none;
    const exam = profile.exams.map(e => e.date).filter(date => date >= data.today).sort()[0]; $('count-exam').textContent = exam ? day(exam) : t.none;

    const [mood] = moods;
    $('mood-face').innerHTML = moodFace(mood?.mood || 'calm'); $('mood-face').style.opacity = mood ? 1 : 0.35;
    $('mood-name').textContent = mood ? t.moods[mood.mood] : t.noMood; $('mood-text').textContent = mood ? mood.summary : t.noMoodText; $('mood-time').textContent = mood ? time(mood.at) : '';

    $('lately-none').hidden = moods.length > 0;
    $('lately').replaceChildren(...moods.slice(0, 9).map(m => {
      const li = make('li', ''), face = make('span', ''); face.innerHTML = moodFace(m.mood);
      li.append(face, make('b', t.moods[m.mood]), make('small', time(m.at)));
      return li;
    }));

    const story = [
      ...moods.map(m => ({ at: m.at, face: m.mood, title: `${t.noticed}: ${t.moods[m.mood]}`, text: m.summary })),
      ...(plan ? [{ at: plan.at, picture: '🗺️', title: t.planned, text: plan.title }] : []),
      ...(plan?.decided ? [{ at: plan.decided, picture: plan.status === 'approved' ? '👍' : '✋', title: plan.status === 'approved' ? t.saidYes : t.saidNo, text: '' }] : []),
      ...alerts.map(a => ({ at: a.at, picture: '🔔', title: t.alerted, text: '' })),
    ].sort((a, b) => b.at - a.at);
    $('story-none').hidden = story.length > 0; $('story').hidden = !story.length;
    $('story').replaceChildren(...story.map(row => {
      const li = make('li', ''), picture = make('span', row.picture || '', 'pic'), words = make('div', ''), text = make('p', row.text);
      if (row.face) picture.innerHTML = moodFace(row.face);
      text.dir = 'auto'; words.append(make('b', row.title), text, make('small', time(row.at))); li.append(picture, words);
      return li;
    }));

    $('key').classList.toggle('new', !data.has_pin); $('key-link').hidden = !data.has_pin;
    $('key-title').textContent = data.has_pin ? t.key : t.newKey; $('key-text').textContent = data.has_pin ? t.keyText : t.newKeyText; $('key-set').textContent = data.has_pin ? t.changePin : t.makePin;
    $('key-set').classList.toggle('violet', !data.has_pin);

    $('sample').hidden = !data.sample;
    const week = [...Array(7).keys()].map(i => new Date(2024, 0, 1 + i).toLocaleDateString(lang, { weekday: 'short' })); // 1 January 2024 was a Monday
    const when = { homework: h => `${t.due_on} ${day(h.due)}`, sports: s => `${s.days.map(d => week[d]).join(', ')}, ${s.start}–${s.end}`, exams: e => day(e.date) };
    for (const list of LISTS) $(`list-${list}`).replaceChildren(...(profile[list].length ? profile[list].map(row => {
      const li = make('li', ''), name = make('b', row.title); name.dir = 'auto'; li.append(name, make('small', when[list](row)));
      return li;
    }) : [make('li', t.nothing, 'muted')]));
  }

  async function load() {
    clearTimeout(timer);
    try {
      const reply = await fetch(`api/parent?now=${localNow()}`);
      if (reply.status === 401) return location.replace('login.html');
      data = await reply.json(); $('problem').textContent = '';
      const alerts = data.alerts.filter(a => !a.seen).map(a => a.id).join();
      if (known !== null && alerts && alerts !== known) ping();
      known = alerts; $('page').hidden = false; draw();
      if (!data.has_pin && !asked) askPin(); // the first thing to do
      asked = true;
    } catch { $('problem').textContent = t.offline; }
    timer = setTimeout(load, document.hidden ? 10000 : 2500);
  }
  // Does one thing, then shows how it is now.
  async function act(path, body, button) {
    if (button) button.disabled = true;
    try { await send(path, body); drawn = ''; await load(); return true; }
    catch (error) { await load(); toast('🙈', error.message, true); }
    finally { if (button) button.disabled = false; }
  }

  // ---- the form for the week
  const field = (type, value, label, name) => { const e = document.createElement('input'); e.type = type; e.value = value; e.required = true; e.dataset.name = name; e.setAttribute('aria-label', label); if (type === 'text') { e.maxLength = 60; e.placeholder = label; e.dir = 'auto'; } return e; };
  function addRow(list, row = {}) {
    const box = make('div', '', 'line-row'), remove = make('button', '✕', 'remove');
    remove.type = 'button'; remove.setAttribute('aria-label', t.remove); remove.onclick = () => box.remove();
    box.append(field('text', row.title || '', t.what, 'title'));
    if (list === 'sports') {
      box.classList.add('sport'); box.append(remove);
      const days = make('div', '', 'days'), times = make('div', '', 'two');
      for (let i = 0; i < 7; i++) {
        const date = new Date(2024, 0, 1 + i), b = make('button', date.toLocaleDateString(lang, { weekday: 'short' }).slice(0, 3));
        b.type = 'button'; b.setAttribute('aria-pressed', String(Boolean(row.days?.includes(i)))); b.setAttribute('aria-label', date.toLocaleDateString(lang, { weekday: 'long' }));
        b.onclick = () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); days.append(b);
      }
      for (const [name, label, value] of [['start', t.from, row.start || '17:00'], ['end', t.to, row.end || '18:00']]) { const l = make('label', label); l.append(field('time', value, label, name)); times.append(l); }
      box.append(days, times);
    } else { const name = list === 'homework' ? 'due' : 'date'; box.append(field('date', row[name] || data.today, t[name], name), remove); }
    $(`p-${list}`).append(box);
  }
  const rows = list => [...$(`p-${list}`).children].map(box => ({
    ...Object.fromEntries([...box.querySelectorAll('input')].map(e => [e.dataset.name, e.value])),
    ...(list === 'sports' ? { days: [...box.querySelectorAll('.days button')].flatMap((b, i) => b.getAttribute('aria-pressed') === 'true' ? [i] : []) } : {}),
  }));
  // The languages of the child: any number of them, and one is the default. The cards stay, so the keyboard keeps its place.
  let ticked = [], first = '';
  function drawTongues({ language, languages }) {
    ticked = data.languages.filter(code => languages.includes(code)); if (!ticked.length) ticked = [data.languages[0]];
    first = ticked.includes(language) ? language : ticked[0];
    const paints = [], paint = () => paints.forEach(f => f());
    $('tongues').replaceChildren(...data.languages.map(code => {
      const box = make('div', '', 'tongue'), b = make('button', '', 'toy'), star = make('button', '', 'star'), [hello, name, colour] = TONGUES[code], hi = make('span', hello, 'hi');
      b.type = star.type = 'button'; b.lang = code; hi.style.setProperty('--tint', colour); b.append(hi, make('small', name)); box.append(b, star);
      b.onclick = () => {
        const without = ticked.filter(one => one !== code);
        $('profile-problem').textContent = without.length ? '' : t.oneLanguage;
        if (!without.length) return;
        ticked = without.length < ticked.length ? without : [...ticked, code];
        if (!ticked.includes(first)) first = data.languages.find(one => ticked.includes(one));
        paint();
      };
      star.onclick = () => { first = code; paint(); };
      paints.push(() => {
        const on = ticked.includes(code), top = code === first;
        b.setAttribute('aria-pressed', String(on)); star.hidden = !on; star.textContent = top ? t.isFirst : t.makeFirst;
        star.setAttribute('aria-pressed', String(top)); star.setAttribute('aria-label', `${tongue(code)}: ${star.textContent}`);
      });
      return box;
    }));
    paint();
  }
  function edit(part) {
    const { profile } = data;
    drawTongues(profile);
    for (const name of ['name', 'age', 'home', 'bed', 'likes', 'avoid']) $(`p-${name}`).value = profile[name];
    for (const list of ['homework', 'sports', 'exams']) { $(`p-${list}`).replaceChildren(); profile[list].forEach(row => addRow(list, row)); }
    $('profile-problem').textContent = ''; $('profile').showModal(); $('profile-scroll').scrollTop = 0;
    if (part) document.querySelector(`#profile .${part}`).scrollIntoView();
  }
  $('edit-child').onclick = () => edit(); for (const list of LISTS) $(`edit-${list}`).onclick = () => edit(list);
  for (const b of document.querySelectorAll('[data-add]')) b.onclick = () => { addRow(b.dataset.add); $(`p-${b.dataset.add}`).lastChild.querySelector('input').focus(); };
  $('profile-shut').onclick = $('profile-close').onclick = () => $('profile').close();
  $('profile-form').onsubmit = async event => {
    event.preventDefault();
    const before = data.language, profile = { language: first, languages: data.languages.filter(code => ticked.includes(code)), ...Object.fromEntries(['name', 'home', 'bed', 'likes', 'avoid'].map(name => [name, $(`p-${name}`).value])), age: Number($('p-age').value), homework: rows('homework'), sports: rows('sports'), exams: rows('exams') };
    try { await send('parent/profile', { profile }); $('profile').close(); await load(); if (first !== before) tell('💬', 'speak', tongue(first)); else tell('💾', 'profile'); } catch (error) { $('profile-problem').textContent = error.message; }
  };

  // ---- the form for the plan. A plan that waits is changed first, and approved or declined after that
  const clock = minute => [minute / 60, minute % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':'), stepBoxes = () => [...$('p-steps').children];
  const readStep = box => Object.fromEntries([...box.querySelectorAll('select'), ...box.querySelectorAll('input')].map(e => [e.dataset.name, e.value]));
  function addStep(step, was) {
    const box = make('div', '', 'line-row sport'), remove = make('button', '✕', 'remove'), parts = make('div', '', 'two trio'), kind = make('select', '');
    remove.type = 'button'; remove.setAttribute('aria-label', `${t.remove}: ${step.title}`); remove.onclick = () => box.remove();
    kind.append(...Object.keys(t.kinds).map(name => { const option = make('option', `${PLAN_KINDS[name][0]} ${t.kinds[name]}`); option.value = name; return option; }));
    kind.value = step.kind; kind.dataset.name = 'kind';
    const long = field('number', step.minutes, t.minutes, 'minutes'); long.min = 5; long.max = 480;
    for (const [label, input] of [[t.kind, kind], [t.start, field('time', step.start, t.start, 'start')], [t.minutes, long]]) { const l = make('label', label); l.append(input); parts.append(l); }
    if (was !== undefined) box.dataset.was = was;
    box.append(field('text', step.title, t.what, 'title'), remove, parts); $('p-steps').append(box);
  }
  let editing = null; // the number of the plan in the form: a newer one may come while the parent writes
  $('edit-plan').onclick = () => {
    const { plan } = data;
    editing = plan.id; $('p-plan').value = plan.title; $('p-steps').replaceChildren(); plan.steps.forEach(addStep);
    $('plan-help').textContent = plan.status === 'approved' ? t.editSaved : t.editWaits; $('plan-problem').textContent = ''; $('plan-dialog').showModal(); $('plan-scroll').scrollTop = 0;
  };
  $('add-step').onclick = () => { // right after the last one
    const last = stepBoxes().at(-1), before = last && readStep(last), [hour, minute] = (before?.start || data.profile.home).split(':').map(Number);
    addStep({ title: '', kind: 'play', minutes: 15, start: clock(Math.min(hour * 60 + minute + (before ? Number(before.minutes) || 0 : 0), 1425) || 0) });
    stepBoxes().at(-1).querySelector('input').focus();
  };
  $('plan-shut').onclick = $('plan-cancel').onclick = () => $('plan-dialog').close();
  $('plan-form').onsubmit = async event => {
    event.preventDefault(); $('plan-save').disabled = true;
    const steps = stepBoxes().map(box => { const { minutes, ...step } = readStep(box); return { ...step, minutes: Number(minutes), ...(box.dataset.was === undefined ? {} : { was: Number(box.dataset.was) }) }; });
    try { await send('parent/plan', { plan: editing, title: $('p-plan').value, steps }); const live = data.plan?.status === 'approved'; $('plan-dialog').close(); await load(); tell('🗺️', live ? 'planLive' : 'plan'); }
    catch (error) { $('plan-problem').textContent = error.message; } finally { $('plan-save').disabled = false; }
  };

  // ---- the child's PIN
  function askPin() { $('pin').value = ''; $('pin-problem').textContent = ''; $('pin-dialog').showModal(); }
  $('key-set').onclick = askPin; $('pin-close').onclick = () => $('pin-dialog').close();
  $('key-link').onclick = async () => { // it holds the name of the family, never the PIN
    const link = new URL(`login.html#child=${data.account}`, location.href).href;
    try { await navigator.clipboard.writeText(link); $('key-copied').textContent = ''; toast('🔗', t.copied); } catch { $('key-copied').textContent = link; }
  };
  $('pin').oninput = () => { $('pin').value = $('pin').value.replace(/\D/g, ''); };
  $('pin-form').onsubmit = async event => {
    event.preventDefault();
    try { await send('parent/pin', { pin: $('pin').value }); const first = !data.has_pin; $('pin-dialog').close(); party(); drawn = ''; await load(); tell('🔑', first ? 'pinNew' : 'pin'); } catch (error) { $('pin-problem').textContent = error.message; }
  };

  // ---- buttons
  for (const part of Object.keys(VIEWS)) $(`go-${part}`).onclick = () => open(part);
  for (const [tile, part] of [['today', 'progress'], ['week', 'progress'], ['homework', 'child'], ['exam', 'child']]) $(`tile-${tile}`).onclick = () => open(part);
  $('yes').onclick = async () => { const { left, top, width } = $('yes').getBoundingClientRect(); if (await act('parent/decide', { plan: data.plan.id, approve: true }, $('yes'))) { party(left + width / 2, top); tell('🎉', 'yes'); } };
  $('no').onclick = async () => { if (await act('parent/decide', { plan: data.plan.id, approve: false }, $('no'))) tell('👌', 'no'); };
  $('alert-seen').onclick = async () => { if (await act('parent/seen', { alert: data.alerts.find(a => !a.seen).id }, $('alert-seen'))) tell('💜', 'seen'); };
  $('reset').onclick = () => $('sure').showModal(); $('sure-no').onclick = () => $('sure').close();
  $('sure-yes').onclick = async () => { $('sure').close(); if (await act('parent/reset', {}, $('reset'))) tell('🔄', 'reset'); };
  $('out').onclick = () => askLeave(t.bye, async () => { await send('logout'); clearTimeout(timer); }, () => location.replace('login.html#parent'));
  for (const e of document.querySelectorAll('[data-elvo]')) e.innerHTML = elvoPicture();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && data) load(); });

  translate(); show(location.hash.slice(1));
  const me = await fetch('api/me').then(r => r.json()).catch(() => ({}));
  if (!me.accounts) return location.replace('./');
  if (me.role !== 'parent') return location.replace(me.role === 'child' ? './' : 'login.html'); // a child goes back to Elvo
  load();
})();
