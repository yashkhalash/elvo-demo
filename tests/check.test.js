// Run with: node tests/check.test.js. The hidden captcha finds the right fingerprints, and the window that asks for the microphone.
const assert = require('node:assert'), crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path');
const web = path.join(__dirname, '../web'), { firstBits, solve } = require(path.join(web, 'check.js')), sha = text => crypto.createHash('sha256').update(text).digest().readUInt32BE(0);
for (const size of [0, 3, 55, 56, 63, 64, 65, 130]) assert.equal(firstBits('a'.repeat(size)), sha('a'.repeat(size)), `${size} letters`);
const puzzle = `1767000000.${'ab'.repeat(12)}.${'cd'.repeat(16)}`, answer = solve({ puzzle, parts: 3, bits: 10 }), numbers = answer.slice(puzzle.length + 1).split(',');
assert.equal(numbers.length, 3); numbers.forEach((n, part) => assert.equal(sha(`${puzzle}:${part}:${n}`) >>> 22, 0));

class Element {
  constructor() { Object.assign(this, { children: [], text: '', hidden: false, className: '' }); this.style = { setProperty() {} }; const has = name => this.className.split(' ').includes(name); this.classList = { add: name => { this.className += ` ${name}`; }, toggle: (name, on) => { this.className = this.className.split(' ').filter(one => one !== name).concat(on ? name : []).join(' '); }, contains: has }; }
  set textContent(value) { this.text = value; } get textContent() { return this.text; }
  append(...items) { this.children.push(...items); } insertAdjacentHTML(_, html) { this.face = html; } setAttribute() {} remove() { this.gone = true; } showModal() { this.open = true; } close() { this.open = false; this.onclose?.(); }
}
const body = new Element(), timers = [];
Object.assign(globalThis, { document: { body, createElement: () => new Element() }, addEventListener() {}, innerWidth: 400, innerHeight: 800, matchMedia: () => ({ matches: true }) }); globalThis.setTimeout = work => timers.push(work);
require(path.join(web, 'faces.js'));
(async () => {
  const words = { title: 'May I?', text: 'Say yes', stay: 'Yes', leave: 'Later', wait: 'Press Allow', done: 'Yay', again: 'Again', problems: { closed: 'Gone', blocked: 'Turn it on' } }; let answers = ['closed', true], asked = 0, closed = 0;
  assert(askMic(words, async () => { asked++; return answers.shift(); }, () => closed++)); assert.equal(askMic(words), false); // one window at a time
  const box = body.children.at(-1), [, title, , problem, buttons] = box.children, [yes] = buttons.children;
  assert.equal(asked, 0); await yes.onclick(); assert.deepEqual([problem.text, yes.text, yes.disabled, box.open], ['Gone', 'Again', false, true]); // a no explains what to do
  await yes.onclick(); assert.deepEqual([title.text, asked], ['Yay', 2]); timers.at(-1)(); assert.deepEqual([box.open, closed, box.gone], [false, 1, true]);
  assert(askMic(words, async () => true, () => closed++)); body.children.at(-1).children[4].children[1].onclick?.(); body.children.at(-1).close(); assert.equal(closed, 2);
  // Blocked in the browser: the help comes at once, and when the child turns it on there, Elvo goes on without a tap
  let turned; const permission = { state: 'denied', addEventListener: (_, work) => { turned = work; }, removeEventListener: () => { turned = null; } }; assert(askMic(words, async () => true, () => closed++, permission));
  const blocked = body.children.at(-1); assert.equal(blocked.children[3].text, 'Turn it on'); permission.state = 'granted'; turned(); await new Promise(done => setImmediate(done)); assert.equal(blocked.children[1].text, 'Yay'); timers.at(-1)(); assert.deepEqual([closed, turned], [3, null]);
  const allowed = { state: 'granted', addEventListener() {}, removeEventListener() {} }; assert(askMic({ ...words, short: 'Short' }, async () => true, () => closed++, allowed)); assert.equal(body.children.at(-1).children[2].text, 'Short'); body.children.at(-1).close(); assert.equal(closed, 4);
  // The sound: hello, no, help, hello again, yes
  const sounds = { title: 'Hear me?', text: 'Press', stay: 'Hello', leave: 'Later', listen: 'Listen', yes: 'Yes', no: 'No', done: 'Great', again: 'Once more', help: ['Louder', 'Turn on Sound'] }, log = [], answered = [];
  assert(askSound(sounds, () => log.push('play'), () => log.push('stop'), yes => answered.push(yes))); const ask = body.children.at(-1), [, head, , wrong, two] = ask.children, [left, right] = two.children; assert.deepEqual(log, []);
  left.onclick(); assert.deepEqual([left.text, right.text, log], ['Yes', 'No', ['play']]); assert(ask.classList.contains('speaking')); assert.match(left.face, /<svg/); right.onclick(); assert.deepEqual([wrong.text, left.text, right.text, log.at(-1)], ['Louder', 'Once more', 'Later', 'stop']); // one thing to try at a time, with a picture
  const how = ask.children[0].children.find(e => e.className === 'show-how'); assert(ask.classList.contains('helping')); assert.match(how.innerHTML, /grow/); left.onclick(); assert.equal(how.innerHTML, ''); right.onclick(); assert.equal(wrong.text, 'Turn on Sound'); assert.match(how.innerHTML, /slides/);
  left.onclick(); assert.equal(wrong.text, ''); left.onclick(); assert.equal(head.text, 'Great'); timers.at(-1)(); assert.deepEqual([answered, ask.open], [[true], false]);
  askSound(sounds, () => {}, () => {}, yes => answered.push(yes)); body.children.at(-1).children[4].children[1].onclick(); assert.deepEqual(answered, [true, false]); // Later
  log.length = 0; askSound(sounds, () => log.push('play'), () => {}, () => {}, true); assert.deepEqual(log, ['play']); body.children.at(-1).close(); // asked with a tap: hello at once
  const family = fs.readFileSync(path.join(web, 'family.js'), 'utf8'), lines = family.match(/^ {6}mic: \{.*problems: \{ later: .* closed: .* blocked: .* missing: .* busy: /gm); assert.equal(lines.length, 3); // in each language
  for (const line of family.match(/^ {6}mic: .*$/gm)) assert.doesNotMatch(line, /parent|والدي/); // the child does it alone
  assert.equal(family.match(/^ {6}sound: \{.*listen: .* yes: .* no: .* again: .* help: /gm).length, 3);
  console.log('The hidden captcha and the microphone window work.'); process.exit(0);
})().catch(error => { console.error(error); process.exit(1); });
