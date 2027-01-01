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
  const node = () => ({ connect: other => other, disconnect() {}, start() {}, stop() {}, gain: { value: 1, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, getFloatTimeDomainData(out) { page.wave?.(out); } });
  class AudioContext {
    constructor() { this.state = blocked ? 'suspended' : 'running'; this.currentTime = 0; this.sampleRate = 48000; this.audioWorklet = { addModule: async () => {} }; log.sound = this; }
    resume() { if (this.allowed) { this.state = 'running'; this.onstatechange?.(); } return Promise.resolve(); }
    createAnalyser() { return node(); } createGain() { return node(); } createOscillator() { return node(); } createBiquadFilter() { return node(); } createMediaStreamSource() { return node(); }
    createBufferSource() { return Object.assign(node(), { start() { if (!page.talking) setImmediate(() => this.onended?.()); } }); } // page.talking: the voice goes on until it is stopped
    async decodeAudioData() { return { duration: 1 }; }
  }
  const character = new Proxy({ gestures: ['wave'], gesture: name => log.gestures.push(name), followMouth: shape => { log.mouth = shape; } }, { get: (all, name) => all[name] ?? (name === 'then' ? undefined : () => {}) });
  const documents = { hidden: false, documentElement: new Element(), getElementById: $, createElement: () => new Element(), querySelector: () => new Element(), querySelectorAll: () => [], addEventListener: listen };
  const reply = body => ({ ok: true, status: 200, json: async () => structuredClone(body), body: new Response(`${JSON.stringify({ audio: 'AAAA', format: 'file', mouths: [] })}\n`).body });
  const world = {
    console, structuredClone, URL: { createObjectURL: () => 'blob:' }, Blob: class {}, URLSearchParams, AbortController, TextDecoder, TextEncoder, TextDecoderStream, AudioContext, performance: page.wave ? { now: () => page.time } : performance, atob, Uint8Array, Float32Array, setImmediate, innerWidth: 1000, innerHeight: 800,
    crypto: globalThis.crypto, AudioWorkletNode: class { constructor() { this.port = {}; log.tape = this.port; } }, Date: class extends Date { static now() { return now(); } }, matchMedia: () => ({ matches: false }), location: { search: '' }, requestAnimationFrame: work => { work(0); return 0; }, party() {}, createCharacter: async () => character,
    setTimeout: (work, ms) => { if (ms >= 60000) return 0; const timer = setTimeout(work, ms > 1000 ? 20 : 0); timers.push(timer); return timer; }, clearTimeout, setInterval: (work, ms) => { log.every ??= {}; log.every[ms] = work; return ms; }, clearInterval() {},
    navigator: { language: 'en-GB', permissions: { query: async () => ({ get state() { return page.mic || 'prompt'; }, addEventListener: (_, work) => { log.turned = work; } }) }, mediaDevices: { getUserMedia: async () => { log.opened++; if (page.refused) throw Object.assign(new Error('no'), { name: page.refused }); return { getTracks: () => [{ stop() { log.stopped++; }, enabled: true }] }; } } },
    localStorage: { getItem: key => page.device?.[key] ?? null, setItem(key, value) { if (page.device) page.device[key] = value; } }, sessionStorage: { getItem: key => storage[key] ?? null, setItem: (key, value) => { storage[key] = String(value); }, removeItem: key => { delete storage[key]; } },
    document: documents, addEventListener: listen, removeEventListener: (name, work) => { listeners[name] = (listeners[name] || []).filter(one => one !== work); },
    family: { ready: Promise.resolve({ accounts: true, role: 'child', languages: ['en', 'fr'] }), language() {}, now: () => '2027-01-04T16:00', hurry() {}, ended() {}, start() {}, active: (...all) => active.push(all), askFeeling(done) { done({ text: 'I feel good', mood: 'happy' }); return true; }, ...(page.device && { askMic: (allow, done) => { log.windows = (log.windows || 0) + 1; log.allow = allow; log.done = done; return true; }, askSound: (play, stop, done) => { log.sounds = (log.sounds || 0) + 1; Object.assign(log, { play, stop, heard: done }); return true; } }), hello: async () => { log.hellos++; return { parts: [{ text: 'Hi Lina!', fixed: false }], mood: 'happy', feeling: 'happy' }; } },
    buttons: { draw() {}, picture: () => '', you: () => '', say() {}, language() {} }, play: { start() {} },
    fetch: async (url, options = {}) => {
      const body = options.body && typeof options.body === 'string' ? JSON.parse(options.body) : null;
      if (url.endsWith('.json')) return { json: async () => JSON.parse(read(url)) };
      if (url === 'api/listen' && page.listen) return page.listen(options, reply);
      if (url === 'api/status') return reply({ riva_animation: true, languages: ['en', 'fr', 'ar'], voice: 'x', live: Boolean(page.listen) });
      if (url === 'api/speak') { spoken.push(body.text); return reply({}); }
      if (url === 'api/chat') { asked.push(body); if (page.busy-- > 0) return { ok: false, status: 429, json: async () => ({ error: 'I need a little rest.' }) }; if (page.thinking) return new Promise(() => {}); return reply({ text: 'The Moon is far away.', mood: 'happy', board: '' }); }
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

// How long the child waits after its last word until Elvo thinks about it, in milliseconds. `parts` are [milliseconds, loudness] of a pretend voice, 0 is a gap.
// The words come 330 ms after the end of live listening, and 1500 ms after the whole sound, as measured with the real service. `late` is the time between two looks at the microphone.
async function waited(parts, { late = 50, others = 0 } = {}) {
  const length = parts.reduce((sum, [ms]) => sum + ms, 0), end = 2500 + length, page = { time: 0 }, coming = [], reads = [];
  const loud = ms => { let at = ms - 2500; for (const [long, level] of parts) { if (at >= 0 && at < long) return level; at -= long; } return 0; };
  const sample = i => { const ms = i / 48, voice = pitch => ((i * pitch / 48000) % 1 - 0.5); return loud(ms) * voice(260) + (ms > 2500 ? others * voice(130) : 0) + (i * 7919 % 101 / 101 - 0.5) * 0.001; };
  page.wave = out => { const from = Math.floor(page.time * 48) - out.length; for (let i = 0; i < out.length; i++) out[i] = sample(from + i); };
  page.listen = ({ headers, signal }, reply) => {
    const live = headers['X-Talk'], last = headers['X-End']; if (last === 'drop') return reply({}); if (!live || last) reads.push(live ? 'live' : 'whole');
    return new Promise((done, fail) => { coming.push([page.time + (!live ? 1500 : last ? 330 : 60), () => done(reply(!live || last ? { text: 'I like dogs', language: 'English' } : {}))]); signal?.addEventListener('abort', () => fail(new Error('aborted'))); });
  };
  const visited = await visit({}, { page }); await visited.call(); let taped = 0;
  while (!visited.asked.length && page.time < end + 8000) {
    page.time += late; for (; (taped + 2048) / 48 <= page.time; taped += 2048) visited.log.tape.onmessage({ data: Float32Array.from({ length: 2048 }, (_, i) => sample(taped + i)) });
    for (const one of coming.filter(([at]) => at <= page.time)) { coming.splice(coming.indexOf(one), 1); one[1](); } await settle(3); visited.log.every[50](); await settle(3);
  }
  visited.leave(); return [page.time - end, reads.at(-1)];
}

(async () => {
  // Elvo hears the end of the words fast: one word, many short gaps, a busy computer where the page runs late, and a television behind the child
  const gaps = Array.from({ length: 11 }, (_, i) => [300, i % 2 ? 0 : 0.5]);
  for (const [parts, most, how] of [[[[400, 0.5]], 550], [gaps, 750], [gaps, 840, { late: 140 }], [[[900, 0.5]], 880, { others: 0.06 }]]) { // with another voice nothing is read before the pause is over
    const [ms, way] = await waited(parts, how); assert(ms > 300 && ms <= most, `the child waits ${ms} ms, ${JSON.stringify(how)}`); assert.equal(way, 'live');
  }

  // Everything that Elvo says in a call can be read: the line in a long silence, and when the AI is busy, which Elvo says in a friendly way instead of showing the problem
  { const lines = JSON.parse(read('lines.json')), page = {}, one = await visit({}, { page }); await one.call(); const begun = one.chat().length;
    for (let i = 0; i < 950; i++) one.log.every[50](); await settle(); assert.deepEqual(one.chat().slice(begun), [lines.waiting.en[0]]); assert.equal(one.$('answer').textContent, lines.waiting.en[0]);
    page.busy = 1; const warn = console.warn; console.warn = () => {}; await one.type('Why is it dark?'); await one.wait(30); await settle(); console.warn = warn;
    assert.deepEqual([one.chat().slice(-2), one.spoken.at(-1), one.$('call-note').textContent], [['Why is it dark?', lines.sorry.en[0]], lines.sorry.en[0], '']);
    page.busy = 1; await one.type('Why?'); await settle(); assert.match(one.$('call-note').textContent, /little rest/); // the second time the problem is shown
    await one.type('Why is it dark?'); await settle(); assert.deepEqual(one.chat().slice(-1), ['The Moon is far away.']); one.leave(); }
  // A voice without mouth shapes still moves the mouth, by its loudness, and a quiet moment closes it
  { const page = { talking: true, level: 0.2, wave: out => out.fill(page.level), time: 0 }, one = await visit({}, { page }); await one.call(); await settle();
    assert.equal(typeof one.log.mouth, 'function'); assert.notEqual(one.log.mouth(), 'closed'); page.level = 0; assert.equal(one.log.mouth(), 'closed'); one.leave(); }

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
  { const page = await visit({}); page.$('language').children.find(one => one.dataset.name === 'fr').onclick(); await page.call(); await page.type('Je veux apprendre les couleurs'); await page.wait(400); await settle();
    const talk = JSON.parse(page.leave().call); assert.equal(talk.lang, 'fr'); assert.equal(talk.lesson.id, 'colours');
    const board = JSON.parse(read('lessons.json')).lessons.find(one => one.id === 'colours'), at = 1, next = await visit({ call: JSON.stringify({ ...talk, lesson: { ...talk.lesson, from: board.steps.fr.length - 1, at } }) }); await next.wait(30);
    assert.equal(next.$('board').hidden, false); assert.equal(next.$('board-text').textContent, board.exercises[at].board); assert.equal(next.$('choices').children.length, board.exercises[at].choices.length); assert.equal(JSON.parse(next.leave().call).lang, 'fr'); }

  // Still ringing: it rings again, and the feeling that was tapped is not lost
  { const page = await visit({}); page.$('start').onclick(); const next = await visit(page.leave()); await next.wait(80); await settle(); assert(next.inCall()); assert.deepEqual(next.chat(), ['I feel good', 'Hi Lina!']); assert.deepEqual(next.active, [[0, true]]); next.leave(); }

  // A browser that plays no sound before a tap: a big button, and it goes after a tap anywhere
  { const page = await visit({}); await page.call(); const next = await visit(page.leave(), { blocked: true }); await next.wait(30); assert(next.inCall()); assert.equal(next.$('go-on').hidden, false);
    next.log.sound.allowed = true; next.fire('click'); assert.equal(next.$('go-on').hidden, true); assert.equal(next.log.sound.state, 'running'); next.leave(); }

  // After more than 5 minutes away the microphone does not open by surprise, and the pages inside screens.html keep out of it
  { const page = await visit({}); await page.call(); const kept = page.leave().call; const late = await visit({ call: kept }, { now: () => Date.now() + 6 * 60000 }); assert(!late.inCall()); assert.deepEqual([late.log.opened, late.storage.call], [0, undefined]); late.leave();
    const framed = await visit({ call: kept }, { page: { framed: true } }); assert(!framed.inCall()); framed.leave(); const broken = await visit({ call: '{' }); assert(!broken.inCall()); broken.leave(); }
  // Elvo asks for the microphone once: not again after a yes, not when the browser already allows it, and after "Later" only on the next visit
  { const device = { sound: 'yes' }, tab = {}, look = async (page, storage = tab) => { const one = await visit(storage, { page }); one.leave(); return one; };
    const one = await look({ device }); assert.equal(one.log.windows, 1); assert.equal(one.log.opened, 0); assert.equal(await one.log.allow(), true); assert.deepEqual([one.log.opened, one.log.stopped, device.mic], [1, 1, 'yes']); // it is closed again until the call
    for (const mic of ['prompt', 'granted']) assert.equal((await look({ device, mic }, {})).log.windows, undefined); assert.equal((await look({ device, mic: 'denied' }, {})).log.windows, 1);
    const fresh = { sound: 'yes' }; assert.equal((await look({ device: fresh, mic: 'granted' }, {})).log.windows, 1); // also when the browser allows it already
    const no = await look({ device: fresh, refused: 'NotAllowedError' }); assert.equal(await no.log.allow(), 'closed'); for (const [refused, mic, kind] of [['NotAllowedError', 'denied', 'blocked'], ['NotFoundError', 'prompt', 'missing'], ['NotReadableError', 'prompt', 'busy']]) assert.equal(await (await look({ device: {}, refused, mic }, {})).log.allow(), kind); assert.equal(fresh.mic, undefined);
    no.log.done(); assert.equal((await look({ device: fresh })).log.windows, undefined); assert.equal((await look({ device: fresh }, {})).log.windows, 1);
    // A call: the window comes first, and the browser is asked only after the yes. After "Later" the child types and the browser does not ask
    { const device = { sound: 'yes' }, page = await visit({ 'mic-later': 'yes' }, { page: { device } }); await page.call(); assert.deepEqual([page.log.windows, page.log.opened, page.inCall()], [1, 0, false]); page.log.done(); await page.wait(80); await settle();
      assert.deepEqual([page.inCall(), page.log.opened, page.$('typing').hidden], [true, 0, false]); page.$('end').onclick();
      await page.call(); assert.equal(page.log.windows, 2); assert.equal(await page.log.allow(), true); page.log.done(); await page.wait(80); await settle(); assert.deepEqual([page.inCall(), page.log.opened, page.$('typing').hidden], [true, 2, true]);
      page.$('end').onclick(); await page.call(); assert.deepEqual([page.log.windows, page.inCall()], [2, true]); page.leave(); // Safari may still say "prompt" after a yes: not asked twice in one visit

      const again = await visit({}, { page: { device, mic: 'granted' } }); await again.call(); assert.deepEqual([again.log.windows, again.inCall()], [undefined, true]); again.leave(); } // never again
    // The sound is asked after the microphone, until the first yes, and before a call too
    { const device = {}, page = await visit({}, { page: { device } }); assert.equal(page.log.sounds, undefined); await page.log.allow(); page.log.done(); assert.equal(page.log.sounds, 1);
      page.log.play(); await page.wait(60); await settle(); assert.deepEqual(page.spoken.slice(-1), [JSON.parse(read('lines.json')).hello.en[0]]); page.log.stop(); page.log.heard(false); assert.equal(device.sound, undefined);
      page.$('start').onclick(); assert.deepEqual([page.log.windows, page.log.sounds, page.inCall()], [1, 2, false]); page.log.heard(true); await page.wait(80); await settle(); assert.deepEqual([device.sound, page.inCall()], ['yes', true]); page.leave();
      const again = await visit({}, { page: { device, mic: 'granted' } }); assert.equal(again.log.sounds, undefined); again.$('hear').onclick(); assert.equal(again.log.sounds, 1); again.leave(); // the button asks again after a yes
      const closed = await visit({ 'mic-later': 'yes' }, { page: { device: {} } }); assert.deepEqual([closed.log.windows, closed.log.sounds], [undefined, 1]); closed.leave(); } // a reload after "Later"
    { const page = { refused: 'NotAllowedError', mic: 'denied' }, one = await visit({}, { page }); await one.call(); assert.equal(one.$('typing').hidden, false); assert.match(one.$('call-note').textContent, /cannot hear you/); // turned on during the call: Elvo hears at once
      page.refused = ''; page.mic = 'granted'; await one.log.turned(); await settle(); assert.deepEqual([one.$('typing').hidden, one.$('call-note').textContent], [true, '']); one.leave(); }
    const calling = await visit({}, { page: { device: { mic: 'yes', sound: 'yes' }, mic: 'granted' } }); await calling.call(); const back = await visit(calling.leave(), { page: { device: {} } }); assert(back.inCall()); assert.equal(back.log.windows, undefined); back.leave(); }
  assert.match(read('login.html'), /sessionStorage\.removeItem\('call'\)/); // the chat of one child is never shown to the next one
  console.log('A refresh does not end the call.'); process.exit(0);
})().catch(error => { console.error(error); process.exit(1); });
