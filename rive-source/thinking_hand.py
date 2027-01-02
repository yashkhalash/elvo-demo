"""Sculpts the arm of Elvo that thinks: bent at the elbow, with the chin between the thumb and the first finger, and the other fingers rolled in.

It uses the shapes and the light of umbrella_hand.py and the same elbow, and the colours of Elvo's own arm in the picture.
The upper arm is Elvo's own one (see build_riv.py), turned by UPPER_TURN. This arm melts into it around the elbow.
Usage: python rive-source/thinking_hand.py    writes thinking_hand.webp and thinking_shadow.webp beside this file, in half a minute. Needs numpy and Pillow.
"""

import base64
import json
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

from umbrella_hand import ELBOW, THICK, UPPER, egg, melt, render, tube

UPPER_TURN = -0.35  # how far the upper arm hangs down from Elvo's picture
MOVED = (50, 13)  # where the elbow is then, seen from ELBOW
BOX = (560, 520, 1030, 1090)  # left, top, right, bottom of the picture of the arm
WRIST, BIG = np.array((880.0, 760.0, -10.0)), 1.13
SHADE = (620, 540, 1160, 1140)  # the same of its shadow on the body
SKIN = [(0, 0x9479B2), (0.3, 0xAE95CB), (0.52, 0xC4AEDD), (0.72, 0xD5C1EB), (0.88, 0xE1CFF2), (1, 0xEDDFF8)]
RIM = (0xF1, 0xE2, 0xF7)  # the light along the edge of Elvo


def lower_arm(p):
    arm = melt(tube(p, (*ELBOW, -70), (868, 764, -22), THICK, 64), tube(p, (*ELBOW, -70), (770, 885, -40), THICK, 76), 30)
    p = (p - WRIST) / BIG + WRIST  # the hand was sculpted a little smaller
    first = tube(p, (930, 708, 14), (974, 612, 38), 38, 28)  # the first finger, up along the chin
    thumb = tube(p, (870, 712, 4), (847, 624, 30), 38, 29)
    rolled = melt(tube(p, (926, 722, 22), (976, 704, 22), 33, 27), tube(p, (916, 764, 12), (962, 752, 14), 33, 27), 9)
    palm = egg(p, (896, 730, -6), (70, 72, 56))
    fingers = melt(melt(first, rolled, 12), thumb, 26) * BIG
    return melt(fingers, melt(palm * BIG, arm, 60), 30)


def upper_arm(p):
    c, s = np.cos(UPPER_TURN), np.sin(UPPER_TURN)
    end = ELBOW[0] + (UPPER[0] * c - UPPER[1] * s) * 200, ELBOW[1] + (UPPER[1] * c + UPPER[0] * s) * 200
    return tube(p, (*ELBOW, -100), (*end, -130), THICK, THICK)


def skin(p):
    return melt(lower_arm(p), upper_arm(p), 36)


def keep(p):
    """1 where the picture is seen. Up the upper arm it fades into Elvo's own arm, which is drawn below it."""
    soft = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    return np.maximum(soft(1 - (ELBOW[1] - 10 - p[:, 1]) / 50), soft(1 - lower_arm(p) / 22))


def blur(mask, size):
    return np.asarray(Image.fromarray((mask * 255).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(size))) / 255


def with_rim(arm):
    """Elvo has a thin light line on the sides that look to the light."""
    cover = arm[..., 3] / 255
    lit = np.roll(blur(cover, 5), (2, 2), (0, 1))
    line = np.clip(1 - lit * 1.1, 0, 1)[..., None] * 0.7
    arm[..., :3] = arm[..., :3] * (1 - line) + np.array(RIM) * line
    return arm


def shadow(arm):
    """Soft and below the arm, and only where the body is behind it."""
    source = Path(__file__).with_name("assets.js").read_text()
    art = json.loads(source[source.index("{"):source.rindex("}") + 1])
    body = Image.open(BytesIO(base64.b64decode(art["bodyDown"].split(",", 1)[1]))).convert("RGBA").getchannel("A")
    left, top, right, bottom = SHADE
    shape = Image.new("L", (right - left, bottom - top))
    shape.paste(Image.fromarray(arm[..., 3].clip(0, 255).astype(np.uint8)), (BOX[0] + MOVED[0] - left + 10, BOX[1] + MOVED[1] - top + 20))
    x, y = art["box"][:2]
    behind = np.asarray(body.crop((left - x, top - y, right - x, bottom - y))) / 255
    dark = np.asarray(shape) / 255
    alpha = (0.2 * blur(dark, 26) + 0.3 * blur(dark, 11)) * np.clip(blur(behind, 9) * 2 - 1, 0, 1)
    out = np.zeros((*alpha.shape, 4))
    out[..., :3], out[..., 3] = (0x7B, 0x5C, 0xA4), alpha * 255
    return out


if __name__ == "__main__":
    hand = with_rim(render(BOX, [(skin, SKIN)], keep))
    for name, drawn in (("thinking_hand", hand), ("thinking_shadow", shadow(hand))):
        file = Path(__file__).with_name(f"{name}.webp")
        Image.fromarray(drawn.clip(0, 255).astype(np.uint8), "RGBA").save(file, quality=92, method=6)
        print(name, drawn.shape[1::-1], file.stat().st_size // 1024, "KB")
