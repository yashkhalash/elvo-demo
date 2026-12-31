// Run with: node tests/call.test.js. A refresh of the page does not end a call, only the button End does. Runs the real app.js on a pretend page, without a browser.
const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const web = path.join(__dirname, '../web'), read = file => fs.readFileSync(path.join(web, file), 'utf8'), html = read('index.html');
const settle = async (n = 30) => { for (let i = 0; i < n; i++) await new Promise(done => setImmediate(done)); };

class Element {
  constructor(id = '') { Object.assign(this, { id, children: [], dataset: {}, attributes: {}, text: '', value: '', hidden: false, className: '', offsetTop: 0, scrollHeight: 0, offsetHeight: 0, clientHeight: 0 }); this.style = { setProperty() {} }; const names = this.names = new Set(); this.classList = { add: n => names.add(n), remove: n => names.delete(n), toggle: (n, on = !names.has(n)) => { names[on ? 'add' : 'delete'](n); }, contains: n => names.has(n) }; }
  set textContent(value) { this.text = String(value); this.children = []; } get textContent() { return this.text + this.children.map(child => child.textContent).join(' '); }
  append(...items) { for (const item of items) { item.remove?.(); item.parentNode = this; this.children.push(item); } }
  insertBefore(item) { this.append(item); } replaceChildren(...items) { this.children = []; this.append(...items); }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(child => child !== this); }
  setAttribute(name, value) { this.attributes[name] = value; } getAttribute(name) { return this.attributes[name] ?? null; }
  get lastElementChild() { return this.children.at(-1); } get firstElementChild() { return this.children[0] ?? new Element(); } get parentElement() { return this.parentNode ??= new Element(); }
  addEventListener() {} focus() {} showModal() {} close() {} querySelector() { return new Element(); } getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100 }; }
}

