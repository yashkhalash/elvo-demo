// Run with: node tests/seal.test.js. Starts a real server and opens its encrypted answers with web/seal.js, without a browser.
const assert = require('node:assert'), path = require('node:path'), { spawn } = require('node:child_process');
const root = path.join(__dirname, '..');
const code = `
import sys; sys.path.insert(0, ${JSON.stringify(root)})
try:
    from seal import Box; box = Box()
except ValueError: print("none", flush=True); sys.exit()
from server import make_server
server = make_server(0, box=box); print(server.server_port, flush=True); server.serve_forever()`;
const server = spawn(process.platform === 'win32' ? 'py' : 'python3', ['-c', code], { stdio: ['ignore', 'pipe', 'ignore'] });
(async () => {
  const port = String(await new Promise(done => server.stdout.once('data', done))).trim();
  if (port === 'none') return console.log('Not tested: the package cryptography is not installed.');
  const real = fetch, raw = [], shelf = new Map(); let asked = 0;
  globalThis.fetch = async (url, options) => { asked++; const reply = await real(`http://localhost:${port}/${url}`, options); raw.push(reply.clone()); return reply; };
  globalThis.caches = { open: async () => ({ match: async url => shelf.get(url)?.clone(), put: async (url, reply) => { shelf.set(url, reply); }, keys: async () => [...shelf.keys()].map(url => ({ url })), delete: async one => shelf.delete(one.url) }) };
  require(path.join(root, 'web/seal.js'));
  const post = (url, body, more) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), ...more });
  const reply = await fetch('api/status'), status = await reply.json(); assert.equal(status.max > 0, true); assert.equal(reply.ok, true); assert.doesNotMatch(await raw.at(-1).text(), /max|voice|languages/);
  { const bad = await post('api/chat', { messages: [] }); assert.equal(bad.status, 400); assert.equal(typeof (await bad.json()).error, 'string'); assert.doesNotMatch(await raw.at(-1).text(), /error/); }
  { const said = await (await post('api/chat', { messages: [{ role: 'user', text: 'Hello' }] })).json(); assert.equal(typeof said.text, 'string'); }
  { const speech = await post('api/speak', { text: 'Hello you', keep: false, mood: 'happy' }), lines = (await speech.text()).trim().split('\n').map(JSON.parse); assert.equal(speech.ok, true); assert(lines.length && lines.every(one => one.audio || one.error !== undefined || one.mouths)); assert.doesNotMatch(await raw.at(-1).text(), /audio|mouths/); }
  { const stop = new AbortController(), wait = post('api/chat', { messages: [] }, { signal: stop.signal }); stop.abort(); await assert.rejects(wait, { name: 'AbortError' }); }
  // Many at once, each with its own answer
  assert((await Promise.all([...Array(20)].map(() => fetch('api/me').then(r => r.json())))).every(one => one.accounts === false));
  // An answer that was changed on the way is refused
  const before = globalThis.fetch; delete require.cache[require.resolve(path.join(root, 'web/seal.js'))];
  globalThis.fetch = async (url, options) => { const one = await real(`http://localhost:${port}/${url}`, options), data = new Uint8Array(await one.arrayBuffer()); data[data.length - 1] ^= 1; return new Response(data, { status: one.status, headers: one.headers }); };
  require(path.join(root, 'web/seal.js')); await assert.rejects(fetch('api/me').then(r => r.json())); globalThis.fetch = before;
  // A recorded line is asked once and kept, and an old voice goes
  shelf.set('api/line?v=old&text=Hi', new Response('x')); shelf.set('api/line?v=new&text=Hi', new Response('kept')); const count = asked;
  assert.equal(await (await fetch('api/line?v=new&text=Hi')).text(), 'kept'); assert.equal(asked, count);
  // Other files go the usual way
  const file = await fetch('lines.json'); assert.equal(raw.at(-1).headers.get('X-Sealed'), null); assert((await file.json()).hello);
  console.log('The encrypted answers work.');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.kill());
