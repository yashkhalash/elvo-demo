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
globalThis.setTimeout = f => timers.push(f); globalThis.clearTimeout = () => {};
globalThis.fetch = async (url, options) => { if (options) sent.push([url, JSON.parse(options.body)]); return { ok: true, status: 200, json: async () => structuredClone(url === 'api/step' ? { ok: true, gifts } : url === 'api/me' ? { accounts: true, role: 'child' } : news) }; };
require(path.join(web, 'faces.js')); require(path.join(web, 'buttons.js')); require(path.join(web, 'play.js')); require(path.join(web, 'gift.js')); require(path.join(web, 'family.js'));
const bare = html => html.replace(/\w+\d+(?=["')])/g, ''), shows = (id, name) => assert.equal(bare($(id).html), bare(buttons.picture(name))); // every drawing has ids of its own
const settle = () => new Promise(done => setImmediate(done));
const next = async value => { news = value; await timers.findLast(f => f.name === 'news')(); await settle(); };
const steps = done => [['16:00', 'snack', 'Snack'], ['16:20', 'homework', 'Maths'], ['17:30', 'sport', 'Football']].map(([start, kind, title], i) => ({ start, minutes: 15, kind, title, done: i < done }));
let day = '2027-01-04', clock = '16:05'; globalThis.localNow = () => `${day}T${clock}`;

(async () => {
  await family.ready; family.language('en');
  let calling = false, called = 0, chosen;
  family.start({ announce: async (...words) => { said.push(words); }, celebrate: async group => { cheered.push(group); }, free: () => true, calling: () => calling, call: () => called++, feel() {}, languages: codes => { chosen = codes; } });
  await settle();
  const plan = (status, done = 0) => ({ thinking: false, plan: { id: 1, day: '2027-01-04', status, title: 'A calm day', steps: steps(done) } });
  assert.equal($('plan-home-next').textContent, 'Tell Elvo about your day'); assert.equal($('plan-talk').hidden, false);
  $('plan-home').onclick(); assert.equal($('plan').hidden, false); assert.equal(talk.inert, true); $('plan-talk').onclick(); assert.equal(called, 1); assert.equal($('plan').hidden, true); assert.equal(talk.inert, false);
  await next({ plan: null, thinking: false, languages: ['fr', 'en'] }); assert.deepEqual(chosen, ['fr', 'en']); // the parent chose them
  await next({ plan: null, thinking: true }); shows('plan-badge', 'thinking');

  await next(plan('proposed')); // a path to look at, with nothing to press yet
  assert.equal($('plan-path').children.length, 4); assert.equal($('plan-path').all().filter(e => e.tag === 'button').length, 0); assert.equal($('plan-home-next').textContent, 'Waiting for a yes');

  await next(plan('approved', 1)); // the first step is done, and the second begins at 16:20
  assert.equal($('plan-home-next').textContent, 'Next: Maths, 16:20'); assert.match($('plan-count').html, /<svg.*>1\/3$/s); shows('plan-badge', 'homework'); assert.equal($('plan-stars').children.filter(star => star.className === 'won').length, 1);
  assert.deepEqual($('plan-path').children.map(li => li.className), ['won', 'here', '', 'cup']);
  clock = '16:25'; await next(plan('approved', 1)); assert.equal($('plan-home-next').textContent, 'Now: Maths, 16:20');
  await $('plan-path').querySelector('.did').onclick(); assert.deepEqual(sent.at(-1), ['api/step', { plan: 1, step: 1, done: true }]); assert.match($('plan-count').html, />2\/3$/); shows('plan-badge', 'sport');
  await next(plan('approved', 3)); shows('plan-badge', 'trophy'); assert.match($('plan-path').lastChild.className, /won-cup/); assert.equal($('plan-home-next').textContent, 'All done, superstar!');

  // The last step brings a gift, not the words for "one more step". Three taps open the box
  assert.equal($('gifts').hidden, true); await next(plan('approved', 2)); gifts = [{ plan: 9, kind: 0 }, { plan: 1, kind: 1 }]; const told = said.length;
  await $('plan-path').querySelector('.did').onclick(); assert.equal(said.length, told); assert.deepEqual(cheered, []); assert($('plan-body').scrolled); timers.at(-1)();
  const gift = document.body.lastChild, present = gift.querySelector('.gift-box'); assert(gift.open); assert.match(gift.textContent, /A gift for you!/); assert.doesNotMatch(gift.textContent, /crown/); assert.deepEqual(cheered, ['gift_ready']);
  $('gifts').onclick(); assert.equal(document.body.children.length, 1); // never two windows
  present.onclick(); present.onclick(); assert(!present.disabled); assert.deepEqual(cheered, ['gift_ready']); present.onclick(); present.onclick();
  assert(present.disabled); assert.match(gift.textContent, /Ta-da! .*A crown!/); assert.deepEqual(cheered, ['gift_ready', 'gift_open']); assert.deepEqual(sent.at(-1), ['api/gift', { plan: 1 }]);
  assert.doesNotMatch(gift.textContent, /rocket/); // only this gift
  // The box is open: the plan leaves this page, and its gift too
  await settle(); assert.equal($('plan-path').hidden, true); assert.equal($('plan-title').textContent, ''); assert.equal($('plan-home-next').textContent, 'All done, superstar!'); assert.match($('plan-state').textContent, /another workflow/); assert.equal($('plan-talk').hidden, false); assert.equal($('gifts').hidden, true);
  $('plan').hidden = false; gift.querySelector('.gift-close').onclick(); assert.equal(document.body.children.length, 0); assert.equal($('plan').hidden, true); await settle();
  await next({ plan: null, thinking: false, over: true, gifts }); assert.equal($('plan').dataset.state, 'over'); await next({ plan: null, thinking: true, over: true, gifts }); assert.equal($('plan').dataset.state, 'thinking');
  await next({ ...plan('approved', 3), gifts }); assert.equal($('gifts').hidden, false); assert.equal($('gifts-text').textContent, 'Open the gift'); $('gifts').onclick(); assert.equal(cheered.length, 3); const posted = sent.length; document.body.lastChild.close(); await settle(); assert.equal(sent.length, posted); // closed before it was opened: the plan stays
  await next({ ...plan('approved', 1), gifts }); assert.equal($('gifts').hidden, true); // the next workflow does not show the gifts of earlier ones
  for (const code of ['en', 'fr', 'ar']) { assert.equal(giftWords(code).names.length, GIFTS.length); assert.deepEqual(Object.keys(giftWords(code)), Object.keys(giftWords('en'))); }
  GIFTS.forEach((_, i) => assert.match(giftPicture(i), /^<svg/)); assert.equal(bare(giftPicture(12)), bare(giftPicture(0)));

  day = '2027-01-03'; await next(plan('approved')); // for tomorrow: it can be seen, but not finished today
  assert.equal($('plan-home-next').textContent, 'Tomorrow: Snack, 16:00'); assert.equal($('plan-path').all().filter(e => e.tag === 'button').length, 0); assert.match($('plan-state').textContent, /tomorrow/);
  day = '2027-01-04'; await next(plan('declined')); assert.equal($('plan-path').hidden, true); assert.equal($('plan-talk').hidden, false);

  calling = true; $('stage').dataset.view = 'call'; await next(plan('approved')); // Elvo tells it once
  await next(plan('approved')); assert.deepEqual(said.filter(words => words[0] === 'plan_yes'), [['plan_yes', 'First: Snack.']]); assert.equal($('plan').hidden, false); assert.equal(talk.inert, false);
  // The first words of a call come from the server, which hears if the news about the plan was told
  await family.hello('en', 'sad'); assert.deepEqual(sent.at(-1), ['api/hello', { mood: 'sad', lang: 'en', told: true, calling: false, now: '2027-01-04T16:25' }]);
  // The parent asks Elvo to invite the child: only on the home page, once
  // The child's own picture, as the parent chose it
  for (const [gender, face] of [['girl', '👧'], ['boy', '👦'], ['', '🧒'], [undefined, '🧒']]) { await next({ ...plan('declined'), gender }); assert.equal(kid.textContent, face); assert(buttons.you().includes(`>${face}<`)); }
  // The birthday: once a day on the home page, never in a call
  await next({ ...plan('declined'), birthday: true }); assert.equal(document.body.children.length, 0); calling = false; $('stage').dataset.view = 'home'; await next({ ...plan('declined'), birthday: true, reminder: 5 }); assert.equal(document.body.children.length, 1); const wish = document.body.lastChild; assert.match(wish.textContent, /Happy birthday!/); assert.match($('plan-state').textContent, /No workflow today/); assert.equal($('plan-home-next').textContent, 'Your birthday is a free day!');
  wish.all().find(e => e.textContent === 'Later').onclick(); await settle(); await next({ ...plan('declined'), birthday: true }); assert.equal(document.body.children.length, 0); calling = true; $('stage').dataset.view = 'call';
  const quiet = await (async () => { await next({ ...plan('declined'), reminder: 7 }); return document.body.children.length; })(); assert.equal(quiet, 0); // not in a call
  calling = false; $('stage').dataset.view = 'home'; await next({ ...plan('declined'), reminder: 7 }); const card = document.body.lastChild, calls = called; assert(card.open); assert.match(card.textContent, /Your grown-up says hi!/);
  await next({ ...plan('declined'), reminder: 7 }); assert.equal(document.body.children.length, 1);
  card.all().find(e => e.textContent === 'Later').onclick(); await settle(); assert.deepEqual(sent.at(-1), ['api/reminded', {}]); assert.equal(called, calls); assert.equal(document.body.children.length, 0);
  await next({ ...plan('declined'), reminder: 9 }); document.body.lastChild.all().find(e => e.textContent === 'Call Elvo').onclick(); await settle(); assert.equal(called, calls + 1); assert.deepEqual(sent.at(-1), ['api/reminded', {}]);
  family.active(0, true); assert.deepEqual(sent.at(-1), ['api/active', { now: '2027-01-04T16:25', seconds: 0, begins: true, how: '' }]); family.active(7, false, 'text'); assert.deepEqual(sent.at(-1)[1], { now: '2027-01-04T16:25', seconds: 7, begins: false, how: 'text' });
  // Signing out asks first, in the language of the child
  const box = () => document.body.lastChild, press = name => box().all().find(e => e.tag === 'button' && e.textContent === name).onclick(), before = sent.length, works = fetch;
  family.language('fr'); $('sign-out').onclick(); assert(box().open); assert.match(box().textContent, /Tu veux te déconnecter/); press('Rester avec Elvo'); assert.equal(box(), undefined);
  family.language('ar'); $('sign-out').onclick(); assert.doesNotMatch(box().textContent, /undefined/); box().close(); family.language('en'); assert.equal(sent.length, before);
  $('sign-out').onclick(); $('sign-out').onclick(); assert.equal(document.body.children.length, 1); // two fast taps, one window
  globalThis.fetch = async () => ({ ok: false, status: 500 }); await press('Sign out'); assert.match(box().textContent, /Try again/); assert(box().all().every(e => !e.disabled)); // still signed in, and it says so
  globalThis.fetch = works; await press('Sign out'); assert.deepEqual(sent.at(-1), ['api/logout', {}]); assert.match(box().textContent, /See you soon!/); assert.throws(timers.at(-1), /left for login.html#child/); box().close();
  for (const code of ['fr', 'ar', 'hi']) { family.language(code); assert.doesNotMatch($('plan-home-next').textContent + $('plan-state').textContent + $('plan-path').textContent, /undefined/); }
  console.log('The plan of the child works.');
})().catch(error => { console.error(error); process.exit(1); });