// One visit of the page. `storage` is what the tab keeps, `blocked` is a browser that plays no sound before a tap.
async function visit(storage, { blocked = false, page = {}, now = Date.now } = {}) {
  const ids = {}, listeners = {}, asked = [], spoken = [], active = [], timers = [], log = { opened: 0, stopped: 0, hellos: 0, gestures: [] };
  for (const [, id] of html.matchAll(/ id="([^"]+)"/g)) ids[id] = new Element(id);
  for (const id of ['call', 'controls', 'typing', 'board', 'go-on']) ids[id].hidden = true;
  ids.stage.dataset.view = 'home';
  const $ = id => { assert(ids[id], `index.html has no ${id}`); return ids[id]; }, listen = (name, work) => { (listeners[name] ??= []).push(work); };
  const fire = (name, event = { target: { closest: () => null } }) => { for (const work of [...listeners[name] || []]) work(event); };
  const node = () => ({ connect: other => other, disconnect() {}, start() {}, stop() {}, gain: { value: 1, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, getFloatTimeDomainData() {} });
  class AudioContext {
    constructor() { this.state = blocked ? 'suspended' : 'running'; this.currentTime = 0; this.sampleRate = 48000; this.audioWorklet = { addModule: async () => {} }; log.sound = this; }
    resume() { if (this.allowed) { this.state = 'running'; this.onstatechange?.(); } return Promise.resolve(); }
    createAnalyser() { return node(); } createGain() { return node(); } createOscillator() { return node(); } createBiquadFilter() { return node(); } createMediaStreamSource() { return node(); }
    createBufferSource() { return Object.assign(node(), { start() { if (!page.talking) setImmediate(() => this.onended?.()); } }); } // page.talking: the voice goes on until it is stopped
    async decodeAudioData() { return { duration: 1 }; }
  }
  const character = new Proxy({ gestures: ['wave'], gesture: name => log.gestures.push(name) }, { get: (all, name) => all[name] ?? (name === 'then' ? undefined : () => {}) });
  const documents = { hidden: false, documentElement: new Element(), getElementById: $, createElement: () => new Element(), querySelector: () => new Element(), querySelectorAll: () => [], addEventListener: listen };
  const reply = body => ({ ok: true, status: 200, json: async () => structuredClone(body), body: new Response(`${JSON.stringify({ audio: 'AAAA', format: 'file', mouths: [] })}\n`).body });
  const world = {
    console, structuredClone, URL: { createObjectURL: () => 'blob:' }, Blob: class {}, URLSearchParams, AbortController, TextDecoder, TextEncoder, TextDecoderStream, AudioContext, performance, atob, Uint8Array, Float32Array, setImmediate, innerWidth: 1000, innerHeight: 800,
    AudioWorkletNode: class { constructor() { this.port = {}; } }, Date: class extends Date { static now() { return now(); } }, matchMedia: () => ({ matches: false }), location: { search: '' }, requestAnimationFrame: work => { work(0); return 0; }, party() {}, createCharacter: async () => character,
    setTimeout: (work, ms) => { if (ms >= 60000) return 0; const timer = setTimeout(work, ms > 1000 ? 20 : 0); timers.push(timer); return timer; }, clearTimeout, setInterval: (work, ms) => { log.every ??= {}; log.every[ms] = work; return ms; }, clearInterval() {},
    navigator: { language: 'en-GB', mediaDevices: { getUserMedia: async () => { log.opened++; return { getTracks: () => [{ stop() { log.stopped++; }, enabled: true }] }; } } },
    localStorage: { getItem: () => null, setItem() {} }, sessionStorage: { getItem: key => storage[key] ?? null, setItem: (key, value) => { storage[key] = String(value); }, removeItem: key => { delete storage[key]; } },
    document: documents, addEventListener: listen, removeEventListener: (name, work) => { listeners[name] = (listeners[name] || []).filter(one => one !== work); },
    family: { ready: Promise.resolve({ accounts: true, role: 'child', languages: ['en', 'fr'] }), language() {}, now: () => '2027-01-04T16:00', hurry() {}, ended() {}, start() {}, active: (...all) => active.push(all), askFeeling(done) { done({ text: 'I feel good', mood: 'happy' }); return true; }, hello: async () => { log.hellos++; return { parts: [{ text: 'Hi Lina!', fixed: false }], mood: 'happy', feeling: 'happy' }; } },
    buttons: { draw() {}, picture: () => '', you: () => '', say() {}, language() {} }, play: { start() {} },
    fetch: async (url, options = {}) => {
      const body = options.body && typeof options.body === 'string' ? JSON.parse(options.body) : null;
      if (url.endsWith('.json')) return { json: async () => JSON.parse(read(url)) };
      if (url === 'api/status') return reply({ riva_animation: true, languages: ['en', 'fr', 'ar'], voice: 'x' });
      if (url === 'api/speak') { spoken.push(body.text); return reply({}); }
      if (url === 'api/chat') { asked.push(body); if (page.thinking) return new Promise(() => {}); return reply({ text: 'The Moon is far away.', mood: 'happy', board: '' }); }
      throw new Error(`asked for ${url}`);
    },
  };
  world.window = world.globalThis = world.self = world; world.top = page.framed ? {} : world; vm.createContext(world);
  for (const file of ['lessons.js', 'app.js']) vm.runInContext(read(file).replace("typeof window === 'undefined' ? globalThis : window", 'globalThis'), world, { filename: file });
  await settle();
  return { $, log, asked, spoken, active, fire, storage, inCall: () => !$('call').hidden, chat: () => $('log').children.map(line => line.textContent.trim()), wait: ms => new Promise(done => setTimeout(done, ms)),
    async call() { $('start').onclick(); await this.wait(80); await settle(); },
    leave() { fire('pagehide'); for (const timer of timers) clearTimeout(timer); return storage; }, type(text) { $('question').value = text; $('ask').onsubmit({ preventDefault() {} }); return settle(); } };
}

(async () => {
  // A call with a chat is refreshed: the same call goes on
  const first = await visit({}); assert(!first.inCall()); await first.call(); assert(first.inCall()); assert.deepEqual(first.chat(), ['I feel good', 'Hi Lina!']);
  assert.deepEqual(first.active, [[0, true]]); first.$('type').onclick(); await first.type('Tell me about the moon'); assert.equal(first.asked.length, 1);
  for (let i = 0; i < 70; i++) first.log.every[1000](); first.$('question').value = 'and the st'; const chat = first.chat(), clock = first.$('clock').textContent; assert.equal(clock, '1:10'); assert.equal(chat.length, 4);
  const second = await visit(first.leave()); assert(second.inCall()); assert.deepEqual(second.chat(), chat); assert.equal(second.$('clock').textContent, '1:11');
  assert.equal(second.$('typing').hidden, false); assert.equal(second.$('question').value, 'and the st'); assert.equal(second.log.opened, 1); assert.equal(second.$('go-on').hidden, true);
  assert.deepEqual([second.log.hellos, second.active.length, second.asked.length, second.spoken], [0, 0, 0, []]); // no new hello, not a second talk for the parent, and nothing is asked or bought again
  await second.type('Is it cold?'); assert.deepEqual(second.asked[0].messages.map(one => one.text), ['I feel good', 'Hi Lina!', 'Tell me about the moon', 'The Moon is far away.', 'Is it cold?']); // Elvo remembers the talk

  // End finishes it: the next refresh shows the home page
  second.$('end').onclick(); assert(!second.inCall()); assert.equal(second.log.stopped, 1); const third = await visit(second.leave()); assert(!third.inCall()); assert.equal(third.log.opened, 0); third.leave();

  // The answer that was still on the way is asked for again, once
  { const page = await visit({}, { page: { thinking: true } }); await page.call(); await page.type('Why is the sky blue?'); assert.equal(page.asked.length, 1);
    const next = await visit(page.leave()); assert.deepEqual([next.asked.length, next.asked[0].messages.at(-1).text], [1, 'Why is the sky blue?']); assert.equal(next.chat().at(-1), 'The Moon is far away.'); next.leave(); }

  // A sentence that was cut off is said again, and a muted microphone stays off
  { const page = await visit({}); await page.call(); page.$('mute').onclick(); const talk = JSON.parse(page.leave().call); assert.equal(talk.saying, null); assert.equal(talk.muted, true);
    const next = await visit({ call: JSON.stringify({ ...talk, saying: { text: 'Hi Lina!', fixed: false } }) }); assert.deepEqual(next.spoken, ['Hi Lina!']); assert.equal(next.$('mute').attributes['aria-pressed'], 'true'); assert.deepEqual(next.chat(), page.chat()); next.leave(); }
  { const page = await visit({}, { page: { talking: true } }); await page.call(); assert.equal(JSON.parse(page.leave().call).saying.text, 'Hi Lina!'); }

  // The language of the call and the lesson with its exercise
  { const page = await visit({}); await page.call(); page.$('tongue').onclick(); assert.equal(page.$('tongue').textContent, 'Français'); await page.type('Je veux apprendre les couleurs'); await page.wait(400); await settle();
    const talk = JSON.parse(page.leave().call); assert.equal(talk.lang, 'fr'); assert.equal(talk.lesson.id, 'colours');
    const board = JSON.parse(read('lessons.json')).lessons.find(one => one.id === 'colours'), at = 1, next = await visit({ call: JSON.stringify({ ...talk, lesson: { ...talk.lesson, from: board.steps.fr.length - 1, at } }) }); await next.wait(30);
    assert.equal(next.$('tongue').textContent, 'Français'); assert.equal(next.$('board').hidden, false); assert.equal(next.$('board-text').textContent, board.exercises[at].board); assert.equal(next.$('choices').children.length, board.exercises[at].choices.length); next.leave(); }

  // Still ringing: it rings again, and the feeling that was tapped is not lost
  { const page = await visit({}); page.$('start').onclick(); const next = await visit(page.leave()); await next.wait(80); await settle(); assert(next.inCall()); assert.deepEqual(next.chat(), ['I feel good', 'Hi Lina!']); assert.deepEqual(next.active, [[0, true]]); next.leave(); }

  // A browser that plays no sound before a tap: a big button, and it goes after a tap anywhere
  { const page = await visit({}); await page.call(); const next = await visit(page.leave(), { blocked: true }); await next.wait(30); assert(next.inCall()); assert.equal(next.$('go-on').hidden, false);
    next.log.sound.allowed = true; next.fire('click'); assert.equal(next.$('go-on').hidden, true); assert.equal(next.log.sound.state, 'running'); next.leave(); }

  // After more than 5 minutes away the microphone does not open by surprise, and the pages inside screens.html keep out of it
  { const page = await visit({}); await page.call(); const kept = page.leave().call; const late = await visit({ call: kept }, { now: () => Date.now() + 6 * 60000 }); assert(!late.inCall()); assert.deepEqual([late.log.opened, late.storage.call], [0, undefined]); late.leave();
    const framed = await visit({ call: kept }, { page: { framed: true } }); assert(!framed.inCall()); framed.leave(); const broken = await visit({ call: '{' }); assert(!broken.inCall()); broken.leave(); }
  assert.match(read('login.html'), /sessionStorage\.removeItem\('call'\)/); // the chat of one child is never shown to the next one
  console.log('A refresh does not end the call.'); process.exit(0);
})().catch(error => { console.error(error); process.exit(1); });
