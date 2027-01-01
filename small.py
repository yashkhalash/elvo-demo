"""Makes speech about 2.7 times smaller before it goes to the page, so it starts sooner and does not stop on a slow connection.
Raw sound needs 64 KB for each second, because JSON cannot hold bytes. Here each sample is one letter of 6 bits: how far it is from what the two samples before it promise, measured
in steps that grow and shrink with the sound (ADPCM, as in phone networks). The noise is about 37 dB below the voice. unpack() in web/app.js is the other half: change both together."""

import array
import base64
import sys

LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
STEPS = [7]
while STEPS[-1] < 32767:
    STEPS.append(min(32767, STEPS[-1] * 11 // 10 + 1))
MOVES = [-1] * 8 + [1 + i // 3 for i in range(24)]  # a small jump makes the next steps smaller, a big one bigger
FIRST, LATER = 0.5, 2  # seconds in a piece. The first one is short, so the voice begins at once


class Squeezer:
    """Writes 16-bit samples as letters. It remembers the end of the piece before, so there is no click between two pieces."""

    def __init__(self):
        self.last = self.before = self.at = 0

    def squeeze(self, samples):
        last, before, at, letters, top = self.last, self.before, self.at, [], len(STEPS) - 1
        for sample in samples:
            step, guess = STEPS[at], (44 * last - 14 * before) >> 5
            jump = sample - guess
            size = min(31, abs(jump) * 16 // step)
            move = (2 * size + 1) * step >> 5
            before, last = last, max(-32768, min(32767, guess - move if jump < 0 else guess + move))
            at = max(0, min(top, at + MOVES[size]))
            letters.append(LETTERS[size + 32 if jump < 0 else size])
        self.last, self.before, self.at = last, before, at
        return "".join(letters)


def smaller(speech):
    """The pieces of Voice.speak(), smaller. Only raw sound: a whole file stays as it is. Only the first part of a piece has its "mouths", the page keeps them for the others."""
    squeezer, first = Squeezer(), True
    for part in speech:
        if not part["format"].startswith("pcm_"):
            yield part
            continue
        rate, sound, data = int(part["format"].partition("_")[2]), array.array("h"), base64.b64decode(part["audio"])
        sound.frombytes(data[:len(data) // 2 * 2])
        if sys.byteorder == "big":
            sound.byteswap()
        mouths, at = {"mouths": part["mouths"]}, 0
        while at < len(sound):
            size = int(rate * (FIRST if first else LATER))
            size = size if len(sound) - at - size > rate // 4 else len(sound) - at  # no tiny piece at the end
            yield {"audio": squeezer.squeeze(sound[at:at + size]), "format": f"small_{rate}", **mouths}
            first, mouths, at = False, {}, at + size
