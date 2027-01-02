// Run with: node tests/words.test.js. The words of Elvo on a pretend page: they come with the voice, and leave after it.
const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const web = path.join(__dirname, '../web'), lines = JSON.parse(fs.readFileSync(path.join(web, 'lines.json')));
class Element {
  constructor(text = '') { this.text = text; this.vars = {}; this.style = { setProperty: (name, value) => { this.vars[name] = value; } }; this.names = new Set(); this.children = []; this.classList = { add: (...all) => all.forEach(n => this.names.add(n)), remove: (...all) => all.forEach(n => this.names.delete(n)), toggle: (n, on) => this.names[on ? 'add' : 'delete'](n), contains: n => this.names.has(n) }; }
  set className(all) { this.names.clear(); all.split(' ').forEach(n => this.names.add(n)); } set textContent(text) { this.text = text; this.children = []; } get textContent() { return this.text + this.children.map(one => one.textContent).join(''); }
  replaceChildren(...all) { this.text = ''; this.children = all; } with(name) { return this.children.filter(one => one.names.has(name)).map(one => one.textContent).join(' '); }
}
let timers = [], beats = new Set();
Object.assign(globalThis, { window: globalThis, document: { createElement: () => new Element(), createTextNode: text => new Element(text), head: { append() {} } }, setTimeout: work => timers.push(work), setInterval: work => { beats.add(work); return work; }, clearInterval: work => beats.delete(work) });
require(path.join(web, 'character.js')); require(path.join(web, 'words.js'));
const { show, follow, clear, wordsOf, startsOf } = spokenWords, late = () => { const now = timers; timers = []; now.forEach(work => work()); };

// The real recording of the first line on the home page: "Elvo" and "I'm" come after the pauses before them
const hi = lines.invite.en[0];
const mouths = [[0, 'closed'], [0.048, 'kk'], [0.138, 'aa'], [0.487, 'rr'], [0.738, 'closed'], [1.087, 'aa'], [1.198, 'closed'], [1.288, 'aa'], [1.857, 'll'], [2.058, 'closed'], [2.428, 'aa'], [3.618, 'oo'], [3.857, 'closed']];
const starts = startsOf(wordsOf(hi), mouths, 4.1), said = hi.split(' '); assert.equal(starts.length, said.length);
assert(Math.abs(starts[said.indexOf("I'm")] - 1.087) < 0.15, `${starts}`); assert(Math.abs(starts[3 + 1] - 2.428) < 0.2, `${starts}`); assert(starts.every((at, i) => !i || at > starts[i - 1]));

let now = -0.1; const box = new Element(), voice = { time: () => now, end: () => 4.1, mouths: () => mouths }, tick = () => beats.forEach(work => work());
let end = follow(box, hi, voice); assert.equal(box.textContent, hi, 'the place is kept, so the bubble does not jump'); assert.equal(box.with('heard'), ''); assert.equal(box.with('soon'), hi);
now = 0.1; tick(); assert.equal(box.with('heard'), 'Hi'); assert.equal(box.with('now'), 'Hi'); assert.deepEqual(box.children[0].children.map(i => [i.textContent, i.vars['--n']]), [['H', '0.00'], ['i', '0.50']]); assert.equal(box.vars['--open'], 1, 'the mouth is open');
now = 0.9; tick(); assert.equal(box.vars['--open'], 0, 'a pause'); now = 1.2; tick(); assert.equal(box.with('heard'), "Hi there! I'm"); assert.equal(box.with('now'), "I'm"); assert.equal(box.children[4].vars['--long'], '0.27s', 'its letters do not wait for the pause');
now = 4; tick(); assert.equal(box.with('heard'), hi); end(true); assert.equal(beats.size, 0); assert.equal(box.textContent, hi, 'the last words stay a moment'); late(); assert(box.classList.contains('leaving')); late(); assert.equal(box.textContent, ''); assert(!box.classList.contains('leaving'));

// New words while the old ones leave: nothing old takes them away
now = 0; end = follow(box, hi, voice); end(true); now = -0.1; const second = follow(box, 'Hello again!', voice); late(); late(); assert.equal(box.textContent, 'Hello again!'); end(true); late(); assert.equal(box.textContent, 'Hello again!');
second(false); late(); late(); assert.equal(box.textContent, '', 'the child interrupts, and they leave at once'); clear(box);

// A long answer comes in pieces, none of them long or with one word alone, also in Arabic with its vowel marks
for (const text of [...Object.values(lines).flatMap(group => Object.values(group).flat()), 'One very long sentence that goes on and on about the sun, the moon, the stars and every planet that turns around them in the dark and quiet sky.']) {
  const { words } = wordsOf(text); assert.equal(words.map(one => one.word).join(' '), text.split(/\s+/).join(' '));
  const pieces = Object.values(Object.groupBy(words, one => one.piece)).map(all => all.map(one => one.word).join(' ')); assert(pieces.every(piece => piece.length <= 75 && (piece.includes(' ') || /^\S+[.!?؟]$/.test(piece) && /[.!?؟]$/.test(pieces[pieces.indexOf(piece) - 1] ?? '.'))), JSON.stringify(pieces));
}
now = 0; const long = 'I love animals, stories and funny jokes! Tap the purple button and pick one! Then we talk.'; end = follow(box, long, { time: () => now, end: () => 9, mouths: () => [[0, 'aa'], [9, 'closed']] }); assert.equal(box.textContent, 'I love animals, stories and funny jokes!'); now = 5; tick(); assert.match(box.textContent, /^Tap the purple/); end(true); late(); late();

{ const arabic = new Element(); show(arabic, 'مرحبا Elvo!'); assert.deepEqual(arabic.children.filter(one => one.names.has('spoken')).map(one => one.children.length), [0, 5], 'joined letters stay together'); }
// The question how the child feels: each name belongs to its face, in the order of the window, in every language
globalThis.PLAN_KINDS ??= {}; for (const text of Object.values(lines.feel_ask).flat()) {
  const names = spokenWords.namesOf(text), { words } = wordsOf(text); assert.deepEqual([...new Set(names)].sort((a, b) => a - b), [-1, 0, 1, 2, 3, 4], text); assert.equal(names[0], -1); assert.equal(names.at(-1), -1); assert.equal(words.filter((_, i) => names[i] === 0).length, 1);
}
{ const heard = []; now = -1; const stop = spokenWords.each(hi, voice, word => heard.push(word)); tick(); now = 0.1; tick(); tick(); now = 1.2; tick(); assert.deepEqual(heard, [0, 2]); stop(); assert.equal(beats.size, 0); }
// Without a voice all words are there and stay. On the board they stay too, and only the word of now is marked
show(box, hi); assert.equal(box.with('heard'), hi); late(); assert.equal(box.textContent, hi);
now = 1.2; end = follow(box, hi, voice, true); assert.equal(box.with('soon'), ''); assert.equal(box.with('now'), "I'm"); end(true); late(); late(); assert.equal(box.textContent, hi); assert.equal(box.children.length, 0);
{ const one = new box.constructor(); spokenWords.show(one, hi); assert(!one.classList.contains('long')); spokenWords.show(one, 'A long answer without a voice. '.repeat(5)); assert(one.classList.contains('long'), 'it may scroll'); spokenWords.show(one, hi); assert(!one.classList.contains('long')); }
console.log('The words come with the voice.');
