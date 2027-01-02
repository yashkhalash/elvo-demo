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
    createBuffer(_, length, sampleRate) { return { duration: length / sampleRate, length, sampleRate, copyToChannel() {}, getChannelData: () => new Float32Array(length) }; }
    createBufferSource() { return Object.assign(node(), { start(at) { (log.starts ??= []).push(at); if (!page.talking) setImmediate(() => this.onended?.()); } }); } // page.talking: the voice goes on until it is stopped
    async decodeAudioData() { return page.hello ? { duration: 1, length: 1000, sampleRate: 1000, getChannelData: () => Float32Array.from({ length: 1000 }, (_, i) => i < 500 ? 0.3 : 0) } : { duration: 1 }; } // half a second of voice, then silence
  }
  const character = new Proxy({ gestures: ['wave'], gesture: name => log.gestures.push(name), followMouth: shape => { log.mouth = shape; } }, { get: (all, name) => all[name] ?? (name === 'then' ? undefined : () => {}) });
  const documents = { hidden: false, documentElement: new Element(), getElementById: $, createElement: () => new Element(), createTextNode: text => { const one = new Element(); one.textContent = text; return one; }, querySelector: () => new Element(), querySelectorAll: () => [], addEventListener: listen };
  const reply = body => ({ ok: true, status: 200, json: async () => structuredClone(body), body: new Response(`${JSON.stringify({ audio: 'AAAA', format: 'file', mouths: [] })}\n`).body });
  const world = {
    console, structuredClone, URL: { createObjectURL: () => 'blob:' }, Blob: class {}, URLSearchParams, AbortController, TextDecoder, TextEncoder, TextDecoderStream, AudioContext, characterTiming: { timesOf: sentences => sentences.map((_, i) => [i, i + 1]) }, performance: page.wave ? { now: () => page.time } : performance, atob, Uint8Array, Float32Array, setImmediate, innerWidth: 1000, innerHeight: 800,
    crypto: globalThis.crypto, AudioWorkletNode: class { constructor() { this.port = {}; log.tape = this.port; } }, Date: class extends Date { static now() { return now(); } }, matchMedia: () => ({ matches: false }), location: { search: '' }, requestAnimationFrame: work => { work(0); return 0; }, party() {}, createCharacter: async () => character,
    setTimeout: (work, ms) => { if (ms >= 60000) return 0; const timer = setTimeout(work, ms > 1000 ? 20 : 0); timers.push(timer); return timer; }, clearTimeout, setInterval: (work, ms) => { log.every ??= {}; log.every[ms] = work; return ms; }, clearInterval() {},
    navigator: { language: 'en-GB', permissions: { query: async () => ({ get state() { return page.mic || 'prompt'; }, addEventListener: (_, work) => { log.turned = work; } }) }, mediaDevices: { getUserMedia: async () => { log.opened++; if (page.refused) throw Object.assign(new Error('no'), { name: page.refused }); return { getTracks: () => [{ stop() { log.stopped++; }, enabled: true }] }; } } },
    localStorage: { getItem: key => page.device?.[key] ?? null, setItem(key, value) { if (page.device) page.device[key] = value; }, removeItem(key) { delete page.device?.[key]; } }, sessionStorage: { getItem: key => storage[key] ?? null, setItem: (key, value) => { storage[key] = String(value); }, removeItem: key => { delete storage[key]; } },
    document: documents, addEventListener: listen, removeEventListener: (name, work) => { listeners[name] = (listeners[name] || []).filter(one => one !== work); },
    family: { ready: Promise.resolve({ accounts: true, role: 'child', languages: ['en', 'fr'] }), language() {}, showSound: yes => { log.soundOn = yes; }, now: () => '2027-01-04T16:00', hurry() {}, stepped: (...all) => { (log.stepped ??= []).push(structuredClone(all)); }, ran: info => { (log.ran ??= []).push(structuredClone(info)); }, busy: () => Boolean(page.busy), present: () => Boolean(page.gift), unwrap: text => Boolean(page.unwrap?.(text)), ended() {}, start() {}, active: (...all) => active.push(all), askFeeling(done, voice) { if (page.window) page.window(done, voice); else done({ text: 'I feel good', mood: 'happy' }); return true; }, ...(page.device && { askMic: (allow, done) => { log.windows = (log.windows || 0) + 1; log.allow = allow; log.done = done; return true; }, askSound: (play, stop, done) => { log.sounds = (log.sounds || 0) + 1; Object.assign(log, { play, stop, heard: done }); return true; } }), hello: async () => { log.hellos++; return page.hello || { parts: [{ text: 'Hi Lina!', fixed: false }], mood: 'happy', feeling: 'happy' }; } },
    buttons: { draw() {}, picture: () => '', you: () => '', say: (e, word) => { e.dataset.word = word; }, language() {} }, play: { start() {} },
    fetch: async (url, options = {}) => {
      const body = options.body && typeof options.body === 'string' ? JSON.parse(options.body) : null;
      if (url.endsWith('.json')) return { json: async () => JSON.parse(read(url)) };
      if (url === 'api/listen' && page.listen) return page.listen(options, reply);
      if (url === 'api/status') return reply({ riva_animation: true, languages: ['en', 'fr', 'ar'], voice: 'x', live: Boolean(page.listen) });
      if (url === 'api/speak') { spoken.push(body.text); return reply({}); }
      if (url === 'api/chat') { asked.push(body); if (page.busy-- > 0) return { ok: false, status: 429, json: async () => ({ error: 'I need a little rest.', wait: page.rest }) }; if (page.thinking) return new Promise(() => {}); if (page.slow) await new Promise(done => setTimeout(done, page.slow)); return reply({ text: 'The Moon is far away.', mood: 'happy', board: '', ...page.more }); }
      throw new Error(`asked for ${url}`);
    },
  };
  world.window = world.globalThis = world.self = world; world.top = page.framed ? {} : world; vm.createContext(world);
  for (const file of ['words.js', 'moods.js', 'lessons.js', 'app.js']) vm.runInContext(read(file).replace("typeof window === 'undefined' ? globalThis : window", 'globalThis'), world, { filename: file });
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

