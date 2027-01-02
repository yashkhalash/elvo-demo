// Run with: node tests/buttons.test.js. The pictures and words on the buttons of the child's page, without a browser.
const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const web = path.join(__dirname, '../web'), html = fs.readFileSync(path.join(web, 'index.html'), 'utf8');
const element = (name, value) => ({ dataset: { [name]: value }, attributes: {}, setAttribute(key, text) { this.attributes[key] = text; } });
const found = ['pic', 'word', 'say', 'hint'].flatMap(name => [...html.matchAll(new RegExp(` data-${name}="([^"]+)"`, 'g'))].map(match => element(name, match[1])));
globalThis.document = { querySelectorAll: selector => found.filter(e => Object.keys(e.dataset).some(name => selector.includes(`[data-${name}]`))) };
require(path.join(web, 'faces.js')); require(path.join(web, 'buttons.js'));

buttons.draw();
const pictures = found.filter(e => e.dataset.pic);
assert.deepEqual([...new Set(pictures.map(e => e.dataset.pic))].sort(), ['bye', 'end', 'hold', 'hush', 'lessons', 'more', 'mute', 'path', 'plan', 'raise', 'send', 'sound', 'start', 'type', 'voice', 'zoom']);
for (const e of pictures) {
  assert.doesNotMatch(e.innerHTML, /undefined/); const action = ['mute', 'voice', 'type', 'more', 'zoom', 'hold', 'raise', 'hush', 'end', 'send', 'sound', 'bye', 'start', 'lessons', 'path'].includes(e.dataset.pic); // under a call, in the chat and at the foot of the home page: the action alone
  assert.equal(/peek\/bare\.webp/.test(e.innerHTML), !action, e.dataset.pic);
  for (const [, file] of e.innerHTML.matchAll(/src="([^"]+)"/g)) assert(fs.existsSync(path.join(web, file)), file);
  assert.match(e.innerHTML, /<svg/, e.dataset.pic);
}
const lights = pictures.flatMap(e => [...e.innerHTML.matchAll(/ id="(.+?)"/g)].map(match => match[1])); assert.equal(new Set(lights).size, lights.length);

const feelings = [...MOOD_NAMES, 'tired', 'worried', 'frustrated', 'discouraged'].map(moodFace);
assert.equal(new Set(feelings.map(face => face.replace(/\w+\d+(?=["')])/g, ''))).size, 9, 'every feeling looks different');
for (const face of feelings) { const [, file] = face.match(/<image href="([^"]+)"/); assert(fs.existsSync(path.join(web, file)), 'the head of Elvo'); assert.doesNotMatch(face, /undefined/); }

const steps = Object.keys(PLAN_KINDS), plan = [...steps, 'thinking', 'waiting', 'trophy', 'plan', 'report'].map(buttons.picture); // My plan
for (const html of plan) { assert.match(html, /peek\/bare\.webp/); assert.match(html, /<svg/); assert.doesNotMatch(html, /undefined/); for (const [, file] of html.matchAll(/src="([^"]+)"/g)) assert(fs.existsSync(path.join(web, file)), file); }
assert.equal(new Set(plan.map(html => html.replace(/\w+\d+(?=["')])/g, ''))).size, 12, 'every step looks different'); assert.match(buttons.step({ kind: 'unknown' }), /<svg/);
const icons = STEP_ICONS.map(icon => buttons.step({ icon, kind: 'homework' })); // what a step is about
for (const html of icons) { assert.match(html, /peek\/bare\.webp/); assert.doesNotMatch(html, /undefined/); }
assert.equal(new Set([...plan, ...icons].map(html => html.replace(/\w+\d+(?=["')])/g, ''))).size, 12 + STEP_ICONS.length);
// In a call five buttons are seen. The others are behind "More", and they are closed until the child opens them
{ const bar = html.match(/<div class="bar">[^]*?<div class="extras" id="extras" hidden>/)[0], ids = [...bar.matchAll(/<button[^>]* id="(\w+)"/g)].map(found => found[1]); assert.deepEqual(ids, ['type', 'voice', 'mute', 'more', 'end']);
  assert.deepEqual([...html.match(/id="extras" hidden>[^]*?<\/div>/)[0].matchAll(/<button[^>]* id="(\w+)"/g)].map(found => found[1]), ['hold', 'raise', 'hush', 'zoom']); }
const server = fs.readFileSync(path.join(__dirname, '../store.py'), 'utf8').match(/ICONS = \{[^]*?\n\}/)[0]; assert.deepEqual([...server.matchAll(/^ {4}"(\w+)":/gm)].map(found => found[1]).sort(), [...STEP_ICONS].sort());
const plain = html => html.replace(/\w+\d+(?=["')])/g, ''); assert.equal(plain(buttons.step({ icon: '"><b>', kind: 'snack' })), plain(buttons.step({ kind: 'snack' })));
for (const page of ['index.html', 'parent.html']) assert.match(fs.readFileSync(path.join(web, page), 'utf8'), /src="faces\.js"[^]*src="buttons\.js"/, page);

const names = Object.keys(buttons.WORDS.en).sort();
for (const code of ['en', 'fr', 'ar']) assert.deepEqual(Object.keys(buttons.WORDS[code]).sort(), names, code);
const shown = () => found.filter(e => !e.dataset.pic).map(e => e.textContent ?? e.placeholder ?? e.attributes['aria-label']);
buttons.language('ar'); assert(shown().every(text => /\p{Script=Arabic}/u.test(text)), shown().join());
const hold = found.find(e => e.dataset.word === 'hold'); buttons.language('fr'); buttons.say(hold, 'letgo'); assert.equal(hold.textContent, 'Lâche pour envoyer');
buttons.language('hi'); assert.equal(hold.textContent, 'Let go to send'); // the languages without words of their own get English
for (const name of ['app.js', 'index.html']) for (const [, word] of fs.readFileSync(path.join(web, name), 'utf8').matchAll(/buttons\.say\(\$\('[^']+'\), \w+ \? '(\w+)'/g)) assert(names.includes(word), word);
console.log('The buttons work.');
