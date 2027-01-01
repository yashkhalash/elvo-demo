// Passes the sound of the microphone on, in pieces of about 40 ms. It runs beside the page, see wakeSound() in app.js.
registerProcessor('tape', class extends AudioWorkletProcessor {
  constructor() { super(); this.part = new Float32Array(2048); this.at = 0; }
  process([[sound]]) {
    if (sound) { this.part.set(sound, this.at); this.at += sound.length; }
    if (this.at >= 2048) { this.port.postMessage(this.part.slice()); this.at = 0; }
    return true;
  }
});
