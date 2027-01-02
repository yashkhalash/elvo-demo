// Run with: node tests/walk.test.js. Elvo's steps in a call, with a pretend clock and without a browser.
const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
let clock = 0, jobs = [], frames = [];
Object.defineProperty(globalThis, 'performance', { value: { now: () => clock } });
globalThis.setTimeout = (f, ms) => { const job = { f, at: clock + ms }; jobs.push(job); return job; }; globalThis.clearTimeout = job => { jobs = jobs.filter(one => one !== job); };
globalThis.requestAnimationFrame = f => frames.push(f); globalThis.addEventListener = () => {};
const run = (seconds, each) => { for (const stop = clock + seconds * 1000; clock < stop; clock += 10) { for (const job of jobs.filter(one => one.at <= clock)) { clearTimeout(job); job.f(); } for (const f of frames.splice(0)) f(); each?.(); } };
require(path.join(__dirname, '../web/walk.js'));

function start(width, height, tall, now = { may: true, can: true }) {
  jobs = []; frames = [];
  const steps = [], look = {}, stage = { clientWidth: width, clientHeight: height, style: { setProperty: (_, value) => { look.px = parseFloat(value); } } };
  let seed = 7; const chance = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const walk = createWalk({ stage, canvas: { offsetWidth: tall * 1536 / 1618, offsetHeight: tall }, step: name => { if (now.can) steps.push([name, clock]); return now.can; }, may: () => now.may, chance });
  return { walk, steps, look, now, unit: tall / 1618 * 110 };
}
const source = fs.readFileSync(path.join(__dirname, '../rive-source/build_riv.py'), 'utf8').match(/STEP, STRIDE = ([\d.]+), (\d+)/), page = fs.readFileSync(path.join(__dirname, '../web/walk.js'), 'utf8').match(/STEP = ([\d.]+), STRIDE = (\d+)/);
assert.deepEqual(page.slice(1), source.slice(1)); // the picture moves as far and as fast as the legs

// On a computer, a phone and a phone on its side Elvo goes to both sides, and never out of the picture or behind the words
for (const [width, height, tall, name] of [[1536, 750, 578, 'computer'], [390, 844, 344, 'phone'], [844, 390, 290, 'phone on its side']]) {
  const one = start(width, height, tall), [low, high] = one.walk.room(), reach = 520 * tall / 1618, words = width / height >= 4 / 3 ? Math.min(420, width / 2 - height * 0.4 + 40) + 18 : 0; let least = 0, most = 0, last = 0, jump = 0;
  assert(low < 0, name); one.walk.mode('talking'); run(120, () => { const { px = 0 } = one.look; least = Math.min(least, px); most = Math.max(most, px); jump = Math.max(jump, Math.abs(px - last)); last = px; });
  assert(one.steps.length > 15, `${name}: ${one.steps.length} steps`); assert(least < 0 && (most > 0 || !high), name); assert(width / 2 + least - reach >= 0 && width / 2 + most + reach <= width - words, name); assert(jump < one.unit / 20, `${name}: it glides, ${jump}`);
  for (const [i, [, at]] of one.steps.entries()) if (i) assert(at - one.steps[i - 1][1] >= 720, 'one step ends before the next begins');
  one.walk.home(); assert.equal(one.look.px, 0);
}
// It stands still while the child speaks, and a step that has begun is finished, so it never stops on one leg
{ const one = start(1536, 750, 578); one.walk.mode('talking'); while (!one.steps.length) run(0.01); run(0.2); one.now.may = false; one.walk.mode('listening'); run(20); assert.equal(one.steps.length, 1); assert(Math.abs(Math.abs(one.look.px) - one.unit) < 0.1);
  one.now.may = true; run(20); assert(one.steps.length > 1); }
// Nothing moves when the character cannot step, or when there is no room
{ const one = start(1536, 750, 578, { may: true, can: false }); one.walk.mode('idle'); run(60); assert(!one.look.px); }
{ const one = start(300, 700, 500); assert.deepEqual(one.walk.room().map(Math.abs), [0, 0]); one.walk.mode('idle'); run(60); assert.equal(one.steps.length, 0); }
// Thinking is a walk up and down that begins soon
{ const one = start(1536, 750, 578); one.walk.mode('thinking'); run(3); assert(one.steps.length >= 1); }
console.log('Elvo walks.');
