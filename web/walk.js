// Elvo walks a little during a call, so it does not stand on one spot like a picture. It takes real steps to the side, which are in character.riv, and this file moves the
// whole picture with them, so the foot on the ground stays where it is. It decides when and how far: a few steps while it talks or waits, up and down while it thinks, and none while the child speaks.
(root => {
  const STEP = 0.7, STRIDE = 110; // seconds for one step and how far it goes, in units of the Rive picture. The same as in rive-source/build_riv.py
  const TALL = 1618, WIDE = 1536, HALF = 520; // the size of that picture, and how far the hands reach from its middle
  const MOST = 4; // steps away from the middle
  const HABITS = { idle: [5, 9, 3], listening: [6, 11, 2], talking: [2.5, 5, 2], thinking: [1.2, 2.4, 2] }; // seconds between the walks, from and to, and the most steps of one
  const ease = t => t * t * (3 - 2 * t); // like the step in the Rive file

  // `step` plays one step to the left or right, and gives false when it cannot. `may` says whether Elvo is free to walk now. `chance` is for the tests.
  root.createWalk = ({ stage, canvas, step, may, chance = Math.random }) => {
    let at = 0, mode = '', timer = null, left = 0, turn = 0; // at: how many steps from the middle. left: the steps of this walk that are still to come
    const size = () => Math.min(canvas.offsetHeight / TALL, canvas.offsetWidth / WIDE); // screen pixels for one unit
    const put = () => stage.style.setProperty('--walk', `${(at * STRIDE * size()).toFixed(1)}px`);
    // How many steps there is room for on each side. On a wide screen the words are on the right, as wide as in index.html.
    function room() {
      const { clientWidth: width, clientHeight: height } = stage, words = width / height >= 4 / 3 ? Math.min(420, width / 2 - height * 0.4 + 40) + 18 : 0;
      const steps = free => Math.max(0, Math.min(MOST, Math.floor((free / (size() || 1) - HALF) / STRIDE)));
      return [-steps(width / 2 - 8), steps(width / 2 - words - 8)];
    }
    const wait = seconds => { clearTimeout(timer); timer = setTimeout(walk, seconds * 1000); };
    const rest = () => { left = 0; const [least, most] = HABITS[mode] || HABITS.idle; wait(least + chance() * (most - least)); };
    function walk() {
      if (!may()) return wait(1);
      const [low, high] = room(), most = HABITS[mode]?.[2] || 2, places = [];
      for (let to = low; to <= high; to++) if (to !== at && Math.abs(to - at) <= most) places.push(to);
      if (at < low || at > high) places.splice(0, places.length, at < low ? low : high); // the window became smaller
      if (!places.length) return rest();
      const to = places[Math.floor(chance() * places.length)];
      left = Math.abs(to - at); go(Math.sign(to - at));
    }
    function go(way) {
      if (!left || !may() || !step(way < 0 ? 'step left' : 'step right')) return rest();
      left--;
      const from = at, begun = performance.now(), mine = ++turn;
      const move = () => {
        if (mine !== turn) return;
        const t = Math.min(1, (performance.now() - begun) / 1000 / STEP);
        at = t < 1 ? from + way * ease(t) : from + way; put();
        if (t < 1) requestAnimationFrame(move); else { timer = setTimeout(() => go(way), 90); } // the player must have ended this step, or it leaves out the next one. Also on a slow device
      };
      move();
    }
    addEventListener('resize', put);
    return {
      // A new mode: the step that has begun is finished, and then Elvo waits like in that mode.
      mode(name) { if (name === mode) return; mode = name; if (left || at % 1) left = 0; else rest(); },
      home() { turn++; at = 0; put(); rest(); }, // back to the middle at once, when it is not seen
      room,
    };
  };
})(globalThis);
