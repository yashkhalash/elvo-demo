"""Sculpts the arm of Elvo that holds the umbrella: a closed hand with three fingers and a thumb around the handle, and the bent elbow.

It is a small 3D scene of round shapes that melt into each other, seen from the front, with the light and the colours of Elvo's picture.
Usage: python rive-source/umbrella_hand.py    writes umbrella_hand.webp and umbrella_stick.webp beside this file, in half a minute. Needs numpy and Pillow.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

# x to the right, y down, z to the viewer, in points of Elvo's 2048 px picture.
BOX = (470, 490, 840, 1090)  # left, top, right, bottom of the picture of the arm
ELBOW, FIST = (680, 985), (650, 703)  # where the arm bends, and the middle of the fist, on the stick
LEAN = 0.13  # how the stick leans to the head
UPPER, THICK = (0.51, -0.857), 80  # from the elbow along the upper arm in Elvo's own picture, and half as wide as it is there
STICK, HOOK = 13, 27  # how thick the stick is, and how wide its hook
SMOOTH = 1 if "draft" in sys.argv else 2  # how much bigger it is drawn first
SKIN = [(0, 0x866CAE), (0.3, 0xA68CC8), (0.52, 0xBFA8DC), (0.72, 0xD0BCEA), (0.88, 0xDECDF2), (1, 0xEADDF8)]
WOOD = [(0, 0x4D3480), (0.35, 0x6F50A6), (0.6, 0x8F6CC4), (0.82, 0xB79BE0), (1, 0xF1E6FF)]


def tube(p, a, b, ra, rb):
    """The distance to a stick with round ends that gets thinner from a to b."""
    a, b = np.array(a, float), np.array(b, float)
    along = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
    return np.linalg.norm(p - a - along[:, None] * (b - a), axis=1) - (ra + (rb - ra) * along)


def egg(p, middle, size):
    q = (p - np.array(middle, float)) / np.array(size, float)
    long = np.linalg.norm(q, axis=1)
    return (long - 1) * min(size) * np.where(long < 1, 1, np.minimum(1.0, 0.75 + 0.25 / np.maximum(long, 1e-6)))


def melt(a, b, soft):
    """Two shapes as one, with a soft line between them."""
    h = np.maximum(soft - np.abs(a - b), 0) / soft
    return np.minimum(a, b) - h * h * soft / 4


def finger(p, y, bend=0.0):
    """From the knuckle on the left, in front of the stick, and round it to the right."""
    knuckle, front, tip = (-62, y, 8), (-4, y + bend, 47), (50, y + bend * 2, 14)
    return melt(tube(p, knuckle, front, 37, 35), tube(p, front, tip, 35, 31), 14)


def seen_from_fist(p):
    """The fist is sculpted upright around (0, 0), and then leans with the stick."""
    x, y, c, s = p[:, 0] - FIST[0], p[:, 1] - FIST[1], np.cos(LEAN), np.sin(LEAN)
    return np.stack([x * c + y * s, y * c - x * s, p[:, 2]], 1)


def lower_arm(p):
    elbow = seen_from_fist(np.array([[*ELBOW, -100.0]]))[0]
    p = seen_from_fist(p)
    fingers = finger(p, -56, 2)
    for y in (3, 60):
        fingers = melt(fingers, finger(p, y, 1), 7)
    thumb = melt(tube(p, (58, -52, -26), (46, -98, 10), 32, 31), tube(p, (46, -98, 10), (-6, -106, 40), 31, 28), 16)
    palm = egg(p, (-34, 2, -26), (80, 98, 58))
    arm = melt(tube(p, elbow, (-58, 96, -78), THICK, 70), egg(p, (-48, 56, -58), (72, 76, 60)), 50)
    return melt(melt(melt(fingers, thumb, 7), palm, 20), arm, 46)


def upper_arm(p):
    end = [ELBOW[i] + UPPER[i] * 200 for i in (0, 1)]
    return tube(p, (*ELBOW, -100), (*end, -115), THICK, THICK)


def skin(p):
    return melt(lower_arm(p), upper_arm(p), 40)


def keep(p):
    """1 where the picture is seen. Up the upper arm it fades into Elvo's own arm, which is drawn below it."""
    along = (p[:, 0] - ELBOW[0]) * UPPER[0] + (p[:, 1] - ELBOW[1]) * UPPER[1]
    soft = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    return np.maximum(soft(1 - (along - 10) / 90), np.maximum(soft(1 - lower_arm(p) / 26), stick(p) < 2))


