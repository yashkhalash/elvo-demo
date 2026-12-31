"""Draws the umbrella that Elvo holds in the rain, in the soft clay look and the colours of the page.

Usage: python rive-source/umbrella.py    writes umbrella_top.webp beside this file. Needs numpy, Pillow and pycairo. The hand and the stick are made by umbrella_hand.py.
"""

import math
from pathlib import Path

import cairo
import numpy as np
from PIL import Image, ImageChops, ImageFilter

WIDTH, HEIGHT = 1500, 500  # the top. Its tip is in the middle of the upper edge
REACH, CROWN, RIM = 735, 34, 400  # half the width, and how far down the dome begins and its sides end
POINTS = [-1, -0.64, -0.22, 0.22, 0.64, 1]  # the ends of the ribs, as parts of REACH
PANELS = ["#cfb0ec", "#fbe3a0", "#f3bfdf", "#fbe3a0", "#cfb0ec"]
SMOOTH = 3  # drawn this many times bigger


def paint(size, draw):
    """The picture that `draw` makes with a cairo context."""
    w, h = size
    surface = cairo.ImageSurface(cairo.FORMAT_ARGB32, w * SMOOTH, h * SMOOTH)
    context = cairo.Context(surface)
    context.scale(SMOOTH, SMOOTH)
    draw(context)
    surface.flush()
    data = np.ndarray((h * SMOOTH, w * SMOOTH, 4), np.uint8, bytes(surface.get_data())).astype(float)
    alpha = data[..., 3:]
    data[..., :3] = np.where(alpha > 0, data[..., 2::-1] * 255 / np.maximum(alpha, 1), 0)
    return Image.fromarray(data.clip(0, 255).astype(np.uint8), "RGBA").resize(size, Image.LANCZOS)


def colour(text, alpha=1.0):
    return (*(int(text[i:i + 2], 16) / 255 for i in (1, 3, 5)), alpha)


def rim(part):
    return WIDTH / 2 + part * REACH, RIM + 62 * math.sqrt(max(0, 1 - part * part))


def dome(c):
    """The outside of the umbrella, with a bow between every two ribs."""
    x, top = WIDTH / 2, CROWN
    c.move_to(*rim(-1))
    c.curve_to(x - REACH, 180, x - 360, top, x, top)
    c.curve_to(x + 360, top, x + REACH, 180, *rim(1))
    for a, b in zip(POINTS[::-1], POINTS[-2::-1]):
        (x0, y0), (x1, y1) = rim(a), rim(b)
        c.curve_to(x0 - (x0 - x1) * 0.25, y0 - 46, x1 + (x0 - x1) * 0.25, y1 - 46, x1, y1)
    c.close_path()


def seam(c, part):
    x, y = rim(part)
    c.move_to(WIDTH / 2, CROWN - 4)
    c.curve_to(WIDTH / 2 + part * REACH * 0.62, CROWN + 12, x - part * REACH * 0.04, 200, x, y)


def soft(image, amount, tone):
    """The same shape in one colour, with a soft edge."""
    out = Image.new("RGBA", image.size, tone)
    out.putalpha(image.getchannel("A").filter(ImageFilter.GaussianBlur(amount)))
    return out


def inside(shape, layer):
    """Keeps the part of the layer that is on the shape."""
    layer.putalpha(ImageChops.multiply(layer.getchannel("A"), shape.getchannel("A")))
    return layer


def top():
    size = WIDTH, HEIGHT

    def under(c):  # the inside, seen below the bows
        c.move_to(*rim(-1))
        c.curve_to(WIDTH / 2 - REACH * 0.94, RIM - 130, WIDTH / 2 + REACH * 0.94, RIM - 130, *rim(1))
        c.curve_to(WIDTH / 2 + 330, RIM + 50, WIDTH / 2 - 330, RIM + 50, *rim(-1))
        c.set_source_rgba(*colour("#8a68b8"))
        c.fill()

    def panels(c):
        dome(c)
        c.clip()
        for a, b, fill in zip(POINTS, POINTS[1:], PANELS):
            c.save()
            seam(c, a)
            (x0, y0), (x1, y1) = rim(a), rim(b)
            c.line_to(x0, y0 + 60)
            c.line_to(x1, y1 + 60)
            c.line_to(x1, y1)
            c.curve_to(x1 - b * REACH * 0.04, 200, WIDTH / 2 + b * REACH * 0.62, CROWN + 12, WIDTH / 2, CROWN - 4)
            c.close_path()
            c.set_source_rgba(*colour(fill))
            c.fill_preserve()
            c.set_line_width(1.5)
            c.stroke()
            c.restore()

    def seams(c):
        c.set_line_width(9)
        c.set_source_rgba(*colour("#7a55ad", 0.55))
        for part in POINTS[1:-1]:
            seam(c, part)
            c.stroke()

    def shade(c):  # darker at the rim and to the right
        light = cairo.RadialGradient(WIDTH * 0.36, 40, 60, WIDTH * 0.42, 140, 880)
        for at, tone, alpha in ((0, "#ffffff", 0.55), (0.35, "#ffffff", 0.08), (0.6, "#7a55ad", 0.05), (1, "#5a3a96", 0.5)):
            light.add_color_stop_rgba(at, *colour(tone, alpha))
        c.rectangle(0, 0, *size)
        c.set_source(light)
        c.fill()

    def edge(c):
        dome(c)
        c.set_line_width(26)
        c.set_source_rgba(*colour("#6b4a9e", 0.5))
        c.stroke()

    def shine(c):
        c.set_line_cap(cairo.LINE_CAP_ROUND)
        c.set_line_width(22)
        c.set_source_rgba(1, 1, 1, 0.75)
        c.move_to(WIDTH / 2 - 420, 200)
        c.curve_to(WIDTH / 2 - 360, 142, WIDTH / 2 - 290, 106, WIDTH / 2 - 200, 84)
        c.stroke()

    def tip(c):
        for x, y, r, fill in ((WIDTH / 2, 24, 20, "#8a68b8"), (WIDTH / 2 - 5, 18, 9, "#c8aeea")):
            c.arc(x, y, r, 0, math.tau)
            c.set_source_rgba(*colour(fill))
            c.fill()

    cloth = paint(size, panels)
    for layer in (soft(paint(size, seams), 3, "#7a55ad"), paint(size, shade), soft(paint(size, edge), 9, "#6b4a9e"), soft(paint(size, shine), 9, "#ffffff")):
        cloth.alpha_composite(inside(cloth, layer))
    out = paint(size, under)
    out.alpha_composite(paint(size, tip))
    out.alpha_composite(cloth)
    return out


if __name__ == "__main__":
    here = Path(__file__).parent
    top().save(here / "umbrella_top.webp", quality=88, method=6)
