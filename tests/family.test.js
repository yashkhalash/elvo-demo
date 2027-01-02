// Run with: node tests/family.test.js. Draws the child's plan on a pretend page, without a browser.
const assert = require('node:assert'), path = require('node:path');
const web = path.join(__dirname, '../web');
class Element {
  constructor(tag = 'div') { Object.assign(this, { tag, children: [], dataset: {}, attributes: {}, text: '', hidden: false, className: '', isConnected: true }); this.vars = {}; this.style = { setProperty: (k, v) => { this.vars[k] = v; } }; this.classList = { toggle() {}, add() {}, remove() {} }; }
  set textContent(value) { this.text = String(value); this.children = []; }
  get textContent() { return this.text + this.children.map(child => child.textContent).join(' '); }
  set innerHTML(value) { this.html = value; }
  append(...items) { for (const item of items) { if (typeof item === 'string') continue; item.parentElement = this; this.children.push(item); } }
  replaceChildren(...items) { this.children = []; this.append(...items); }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener() {} focus() {} scrollTo(to) { this.scrolled = to; } scrollIntoView() { throw new Error('this moves the whole page'); } remove() { const all = this.parentElement?.children; if (all?.includes(this)) all.splice(all.indexOf(this), 1); }
  showModal() { this.open = true; } close() { this.open = false; this.onclose?.(); }
  get offsetWidth() { return 10; }
  get lastChild() { return this.children.at(-1); }
  all() { return this.children.flatMap(child => [child, ...child.all()]); }
  querySelector(selector) { return this.all().find(e => e.className.split(' ').includes(selector.slice(1))) || null; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 10, height: 10 }; }
}
const saved = {}, ids = {}, talk = new Element(), $ = id => ids[id] ??= new Element();
$('plan').hidden = true; $('stage').dataset.view = 'home'; $('bar').append($('plan-track'));
Object.assign(globalThis, { innerWidth: 1200, innerHeight: 800, addEventListener() {}, matchMedia: () => ({ matches: true }), location: { replace(page) { throw new Error(`left for ${page}`); } }, localStorage: { getItem: name => saved[name] ?? null, setItem(name, value) { saved[name] = value; } },
  document: { hidden: false, body: new Element(), getElementById: $, createElement: tag => new Element(tag), querySelectorAll: name => name === '.kid' ? [kid] : [], querySelector: name => name === 'dialog.gift' ? document.body.children.find(e => e.className.startsWith('gift ')) || null : talk, addEventListener() {} } });