def stick(p):
    p = seen_from_fist(p)
    bottom, bow = 168, []
    points = [(HOOK - HOOK * np.cos(t), bottom + HOOK * np.sin(t), 0) for t in np.linspace(0, np.pi, 9)]
    for a, b in zip(points, points[1:]):
        bow.append(tube(p, a, b, STICK, STICK))
    return np.min([tube(p, (0, -600, 0), (0, bottom, 0), STICK, STICK), *bow], axis=0)


def render(box, parts, keep=None):
    """parts: (shape, colours). The nearest one is seen."""
    x0, y0, x1, y1 = box
    w, h = (x1 - x0) * SMOOTH, (y1 - y0) * SMOOTH
    ys, xs = np.mgrid[0:h, 0:w]
    rays = np.stack([x0 + (xs.ravel() + 0.5) / SMOOTH, y0 + (ys.ravel() + 0.5) / SMOOTH, np.full(w * h, 150.0)], 1)
    scene = lambda p: np.min([shape(p) for shape, _ in parts], axis=0)
    open_, hit = np.arange(w * h), np.zeros(w * h, bool)
    for _ in range(200):
        d = scene(rays[open_])
        rays[open_, 2] -= np.maximum(d, 0.05) * 0.9
        done = d < 0.12
        hit[open_[done]] = True
        open_ = open_[~done & (rays[open_, 2] > -210)]
        if not len(open_):
            break
    p = rays[hit]
    step = np.eye(3) * 0.6
    normal = np.stack([scene(p + e) - scene(p - e) for e in step], 1)
    normal /= np.linalg.norm(normal, axis=1, keepdims=True)
    # Soft light from above and a little from the left, and darker where shapes meet.
    light = np.array([-0.36, -0.62, 0.7]); light /= np.linalg.norm(light)
    shine = 0.5 + 0.5 * (normal @ light)
    hollow = np.mean([np.clip(scene(p + normal * far) / far, 0, 1) for far in (6, 14, 30, 52)], axis=0)
    tone = np.clip(shine * (0.42 + 0.58 * hollow) + 0.1 * (1 - np.clip(normal[:, 2], 0, 1)) ** 2, 0, 1)
    nearest = np.argmin([shape(p) for shape, _ in parts], axis=0)
    out = np.zeros((w * h, 4))
    found = np.zeros((len(p), 3))
    for i, (_, colours) in enumerate(parts):
        at, tones = zip(*colours)
        for c in range(3):
            found[nearest == i, c] = np.interp(tone[nearest == i], at, [t >> (16 - 8 * c) & 255 for t in tones])
    out[hit, :3], out[hit, 3] = found, 255 * (keep(p) if keep else 1)
    image = out.reshape(h, w, 4)
    # The colour under the soft edge is the colour beside it, so no dark line appears there.
    alpha = image[..., 3:] / 255
    small = lambda a: a.reshape(h // SMOOTH, SMOOTH, w // SMOOTH, SMOOTH, -1).mean((1, 3))
    cover = small(alpha)
    return np.concatenate([small(image[..., :3] * alpha) / np.maximum(cover, 1e-6), cover * 255], 2)


if __name__ == "__main__":
    here = Path(__file__).parent
    hand = render(BOX, [(skin, SKIN), (stick, WOOD)], keep)
    LEAN, FIST = 0, (0, 0)
    pole = render((-18, -500, 18, -300), [(stick, WOOD)])
    pole = np.repeat(pole[60:61], 700, axis=0)  # the same all the way up
    for name, picture in (("umbrella_hand", hand), ("umbrella_stick", pole)):
        file = here / f"{name}.webp"
        Image.fromarray(picture.clip(0, 255).astype(np.uint8), "RGBA").save(file, quality=92, method=6)
        print(name, picture.shape[1::-1], file.stat().st_size // 1024, "KB")
