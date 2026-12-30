// Run with: node tests/parent.test.js. Draws the parent page on a pretend page, without a browser.
const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const web = path.join(__dirname, '../web'), html = fs.readFileSync(path.join(web, 'parent.html'), 'utf8');
class Element {
  constructor(tag = 'div') { Object.assign(this, { tag, children: [], dataset: {}, attributes: {}, vars: {}, text: '', hidden: false, className: '' }); this.style = { setProperty: (k, v) => { this.vars[k] = v; } }; this.classList = { toggle() {}, add() {}, remove() {} }; }
  set textContent(value) { this.text = String(value); this.children = []; }
  get textContent() { return this.text + this.children.map(child => child.textContent).join(' '); }
  set innerHTML(value) { this.html = value; }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = items; }
  setAttribute(name, value) { this.attributes[name] = value; }
  removeAttribute(name) { delete this.attributes[name]; }
  addEventListener() {} showModal() { this.open = true; } close() { this.open = false; } scrollIntoView() { this.seen = true; }
  querySelectorAll(tag) { return this.children.flatMap(e => [...(e.tag === tag ? [e] : []), ...e.querySelectorAll(tag)]); }
  get lastChild() { return this.children.at(-1); }
}
const ids = {}, parts = {}, sent = [], addresses = [];
for (const [, id] of html.matchAll(/ id="([^"]+)"/g)) { assert(!ids[id], `two of ${id}`); ids[id] = new Element(); }
const $ = id => { assert(ids[id], `parent.html has no ${id}`); return ids[id]; };
const texts = [...new Set([...html.matchAll(/data-t="([^"]+)"/g)].map(found => found[1]))].map(name => Object.assign(new Element(), { dataset: { t: name } }));
Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-GB' }, configurable: true });
Object.assign(globalThis, { localStorage: { getItem: () => null, setItem() {} }, history: { replaceState: (...all) => addresses.push(all[2]) }, scrollTo() {}, location: { href: 'http://localhost/', hash: '', replace(page) { throw new Error(`left for ${page}`); } }, setTimeout: () => 0, clearTimeout() {},
  document: { documentElement: {}, getElementById: $, createElement: tag => new Element(tag), querySelectorAll: name => name === '[data-t]' ? texts : [], querySelector: name => { const part = name.replace('#profile .', ''); assert(html.includes(`class="part ${part}"`), name); return parts[part] ??= new Element(); }, addEventListener() {} } });
const progress = [['2026-12-29', 2, 4], ['2026-12-30', 0, 0], ['2026-12-31', 0, 0], ['2027-01-01', 0, 0], ['2027-01-02', 3, 3], ['2027-01-03', 0, 2], ['2027-01-04', 1, 4]].map(([day, done, total]) => ({ day, done, total }));
const page = { account: 'demo', has_pin: true, language: 'en', languages: ['en', 'fr', 'ar'], sample: false, today: '2027-01-04', plan: null, thinking: false, moods: [], alerts: [], progress,
  profile: { name: 'Lina', age: 7, language: 'en', home: '16:00', bed: '20:15', likes: 'horses', avoid: '', homework: [{ title: 'Read', due: '2027-01-05' }, { title: 'Late', due: '2027-01-02' }], sports: [], exams: [{ title: 'Maths', date: '2027-01-10' }, { title: 'Old', date: '2026-12-01' }] } };
globalThis.fetch = async (url, options) => { if (options) sent.push([url, JSON.parse(options.body)]); return { ok: true, status: 200, json: async () => structuredClone(url === 'api/me' ? { accounts: true, role: 'parent' } : page) }; };
require(path.join(web, 'faces.js')); globalThis.localNow = () => '2027-01-04T16:05'; require(path.join(web, 'parent.js'));
const settle = async () => { for (let i = 0; i < 5; i++) await new Promise(done => setImmediate(done)); };

(async () => {
  await settle();
  assert.equal($('problem').textContent, ''); assert.equal($('page').hidden, false);
  // The menu
  const views = ['today', 'child', 'progress', 'settings'], open = () => views.filter(name => !$(`view-${name}`).hidden && $(`go-${name}`).attributes['aria-current'] === 'page').join();
  assert.equal(open(), 'today'); assert.equal($('hello').textContent, "Lina's day"); assert.equal($('dot-today').hidden, true);
  $('go-settings').onclick(); assert.equal(open(), 'settings'); assert.equal($('hello').textContent, 'Settings'); assert.equal(addresses.at(-1), '#settings');
  $('go-child').onclick(); assert.equal(open(), 'child'); assert.equal($('hello').textContent, 'My child');
  assert.deepEqual(['today', 'week', 'homework', 'exam'].map(name => $(`count-${name}`).textContent), ['None', '6 / 13', '1', 'Sun, Jan 10']);
  $('tile-week').onclick(); assert.equal(open(), 'progress'); $('tile-homework').onclick(); assert.equal(open(), 'child');
  // My child
  assert.equal($('child-name').textContent, 'Lina'); assert.equal($('child-age').textContent, '7 years old'); assert.equal($('sample').hidden, true); assert.deepEqual(['homework', 'sports', 'exams'].map(list => $(`list-${list}`).textContent), ['Read due Tue, Jan 5 Late due Sat, Jan 2', 'Nothing yet', 'Maths Sun, Jan 10 Old Tue, Dec 1']);
  assert.deepEqual($('details').children.map(box => box.children.map(e => e.textContent)), [['Likes', 'horses'], ['Topics Elvo should avoid', 'Not filled in yet'], ['Home from school', '16:00'], ['Bedtime', '20:15']]);
  $('edit-child').onclick(); assert($('profile').open); assert.equal($('p-name').value, 'Lina'); assert(!parts.homework); for (const list of ['homework', 'sports', 'exams']) { $(`edit-${list}`).onclick(); assert(parts[list].seen); }
  $('p-likes').value = 'space'; await $('profile-form').onsubmit({ preventDefault() {} });
  assert.equal(sent[0][0], 'api/parent/profile'); assert.deepEqual([sent[0][1].profile.likes, sent[0][1].profile.age, $('profile').open], ['space', 7, false]); assert.deepEqual(sent[0][1].profile.homework, page.profile.homework);
  // Progress
  const bars = $('bars').children.map(li => li.children[0]);
  assert.equal($('progress-text').textContent, '6 of 13 steps finished in the last 7 days'); assert.equal($('progress-box').hidden, false);
  assert.deepEqual(bars.map(bar => bar.children[0].textContent), ['2/4', '', '', '', '3/3', '0/2', '1/4']);
  assert.deepEqual(bars.map(bar => [bar.children[1].vars['--high'], bar.children[1].vars['--done']]), [[1, .5], [0, 0], [0, 0], [0, 0], [.75, 1], [.5, 0], [1, .25]]);
  assert.deepEqual(bars.map(bar => bar.className), [...Array(6).fill('bar'), 'bar now']);
  bars[4].onpointerenter(); assert.match($('progress-text').textContent, /^Saturday.*: 3 of 3 steps finished$/); bars[4].onpointerleave(); assert.match($('progress-text').textContent, /^6 of 13/);
  for (const e of texts) assert.notEqual(e.textContent, 'undefined', e.dataset.t);
  // What needs the parent gets a dot
  for (const row of page.progress) row.done = row.total = 0;
  Object.assign(page, { has_pin: false, moods: [{ mood: 'sad', summary: '', at: 1 }], plan: { id: 1, day: page.today, status: 'proposed', title: 'A day', reason: 'Why', steps: [] } });
  await $('profile-form').onsubmit({ preventDefault() {} }); await settle();
  assert.equal($('progress-box').hidden, true); assert.equal($('dot-today').hidden, false); assert.equal($('dot-settings').hidden, false); assert.equal($('count-week').textContent, 'None');
  assert.equal($('lately').children.length, 1); assert.equal(open(), 'child'); // it stays on the open part
  // A browser in French gets the page in French, and every text exists in it
  navigator.language = 'fr-FR'; page.progress[0].total = 2; delete require.cache[require.resolve(path.join(web, 'parent.js'))]; require(path.join(web, 'parent.js')); await settle();
  assert.equal($('hello').textContent, 'La journée de Lina'); assert.match($('progress-text').textContent, /^0 étape/);
  for (const e of texts) assert.notEqual(e.textContent, 'undefined', e.dataset.t);
  console.log('The parent page works.');
})().catch(error => { console.error(error); process.exitCode = 1; });
