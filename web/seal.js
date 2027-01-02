// Opens the answers of the server. Every answer of api/ comes encrypted for this page only, see seal.py, so the list of requests in the browser shows no names, moods or words.
// It stands in front of fetch: the other files ask as always and get the readable answer. The secret half of the key cannot leave the browser, and it is gone when the page closes.
(root => {
  const plain = root.fetch.bind(root), subtle = root.crypto?.subtle, CURVE = { name: 'ECDH', namedCurve: 'P-256' };
  const text = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  const bytes = words => Uint8Array.from(atob(words.replace(/-/g, '+').replace(/_/g, '/')), letter => letter.charCodeAt(0));
  const mine = subtle?.generateKey(CURVE, false, ['deriveBits']).then(async pair => ({ pair, name: text(await subtle.exportKey('raw', pair.publicKey)) })); // without https there is none, and the server then says no
  mine?.catch(() => {}); // the first request tells it
  const secrets = new Map(); // one for each start of the server

  function secret(server) {
    if (!secrets.has(server)) secrets.set(server, (async () => {
      const other = await subtle.importKey('raw', bytes(server), CURVE, false, []), shared = await subtle.deriveBits({ name: 'ECDH', public: other }, (await mine).pair.privateKey, 256);
      return subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: new TextEncoder().encode('elvo answers 1') }, await subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    })());
    return secrets.get(server);
  }

  // The parts of an answer, each as soon as it is complete: speech begins before all of it is here.
  function opened(body, key, about) {
    const reader = body.getReader(); let rest = new Uint8Array(0), count = 0;
    return new ReadableStream({
      async pull(to) {
        for (;;) {
          const long = rest.length < 4 ? Infinity : new DataView(rest.buffer, rest.byteOffset).getUint32(0) + 4;
          if (rest.length >= long) {
            const part = rest.subarray(4, long); rest = rest.slice(long);
            return to.enqueue(new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: part.subarray(0, 12), additionalData: new TextEncoder().encode(`${about} ${count++}`) }, key, part.subarray(12))));
          }
          const { value, done } = await reader.read();
          if (done) { if (rest.length) throw new TypeError('The answer is not complete.'); return to.close(); }
          const all = new Uint8Array(rest.length + value.length); all.set(rest); all.set(value, rest.length); rest = all;
        }
      },
      cancel: why => reader.cancel(why),
    }, { highWaterMark: 0 });
  }

  async function ask(url, options = {}) {
    const key = mine && await mine, once = key && text(root.crypto.getRandomValues(new Uint8Array(12)));
    const reply = await plain(url, key ? { ...options, headers: { ...options.headers, 'X-Key': `${key.name}.${once}` } } : options), server = reply.headers.get('X-Sealed');
    if (!server || !reply.body) return reply;
    return new Response(opened(reply.body, await secret(server), `/${url.split('?')[0]} ${once}`), { status: reply.status, statusText: reply.statusText, headers: { 'Content-Type': reply.headers.get('X-Type') || 'application/json' } });
  }

  // The recorded lines of Elvo are the same for everybody and have no words of the child, so the browser keeps them for the next visit, as before.
  async function line(url, options) {
    const shelf = await root.caches?.open('elvo-lines').catch(() => null), kept = await shelf?.match(url).catch(() => null);
    if (kept) return kept;
    const reply = await ask(url, options);
    if (!shelf || !reply.ok) return reply;
    const sound = await reply.arrayBuffer(), copy = () => new Response(sound, { headers: { 'Content-Type': 'application/x-ndjson' } }), voice = url.split('&')[0];
    (async () => { await shelf.put(url, copy()); for (const old of await shelf.keys()) if (!old.url.includes(voice)) await shelf.delete(old); })().catch(() => {}); // only the voice of now
    return copy();
  }

  root.fetch = (url, options) => typeof url !== 'string' || !url.startsWith('api/') ? plain(url, options) : url.startsWith('api/line?') ? line(url, options) : ask(url, options);
})(globalThis);
