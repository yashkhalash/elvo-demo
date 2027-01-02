// Run with: node tests/login.test.js. The PIN of the child on the sign-in page, without a browser.
const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../web/login.html'), 'utf8'), script = html.match(/<script>([^]*?)<\/script>/)[1];
const all = [], asked = [], flying = [];
class Element {
  constructor() { const names = this.names = new Set(); Object.assign(this, { children: [], value: '', dataset: {}, style: { setProperty() {} }, text: '', listeners: {} }); all.push(this);
    this.classList = { add: name => names.add(name), remove: name => names.delete(name), contains: name => names.has(name), toggle: (name, on = !names.has(name)) => on ? names.add(name) : names.delete(name) }; }
  set className(value) { value.split(' ').forEach(name => this.names.add(name)); }
  set textContent(value) { this.text = value; } get textContent() { return this.text + this.children.map(child => child.textContent).join(''); }
  set innerHTML(value) { this.markup = value; this.children = Array.from({ length: value.split('<i>').length - 1 }, () => new Element()); }
  append(...more) { this.children.push(...more); } remove() { this.gone = true; } focus() { page.activeElement = this; } blur() {} setAttribute() {} setSelectionRange() {} addEventListener() {}
  getBoundingClientRect() { return { left: 10, top: 20, width: 30, height: 40 }; } animate(frames) { flying.push(this); const run = {}; setTimeout(() => run.onfinish?.()); return run; }
}
const ids = {}, page = { getElementById: id => ids[id] ??= new Element(), createElement: () => new Element(), documentElement: new Element(), body: new Element(), querySelectorAll: () => [], activeElement: new Element() };
const world = { document: page, navigator: { language: 'fr-FR' }, URLSearchParams, EYE: '', party() {}, namedFiles: () => [], fileUrl: file => file, innerWidth: 800, innerHeight: 600, console, setTimeout, clearTimeout, history: { replaceState() {} }, localStorage: { getItem: () => 'demo', setItem() {} }, sessionStorage: { removeItem() {} },
  location: { search: '', hash: '#child', replace: to => { world.went = to; } }, matchMedia: () => world.calm, calm: { matches: false }, fetch: async (url, options) => { if (options?.body) asked.push([url, JSON.parse(options.body)]); return { ok: false, status: options?.body ? 401 : 200, json: async () => options?.body ? { error: 'That PIN is not right.' } : { accounts: true } }; } };
vm.runInNewContext(script, world);

(async () => {
  const pin = ids.pin, pad = ids.pad.children, key = name => pad.find(b => b.textContent === name), stars = () => ids.slots.children.map(slot => slot.names.has('full') ? '*' : slot.names.has('next') ? '>' : '.').join('');
  assert.equal(stars(), '>...');
  key('7').onclick(); assert.deepEqual([pin.value, stars(), key('7').names.has('hit'), flying.length], ['7', '*>..', true, 1]); assert.equal(flying[0].textContent, '7');
  pin.value = '72'; pin.oninput(); assert.deepEqual([stars(), key('2').names.has('hit'), flying.length], ['**>.', true, 2]); // on a keyboard the same key moves
  key('⌫').onclick(); assert.deepEqual([pin.value, stars(), key('⌫').names.has('hit'), flying.length], ['7', '*>..', true, 2]); // nothing flies when a digit goes away
  pin.value = '7x'; pin.oninput(); assert.deepEqual([pin.value, flying.length], ['7', 2]); // a letter is no digit
  assert.doesNotMatch(ids.slots.markup, /\d{4}|text>/); // the stars never tell a digit
  world.calm.matches = true; key('1').onclick(); assert.deepEqual([stars(), flying.length], ['**>.', 2]); // less movement: the star comes without the flight
  key('4').onclick(); assert.equal(asked.length, 0); key('2').onclick(); assert.equal(stars(), '****');
  await new Promise(done => setTimeout(done, 30)); assert.equal(JSON.stringify(asked), JSON.stringify([['api/child/login', { name: 'demo', pin: '7142' }]])); // the fourth digit opens the door
  assert.deepEqual([pin.value, stars(), ids.problem.textContent], ['', '>...', 'That PIN is not right.']); // a wrong PIN: the stars are gone
})().then(() => console.log('The PIN works.'), error => { console.error(error); process.exit(1); });
