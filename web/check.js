// The hidden captcha of the sign-in page. The browser works on a small puzzle beside the page, so nothing stops or has to be clicked. See Puzzle in server.py.
// For each part it looks for a number, so that the fingerprint (SHA-256) of "puzzle:part:number" begins with enough zeros.
(root => {
  const K = [], FIRST = [];
  for (let n = 2; K.length < 64; n++) { // the constants of SHA-256 come from the first 64 prime numbers
    let prime = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { prime = false; break; }
    if (!prime) continue;
    const part = power => { const x = n ** power; return (x - Math.floor(x)) * 2 ** 32 | 0; };
    if (FIRST.length < 8) FIRST.push(part(1 / 2));
    K.push(part(1 / 3));
  }
  const W = new Int32Array(64), turn = (x, n) => x >>> n | x << 32 - n;
  // The first 32 bits of the fingerprint of a text with only plain letters.
  function firstBits(text) {
    const size = text.length, blocks = (size + 8 >> 6) + 1, words = new Int32Array(blocks * 16), H = [...FIRST];
    for (let i = 0; i < size; i++) words[i >> 2] |= text.charCodeAt(i) << 24 - (i & 3) * 8;
    words[size >> 2] |= 0x80 << 24 - (size & 3) * 8; words[blocks * 16 - 1] = size * 8;
    for (let block = 0; block < blocks; block++) {
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        if (i < 16) W[i] = words[block * 16 + i];
        else { const x = W[i - 15], y = W[i - 2]; W[i] = W[i - 16] + (turn(x, 7) ^ turn(x, 18) ^ x >>> 3) + W[i - 7] + (turn(y, 17) ^ turn(y, 19) ^ y >>> 10) | 0; }
        const one = h + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + (e & f ^ ~e & g) + K[i] + W[i] | 0, two = (turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + (a & b ^ a & c ^ b & c) | 0;
        h = g; g = f; f = e; e = d + one | 0; d = c; c = b; b = a; a = one + two | 0;
      }
      [a, b, c, d, e, f, g, h].forEach((value, i) => { H[i] = H[i] + value | 0; });
    }
    return H[0] >>> 0;
  }
  function solve({ puzzle, parts, bits }) {
    const numbers = [];
    for (let part = 0; part < parts; part++) { let n = 0; while (firstBits(`${puzzle}:${part}:${n}`) >>> 32 - bits) n++; numbers.push(n); }
    return `${puzzle}:${numbers.join()}`;
  }
  if (typeof module === 'object') module.exports = { firstBits, solve }; // for the tests
  else root.onmessage = ({ data }) => root.postMessage(solve(data));
})(globalThis);