// What a whole call does with voices of different loudness: `parts` as above and how high the voice is, with the questions that Elvo got after each of them.
// page.sent gets the sound that was sent to be read while the child spoke, and page.at the times of the questions.
async function voices(parts, page = {}) {
  let taped = 0, level = 0, high = 260; page.time = 0; page.sent = []; page.at = [];
  const sample = i => level * ((i * high / 48000) % 1 - 0.5) + (i * 7919 % 101 / 101 - 0.5) * 0.001, asked = [];
  page.wave = out => { const from = Math.floor(page.time * 48) - out.length; for (let i = 0; i < out.length; i++) out[i] = sample(from + i); };
  page.listen = ({ headers, body }, reply) => { if (body?.getInt16) for (let i = 0; i < body.byteLength; i += 2) page.sent.push(body.getInt16(i, true) / 32767); return Promise.resolve(reply(headers['X-End'] === 'drop' || headers['X-Talk'] && !headers['X-End'] ? {} : { text: 'I like dogs', language: 'English' })); };
  const visited = await visit({}, { page }); await visited.call();
  for (const [ms, loud, pitch = 260] of [[3000, 0], ...parts]) {
    level = loud; high = pitch; const end = page.time + ms;
    while (page.time < end) { page.time += 50; for (; (taped + 2048) / 48 <= page.time; taped += 2048) visited.log.tape.onmessage({ data: Float32Array.from({ length: 2048 }, (_, i) => sample(taped + i)) }); visited.log.every[50](); await settle(6); if (visited.asked.length > page.at.length) page.at.push(page.time); }
    if (!loud) asked.push(visited.asked.length);
  }
  visited.leave(); return asked.slice(1);
}

