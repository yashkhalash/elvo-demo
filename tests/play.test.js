// The toys of the child's home page, with pretend elements: node tests/play.test.js
const assert = require('node:assert/strict'), path = require('node:path');
class Element {
  constructor(tag = 'div') {
    Object.assign(this, { tagName: tag.toUpperCase(), children: [], className: '', style: { setProperty() {} }, own: '', on: {}, attributes: {} });
    this.classList = { add: name => { this.className += ` ${name}`; }, remove: name => { this.className = this.className.replace(` ${name}`, ''); } };
  }
  get textContent() { return this.children.length ? this.children.map(c => (typeof c === 'string' ? c : c.textContent)).join('') : this.own; }
  set textContent(text) { this.children = []; this.own = text; }
  append(...more) { for (const e of more) { this.children.push(e); if (e.tagName) e.parent = this; } }
  prepend(...more) { this.children.unshift(...more); }
  replaceChildren(...more) { this.children = []; this.append(...more); }
  replaceWith(e) { const all = this.parent.children; all[all.indexOf(this)] = e; e.parent = this.parent; }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, run) { this.on[name] = run; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 10, height: 10 }; }
  animate() {}
  remove() { const all = this.parent.children; all.splice(all.indexOf(this), 1); }
}
const parties = [], moves = [], waiting = [];
let place = 'home', tones = 0;
Object.assign(globalThis, { document: { createElement: tag => new Element(tag) }, innerWidth: 1200, innerHeight: 900, matchMedia: () => ({ matches: false }) });
require(path.join(__dirname, '..', 'web', 'faces.js')); globalThis.party = (x, y, count) => parties.push(count);
globalThis.AudioContext = class { constructor() { this.currentTime = 0; } createOscillator() { tones++; throw new Error('no speaker here'); } };
globalThis.setTimeout = run => waiting.push(run);
require(path.join(__dirname, '..', 'web', 'play.js'));

const title = text => { const e = new Element('h1'); e.textContent = text; play.title(e); return e; }, words = e => e.children.filter(c => c.tagName);
const english = title('Meet Elvo'), arabic = title('تعرّف على إلفو');
assert.equal(english.textContent, 'Meet Elvo'); assert.equal(english.attributes['aria-label'], 'Meet Elvo');
assert.deepEqual(words(english).map(word => word.children.length), [4, 4], 'every letter jumps');
assert.equal(arabic.textContent, 'تعرّف على إلفو'); assert.deepEqual(words(arabic).map(word => word.children.length), [1, 1, 1], 'Arabic letters stay joined');

const ids = [moodFace('happy'), moodFace('happy'), PLAY_PICTURES.butterfly('#fff', '#fff')].flatMap(drawing => [...drawing.matchAll(/ id="(.+?)"/g)].map(found => found[1]));
assert.equal(new Set(ids).size, ids.length, 'each drawing has its own light');

const actor = new Element();
play.start({ actor, place: () => place, cheer: () => moves.push('cheer'), laugh: () => moves.push('laugh'), smile: () => moves.push('smile') });
const layer = actor.children.find(e => e.className === 'play'), toys = name => layer.children.filter(e => e.className.startsWith(`toy-${name}`));
assert.deepEqual(['balloon', 'flower', 'butterfly'].map(name => toys(name).length), [5, 5, 2]);

for (let i = 1; i <= 5; i++) {
  const balloon = toys('balloon')[0];
  balloon.onclick(); balloon.onclick(); // the second tap finds nothing to pop
  assert.equal(moves.length, i === 5 ? 1 : 0, 'Elvo cheers at the fifth balloon');
  waiting.splice(0).forEach(run => run());
  assert.equal(toys('balloon').length, 5, 'a new balloon comes'); assert.ok(!toys('balloon').includes(balloon));
}
toys('flower')[0].onclick(); assert.match(toys('flower')[0].className, /singing/);