let news = { plan: null, thinking: false }; const sent = [], said = [], cheered = [], timers = [];
let gifts; const kid = new Element();
globalThis.setTimeout = f => timers.push(f); globalThis.clearTimeout = () => {}; const plays = []; globalThis.setInterval = f => plays.push(f); globalThis.clearInterval = () => {};
globalThis.fetch = async (url, options) => { if (options) sent.push([url, JSON.parse(options.body)]); return { ok: true, status: 200, json: async () => structuredClone(url === 'api/step' ? { ok: true, gifts } : url === 'api/me' ? { accounts: true, role: 'child' } : news) }; };
require(path.join(web, 'faces.js')); require(path.join(web, 'buttons.js')); require(path.join(web, 'play.js')); require(path.join(web, 'gift.js')); require(path.join(web, 'family.js'));
const bare = html => html.replace(/\w+\d+(?=["')])/g, ''), shows = (id, name) => assert.equal(bare($(id).html), bare(buttons.picture(name))); // every drawing has ids of its own
const settle = () => new Promise(done => setImmediate(done));
const next = async value => { news = value; await timers.findLast(f => f.name === 'news')(); await settle(); };
const steps = done => [['16:00', 'snack', 'Snack'], ['16:20', 'homework', 'Maths'], ['17:30', 'sport', 'Football']].map(([start, kind, title], i) => ({ start, minutes: 15, kind, title, done: i < done }));
let ms = 1e6; Date.now = () => ms += 5000; // each look at the clock is later, so nothing waits
let day = '2027-01-04', clock = '16:05'; globalThis.localNow = () => `${day}T${clock}`;

(async () => {
  await family.ready; family.language('en');
  let calling = false, called = 0, chosen, back = 0; const canvas = new Element('canvas'), moved = []; globalThis.lendElvo = into => { into.append(canvas); return { move: (...how) => moved.push(how.filter(Boolean).join(' ')), back: () => { back++; canvas.remove(); } }; };
  const page = { announce: async (...words) => { said.push(words); }, celebrate: async group => { cheered.push(group); }, free: () => true, calling: () => calling, call: () => called++, languages: codes => { chosen = codes; } }; family.start(page);
  await settle();
  const plan = (status, done = 0) => ({ thinking: false, plan: { id: 1, day: '2027-01-04', status, title: 'A calm day', steps: steps(done) } });
  assert.equal($('plan-home-next').textContent, 'Tell Elvo about your day'); assert.equal($('plan-talk').hidden, false);
  for (const id of ['plan-home', 'plan-call']) assert.equal($(id).hidden, true, 'no plan, so no button for it');
  $('plan-home').onclick(); assert.equal($('plan').hidden, false); assert($('plan-elvo').children.includes(canvas), 'Elvo stands beside the plan'); assert.equal(talk.inert, true); $('plan-talk').onclick(); assert.equal(back, 1); assert.equal(called, 1); assert.equal($('plan').hidden, true); assert.equal(talk.inert, false);
  await next({ plan: null, thinking: false, languages: ['fr', 'en'] }); assert.deepEqual(chosen, ['fr', 'en']); // the parent chose them
  await next({ plan: null, thinking: true }); shows('plan-badge', 'thinking'); assert.equal($('plan-home').hidden, true);
  await next(plan('approved')); assert.deepEqual([$('plan-home').hidden, $('plan-call').hidden], [true, false], 'no plan on the home page before the first call');
  calling = true; plays.find(f => f.name === 'pulse')(); calling = false; assert.equal($('plan-home').hidden, false, 'and it stays there after the call'); said.length = 0;
  for (const [status, hidden] of [['proposed', false], ['approved', false], ['declined', true]]) { await next(plan(status)); assert.deepEqual([$('plan-home').hidden, $('plan-call').hidden], [hidden, hidden], status); }
  saved.told = undefined; said.length = 0; await next({ plan: null, thinking: false });

  await next(plan('proposed')); // a path to look at, with nothing to press yet
  assert.equal($('plan-path').children.length, 4); assert.equal($('plan-path').all().filter(e => e.tag === 'button').length, 0); assert.equal($('plan-home-next').textContent, 'Waiting for a yes');

  await next(plan('approved', 1)); // the first step is done, and the second begins at 16:20
  assert.equal($('plan-home-next').textContent, 'Next: Maths, 16:20'); assert.match($('plan-count').html, /<svg.*>1\/3$/s); shows('plan-badge', 'homework'); assert.equal($('plan-stars').children.filter(star => star.className === 'won').length, 1);
  assert.deepEqual($('plan-path').children.map(li => li.className), ['won', 'here', '', 'cup']);
  clock = '16:25'; await next(plan('approved', 1)); assert.equal($('plan-home-next').textContent, 'Now: Maths, 16:20');
  await $('plan-path').querySelector('.did').onclick(); assert.deepEqual(sent.at(-1), ['api/step', { plan: 1, step: 1, done: true }]); assert.match($('plan-count').html, />2\/3$/); shows('plan-badge', 'sport');
  await next(plan('approved', 3)); shows('plan-badge', 'trophy'); assert.match($('plan-path').lastChild.className, /won-cup/); assert.equal($('plan-home-next').textContent, 'All done, superstar!');

  // The child said "I did it" in a call: the server marked the step and Elvo says the words, so the page only shows it. "Not yet" opens the step again. The last one brings its gift when Elvo has spoken
  { await next(plan('approved', 1)); const asked = sent.length, lines = said.length; calling = true; $('stage').dataset.view = 'call'; $('plan').hidden = true;
    family.stepped({ plan: 1, step: 1, done: true }, []); assert.match($('plan-count').html, />2\/3$/); assert.equal($('plan').hidden, false); assert.deepEqual([sent.length, said.length, family.present()], [asked, lines, false]);
    family.stepped({ plan: 1, step: 1, done: false }, []); assert.match($('plan-count').html, />1\/3$/); calling = false; $('stage').dataset.view = 'home'; $('plan').hidden = true; await next(plan('approved', 1)); }

  // The last step brings a gift, not the words for "one more step". Three taps open the box
  assert.equal($('gifts').hidden, true); await next(plan('approved', 2)); gifts = [{ plan: 9, kind: 0 }, { plan: 1, kind: 1 }]; const told = said.length; cheered.length = 0;
  await $('plan-path').querySelector('.did').onclick(); assert.equal(said.length, told); assert.deepEqual(cheered, []); assert($('plan-body').scrolled); timers.at(-1)();
  const gift = document.body.lastChild, present = gift.querySelector('.gift-box'); assert(gift.open); assert.match(gift.textContent, /A gift for you!/); assert.doesNotMatch(gift.textContent, /crown/); assert.deepEqual(cheered, ['gift_ready']);
  $('gifts').onclick(); assert.equal(document.body.children.length, 1); // never two windows
  present.onclick(); present.onclick(); assert(!present.disabled); assert.deepEqual(cheered, ['gift_ready']); present.onclick(); present.onclick();
  assert.deepEqual(moved.slice(-2), ['look', 'giggle']); assert(gift.all().includes(canvas), 'the real Elvo is in the window'); plays.at(-1)(); plays.at(-1)(); assert.deepEqual(moved.slice(-2), ['nod', 'wink']); back = 0; // it plays with the crown
  assert(present.disabled); assert.match(gift.textContent, /Ta-da! .*A crown!/); assert.deepEqual(cheered, ['gift_ready', 'gift_open']); assert.deepEqual(sent.at(-1), ['api/gift', { plan: 1 }]);
  assert.doesNotMatch(gift.textContent, /rocket/); // only this gift
  // The box is open: the plan leaves this page, and its gift too
  await settle(); assert.equal($('plan-path').hidden, true); assert.equal($('plan-title').textContent, ''); assert.equal($('plan-home-next').textContent, 'All done, superstar!'); assert.match($('plan-state').textContent, /another plan/); assert.equal($('plan-talk').hidden, false); assert.equal($('gifts').hidden, true);
  $('plan').hidden = false; gift.querySelector('.gift-close').onclick(); assert.equal(back, 1, 'Elvo goes home'); assert.equal(document.body.children.length, 0); assert.equal($('plan').hidden, true); await settle();
  await next({ plan: null, thinking: false, over: true, gifts }); assert.equal($('plan').dataset.state, 'over'); await next({ plan: null, thinking: true, over: true, gifts }); assert.equal($('plan').dataset.state, 'thinking');
  await next({ ...plan('approved', 3), gifts }); assert.equal($('gifts').hidden, false); assert.equal($('gifts-text').textContent, 'Open the gift'); $('gifts').onclick(); assert.equal(cheered.length, 3); const posted = sent.length; document.body.lastChild.close(); await settle(); assert.equal(sent.length, posted); // closed before it was opened: the plan stays
  await next({ ...plan('approved', 1), gifts }); assert.equal($('gifts').hidden, true); // the next plan does not show the gifts of earlier ones
  // The child asks Elvo to open the gift: Elvo jumps on the box three times, and does not ask for a tap
  for (const text of ['Please, please open the gift.', 'Open the gift', 'Elvo, tap the gift box!', 'Can you open my present?', "I can't open the box", 'My gift!', 'Where is my gift?', 'Ouvre le cadeau !', 'Touche la boîte', "Je n'arrive pas à ouvrir le cadeau", 'افتح الهدية', 'المس العلبة', 'أريد هديتي']) assert(wantsGift(text), text);
  for (const text of ['open it', 'Yes!', 'yes please', 'You do it', "I can't open it", 'Ouvre-le', 'Oui', "Tu peux l'ouvrir ?", 'افتحها', 'نعم']) assert.deepEqual([wantsGift(text), wantsGift(text, true)], [false, true], text); // only when the box is on the page
  for (const text of ['', "Don't open the gift", 'Not now', 'Open the gift later', 'What is in the box?', 'I want to give my friend a gift', 'Did you open the gift?', "N'ouvre pas le cadeau", 'Un cadeau pour maman', 'لا تفتح الهدية', 'Why is the sky blue?']) assert(!wantsGift(text, true), text);
  {
    await next({ ...plan('approved', 1), gifts }); assert.equal(family.unwrap('Open the gift'), false); assert.equal(document.body.children.length, 0, 'the steps are not done yet');
    await next({ ...plan('approved', 3), gifts }); cheered.length = 0; assert.equal(family.unwrap('open it'), false); assert.equal(family.unwrap('Tap the gift box'), true); assert.deepEqual(cheered, []); const box = document.body.lastChild.querySelector('.gift-box');
    const waits = timers.length; assert.equal(family.unwrap('Open it!'), true); assert.equal(timers.length, waits, 'asked twice, it still jumps only three times'); assert(!box.disabled);
    for (let i = 0; i < 6 && !box.disabled; i++) timers.at(-1)(); assert(box.disabled); assert.deepEqual(cheered, ['gift_open']); assert.deepEqual(sent.at(-1), ['api/gift', { plan: 1 }]); await settle();
    assert.equal(family.unwrap('Open the gift'), false, 'it is open already'); document.body.lastChild.close(); await settle();
    await next({ ...plan('approved', 3), gifts }); $('gifts').onclick(); assert.equal(family.unwrap('yes'), true); document.body.lastChild.close(); timers.at(-1)(); await settle(); assert.equal(cheered.filter(group => group === 'gift_open').length, 1, 'closed before Elvo jumped'); }
  for (const code of ['en', 'fr', 'ar']) { assert.equal(giftWords(code).names.length, GIFTS.length); assert.deepEqual(Object.keys(giftWords(code)), Object.keys(giftWords('en'))); }
  GIFTS.forEach((_, i) => assert.match(giftPicture(i), /^<svg/)); assert.equal(bare(giftPicture(12)), bare(giftPicture(0)));

  day = '2027-01-03'; await next(plan('approved')); // for tomorrow: it can be seen, but not finished today
  assert.equal($('plan-home-next').textContent, 'Tomorrow: Snack, 16:00'); assert.equal($('plan-path').all().filter(e => e.tag === 'button').length, 0); assert.match($('plan-state').textContent, /tomorrow/);
  day = '2027-01-04'; await next(plan('declined')); assert.equal($('plan-path').hidden, true); assert.equal($('plan-talk').hidden, false);

  calling = true; $('stage').dataset.view = 'call'; await next(plan('approved')); // Elvo tells it once
  await next(plan('approved')); assert.deepEqual(said.filter(words => words[0] === 'plan_yes'), [['plan_yes', 'First: Snack.']]); assert.equal($('plan').hidden, false); assert.equal(talk.inert, false);
  // The first words of a call come from the server, which hears if the news about the plan was told
  await family.hello('en', 'sad'); assert.deepEqual(sent.at(-1), ['api/hello', { mood: 'sad', lang: 'en', told: true, calling: false, now: '2027-01-04T16:25' }]);
  // A step with its minutes: Start, the clock, halfway, the time is over, more time, and "I did it!" at any time
  { const clockwork = Date.now, fetched = globalThis.fetch, oldClock = clock, old = calling; let at = 9e6, free = true, answer = null; Date.now = () => at; calling = false; $('stage').dataset.view = 'home'; $('plan').hidden = true; clock = '15:50';
    page.free = () => free; const pulse = plays.findLast(f => f.name === 'pulse');
    globalThis.fetch = async (url, options) => url === 'api/run' ? (sent.push([url, JSON.parse(options.body)]), { ok: true, status: 200, json: async () => ({ ok: true, running: answer }) }) : fetched(url, options);
    const runs = (left, step = 0) => ({ plan: 1, step, left, total: 900 }), labels = () => $('plan-path').querySelector('.step-buttons').children.map(b => b.textContent), press = name => $('plan-path').querySelector(name).onclick();
    await next(plan('approved')); assert.deepEqual(labels(), ['▶ Start', 'I did it!']); assert.equal(family.busy(), false); cheered.length = said.length = 0; pulse(); assert.deepEqual(cheered, []);
    clock = '16:00'; pulse(); pulse(); assert.deepEqual(cheered, ['step_time'], 'its time has come, said once');
    answer = runs(900); await press('.go'); assert.deepEqual(sent.at(-1), ['api/run', { plan: 1, step: 0, more: false, now: '2027-01-04T16:00' }]); assert.equal(cheered.at(-1), 'go_snack'); assert.equal(family.busy(), true); assert.deepEqual(labels(), ['I did it!'], 'it can be finished before the time is over');
    assert.match($('plan-path').querySelector('.here').className, /runs/); assert.equal($('plan-path').querySelector('.left').textContent, '⏳ 15:00'); assert.equal($('plan-talk-text').textContent, 'Ask Elvo for help'); assert.equal($('plan-talk').hidden, false);
    at += 61000; pulse(); assert.equal($('plan-path').querySelector('.left').textContent, '⏳ 13:59'); assert.equal($('plan-home-next').textContent, 'Snack ⏳ 13:59'); assert.equal($('plan-call-text').textContent, '⏳ 13:59');
    await next({ ...plan('approved'), running: runs(838) }); assert.equal($('plan-path').querySelector('.left').textContent, '⏳ 13:59', 'the clock does not jump with each news');
    calling = true; $('stage').dataset.view = 'call'; free = false; at += 400000; pulse(); assert.deepEqual(said, [], 'not while somebody talks'); free = true; pulse(); pulse(); assert.deepEqual(said, [['step_half', undefined]]);
    at += 500000; pulse(); pulse(); assert.deepEqual(said.slice(1), [['step_over', undefined]]); assert.equal(family.busy(), false); assert.equal($('plan').hidden, false); assert.deepEqual(labels(), ['I did it!', '+5 min']); assert.match($('plan-path').querySelector('.here').className, /late/); assert.match($('plan-path').textContent, /Time is over!/);
    answer = { plan: 1, step: 0, left: 300, total: 1261 }; await press('.more'); assert.equal(sent.at(-1)[1].more, true); assert.equal(cheered.at(-1), 'step_more'); assert.equal($('plan-path').querySelector('.left').textContent, '⏳ 5:00'); at += 10000; pulse(); assert.equal(said.length, 2, 'no "halfway" in the extra minutes');
    clock = '16:12'; await press('.did'); assert.deepEqual(said.at(-1), ['step_done', 'Next: Maths. Shall we start?']); assert.equal(family.busy(), false); assert.deepEqual(labels(), ['▶ Start', 'I did it!']);
    family.ran(runs(900, 1)); assert.equal(family.busy(), true); assert.match($('plan-path').children[1].className, /runs/); family.stepped({ plan: 1, step: 1, done: true }, []); assert.equal(family.busy(), false); // by voice
    await next({ ...plan('approved', 1), running: runs(0, 1) }); const many = said.length; pulse(); assert.equal(said.length, many, 'over already when the page opened: the hello of the call says it'); assert.deepEqual(labels(), ['I did it!', '+5 min']);
    await next(plan('proposed')); assert.equal(family.busy(), false); Date.now = clockwork; globalThis.fetch = fetched; page.free = () => true; clock = oldClock; calling = old; $('stage').dataset.view = calling ? 'call' : 'home'; await next(plan('approved')); }
  // While Elvo prepares a plan in a call, the card opens and shows it, for a moment at least
  { const clockwork = Date.now; let at = 5e6; Date.now = () => at; const old = calling; calling = true; $('stage').dataset.view = 'call'; family.ended(); await next({ plan: null, thinking: false }); assert.equal($('plan-making').hidden, true);
    family.hurry(); assert.equal($('plan').hidden, false); assert.equal($('plan-making').hidden, false); assert.match($('plan-making').html, /Thinking about what helps you/); assert.match($('plan-state').textContent, /preparing your plan/); assert.equal($('plan-call-text').textContent, 'Preparing…'); assert.equal($('plan-path').hidden, true);
    at += 1000; await next(plan('proposed')); assert.equal($('plan-making').hidden, false, 'not only a flash'); at += 3000; await next(plan('proposed')); assert.equal($('plan-making').hidden, true); assert.equal($('plan-path').hidden, false); assert.equal($('plan').hidden, false);
    await next({ plan: null, thinking: false }); family.ended(); family.hurry(); at += 9000; await next({ plan: null, thinking: false }); assert.equal($('plan').hidden, true, 'nothing came of it'); Date.now = clockwork; calling = old; await next(plan('approved')); }
  await next({ ...news, name: 'Mia' });
  // Before a call Elvo asks how the child feels
  { const answers = [], ask = () => { assert.equal(family.askFeeling(answer => answers.push(answer)), true); return document.body.lastChild; }, faces = box => box.all().filter(e => e.className.startsWith('feeling') && e.tag === 'button');
    let box = ask(); assert(box.open); assert.match(box.textContent, /How do you feel today\?/); assert.deepEqual(faces(box).map(b => b.textContent.trim()), ['Great', 'Happy', 'Okay', 'Sad', 'Upset']); assert.equal(family.askFeeling(() => {}), false, 'never two windows');
    moved.length = back = 0; faces(box)[0].onpointerenter(); faces(box)[3].onpointerenter(); assert.deepEqual(moved, ['cheer excited', 'lean caring'], 'Elvo feels with the child'); assert(box.all().includes(canvas));
    const party = globalThis.party; let stars = null; globalThis.party = (...where) => { stars = where[3]; };
    faces(box)[3].onclick(); faces(box)[0].onclick(); assert.equal(stars, box, 'in front of the window'); assert.deepEqual(answers, []); timers.at(-1)(); const press = name => box.all().find(e => e.tag === 'button' && e.textContent === name).onclick();
    assert.match(box.textContent, /Thanks for telling me, Mia\. I'm right here\./); assert.match(box.textContent, /You feel a bit sad/); assert.deepEqual(answers, [], 'no call yet');
    press('Change'); assert.match(box.textContent, /How do you feel today\?/); assert(!box.querySelector('.felt-card')); faces(box)[4].onclick(); timers.at(-1)(); assert.match(box.textContent, /You feel a bit upset/); press('Change'); faces(box)[3].onclick(); timers.at(-1)(); press("Let's chat"); assert.deepEqual(answers, [{ text: 'I feel sad', mood: 'sad' }]); assert.equal(back, 1, 'Elvo is home before the call begins'); assert.equal(document.body.children.length, 0);
    box = ask(); box.all().find(e => e.textContent === 'Not now').onclick(); assert.equal(answers[1], ''); // a call without a feeling
    box = ask(); box.all().find(e => e.className === 'shut').onclick(); assert.deepEqual([answers.length, answers[2]], [3, undefined]); // no call
    box = ask(); faces(box)[0].onclick(); const late = timers.at(-1); box.close(); late(); assert.deepEqual([answers.length, answers[3]], [4, undefined]); globalThis.party = party; }
  // Elvo asks it aloud: the face that it names jumps, and a tap on a face stops the voice. A tap on Elvo says it again
  { const log = []; let name, cheers; family.askFeeling(answer => { log.push('done'); cheers = answer; }, { begin(named) { name = named; log.push('begin'); }, stop() { log.push('stop'); } }); const box = document.body.lastChild, faces = box.all().filter(e => e.className.startsWith('feeling') && e.tag === 'button'), jumps = []; faces.forEach((b, i) => { b.classList.toggle = (n, on) => { if (on) jumps.push(i); }; });
    moved.length = 0; for (const at of [-1, 1, 0, 4, 4, -1]) name(at); assert.deepEqual(jumps, [1, 0, 4]); assert.deepEqual(moved, ['open happy', 'cheer excited', 'shake surprised', 'offer happy']); box.querySelector('.bye-scene').onclick(); assert.deepEqual(log, ['begin', 'begin']);
    name(0); moved.length = 0; faces[3].onclick(); assert.equal(log.at(-1), 'stop'); assert.equal(moved.at(-1), 'lean caring', 'the face of the child, not the one that was named'); name(2); assert.deepEqual(jumps, [1, 0, 4, 0], 'nothing jumps after the tap'); timers.at(-1)(); box.all().find(e => e.textContent === 'Cheer me up').onclick(); assert.equal(log.at(-1), 'done'); assert.deepEqual(cheers, { text: 'I feel sad. Can you cheer me up?', mood: '' }, 'the call begins with this wish'); }
  // The child says it: the face is taken as with a tap, and what it told more begins the call
  { const told = [], open = () => { let ears; family.askFeeling(answer => told.push(answer), { begin(_, mine) { ears = mine; }, stop() {} }); return ears; }; let ears = open(); ears.level(0.5); assert.equal(document.body.lastChild.querySelector('.hears').hidden, false); ears.level(null); assert.equal(document.body.lastChild.querySelector('.hears').hidden, true);
    ears.pick('sad', { text: "I'm sad", more: false }); ears.pick('happy', null); timers.at(-1)(); assert.deepEqual(told, [{ text: "I'm sad", mood: 'sad' }]); ears = open(); ears.pick('sad', { text: 'I am sad because my friend went away', more: true }); timers.at(-1)(); assert.deepEqual(told[1], { text: 'I am sad because my friend went away', mood: '' });
    open().pick('', { text: 'My brother hits me', more: true }); assert.deepEqual(told[2], { text: 'My brother hits me', mood: '' }); open().pick('', null); assert.equal(told[3], ''); open().pick('tired', { text: "I'm tired", more: false }); assert.deepEqual(told[4], { text: "I'm tired", mood: 'tired' }, 'a feeling without a face'); for (const name of MOOD_NAMES) assert(require('node:fs').existsSync(`${__dirname}/../web/moods/${name}.webp`), name); }
  // The parent asks Elvo to invite the child: only on the home page, once
  // The child's own picture, as the parent chose it
  for (const [gender, face] of [['girl', '👧'], ['boy', '👦'], ['', '🧒'], [undefined, '🧒']]) { await next({ ...plan('declined'), gender }); assert.equal(kid.textContent, face); assert(buttons.you().includes(`>${face}<`)); }
  // The birthday: once a day on the home page, never in a call
  await next({ ...plan('declined'), birthday: true }); assert.equal(document.body.children.length, 0); calling = false; $('stage').dataset.view = 'home'; await next({ ...plan('declined'), birthday: true, reminder: 5 }); assert.equal(document.body.children.length, 1); const wish = document.body.lastChild; assert.match(wish.textContent, /Happy birthday!/); assert.match($('plan-state').textContent, /No plan today/); assert.equal($('plan-home-next').textContent, 'Your birthday is a free day!');
  wish.all().find(e => e.textContent === 'Later').onclick(); await settle(); await next({ ...plan('declined'), birthday: true }); assert.equal(document.body.children.length, 0); calling = true; $('stage').dataset.view = 'call';
  const quiet = await (async () => { await next({ ...plan('declined'), reminder: 7 }); return document.body.children.length; })(); assert.equal(quiet, 0); // not in a call
  calling = false; $('stage').dataset.view = 'home'; await next({ ...plan('declined'), reminder: 7 }); const card = document.body.lastChild, calls = called; assert(card.open); assert.match(card.textContent, /Your parents say hi!/);
  await next({ ...plan('declined'), reminder: 7 }); assert.equal(document.body.children.length, 1);
  card.all().find(e => e.textContent === 'Later').onclick(); await settle(); assert.deepEqual(sent.at(-1), ['api/reminded', {}]); assert.equal(called, calls); assert.equal(document.body.children.length, 0);
  await next({ ...plan('declined'), reminder: 9 }); document.body.lastChild.all().find(e => e.textContent === 'Call Elvo').onclick(); await settle(); assert.equal(called, calls + 1); assert.deepEqual(sent.at(-1), ['api/reminded', {}]);
  family.active(0, true); assert.deepEqual(sent.at(-1), ['api/active', { now: '2027-01-04T16:25', seconds: 0, begins: true, how: '' }]); family.active(7, false, 'text'); assert.deepEqual(sent.at(-1)[1], { now: '2027-01-04T16:25', seconds: 7, begins: false, how: 'text' });
  // Signing out asks first, in the language of the child
  const box = () => document.body.lastChild, press = name => box().all().find(e => e.tag === 'button' && e.textContent === name).onclick(), before = sent.length, works = fetch;
  { const shows = () => [$('hear').dataset.sound, $('hear-text').textContent]; family.language('en'); assert.deepEqual(shows(), ['off', 'No sound?']); family.showSound(true); assert.deepEqual(shows(), ['on', 'Sound on!']); family.language('fr'); assert.deepEqual(shows(), ['on', 'Son activé !']); family.showSound(false); assert.deepEqual(shows(), ['off', 'Pas de son ?']); }
  family.language('fr'); $('sign-out').onclick(); assert(box().open); assert.match(box().textContent, /Se déconnecter \?/); press('Rester ici'); assert.equal(box(), undefined);
  family.language('ar'); $('sign-out').onclick(); assert.doesNotMatch(box().textContent, /undefined/); box().close(); family.language('en'); assert.equal(sent.length, before);
  $('sign-out').onclick(); $('sign-out').onclick(); assert.equal(document.body.children.length, 1); assert.match(box().textContent, /Log out\? You can come back any time/); assert.deepEqual(box().all().filter(e => e.tag === 'button').map(e => e.textContent), ['Log out', 'Stay here']); // two fast taps, one window
  globalThis.fetch = async () => ({ ok: false, status: 500 }); await press('Log out'); assert.match(box().textContent, /Try again/); assert(box().all().every(e => !e.disabled)); // still signed in, and it says so
  globalThis.fetch = works; await press('Log out'); assert.deepEqual(sent.at(-1), ['api/logout', {}]); assert.match(box().textContent, /See you soon!/); assert.throws(timers.at(-1), /left for login.html#child/); box().close();
  // A change of the plan: the plan stays while the parents are asked, and Elvo tells each piece of news once
  { const is = async (change, more = {}) => { const one = plan('approved', 1); Object.assign(one.plan, { id: 50, ...more }); await next({ ...one, change }); await settle(); return said.at(-1)?.[0]; }; family.language('en'); calling = true; $('stage').dataset.view = 'call';
    await is(null); said.length = 0; assert.equal(await is({ id: 51, waits: true }), 'plan_change'); await is({ id: 51, waits: true }); assert.equal(said.length, 1); assert.match($('plan-state').textContent, /I asked your parents/); assert($('plan-state').children.some(e => e.className === 'pic asks' && e.html)); assert.equal($('plan-path').hidden, false);
    assert.equal(await is({ id: 51, waits: false }), 'plan_kept'); assert.match($('plan-state').textContent, /said yes/); await is({ id: 51, waits: false }); assert.equal(said.length, 2); await is({ id: 40, waits: false }); assert.equal(said.length, 2, 'an old no is not news');
    await is({ id: 52, waits: true }); assert.equal(await is(null, { id: 52, changed: true }), 'plan_changed'); assert.equal(said.length, 4); family.learned('add', 'en', false); assert.deepEqual(sent.at(-1), ['api/learned', { lesson: 'add', lang: 'en', understood: false }]); }
  for (const code of ['fr', 'ar', 'hi']) { family.language(code); assert.doesNotMatch($('plan-home-next').textContent + $('plan-state').textContent + $('plan-path').textContent, /undefined/); }
  console.log('The plan of the child works.');
})().catch(error => { console.error(error); process.exit(1); });