(async () => {
  // Elvo answers the child, and not the people in the room, who are softer. A child who sits further away now is heard after a few tries, and one shout does not make the normal voice too soft
  const child = [[900, 0.5], [1500, 0]], far = [[900, 0.12], [1500, 0]];
  assert.deepEqual(await voices([...child, ...far, ...far, ...far, ...child]), [1, 1, 1, 1, 2]);
  assert.deepEqual(await voices([...child, [900, 0.16], [1500, 0], [900, 0.16], [1500, 0], [900, 0.16], [1500, 0]]), [1, 1, 1, 2]);
  assert.deepEqual(await voices([[900, 0.3], [1500, 0], [900, 0.9], [1500, 0], [900, 0.3], [1500, 0]]), [1, 2, 3]);
  // Somebody in the room who talks on and on is never let in: softer, or a man nearly as loud as the child. The child is still heard after it
  const again = (part, times) => Array.from({ length: times }, () => [part, [1000, 0]]).flat();
  assert.deepEqual(await voices([...child, ...again([1500, 0.12], 10), ...child]), [1, ...Array(10).fill(1), 2]);
  assert.deepEqual(await voices([...child, ...again([1500, 0.35, 120], 10), ...child]), [1, ...Array(10).fill(1), 2]);
  // A man who talks on when the child has finished: Elvo does not wait for his end, and his words are not sent
  { const page = {}; assert.deepEqual(await voices([[900, 0.5], [5000, 0.25, 120], [1500, 0]], page), [1]); assert(page.at[0] < 3900 + 900, `answered after ${page.at[0] - 3900} ms`);
const each = Array.from({ length: Math.floor(page.sent.length / 800) }, (_, i) => Math.sqrt(page.sent.slice(i * 800, i * 800 + 800).reduce((sum, x) => sum + x * x, 0) / 800)); // each 50 ms
    const end = each.findLastIndex(level => level > 0.1); assert(end >= 16 && each.slice(end - 15, end).every(level => level > 0.1), `all of the child: ${each}`); assert(each.length > end + 8 && each.slice(end + 8).every(level => level < 0.01), `nothing of him: ${each}`); }
  // He talks first, before the child has said anything: the louder child is the one from then on
  assert.deepEqual(await voices([[900, 0.2, 120], [1500, 0], ...child, ...again([1500, 0.25, 120], 5), ...child]), [1, 2, 2, 2, 2, 2, 2, 3]);
  // An excited child, higher and louder, is the same child
  assert.deepEqual(await voices([...child, [900, 0.6, 380], [1500, 0], [900, 0.45, 300], [1500, 0]]), [1, 2, 3]);
  // Elvo hears the end of the words fast: one word, many short gaps, a busy computer where the page runs late, and a television behind the child
  const gaps = Array.from({ length: 11 }, (_, i) => [300, i % 2 ? 0 : 0.5]);
  for (const [parts, most, how] of [[[[400, 0.5]], 550], [gaps, 750], [gaps, 840, { late: 140 }], [[[900, 0.5]], 880, { others: 0.06 }]]) { // with another voice nothing is read before the pause is over
    const [ms, way] = await waited(parts, how); assert(ms > 300 && ms <= most, `the child waits ${ms} ms, ${JSON.stringify(how)}`); assert.equal(way, 'live');
  }

  // In the window "How do you feel today?" the child may say it. The microphone is on only while the window is open, and not without the yes of the child
  const tells = async (text, { mic = 'yes', quiet = 0 } = {}) => {
    const picks = [], levels = []; let taped = 0, level = 0, window = null;
    const page = { time: 0, device: { ...(mic && { mic }), sound: 'yes' }, mic: mic ? 'granted' : 'prompt', window: (done, voice) => { window = { done, voice }; voice.begin(() => {}, { pick: (...all) => picks.push(JSON.parse(JSON.stringify(all))), level: loud => levels.push(loud) }); } };
    const sample = i => level * ((i * 260 / 48000) % 1 - 0.5) + (i * 7919 % 101 / 101 - 0.5) * 0.001;
    page.wave = out => { const from = Math.floor(page.time * 48) - out.length; for (let i = 0; i < out.length; i++) out[i] = sample(from + i); }; page.listen = (_, reply) => Promise.resolve(reply({ text, language: 'English' }));
    const one = await visit({}, { page }); one.$('start').onclick(); await settle(); await one.wait(20); await settle(); if (!mic) { one.log.done(false); await settle(); await one.wait(20); await settle(); }
    for (const [ms, loud] of [[2000 + quiet, 0], [700, 0.5], [1500, 0]]) { level = loud; const end = page.time + ms; while (page.time < end) { page.time += 50; for (; (taped + 2048) / 48 <= page.time; taped += 2048) one.log.tape?.onmessage({ data: Float32Array.from({ length: 2048 }, (_, i) => sample(taped + i)) }); one.log.every?.[50]?.(); await settle(3); } }
    await one.wait(20); await settle(); const { opened, stopped } = one.log; window.voice.stop(); const state = { picks, spoken: one.spoken, on: opened - stopped, off: one.log.opened - one.log.stopped, levels, asked: one.asked.length }; window.done(undefined); one.leave(); return state;
  };
  { const ask = JSON.parse(read('lines.json')), one = await tells("I'm happy!"); assert.equal(one.spoken[0], ask.feel_ask.en[0]); assert.deepEqual(one.picks, [['happy', { text: "I'm happy!", more: false }]]); assert.equal(one.asked, 0, 'no AI'); assert.deepEqual([one.on, one.off], [1, 0], 'the microphone goes off with the window'); assert(one.levels.some(loud => loud > 0)); assert.equal(one.levels.at(-1), null);
    assert.deepEqual((await tells('My brother hits me')).picks, [['', { text: 'My brother hits me', more: true }]]); assert.deepEqual((await tells('Just call')).picks, [['', null]]);
    const again = await tells('the weather tomorrow'); assert.deepEqual(again.picks, []); assert(again.spoken.includes(ask.feel_again.en[0])); assert.deepEqual((await tells('')).picks, []);
    const off = await tells("I'm happy!", { mic: '' }); assert.deepEqual([off.picks, off.on], [[], 0], 'after "Later" nothing is heard'); const late = await tells("I'm happy!", { quiet: 90000 }); assert.deepEqual([late.picks, late.on], [[], 0], 'not for ever'); }

  // The child says that a step of the workflow is done: the page marks it, and after the last one the gift comes instead of listening
  { const page = { more: { step: { plan: 1, step: 0, done: true }, gifts: [] } }, one = await visit({}, { page }); await one.call(); await one.type('I did it'); await settle();
    assert.deepEqual(JSON.parse(JSON.stringify(one.log.stepped)), [[{ plan: 1, step: 0, done: true }, []]]); assert.equal(one.asked.at(-1).lesson, undefined); one.leave(); }
  { const page = { unwrap: text => text === 'Open the gift' }, one = await visit({}, { page }); await one.call(); const before = one.asked.length; await one.type('Open the gift'); await settle(); assert.equal(one.asked.length, before, 'Elvo opens the gift without the AI'); await one.type('Hello'); await settle(); assert.equal(one.asked.length, before + 1); one.leave(); }
  { const running = { plan: 1, step: 0, left: 900, total: 900 }, page = { more: { running } }, one = await visit({}, { page }); await one.call(); await one.type("Let's start"); await settle(); assert.deepEqual(JSON.parse(JSON.stringify(one.log.ran)), [running]); one.leave(); } // the child began a step by voice
  { const page = { busy: true }, one = await visit({}, { page }); await one.call(); const begun = one.chat().length; for (let i = 0; i < 950; i++) one.log.every[50](); await settle(); assert.equal(one.chat().length, begun, 'the child works, so Elvo does not ask if it is there');
    page.busy = false; for (let i = 0; i < 950; i++) one.log.every[50](); await settle(); assert.equal(one.chat().length, begun + 1); one.leave(); }

  // Everything that Elvo says in a call can be read: the line in a long silence, and when the AI is busy, which Elvo says in a friendly way instead of showing the problem
  { const lines = JSON.parse(read('lines.json')), page = {}, one = await visit({}, { page }); await one.call(); const begun = one.chat().length;
    for (let i = 0; i < 950; i++) one.log.every[50](); await settle(); assert.deepEqual(one.chat().slice(begun), [lines.waiting.en[0]]); one.log.every[60](); assert.match(one.$('answer').textContent.replace(/ /g, ''), /^Takeyourtime\./); await one.wait(80); assert.equal(one.$('answer').textContent, '', 'the words leave when they are said');
    // The AI is busy for a moment: Elvo thinks a little more and asks again by itself. The child need not say it again
    const warn = console.warn, [think, other] = lines.thinking.en, [rest, still] = lines.tired.en, say = async text => { const before = one.asked.length; await one.type(text); await one.wait(60); await settle(); return one.asked.length - before; }; console.warn = () => {};
    Object.assign(page, { busy: 1, rest: 5 }); assert.equal(await say('Why is it dark?'), 2); assert.deepEqual(one.chat().slice(-3), ['Why is it dark?', think, 'The Moon is far away.']);
    // It does not answer: kind words without the problem, and the lessons, which need no AI. They come once. A long wait is not tried a second time
    let shown = 0; one.$('lessons').showModal = () => shown++; one.$('typing').hidden = true;
    page.busy = 2; assert.equal(await say('Why?'), 2); assert.deepEqual([one.chat().slice(-3), one.$('call-note').textContent, shown], [['Why?', other, rest], '', 1]);
    Object.assign(page, { busy: 1, rest: 800 }); assert.equal(await say('Why?'), 1); assert.deepEqual([one.chat().slice(-2), one.$('call-note').textContent, shown], [['Why?', still], '', 1]);
    assert.equal(await say('Why?'), 1); assert.deepEqual(one.chat().slice(-1), ['The Moon is far away.']);
    Object.assign(page, { busy: 1, rest: 800 }); await say('Why?'); assert.deepEqual([one.chat().at(-1), shown], [rest, 2]); console.warn = warn;
    // A slow answer: Elvo says once that it still thinks, and then the answer comes
    Object.assign(page, { busy: 0, slow: 50 }); one.$('typing').hidden = false; await say('Why?'); await one.wait(60); await settle(); assert.deepEqual(one.chat().slice(-3), ['Why?', lines.thinking.en[2], 'The Moon is far away.']); one.leave(); } // the lines take turns
  // The hello has a part that is recorded and a part for this child. They are one sound: the second follows at once, and the silence at the end of the first is cut off
  { const page = { talking: true, hello: { parts: [{ text: 'Hi friend!', fixed: true }, { text: 'You like cats.', fixed: false }], mood: 'happy' } }, one = await visit({}, { page }); await one.call(); await settle();
    assert.deepEqual(one.spoken.slice(-2), ['Hi friend!', 'You like cats.']); assert.deepEqual(one.log.starts.slice(-2).map(at => Math.round(at * 100) / 100), [0.1, 0.72]); assert.deepEqual(one.chat().slice(-1), ['Hi friend! You like cats.']);
    one.log.sound.currentTime = 0.9; const kept = JSON.parse(one.leave().call); assert.deepEqual(kept.saying.lines, [{ text: 'You like cats.', fixed: false }]); } // after a refresh only what was not heard yet
  // A voice without mouth shapes still moves the mouth, by its loudness, and a quiet moment closes it
  { const page = { talking: true, level: 0.2, wave: out => out.fill(page.level), time: 0 }, one = await visit({}, { page }); await one.call(); await settle();
    assert.equal(typeof one.log.mouth, 'function'); assert.notEqual(one.log.mouth(), 'closed'); page.level = 0; assert.equal(one.log.mouth(), 'closed'); one.leave(); }

  // A call with a chat is refreshed: the same call goes on
  const first = await visit({}); assert(!first.inCall()); await first.call(); assert(first.inCall()); assert.deepEqual(first.chat(), ['I feel good', 'Hi Lina!']);
  assert.deepEqual(first.active, [[0, true]]); first.$('type').onclick(); await first.type('Tell me about the moon'); assert.equal(first.asked.length, 1);
  // The cross and Escape close the chat box, and the call and the words in it stay
  first.$('question').value = 'half'; for (const close of [() => first.$('close-chat').onclick(), () => first.$('typing').onkeydown({ key: 'Escape' })]) { close(); assert.deepEqual([first.$('typing').hidden, first.inCall(), first.$('question').value], [true, true, 'half']); first.$('type').onclick(); assert.equal(first.$('typing').hidden, false); }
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
  // While Elvo listens the button of the microphone says so, and not any more when it is muted or the call is over
  { const page = await visit({}), says = () => page.$('mute-text').dataset.word, beat = () => page.log.every[50](); await page.call(); beat(); assert.equal(says(), 'listening'); page.$('mute').onclick(); beat(); assert.equal(says(), 'talk'); page.$('mute').onclick(); beat(); assert.equal(says(), 'listening'); page.$('end').onclick(); assert.equal(says(), 'mute'); page.leave(); }
  // The button Sound: off stays off after a refresh, and the next call has sound again
  { const page = await visit({}), off = one => one.$('voice').attributes['aria-pressed']; await page.call(); page.$('voice').onclick(); assert.equal(off(page), 'true'); const next = await visit(page.leave()); assert.equal(off(next), 'true'); next.$('voice').onclick(); assert.equal(off(next), 'false'); next.$('voice').onclick(); next.$('end').onclick(); assert.equal(off(next), 'false'); next.leave(); }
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
  // A simple start: no window when the page opens. The microphone is asked at the first call only
  { for (const mic of ['prompt', 'granted', 'denied']) { const one = await visit({}, { page: { device: {}, mic } }); assert.deepEqual([one.log.windows, one.log.sounds, one.log.opened], [undefined, undefined, 0]); one.leave(); }
    for (const [refused, mic, kind] of [['NotAllowedError', 'denied', 'blocked'], ['NotFoundError', 'prompt', 'missing'], ['NotReadableError', 'prompt', 'busy'], ['NotAllowedError', 'prompt', 'closed']]) { const device = {}, one = await visit({}, { page: { device, refused, mic } }); one.$('start').onclick(); assert.equal(one.log.windows, 1); assert.equal(await one.log.allow(), kind); assert.equal(device.mic, undefined); one.leave(); }
    // The browser is asked only after the yes. After "Later" the child types and the browser does not ask
    { const device = {}, page = await visit({}, { page: { device } }); await page.call(); assert.deepEqual([page.log.windows, page.log.opened, page.inCall()], [1, 0, false]); page.log.done(); await page.wait(80); await settle();
      assert.deepEqual([page.inCall(), page.log.opened, page.$('typing').hidden, page.log.sounds], [true, 0, false, undefined]); page.$('end').onclick();
      await page.call(); assert.equal(page.log.windows, 2); assert.equal(await page.log.allow(), true); page.log.done(); await page.wait(80); await settle(); assert.deepEqual([page.inCall(), page.log.opened, page.$('typing').hidden], [true, 2, true]);
      page.$('end').onclick(); await page.call(); assert.deepEqual([page.log.windows, page.inCall()], [2, true]); page.leave(); // Safari may still say "prompt" after a yes: not asked twice in one visit
      const again = await visit({}, { page: { device, mic: 'granted' } }); await again.call(); assert.deepEqual([again.log.windows, again.inCall()], [undefined, true]); again.leave(); } // never again
    // How do you feel? Only before the first call of a day, also after a reload
    { const device = { mic: 'yes' }, page = { device, mic: 'granted', asks: 0 }; page.window = (done, voice) => { page.asks++; done({ text: 'I feel good', mood: 'happy' }); };
      const one = await visit({}, { page }); await one.call(); assert.deepEqual([page.asks, one.inCall(), device.felt], [1, true, '2027-01-04']); one.$('end').onclick(); await one.call(); assert.deepEqual([page.asks, one.inCall()], [1, true]); assert(!one.chat().includes('I feel good')); one.$('end').onclick(); one.leave();
      const two = await visit({}, { page }); await two.call(); assert.equal(page.asks, 1); two.$('end').onclick(); device.felt = '2027-01-03'; await two.call(); assert.equal(page.asks, 2); two.$('end').onclick();
      two.leave(); page.window = done => { page.asks++; done(undefined); }; delete device.felt; const three = await visit({}, { page }); await three.call(); assert.deepEqual([page.asks, three.inCall(), device.felt], [3, false, undefined]); three.leave(); } // closed: asked again next time
    // "More" opens the other buttons, and a tap on one of them or the end of the call closes it
    { const one = await visit({}), shut = () => one.$('extras').hidden; one.$('extras').hidden = true; await one.call(); one.$('more').onclick(); assert.deepEqual([shut(), one.$('more').attributes['aria-expanded']], [false, 'true']); one.$('more').onclick(); assert(shut());
      for (const id of ['raise', 'hush', 'zoom']) { one.$('more').onclick(); one.$(id).onclick(); assert(shut(), id); } one.$('more').onclick(); one.$('end').onclick(); assert(shut()); one.leave(); }
    // "No sound?" on the home page asks whether the child hears Elvo
    { const device = {}, page = await visit({}, { page: { device } }); page.$('hear').onclick(); assert.equal(page.log.sounds, 1); page.log.play(); await page.wait(60); await settle(); assert.deepEqual(page.spoken.slice(-1), [JSON.parse(read('lines.json')).hello.en[0]]); page.log.stop();
      page.log.heard(false, true); assert.deepEqual([page.log.soundOn, device.sound], [false, undefined]); page.$('hear').onclick(); page.log.heard(true); assert.deepEqual([page.log.soundOn, device.sound], [true, 'yes']); page.$('hear').onclick(); page.log.heard(false, false); assert.deepEqual([page.log.soundOn, device.sound], [true, 'yes']); page.leave(); }
    { const page = { refused: 'NotAllowedError', mic: 'denied' }, one = await visit({}, { page }); await one.call(); assert.equal(one.$('typing').hidden, false); assert.match(one.$('call-note').textContent, /cannot hear you/); // turned on during the call: Elvo hears at once
      page.refused = ''; page.mic = 'granted'; await one.log.turned(); await settle(); assert.deepEqual([one.$('typing').hidden, one.$('call-note').textContent], [true, '']); one.leave(); }
    const calling = await visit({}, { page: { device: { mic: 'yes', sound: 'yes' }, mic: 'granted' } }); await calling.call(); const back = await visit(calling.leave(), { page: { device: {} } }); assert(back.inCall()); assert.equal(back.log.windows, undefined); back.leave(); }
  assert.match(read('login.html'), /sessionStorage\.removeItem\('call'\)/); // the chat of one child is never shown to the next one
  console.log('A refresh does not end the call.'); process.exit(0);
})().catch(error => { console.error(error); process.exit(1); });