const tap = (x, target = 'CANVAS') => { actor.on.pointerdown({ clientX: 100, clientY: 100 }); actor.on.click({ clientX: x, clientY: 100, target: { tagName: target, animate() {} } }); };
moves.length = 0; tap(100); tap(100); assert.deepEqual(moves, ['laugh', 'cheer']);
tap(180); tap(100, 'BUTTON'); assert.equal(moves.length, 2, 'turning the 3D Elvo is not a tap');
assert.ok(tones > 0, 'the toys can be heard at home');
place = 'call'; tones = 0; moves.length = 0; tap(100); toys('flower')[0].onclick(); toys('butterfly')[0].onclick();
assert.deepEqual(moves, ['smile']); assert.equal(tones, 0, 'the microphone of a call must not hear the toys');
place = ''; parties.length = 0; moves.length = 0; tap(100); toys('balloon')[0].onclick();
assert.equal(moves.length + parties.length, 0, 'nobody plays while Elvo comforts the child');
// A tap on a cloud, and only there: rain for five seconds, once at a time, and Elvo takes the umbrella
{ const other = new Element(), stage = new Element(), sky = new Element(), clouds = [[100, 200], [600, 90]].map(([left, top]) => Object.assign(new Element('i'), { shaken: 0, animate() { this.shaken++; }, getBoundingClientRect: () => ({ left, top, right: left + 220, bottom: top + 64, width: 220, height: 64 }) }));
  let shelters = 0, has = true, clock = 0, frames = [], drawn = {}, noise = 0, under = 0; const all = [];
  const pen = new Proxy({}, { get: (_, name) => (...values) => { drawn[name] = (drawn[name] || 0) + 1; if (name === 'moveTo' && values[0] > 300 && values[0] < 750 && values[1] > 400) under++; for (const value of values) assert.ok(Number.isFinite(value), `${name} ${values}`); }, set: () => true });
  document.createElement = tag => { const e = new Element(tag); if (tag === 'canvas') { e.getContext = () => pen; all.push(e); } return e; };
  Object.defineProperty(globalThis, 'performance', { value: { now: () => clock }, configurable: true }); globalThis.requestAnimationFrame = run => frames.push(run);
  AudioContext.prototype.createBuffer = () => { noise++; throw new Error('no speaker here'); };
  const seconds = n => { for (let i = 0; i < n * 60; i++) { clock += 1000 / 60; for (const run of frames.splice(0)) run(clock); } }, big = { left: 0, top: 0, right: 1200, bottom: 900, width: 1200, height: 900 };
  stage.getBoundingClientRect = other.getBoundingClientRect = Element.prototype.getBoundingClientRect = () => big;
  other.querySelector = () => ({ getBoundingClientRect: () => big }); sky.querySelectorAll = () => clouds; moves.length = waiting.length = 0; place = 'home';
  play.start({ actor: other, stage, sky, onElvo: x => x > 400 && x < 800, place: () => place, shelter: () => { shelters++; return has; }, cheer() {}, laugh: () => moves.push('laugh'), smile() {} });
  const touch = (x, y, tagName = 'CANVAS', fits = true, moved = 0) => { const event = { clientX: x, clientY: y, target: { tagName, matches: () => fits, animate() {} } }; for (const e of [other, stage]) e.on.pointerdown({ clientX: x - moved, clientY: y }); other.on.click(event); stage.on.click(event); };
  const wet = () => clouds.filter(cloud => / wet/.test(cloud.className)).length, dry = () => { waiting.splice(0).forEach(run => run()); };
  touch(500, 300); assert.deepEqual([sky.children.length, moves.length], [0, 1], 'Elvo laughs, and it does not rain');
  touch(100, 700); touch(180, 230, 'BUTTON', false); touch(180, 230, 'CANVAS', true, 50); assert.deepEqual([sky.children.length, moves.length], [0, 1], 'not on the ground, a button or while turning');
  touch(100, 100); touch(350, 230); touch(900, 40, 'MAIN'); assert.deepEqual([sky.children.length, shelters], [0, 0], 'the sky beside a cloud brings no rain');
  touch(180, 170); touch(120, 230); assert.equal(sky.children.length, 1, 'one shower at a time'); assert.deepEqual([shelters, wet(), clouds.map(cloud => cloud.shaken).join()], [1, 2, '1,0'], 'the round top of a cloud is the cloud too'); assert.equal(noise, 1);
  assert.equal(all.length, 2, 'one sheet behind Elvo and one for the umbrella'); assert.ok(all.every(sheet => sheet.className === 'drops')); assert.ok(other.children.includes(all[1]));
  seconds(0.7); assert.ok(drawn.lineTo > 1000, 'it rains'); assert.ok(under > 50, 'also where Elvo stands, until the umbrella is open'); seconds(1); assert.ok(drawn.arc > 100, 'drops jump up'); under = 0; seconds(2.7); assert.equal(under, 0, 'dry below the umbrella'); seconds(0.8); drawn = {}; seconds(0.8); const late = drawn.lineTo || 0; drawn = {}; seconds(0.5); assert.equal(drawn.lineTo || 0, 0, `the last drops have fallen, ${late} before`);
  dry(); assert.deepEqual([sky.children.length, wet(), other.children.includes(all[1])], [0, 0, false]); frames = []; assert.equal(moves.length, 1, 'beside Elvo is not Elvo');
  has = false; place = 'call'; tones = noise = 0; touch(180, 230, 'MAIN'); assert.deepEqual([sky.children.length, shelters, all.length], [1, 2, 3], 'the 3D Elvo has no umbrella'); assert.deepEqual(clouds.map(cloud => cloud.shaken), [2, 0]); assert.equal(tones + noise, 0, 'silent in a call'); under = 0; seconds(2.5); assert.ok(under > 500, 'nothing keeps the 3D Elvo dry');
  dry(); place = ''; touch(180, 230); assert.equal(sky.children.length, 0); }
console.log('play ok');
