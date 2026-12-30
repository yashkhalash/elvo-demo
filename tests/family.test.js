// Run with: node tests/family.test.js. Draws the child's plan on a pretend page, without a browser.
const assert = require('node:assert'), path = require('node:path');
const web = path.join(__dirname, '../web');
class Element {
  constructor(tag = 'div') { Object.assign(this, { tag, children: [], dataset: {}, attributes: {}, text: '', hidden: false, className: '', isConnected: true }); this.vars = {}; this.style = { setProperty: (k, v) => { this.vars[k] = v; } }; this.classList = { toggle() {}, add() {}, remove() {} }; }
  set textContent(value) { this.text = String(value); this.children = []; }
  get textContent() { return this.text + this.children.map(child => child.textContent).join(' '); }
  set innerHTML(value) { this.html = value; }
  append(...items) { for (const item of items) { item.parentElement = this; this.children.push(item); } }
  replaceChildren(...items) { this.children = []; this.append(...items); }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener() {} focus() {} scrollIntoView() {} remove() {}
  get lastChild() { return this.children.at(-1); }
  all() { return this.children.flatMap(child => [child, ...child.all()]); }
  querySelector(selector) { return this.all().find(e => e.className.split(' ').includes(selector.slice(1))) || null; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 10, height: 10 }; }
}
const saved = {}, ids = {}, talk = new Element(), $ = id => ids[id] ??= new Element();
$('plan').hidden = true; $('stage').dataset.view = 'home'; $('bar').append($('plan-track'));
Object.assign(globalThis, { innerWidth: 1200, innerHeight: 800, addEventListener() {}, matchMedia: () => ({ matches: true }), location: { replace(page) { throw new Error(`left for ${page}`); } }, localStorage: { getItem: name => saved[name] ?? null, setItem(name, value) { saved[name] = value; } },
  document: { hidden: false, body: new Element(), getElementById: $, createElement: tag => new Element(tag), querySelector: () => talk, addEventListener() {} } });
let news = { plan: null, thinking: false }; const sent = [], said = [], timers = [];
globalThis.setTimeout = f => timers.push(f); globalThis.clearTimeout = () => {};
globalThis.fetch = async (url, options) => { if (options) sent.push([url, JSON.parse(options.body)]); return { ok: true, status: 200, json: async () => structuredClone(url === 'api/me' ? { accounts: true, role: 'child' } : news) }; };
require(path.join(web, 'faces.js')); require(path.join(web, 'family.js'));
const settle = () => new Promise(done => setImmediate(done));
const next = async value => { news = value; await timers.at(-1)(); await settle(); };
const steps = done => [['16:00', 'snack', 'Snack'], ['16:20', 'homework', 'Maths'], ['17:30', 'sport', 'Football']].map(([start, kind, title], i) => ({ start, minutes: 15, kind, title, done: i < done }));
let day = '2027-01-04', clock = '16:05'; globalThis.localNow = () => `${day}T${clock}`;

(async () => {
  await family.ready; family.language('en');
  let calling = false, called = 0, chosen;
  family.start({ announce: async (...words) => { said.push(words); }, free: () => true, calling: () => calling, call: () => called++, feel() {}, language: code => { chosen = code; } });
  await settle();
  const plan = (status, done = 0) => ({ thinking: false, plan: { id: 1, day: '2027-01-04', status, title: 'A calm day', steps: steps(done) } });
  assert.equal($('plan-home-next').textContent, 'Tell Elvo about your day'); assert.equal($('plan-talk').hidden, false);
  $('plan-home').onclick(); assert.equal($('plan').hidden, false); assert.equal(talk.inert, true); $('plan-talk').onclick(); assert.equal(called, 1); assert.equal($('plan').hidden, true); assert.equal(talk.inert, false);
  await next({ plan: null, thinking: false, language: 'fr' }); assert.equal(chosen, 'fr'); // the parent chose it
  await next({ plan: null, thinking: true }); assert.equal($('plan-badge').textContent, '💭');

  await next(plan('proposed')); // a path to look at, with nothing to press yet
  assert.equal($('plan-path').children.length, 4); assert.equal($('plan-path').all().filter(e => e.tag === 'button').length, 0); assert.equal($('plan-home-next').textContent, 'Waiting for a yes');

  await next(plan('approved', 1)); // the first step is done, and the second begins at 16:20
  assert.equal($('plan-home-next').textContent, 'Next: Maths, 16:20'); assert.equal($('plan-count').textContent, '⭐ 1/3'); assert.equal($('plan-stars').children.filter(star => star.className === 'won').length, 1);
  assert.deepEqual($('plan-path').children.map(li => li.className), ['won', 'here', '', 'cup']);
  clock = '16:25'; await next(plan('approved', 1)); assert.equal($('plan-home-next').textContent, 'Now: Maths, 16:20');
  await $('plan-path').querySelector('.did').onclick(); assert.deepEqual(sent.at(-1), ['api/step', { plan: 1, step: 1, done: true }]); assert.equal($('plan-count').textContent, '⭐ 2/3');
  await next(plan('approved', 3)); assert.equal($('plan-badge').textContent, '🏆'); assert.match($('plan-path').lastChild.className, /won-cup/); assert.equal($('plan-home-next').textContent, 'All done, superstar!');

  day = '2027-01-03'; await next(plan('approved')); // for tomorrow: it can be seen, but not finished today
  assert.equal($('plan-home-next').textContent, 'Tomorrow: Snack, 16:00'); assert.equal($('plan-path').all().filter(e => e.tag === 'button').length, 0); assert.match($('plan-state').textContent, /tomorrow/);
  day = '2027-01-04'; await next(plan('declined')); assert.equal($('plan-path').hidden, true); assert.equal($('plan-talk').hidden, false);

  calling = true; $('stage').dataset.view = 'call'; await next(plan('approved')); // Elvo tells it once
  await next(plan('approved')); assert.deepEqual(said.filter(words => words[0] === 'plan_yes'), [['plan_yes', 'First: Snack.']]); assert.equal($('plan').hidden, false); assert.equal(talk.inert, false);
  for (const code of ['fr', 'ar', 'hi']) { family.language(code); assert.doesNotMatch($('plan-home-next').textContent + $('plan-state').textContent + $('plan-path').textContent, /undefined/); }
  console.log('The plan of the child works.');
})().catch(error => { console.error(error); process.exit(1); });
