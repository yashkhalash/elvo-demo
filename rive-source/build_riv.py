"""Build character.riv from the layers cut out of the supplied picture.

Writes Rive's open runtime format (https://github.com/rive-app/rive-runtime) directly.
Usage: python build_riv.py web/assets.js web/character.riv
The umbrella for the rain and the arm that holds it are drawn by umbrella.py and umbrella_hand.py, the arm that thinks by thinking_hand.py, and all lie beside this file.
"""

import base64
import json
import math
import struct
import sys
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image

import thinking_hand
import umbrella_hand as holding

# ---- file format -----------------------------------------------------------

# type name: (type key, {property: (key, kind)}), copied from include/rive/generated
COMPONENT = {"name": (4, "s"), "parentId": (5, "u")}
TRANSFORM = COMPONENT | {
    "opacity": (18, "f"), "rotation": (15, "f"), "scaleX": (16, "f"), "scaleY": (17, "f"),
}
NODE = TRANSFORM | {"x": (13, "f"), "y": (14, "f")}
BONE = TRANSFORM | {"length": (89, "f"), "x": (90, "f"), "y": (91, "f")}
MATRIX = ("xx", "yx", "xy", "yy", "tx", "ty")
VERTEX = COMPONENT | {"x": (24, "f"), "y": (25, "f")}
TYPES = {
    "Backboard": (23, {}),
    "ImageAsset": (105, {"name": (203, "s"), "assetId": (204, "u"), "height": (207, "f"), "width": (208, "f")}),
    "FileAssetContents": (106, {"bytes": (212, "b")}),
    "Artboard": (1, {"name": (4, "s"), "width": (7, "f"), "height": (8, "f"), "clip": (196, "o"), "defaultStateMachineId": (236, "u")}),
    "Node": (2, NODE),
    "RootBone": (41, BONE),
    "Image": (100, NODE | {"assetId": (206, "u")}),
    "Mesh": (109, COMPONENT | {"triangleIndexBytes": (223, "b")}),
    "MeshVertex": (108, VERTEX | {"u": (215, "f"), "v": (216, "f")}),
    "Weight": (45, COMPONENT | {"values": (102, "u"), "indices": (103, "u")}),
    "Skin": (43, COMPONENT | {n: (104 + i, "f") for i, n in enumerate(MATRIX)}),
    "Tendon": (44, COMPONENT | {"boneId": (95, "u")} | {n: (96 + i, "f") for i, n in enumerate(MATRIX)}),
    "Shape": (3, NODE),
    "PointsPath": (16, NODE | {"isClosed": (32, "o")}),
    "CubicDetachedVertex": (6, VERTEX | {"inRotation": (84, "f"), "inDistance": (85, "f"), "outRotation": (86, "f"), "outDistance": (87, "f")}),
    "Ellipse": (4, NODE | {"width": (20, "f"), "height": (21, "f")}),
    "Fill": (20, COMPONENT),
    "SolidColor": (18, COMPONENT | {"colorValue": (37, "c")}),
    "ClippingShape": (42, COMPONENT | {"sourceId": (92, "u")}),
    "CubicEaseInterpolator": (28, {"x1": (63, "f"), "y1": (64, "f"), "x2": (65, "f"), "y2": (66, "f")}),
    "LinearAnimation": (31, {"name": (55, "s"), "fps": (56, "u"), "duration": (57, "u"), "loopValue": (59, "u")}),
    "KeyedObject": (25, {"objectId": (51, "u")}),
    "KeyedProperty": (26, {"propertyKey": (53, "u")}),
    "KeyFrameDouble": (30, {"frame": (67, "u"), "interpolationType": (68, "u"), "interpolatorId": (69, "u"), "value": (70, "f")}),
    "StateMachine": (53, {"name": (55, "s")}),
    "StateMachineNumber": (56, {"name": (138, "s"), "value": (140, "f")}),
    "StateMachineTrigger": (58, {"name": (138, "s")}),
    "StateMachineLayer": (57, {"name": (138, "s")}),
    "AnimationState": (61, {"animationId": (149, "u")}),
    "AnyState": (62, {}),
    "EntryState": (63, {}),
    "ExitState": (64, {}),
    "StateTransition": (65, {"stateToId": (151, "u"), "flags": (152, "u"), "duration": (158, "u"), "exitTime": (160, "u")}),
    "TransitionTriggerCondition": (68, {"inputId": (155, "u")}),
    "TransitionNumberCondition": (70, {"inputId": (155, "u"), "opValue": (156, "u"), "value": (157, "f")}),
}
LOOP, LINEAR, CUBIC, EXIT_AT_PERCENT = 1, 1, 2, 4 | 8
INTERRUPTED = 32  # a flag: another animation may begin during this change


def varint(n):
    out = bytearray()
    while True:
        out.append(n & 127 | (128 if n > 127 else 0))
        n >>= 7
        if not n:
            return bytes(out)


ENCODE = {
    "u": varint,
    "f": lambda v: struct.pack("<f", v),
    "c": lambda v: struct.pack("<I", v),
    "o": lambda v: bytes([v]),
    "b": lambda v: varint(len(v)) + v,
    "s": lambda v: varint(len(v.encode())) + v.encode(),
}


class Riv:
    def __init__(self):
        self.data = bytearray(b"RIVE" + varint(7) + varint(0) + varint(0) + varint(0))
        self.count = 0  # ids of objects inside the artboard

    def add(self, kind, **props):
        key, known = TYPES[kind]
        self.data += varint(key)
        for name, value in props.items():
            number, code = known[name]
            self.data += varint(number) + ENCODE[code](value)
        self.data += b"\0"

    def part(self, kind, **props):
        self.add(kind, **props)
        self.count += 1
        return self.count - 1


# ---- the character ---------------------------------------------------------

LEFT, TOP, WIDTH, HEIGHT = 258, 150, 1536, 1618  # area of the 2048 px picture that is shown
FEET, CHEST, NECK = (1010, 1740), (1010, 1180), (1045, 700)
SHOULDER, ELBOW, WRIST = (1310, 850), (1376, 926), (1445, 1012)  # of the arm on the right side of the picture
MIDDLE = 1026  # the lowered left arm is a mirror picture of the other arm
LOW_SHOULDER, LOW_ELBOW, LOW_WRIST = ((2 * MIDDLE - x, y) for x, y in (SHOULDER, ELBOW, WRIST))
HIPS, LEFT_HIP, RIGHT_HIP = (1010, 1400), (850, 1400), (1160, 1400)  # the legs begin here. They stand on the ground while the hips sway above them
STEP, STRIDE = 0.7, 110  # seconds for one step to the side, and how far it goes. The same numbers are in web/walk.js, which moves the picture
GRID = 30
LONG, TILT = 872, -0.14  # from the fist to the tip of the umbrella, and how the top leans on the stick


def ease(a, b, x):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def weights(x, y):
    """How strongly each bone pulls on a point of the body, in the order of `bones` in build().
    The body picture has only the right arm. The left arm is its own picture."""
    head = (1 - ease(610, 800, y)) * ease(740, 880, x)
    # The edge between the arm and the body: along the chest, then between the hand and the hip.
    low = ease(960, 1110, y)
    edge = (1330 - (y - 900) * 0.25) * (1 - low) + (1294 + max(0, y - 1100) * 0.22) * low
    arm = ease(edge, edge + 190 - 145 * low, x) * (1 - ease(1300, 1400, y))
    total = max(1, arm + head)
    arm, head = arm / total, head / total
    along = lambda joint, reach: ease(-reach, reach, (x - joint[0]) * 0.62 + (y - joint[1]) * 0.78)
    below_elbow, hand = along(ELBOW, 80), along(WRIST, 60)
    rest, upper = 1 - arm - head, 1 - ease(1000, 1380, y)
    leg, side = ease(1330, 1580, y) * (1 - upper), ease(955, 1015, x)
    return rest * (1 - upper) * (1 - leg), rest * upper, head, arm * (1 - below_elbow), arm * below_elbow * (1 - hand), arm * hand, 0, 0, 0, 0, rest * (1 - upper) * leg * (1 - side), rest * (1 - upper) * leg * side


def weights_low_arm(x, y):
    """The same for the picture of the left arm."""
    hips, chest, head, *arm = weights(2 * MIDDLE - x, y)[:6]
    return hips, chest + head, 0, 0, 0, 0, *arm


def weights_holding(x, y):
    """The arm with the umbrella: the elbow follows the upper arm, and the rest turns."""
    turned = ease(-70, 90, (x - holding.ELBOW[0]) * -0.85 + (y - holding.ELBOW[1]) * -0.5)
    return 0, 0, 0, 0, 0, 0, 1 - turned, 0, 0, turned


def step(way, t):
    """One step to the side, at the part t of it from 0 to 1: how far each part is from its rest. way is -1 for the left of the picture and 1 for the right.
    First the leg on that side goes, then the other one comes after it. The page moves the whole picture by ease(0, 1, t) * STRIDE in the same time, so a foot on the ground stays where it is."""
    moved = ease(0, 1, t)
    lead, trail = ((ease(a, b, t) - moved) * STRIDE * way for a, b in ((0.04, 0.5), (0.5, 0.96)))
    lift = lambda a, b: -46 * math.sin(math.pi * min(1, max(0, (t - a) / (b - a))))
    first, second = (lead, lift(0.04, 0.5)), (trail, lift(0.5, 0.96))
    lean = -way * math.sin(math.tau * t)  # over the foot that stands
    left, right = (first, second) if way < 0 else (second, first)
    return {"left leg": left, "right leg": right, "hips": (lean * 12, -9 * abs(math.sin(math.tau * t))), "hips turn": lean * 0.014, "chest turn": lean * 0.03, "arms": lean * 0.13}


def picture(uri):
    return Image.open(BytesIO(base64.b64decode(uri.split(",", 1)[1]))).convert("RGBA")


def build(art):
    riv = Riv()
    images = [("Body", art["bodyDown"], art["box"]), ("Left arm", art["armDown"], art["armBox"])]
    images += [(n, e["src"], e["box"]) for n, e in zip(("Left eye", "Right eye"), art["eyes"])]
    images.append(("Smile", art["smile"]["src"], art["smile"]["box"]))
    cut = picture(art["armDown"])  # the same arm that ends behind the elbow of the other one
    ys, xs = np.mgrid[0:cut.height, 0:cut.width]
    x, y, (ux, uy) = xs + art["armBox"][0] - holding.ELBOW[0], ys + art["armBox"][1] - holding.ELBOW[1], holding.UPPER
    along = x * ux + y * uy  # up the arm. Around the elbow it is only as thick as the other arm, so no corner of it stands out beside the body
    away = np.hypot(x - ux * along.clip(0), y - uy * along.clip(0)) - (along * 0.15).clip(0, 6) - 3 * (along - 100).clip(0)
    alpha = np.asarray(cut.getchannel("A")) * np.clip((holding.THICK - 8 - away) / 5, 0, 1)
    cut.putalpha(Image.fromarray(alpha.astype(np.uint8)))
    file = BytesIO()
    cut.save(file, "WEBP", quality=92, method=6)
    images.append(("Upper arm", "webp," + base64.b64encode(file.getvalue()).decode(), art["armBox"]))
    for name in ("top", "stick", "hand"):
        data = Path(__file__).with_name(f"umbrella_{name}.webp").read_bytes()
        w, h = Image.open(BytesIO(data)).size
        images.append((f"Umbrella {name}", "webp," + base64.b64encode(data).decode(), holding.BOX if name == "hand" else (0, 0, w, h)))

    for name, box in (("hand", thinking_hand.BOX), ("shadow", thinking_hand.SHADE)):
        images.append((f"Thinking {name}", "webp," + base64.b64encode(Path(__file__).with_name(f"thinking_{name}.webp").read_bytes()).decode(), box))

    riv.add("Backboard")
    for i, (name, uri, box) in enumerate(images):
        riv.add("ImageAsset", name=name, assetId=i, width=box[2] - box[0], height=box[3] - box[1])
        riv.add("FileAssetContents", bytes=base64.b64decode(uri.split(",", 1)[1]))

    root = riv.part("Artboard", name="Character", width=WIDTH, height=HEIGHT, clip=True, defaultStateMachineId=0)

    def bone(name, at, parent, origin):
        return riv.part("RootBone", name=name, parentId=parent, x=at[0] - origin[0], y=at[1] - origin[1], length=100)

    base = bone("Body", FEET, root, (LEFT, TOP))
    hips = bone("Hips", HIPS, base, FEET)
    left_leg, right_leg = bone("Left leg", LEFT_HIP, base, FEET), bone("Right leg", RIGHT_HIP, base, FEET)
    chest = bone("Chest", CHEST, hips, HIPS)
    head = bone("Head", NECK, chest, CHEST)
    other = bone("Right arm", SHOULDER, chest, CHEST)
    elbow = bone("Right elbow", ELBOW, other, SHOULDER)
    fore = bone("Right wrist", WRIST, elbow, ELBOW)
    low = bone("Left arm", LOW_SHOULDER, chest, CHEST)
    low_elbow = bone("Left elbow", LOW_ELBOW, low, LOW_SHOULDER)
    low_fore = bone("Left wrist", LOW_WRIST, low_elbow, LOW_ELBOW)
    bones = [(hips, HIPS), (chest, CHEST), (head, NECK), (other, SHOULDER), (elbow, ELBOW), (fore, WRIST), (low, LOW_SHOULDER), (low_elbow, LOW_ELBOW), (low_fore, LOW_WRIST)]
    turn = riv.part("RootBone", name="Umbrella arm", parentId=low, x=holding.ELBOW[0] - LOW_SHOULDER[0], y=holding.ELBOW[1] - LOW_SHOULDER[1], length=100, opacity=0)
    bones += [(turn, holding.ELBOW), (left_leg, LEFT_HIP), (right_leg, RIGHT_HIP)]

    def skinned(index, pull, **look):
        name, uri, (x0, y0, x1, y1) = images[index]
        alpha = np.asarray(picture(uri))[..., 3]
        nx, ny = math.ceil((x1 - x0) / GRID), math.ceil((y1 - y0) / GRID)
        xs, ys = np.linspace(x0, x1, nx + 1), np.linspace(y0, y1, ny + 1)
        used, triangles = {}, bytearray()
        for j in range(ny):
            for i in range(nx):
                cell = alpha[int(ys[j] - y0):math.ceil(ys[j + 1] - y0) + 1, int(xs[i] - x0):math.ceil(xs[i + 1] - x0) + 1]
                if not cell.any():
                    continue
                a, b, c, d = (used.setdefault(p, len(used)) for p in ((i, j), (i + 1, j), (i, j + 1), (i + 1, j + 1)))
                for corner in (a, b, c, b, d, c):
                    triangles += varint(corner)
        image = riv.part("Image", name=name, parentId=root, assetId=index, **look)
        mesh = riv.part("Mesh", parentId=image, triangleIndexBytes=bytes(triangles))
        for i, j in used:
            x, y = float(xs[i]), float(ys[j])
            vertex = riv.part("MeshVertex", parentId=mesh, x=x - LEFT, y=y - TOP, u=(x - x0) / (x1 - x0), v=(y - y0) / (y1 - y0))
            # A point can follow four bones at most.
            strongest = sorted(enumerate(pull(x, y), 1), key=lambda pull: -pull[1])[:4]
            total = sum(w for _, w in strongest) or 1
            pulls = [round(255 * w / total) for _, w in strongest]
            pulls[0] += 255 - sum(pulls)
            riv.part("Weight", parentId=vertex, values=sum(p << 8 * k for k, p in enumerate(pulls)), indices=sum(b << 8 * k for k, (b, _) in enumerate(strongest)))
        skin = riv.part("Skin", parentId=mesh)
        for target, (x, y) in bones:
            riv.part("Tendon", parentId=skin, boneId=target, tx=x - LEFT, ty=y - TOP)
        return image

    def on_head(index, parent, origin):
        name, _, (x0, y0, x1, y1) = images[index]
        return riv.part("Image", name=name, parentId=parent, assetId=index, x=(x0 + x1) / 2 - origin[0], y=(y0 + y1) / 2 - origin[1])

    def paint(shape, color):
        fill = riv.part("Fill", parentId=shape)
        riv.part("SolidColor", parentId=fill, colorValue=color)

    # The umbrella and the arm that holds it, see the gesture "umbrella". This arm is in front of the body and bends at the elbow.
    # The stick grows out of the fist, and then the top opens from its tip.
    CLOTH, POLE, HAND, CHIN, SHADE = 6, 7, 8, 9, 10
    size = lambda index: images[index][2][2:]
    fist = [holding.FIST[i] - holding.ELBOW[i] for i in (0, 1)]
    held = riv.part("Node", name="Umbrella", parentId=turn, x=fist[0], y=fist[1], rotation=holding.LEAN)
    cloth = riv.part("Node", name="Umbrella cloth", parentId=held, y=-LONG, rotation=TILT)
    riv.part("Image", name="Umbrella top", parentId=cloth, assetId=CLOTH, y=size(CLOTH)[1] / 2)
    hand = skinned(HAND, weights_holding, opacity=0)
    chin = skinned(CHIN, lambda x, y: (0,) * 9 + (1,), opacity=0)  # the arm of Elvo when it thinks, all of it turns at the elbow
    pole = riv.part("Node", name="Umbrella pole", parentId=held, y=-150)
    riv.part("Image", name="Umbrella stick", parentId=pole, assetId=POLE, y=-size(POLE)[1] / 2)

    # Rive draws the first part on top, so the face comes before the body.
    eyes_at = (1055, 449)
    face_at, lips_at = (1055, 470), (1067, 506)
    face = riv.part("Node", name="Face", parentId=head, x=face_at[0] - NECK[0], y=face_at[1] - NECK[1])  # moves to turn the head
    eyes = riv.part("Node", name="Eyes", parentId=face, x=eyes_at[0] - face_at[0], y=eyes_at[1] - face_at[1])
    eye_l, eye_r = on_head(2, eyes, eyes_at), on_head(3, eyes, eyes_at)
    around = riv.part("Node", name="Lips", parentId=face, x=lips_at[0] - face_at[0], y=lips_at[1] - face_at[1])  # the mood shapes them
    smile = on_head(4, around, lips_at)

    # Only while it thinks: one brow is higher than the other, and the mouth is a small round "hmm".
    hmm_face = riv.part("Node", name="Thinking face", parentId=face, opacity=0)
    brows = []
    for name, x, y, w, h, turned in (("Left brow", 966, 366, 54, 13, -0.3), ("Right brow", 1138, 344, 54, 13, 0.1), ("Round mouth", 1062, 512, 36, 40, 0)):
        shape = riv.part("Shape", name=name, parentId=hmm_face, x=x - face_at[0], y=y - face_at[1], rotation=turned)
        riv.part("Ellipse", parentId=shape, width=w, height=h)
        paint(shape, 0xFF3B2358)
        brows.append((shape, y - face_at[1]))

    # The open mouth is drawn 100 units wide each side and 100 deep, then scaled.
    mouth = riv.part("Node", name="Open mouth", parentId=around, x=1066 - lips_at[0], y=503 - lips_at[1], rotation=-0.1, opacity=0)
    inner = riv.part("Node", name="Teeth and tongue", parentId=mouth)
    lips = riv.count + 9  # drawn behind the teeth and tongue, so it is written after them
    riv.part("ClippingShape", parentId=inner, sourceId=lips)

    def oval(name, y, w, h, color):
        shape = riv.part("Shape", name=name, parentId=inner, y=y)
        riv.part("Ellipse", parentId=shape, width=w, height=h)
        paint(shape, color)
        return shape

    tongue = oval("Tongue", 102, 136, 80, 0xFFE792B4)
    teeth = oval("Teeth", -8, 160, 44, 0xFFFFFAF6)
    assert riv.part("Shape", name="Inside", parentId=mouth) == lips
    path = riv.part("PointsPath", parentId=lips, isClosed=True)
    points = [((-104, -2), (-104, 74), (-62, -14)), ((104, -2), (62, -14), (104, 74)), ((0, 104), (58, 104), (-58, 104))]
    for (x, y), a, b in points:
        polar = lambda p: (math.atan2(p[1] - y, p[0] - x), math.hypot(p[0] - x, p[1] - y))
        (ra, da), (rb, db) = polar(a), polar(b)
        riv.part("CubicDetachedVertex", parentId=path, x=x, y=y, inRotation=ra, inDistance=da, outRotation=rb, outDistance=db)
    paint(lips, 0xFF3B2358)
    left, top, right, bottom = thinking_hand.SHADE
    shade = riv.part("Image", name="Thinking shadow", parentId=chest, assetId=SHADE, x=(left + right) / 2 - CHEST[0], y=(top + bottom) / 2 - CHEST[1], opacity=0)  # of that arm on the body
    skinned(0, weights)
    open_arm = skinned(1, weights_low_arm)
    short_arm = skinned(5, weights_low_arm, opacity=0)
    smooth = riv.part("CubicEaseInterpolator", x1=0.42, y1=0, x2=0.58, y2=1)

    # ---- animations: {(object, property): [(frame, value), ...]} at 60 frames a second

    names = []

    def animation(name, frames, tracks, loop=True):
        names.append(name)
        riv.add("LinearAnimation", name=name, fps=60, duration=frames, loopValue=LOOP if loop else 0)
        for target in dict.fromkeys(t for t, _ in tracks):
            riv.add("KeyedObject", objectId=target)
            for (owner, prop), keys in tracks.items():
                if owner != target:
                    continue
                riv.add("KeyedProperty", propertyKey=(BONE if owner in {base} | {b for b, _ in bones} else NODE)[prop][0])
                if isinstance(keys, tuple):  # an already smooth curve, one value every 3 frames
                    for i, value in enumerate(keys):
                        riv.add("KeyFrameDouble", frame=min(i * 3, frames), interpolationType=LINEAR, value=value)
                    continue
                for frame, value in keys if isinstance(keys, list) else [(0, keys)]:
                    riv.add("KeyFrameDouble", frame=frame, interpolationType=CUBIC, interpolatorId=smooth, value=value)

    def swing(frames, low, high, times=1, start=0.0):
        """Move between two values, `times` round trips in the loop, starting part-way round."""
        step = frames / times / 2
        middle, reach = (low + high) / 2, (high - low) / 2
        first = middle + reach * math.sin(start * math.tau)
        keys, k = [(0, first)], 0
        offset = (0.25 - start) % 1 * step * 2
        while offset + k * step < frames - 0.5:
            at = round(offset + k * step)
            if at > 0:
                keys.append((at, middle + (reach if k % 2 == 0 else -reach)))
            k += 1
        return keys + [(frames, first)]

    neck_y, base_y = NECK[1] - CHEST[1], FEET[1] - TOP
    eyes_x, eyes_y = eyes_at[0] - face_at[0], eyes_at[1] - face_at[1]
    face_x, face_y = face_at[0] - NECK[0], face_at[1] - NECK[1]
    hips_x, hips_y = HIPS[0] - FEET[0], HIPS[1] - FEET[1]
    hang, bend = 0.15, 0.1  # how far the arms hang down from the pose of the picture
    rest = {
        (hips, "rotation"): 0, (hips, "x"): hips_x, (hips, "y"): hips_y, (base, "scaleX"): 1, (base, "scaleY"): 1, (chest, "rotation"): 0, (chest, "scaleY"): 1,
        (other, "rotation"): hang, (elbow, "rotation"): bend / 2, (fore, "rotation"): bend, (fore, "scaleX"): 1, (fore, "scaleY"): 1,
        (low, "rotation"): -hang, (low_elbow, "rotation"): -bend / 2, (low_fore, "rotation"): -bend, (low_fore, "scaleX"): 1, (low_fore, "scaleY"): 1,
        (head, "rotation"): 0, (head, "y"): neck_y, (head, "scaleY"): 1,
        (face, "x"): face_x, (face, "y"): face_y, (eyes, "x"): eyes_x, (eyes, "y"): eyes_y,
    } | {(leg, axis): at[i] - FEET[i] for leg, at in ((left_leg, LEFT_HIP), (right_leg, RIGHT_HIP)) for i, axis in enumerate("xy")}

    def glances(frames, *looks):
        """The eyes jump to a point and stay there, as real eyes do. looks: (part of the loop, right, down)."""
        across, down, x, y = [(0, eyes_x)], [(0, eyes_y)], 0, 0
        for part, right, below in looks + ((1, 0, 0),):
            at = round(part * frames)
            across += [(at - 7, eyes_x + x), (at, eyes_x + right)]
            down += [(at - 7, eyes_y + y), (at, eyes_y + below)]
            x, y = right, below
        return {(eyes, "x"): across, (eyes, "y"): down}

    # Long loops whose parts move at different speeds, so the same moment does not come back often.
    long = 1440
    idle = rest | {
        (base, "scaleY"): swing(long, 0.9955, 1.0045, 7), (base, "scaleX"): swing(long, 0.997, 1.003, 7, 0.5),
        # The weight goes slowly from one foot to the other, and the chest turns back a little, so the head stays over the feet.
        (hips, "x"): swing(long, hips_x - 20, hips_x + 20, 4), (hips, "rotation"): swing(long, -0.014, 0.014, 4, 0.05), (chest, "rotation"): swing(long, -0.018, 0.018, 4, 0.42),
        (low, "rotation"): swing(long, -hang - 0.02, -hang + 0.025, 3), (low_fore, "rotation"): swing(long, -bend - 0.03, -bend + 0.03, 4, 0.2),
        (other, "rotation"): swing(long, hang - 0.02, hang + 0.02, 4, 0.25), (fore, "rotation"): swing(long, bend - 0.03, bend + 0.03, 5, 0.6),
        (head, "rotation"): swing(long, -0.025, 0.025, 3, 0.1), (face, "x"): swing(long, face_x - 5, face_x + 5, 2, 0.4),
    } | glances(long, (0.13, 7, 1), (0.21, 0, 0), (0.42, -8, -2), (0.5, -3, 2), (0.56, 0, 0), (0.78, 5, -4), (0.86, 0, 0))
    animation("idle", long, idle)
    animation("listening", long, idle | {
        (head, "rotation"): swing(long, 0.05, 0.1, 4), (chest, "rotation"): swing(long, -0.004, 0.034, 4, 0.42),
        (other, "rotation"): swing(long, hang + 0.02, hang + 0.05, 3), (low, "rotation"): swing(long, -hang - 0.05, -hang - 0.02, 4, 0.3),
    } | glances(long, (0.3, 3, 2), (0.36, 0, 0), (0.7, -3, 1), (0.77, 0, 0)))
    animation("thinking", long, idle | {
        (head, "rotation"): swing(long, -0.09, -0.04, 5), (other, "rotation"): swing(long, hang, hang + 0.05, 4), (low, "rotation"): swing(long, -hang + 0.02, -hang + 0.1, 3), (low_fore, "rotation"): swing(long, -bend + 0.05, -bend + 0.2, 5),
        (face, "x"): swing(long, face_x + 2, face_x + 14, 4), (face, "y"): face_y - 8,
    } | glances(long, (0.01, 10, -9), (0.17, -8, -9), (0.3, 4, -11), (0.42, 11, -6), (0.6, -9, -8), (0.8, 9, -10)))
    animation("talking", long, idle | {
        (hips, "x"): swing(long, hips_x - 26, hips_x + 26, 6), (hips, "rotation"): swing(long, -0.02, 0.02, 6, 0.05), (chest, "rotation"): swing(long, -0.028, 0.028, 5, 0.62),
        (low, "rotation"): swing(long, -hang - 0.02, -hang + 0.08, 5), (low_fore, "rotation"): swing(long, -bend - 0.04, -bend + 0.1, 7, 0.4),
        (other, "rotation"): swing(long, hang - 0.08, hang + 0.02, 6, 0.2), (fore, "rotation"): swing(long, bend - 0.1, bend + 0.04, 8, 0.5),
        (head, "rotation"): swing(long, -0.045, 0.045, 5, 0.1), (head, "y"): swing(long, neck_y - 4, neck_y + 4, 13),
        (face, "x"): swing(long, face_x - 9, face_x + 9, 4, 0.7),
    } | glances(long, (0.1, 5, 0), (0.17, 0, 0), (0.35, -6, -3), (0.41, 0, 0), (0.6, 4, 3), (0.65, 0, 0), (0.83, -5, 0), (0.9, 0, 0)))
    animation("still", 60, rest)

    # ---- gestures, each played once over the pose. Times are in seconds, values are changes from the rest pose.

    gestures = {}

    def gesture(name, seconds, **parts):
        places = {
            "body": (hips, "rotation"), "chest": (chest, "rotation"),
            "other": (other, "rotation"), "elbow": (elbow, "rotation"), "fore": (fore, "rotation"),
            "low": (low, "rotation"), "low_elbow": (low_elbow, "rotation"), "low_fore": (low_fore, "rotation"),
            "head": (head, "rotation"), "head_y": (head, "y"), "head_long": (head, "scaleY"),
            "face_x": (face, "x"), "face_y": (face, "y"), "eyes_x": (eyes, "x"), "eyes_y": (eyes, "y"),
        }
        frames = round(seconds * 60)

        def curve(keys, start, late=0.0, soft=5.0):
            """A flowing line through the keys. `late` lets a hand follow its arm, as a real one does."""
            keys = [(0, 0), *((t + late, v) for t, v in keys), (seconds, 0)]
            times, values = zip(*keys)
            line = np.zeros(frames + 1)
            for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
                for f in range(round(t0 * 60), min(frames, round(t1 * 60)) + 1):
                    line[f] = v0 + (v1 - v0) * ease(t0, t1, f / 60)
            reach = round(soft * 3)
            kernel = np.exp(-0.5 * (np.arange(-reach, reach + 1) / soft) ** 2)
            line = np.convolve(np.pad(line, reach, mode="edge"), kernel / kernel.sum(), "valid")
            line *= [ease(0, 9, min(f, frames - f)) for f in range(frames + 1)]  # begins and ends at rest
            return tuple(start + float(line[min(f, frames)]) for f in range(0, frames + 3, 3))

        # The elbow shares the bend between the arm and the hand.
        for hand, joint in (("fore", "elbow"), ("low_fore", "low_elbow")):
            if hand in parts and joint not in parts:
                parts[joint] = [(t, v * 0.5) for t, v in parts[hand]]
                parts[hand] = [(t, v * 0.7) for t, v in parts[hand]]
        tracks = {}
        for part, keys in parts.items():
            if part in ("near", "low_near"):  # a bigger hand looks closer
                for side in ("scaleX", "scaleY"):
                    tracks[fore if part == "near" else low_fore, side] = curve(keys, 1, 0.05)
            elif part == "tracks":
                tracks |= keys
            elif part == "jump":
                tracks[base, "y"] = tuple(2 * base_y - v for v in curve(keys, base_y, soft=2))
            elif part in ("left_eye", "right_eye"):
                tracks[eye_l if part == "left_eye" else eye_r, "scaleY"] = curve(keys, 1, soft=1)
            else:
                late = {"elbow": 0.04, "low_elbow": 0.04, "fore": 0.1, "low_fore": 0.1, "face_x": -0.03}.get(part, 0)
                tracks[places[part]] = curve(keys, rest[places[part]], late, 1.5 if part.startswith("eyes") else 5)
        gestures[name] = seconds
        animation(name, frames, tracks, loop=False)

    def beats(first, gap, *values):
        return [(first + gap * i, v) for i, v in enumerate(values)]

    # Lifting: the left arm (low) turns with plus, the right arm (other) with minus. Both start from hanging down.
    gesture("wave", 3.4, low=[(0.18, -0.05), (0.75, 0.96), (1.1, 0.88), (1.5, 0.96), (1.9, 0.88), (2.35, 0.9)],
            low_elbow=[(0.25, 0.1), (0.75, 0.76), (1.0, 0.48), (1.3, 0.86), (1.6, 0.48), (1.9, 0.86), (2.2, 0.52), (2.45, 0.6)],
            low_fore=[(0.35, -0.1), (0.75, 0.42), (1.0, 0.1), (1.3, 0.56), (1.6, 0.1), (1.9, 0.56), (2.2, 0.15), (2.45, 0.25)],
            head=[(0.6, -0.06), (1.4, -0.03), (2.3, -0.05)], chest=[(0.2, -0.008), (0.8, 0.025), (2.2, 0.02)], body=[(0.8, 0.008), (2.2, 0.006)],
            face_x=[(0.6, -8), (2.3, -6)], other=[(0.8, 0.03), (2.2, 0.02)])
    gesture("nod", 1.3, head_y=beats(0.22, 0.2, 17, 0, 13, 0), head_long=beats(0.22, 0.2, -0.03, 0, -0.02, 0), face_y=beats(0.2, 0.2, 15, -3, 11, 0))
    gesture("shake", 1.5, face_x=beats(0.2, 0.24, 24, -24, 20, -12), head=beats(0.22, 0.24, 0.035, -0.035, 0.03, -0.015),
            eyes_x=beats(0.18, 0.24, 5, -5, 4, -2), fore=[(0.5, -0.2), (1.0, -0.16)], low_fore=[(0.5, 0.2), (1.0, 0.16)])
    gesture("open", 2.3, other=[(0.4, -0.45), (0.8, -0.38), (1.2, -0.46), (1.7, -0.38)], fore=[(0.45, -0.34), (0.85, -0.2), (1.25, -0.36), (1.7, -0.24)],
            low=[(0.45, 0.43), (0.85, 0.37), (1.25, 0.45), (1.7, 0.36)], low_fore=[(0.5, 0.32), (0.9, 0.18), (1.3, 0.35), (1.7, 0.22)],
            near=[(0.4, 0.06), (1.7, 0.05)], low_near=[(0.45, 0.06), (1.7, 0.05)], head=[(0.5, -0.04), (1.6, -0.03)], face_y=[(0.4, -5), (1.6, -3)])
    gesture("offer", 2.1, other=[(0.4, -0.2), (1.5, -0.17)], fore=[(0.4, 0), (0.8, -0.12), (1.5, -0.04)], near=[(0.45, 0.16), (1.5, 0.14)],
            chest=[(0.5, 0.025), (1.5, 0.02)], head=[(0.5, 0.08), (1.6, 0.07)], face_x=[(0.4, 7), (1.6, 6)], low=[(0.5, -0.03), (1.5, -0.02)])
    gesture("offer left", 2.1, low=[(0.4, 0.2), (1.5, 0.17)], low_fore=[(0.4, 0), (0.8, 0.12), (1.5, 0.04)], low_near=[(0.45, 0.16), (1.5, 0.14)],
            chest=[(0.5, -0.025), (1.5, -0.02)], head=[(0.5, -0.08), (1.6, -0.07)], face_x=[(0.4, -8), (1.6, -7)], other=[(0.5, 0.03), (1.5, 0.02)])
    gesture("shrug", 1.9, other=[(0.35, -0.38), (1.2, -0.35)], fore=[(0.35, -0.46), (1.2, -0.42)], low=[(0.35, 0.38), (1.2, 0.35)], low_fore=[(0.35, 0.46), (1.2, 0.42)],
            head_y=[(0.35, 16), (1.2, 14)], head=[(0.4, 0.1), (1.3, 0.09)], eyes_y=[(0.3, -6), (1.2, -5)])
    gesture("lean", 2.6, chest=[(0.7, 0.035), (1.9, 0.03)], head=[(0.7, 0.12), (1.9, 0.11)], head_y=[(0.7, 7), (1.9, 6)], other=[(0.7, 0.03), (1.9, 0.02)],
            fore=[(0.8, 0.12), (1.9, 0.1)], low=[(0.8, 0.06), (1.9, 0.05)], low_fore=[(0.8, -0.12), (1.9, -0.1)], low_near=[(0.8, 0.07), (1.9, 0.06)], face_y=[(0.7, 6), (1.9, 5)])
    gesture("cheer", 1.9, jump=[(0.12, -8), (0.38, 58), (0.62, 0), (0.88, 40), (1.12, 0), (1.32, 14), (1.5, 0)], other=beats(0.35, 0.25, -0.62, -0.46, -0.62, -0.46, -0.3),
            fore=beats(0.35, 0.25, -0.5, -0.26, -0.5, -0.26, -0.1), low=beats(0.35, 0.25, 0.62, 0.46, 0.62, 0.46, 0.3), low_fore=beats(0.35, 0.25, 0.5, 0.26, 0.5, 0.26, 0.1), face_y=[(0.35, -10), (1.3, -5)])
    gesture("idea", 1.8, low=[(0.3, 0.4), (0.55, 0.3), (0.8, 0.42), (1.3, 0.36)], low_fore=[(0.3, 0.55), (0.55, 0.35), (0.8, 0.56), (1.3, 0.48)], low_near=[(0.35, 0.05), (1.3, 0.04)],
            head=[(0.35, -0.06), (1.3, -0.05)], head_y=[(0.12, 8), (0.35, -9), (1.3, -5)], face_y=[(0.35, -9), (1.3, -6)],
            left_eye=[(0.3, 0.25), (1.3, 0.18)], right_eye=[(0.3, 0.25), (1.3, 0.18)])
    gesture("beat left", 1.5, low=[(0.28, 0.26), (0.5, 0.08), (0.78, 0.24), (1.0, 0.06)], low_fore=[(0.3, 0.32), (0.52, -0.04), (0.8, 0.28), (1.02, 0)],
            low_near=[(0.5, 0.07), (0.8, 0.02), (1.02, 0.05)], face_x=[(0.3, -10), (1.0, -7)], head_y=[(0.5, 6), (0.75, 0), (1.0, 5)])
    gesture("beat right", 1.5, other=[(0.28, -0.26), (0.5, -0.08), (0.78, -0.24), (1.0, -0.06)], fore=[(0.3, -0.32), (0.52, 0.04), (0.8, -0.28), (1.02, 0)],
            near=[(0.5, 0.07), (0.8, 0.02), (1.02, 0.05)], face_x=[(0.3, 11), (1.0, 8)], head_y=[(0.5, 6), (0.75, 0), (1.0, 5)])
    gesture("giggle", 1.6, head_y=beats(0.15, 0.13, 9, -2, 9, -2, 8, -1, 6, 0), chest=beats(0.2, 0.26, 0.014, -0.01, 0.014, -0.006), head=[(0.4, 0.07), (1.2, 0.06)],
            left_eye=[(0.2, -0.6), (1.15, -0.55)], right_eye=[(0.2, -0.6), (1.15, -0.55)], low_fore=beats(0.2, 0.26, -0.1, 0, -0.1, 0), fore=beats(0.2, 0.26, 0.1, 0, 0.1, 0))
    gesture("wink", 1.3, right_eye=[(0.25, 0), (0.36, -0.9), (0.62, -0.9), (0.76, 0)], head=[(0.35, 0.1), (0.9, 0.08)], face_x=[(0.35, -6), (0.9, -5)], low_fore=[(0.4, 0.2), (0.8, 0.15)])
    gesture("look", 2.4, eyes_x=[(0.12, 9), (0.95, 9), (1.1, -8), (1.8, -8), (1.95, 0)], face_x=[(0.4, 18), (0.95, 18), (1.45, -16), (1.8, -16)], head=[(0.45, 0.03), (0.95, 0.03), (1.45, -0.03), (1.8, -0.03)])

    # A shower: a small step back, so there is room above the head. The arm swings up with the closed umbrella in its fist, the stick grows and
    # the top pops open over the whole body. Elvo looks up at it and feels the drops with the other hand.
    end, small = 6.0, 0.82
    last = round(end * 60)
    away = [(0, 1), (36, small), (last - 48, small), (last, 1)]
    down, swap, shut, late, grown = -1.15, 14, (0.1, 0.62), last - 66, (LONG - 140) / 700  # the arm at its lowest, when the hands change, the closed top, when it closes, and how long the stick gets
    seen = lambda on, off: [(0, off), (swap, off), (swap + 5, on), (late + 26, on), (late + 31, off), (last, off)]
    gesture("umbrella", end, low=[(0.24, 0.12), (0.6, 0.35), (4.9, 0.35), (5.35, 0.12)], low_fore=[(0.24, 0.5), (0.6, 0.5), (4.9, 0.5), (5.35, 0.5)],
            other=[(1.2, 0), (1.7, -0.1), (2.4, -0.12), (3.0, -0.09), (3.7, 0)], fore=[(1.2, 0), (1.7, -0.2), (2.4, -0.04), (3.0, -0.2), (3.7, 0)], near=[(1.2, 0), (1.8, 0.06), (3.0, 0.05), (3.7, 0)],
            head=[(0.5, -0.03), (1.6, 0.05), (3.2, 0.04), (4.1, -0.03), (4.9, -0.02)],
            face_y=[(0.5, -10), (1.4, -10), (2.0, 0), (4.9, 0)], face_x=[(0.5, -8), (1.8, 12), (3.0, 12), (3.8, -8), (4.8, -6)], eyes_y=[(0.4, -8), (1.4, -8), (1.7, 0)], eyes_x=[(1.6, 0), (1.8, 7), (3.0, 7), (3.4, -7), (4.5, -7), (4.8, 0)],
            tracks={(hips, "x"): hips_x, (hips, "rotation"): 0, (chest, "rotation"): 0, (base, "scaleX"): away, (base, "scaleY"): away, (turn, "opacity"): seen(1, 0), (hand, "opacity"): seen(1, 0), (short_arm, "opacity"): seen(1, 0), (open_arm, "opacity"): seen(0, 1), (chin, "opacity"): 0, (shade, "opacity"): 0,
                    (turn, "rotation"): [(0, down), (swap - 2, down), (36, 0.05), (46, 0), (120, 0.025), (190, -0.015), (260, 0.02), (late + 8, 0), (late + 30, down), (last, down)],
                    (pole, "scaleY"): [(0, 0.12), (30, 0.12), (44, grown), (late + 6, grown), (late + 18, 0.12), (last, 0.12)],
                    (cloth, "y"): [(0, -330), (30, -330), (44, -LONG), (late + 6, -LONG), (late + 18, -330), (last, -330)],
                    (cloth, "scaleX"): [(0, shut[0]), (42, shut[0]), (55, 1.05), (63, 0.985), (72, 1), (late - 6, 1), (late + 8, shut[0])],
                    (cloth, "scaleY"): [(0, shut[1]), (42, shut[1]), (55, 0.95), (63, 1.02), (72, 1), (late - 6, 1), (late + 8, shut[1])]})

    # ---- one step to each side. The legs belong to no other movement, so Elvo can also talk, point and nod while it walks.
    steps = {"step left": -1, "step right": 1}
    for name, way in steps.items():
        frames = round(STEP * 60)
        each = [step(way, f / frames) for f in range(0, frames + 1, 3)]
        line = lambda part, start, axis=None: tuple(start + (one[part] if axis is None else one[part][axis]) for one in each)
        animation(name, frames, {(leg, axis): line(part, rest[leg, axis], i) for leg, part in ((left_leg, "left leg"), (right_leg, "right leg"), (hips, "hips")) for i, axis in enumerate("xy")} | {
            (hips, "rotation"): line("hips turn", 0), (chest, "rotation"): line("chest turn", 0), (low, "rotation"): line("arms", -hang), (other, "rotation"): line("arms", hang),
        }, loop=False)

    blink = [(0, 1), (150, 1), (155, 0.08), (160, 1), (390, 1), (395, 0.08), (400, 1), (412, 1), (417, 0.08), (422, 1), (560, 1)]
    animation("blink", 560, {(eye_l, "scaleY"): blink, (eye_r, "scaleY"): blink})
    ground = {(base, "y"): base_y, (turn, "opacity"): 0, (hand, "opacity"): 0, (chin, "opacity"): 0, (shade, "opacity"): 0, (short_arm, "opacity"): 0, (open_arm, "opacity"): 1}  # the umbrella is gone again whatever comes after it
    def feeling(eye_width, eye_height, lip_width, lip_height, lip_tilt=0):
        return {(eyes, "scaleX"): eye_width, (eyes, "scaleY"): eye_height, (around, "scaleX"): lip_width, (around, "scaleY"): lip_height, (around, "rotation"): lip_tilt}

    animation("happy", 60, ground | feeling(1, 1, 1.08, 1.1))
    animation("excited", 60, ground | feeling(1.05, 1.14, 1.32, 1.35))
    animation("caring", 60, ground | feeling(1.02, 0.84, 0.84, 0.8, 0.05))
    animation("surprised", 60, ground | feeling(1.1, 1.3, 0.76, 1.25))
    shapes = {  # half width, depth, teeth, tongue
        "closed": None, "aa": (30, 40, 0.5, 1), "ah": (32, 30, 0.6, 0.8), "ee": (38, 19, 1, 0.3), "oh": (21, 33, 0, 0.6),
        "oo": (14, 19, 0, 0), "fv": (27, 10, 1, 0), "ll": (27, 22, 0.6, 1), "ss": (32, 11, 1, 0), "rr": (20, 17, 0, 0.3), "kk": (26, 17, 0.6, 0.5),
    }
    for name, shape in shapes.items():
        w, d, te, to = shape or (28, 4, 0, 0)
        animation(f"mouth {name}", 1, {
            (mouth, "scaleX"): w / 100, (mouth, "scaleY"): d / 100, (mouth, "opacity"): float(bool(shape)),
            (smile, "opacity"): float(not shape), (teeth, "opacity"): te, (tongue, "opacity"): to,
        }, loop=False)

    # Thinking: the hand comes up to the chin and stays there, the other palm is open, the eyes look up and the mouth is a small "hmm".
    # It lies over the pose and the mouth, because the answer may come after one second or after ten.
    # While the hands change, both lower arms point to the side and up, so only the hand seems to close.
    down = thinking_hand.UPPER_TURN  # the upper arm hangs beside the body, and the lower arm turns back by as much, as it was sculpted
    lifted = {low: -hang + 0.22, low_elbow: 0.75, low_fore: 1.15}
    aside = -1.62
    near, small = 0.72, 0.74  # the arm comes up close to the body and to the child, so it looks shorter on its way
    hmm = {(hmm_face, "opacity"): 1, (mouth, "opacity"): 0, (smile, "opacity"): 0, (eyes, "scaleX"): 1.06, (eyes, "scaleY"): 1.12}
    held_up = {(chin, "opacity"): 1, (short_arm, "opacity"): 1, (open_arm, "opacity"): 0}
    up = lambda a, b, frames: {part: [(0, 1 - on), (a, 1 - on), (b, on), (frames, on)] for part, on in held_up.items()}
    gone = lambda a, b, frames: {part: [(0, on), (a, on), (b, 1 - on), (frames, 1 - on)] for part, on in held_up.items()}
    both = lambda part, keys: {(part, "scaleX"): keys, (part, "scaleY"): keys}
    # where the parts are while it thinks: low arm, its hand, other arm, its elbow and hand, chest, head
    there = {(low, "rotation"): down, (low_elbow, "rotation"): 0, (low_fore, "rotation"): 0, (other, "rotation"): hang - 0.3, (elbow, "rotation"): bend / 2 - 0.12, (fore, "rotation"): bend - 0.2,
             (chest, "rotation"): -0.012, (head, "rotation"): -0.09}
    frames = 34
    animation("think begins", frames, up(10, 12, frames) | {part: [(0, rest[part]), (frames - 4, value), (frames, value)] for part, value in there.items()} | {
        (low, "rotation"): [(0, -hang), (11, lifted[low]), (frames - 5, down), (frames, down)],
        (low_elbow, "rotation"): [(0, -bend / 2), (11, lifted[low_elbow]), (12, lifted[low_elbow]), (14, 0), (frames, 0)],
        (low_fore, "rotation"): [(0, -bend), (11, lifted[low_fore]), (12, lifted[low_fore]), (14, 0), (frames, 0)],
        (turn, "rotation"): [(0, aside), (9, aside), (28, -down + 0.05), (frames, -down)], (shade, "opacity"): [(0, 0), (21, 0), (30, 1), (frames, 1)],
        (hmm_face, "opacity"): [(0, 0), (14, 0), (20, 1), (frames, 1)], (smile, "opacity"): [(0, 1), (14, 1), (18, 0), (frames, 0)],
    } | both(low_elbow, [(0, 1), (11, near), (12, near), (14, 1), (frames, 1)]) | both(low_fore, [(0, 1), (11, 1.12), (12, 1.12), (14, 1), (frames, 1)]) | both(turn, [(0, small), (10, small), (27, 1), (frames, 1)]), loop=False)
    frames = 480
    brow_left, brow_right = brows[0], brows[1]
    tap = [(0, -down), (150, -down), (158, -down + 0.035), (166, -down), (174, -down + 0.035), (182, -down), (330, -down - 0.012), (frames, -down)]  # the finger taps the chin twice
    animation("think", frames, held_up | hmm | there | both(turn, 1) | both(low_elbow, 1) | both(low_fore, 1) | {
        (turn, "rotation"): tap, (head, "rotation"): swing(frames, -0.11, -0.055, 2, 0.1), (other, "rotation"): swing(frames, hang - 0.34, hang - 0.25, 3, 0.4),
        (chest, "rotation"): swing(frames, -0.018, -0.004, 2), (shade, "opacity"): 1,
        (brow_left[0], "y"): swing(frames, brow_left[1] - 5, brow_left[1] + 3, 3), (brow_right[0], "y"): swing(frames, brow_right[1] - 9, brow_right[1] + 2, 3, 0.15),
    }, loop=True)
    frames = 28
    animation("think ends", frames, gone(15, 17, frames) | {part: [(0, value), (frames, rest[part])] for part, value in there.items()} | {
        (low, "rotation"): [(0, down), (16, lifted[low]), (frames, -hang)],
        (low_elbow, "rotation"): [(0, 0), (13, 0), (15, lifted[low_elbow]), (17, lifted[low_elbow]), (frames, -bend / 2)],
        (low_fore, "rotation"): [(0, 0), (13, 0), (15, lifted[low_fore]), (17, lifted[low_fore]), (frames, -bend)],
        (turn, "rotation"): [(0, -down), (17, aside), (frames, aside)], (shade, "opacity"): [(0, 1), (6, 0), (frames, 0)],
        (hmm_face, "opacity"): [(0, 1), (6, 0), (frames, 0)],
    } | both(low_elbow, [(0, 1), (13, 1), (15, near), (17, near), (frames, 1)]) | both(low_fore, [(0, 1), (13, 1), (15, 1.12), (17, 1.12), (frames, 1)])
      | both(turn, [(0, 1), (16, small), (18, small), (frames, 1)]), loop=False)  # the umbrella needs its arm at the full size again

    # ---- state machine

    riv.add("StateMachine", name="Chat")
    inputs = ["mode", "mood", "mouth", *gestures, *steps]
    for name in inputs[:3]:
        riv.add("StateMachineNumber", name=name, value=0)
    for name in inputs[3:]:
        riv.add("StateMachineTrigger", name=name)

    def choose(layer, field, animations, ms):
        """One state per animation, picked by the value of a number input."""
        riv.add("StateMachineLayer", name=layer)
        riv.add("AnyState")
        for i in range(len(animations)):
            riv.add("StateTransition", stateToId=i + 3, duration=ms)
            riv.add("TransitionNumberCondition", inputId=inputs.index(field), opValue=0, value=i)
        riv.add("EntryState")
        riv.add("StateTransition", stateToId=3)
        riv.add("ExitState")
        for name in animations:
            riv.add("AnimationState", animationId=names.index(name))

    def play_once(layer, animations, begin, end, flags=EXIT_AT_PERCENT):
        """A trigger plays each animation once over the layers before. begin and end: milliseconds to go into it and out of it."""
        riv.add("StateMachineLayer", name=layer)
        riv.add("AnyState")
        for i, name in enumerate(animations):
            riv.add("StateTransition", stateToId=i + 3, duration=begin)
            riv.add("TransitionTriggerCondition", inputId=inputs.index(name))
        riv.add("EntryState")
        riv.add("ExitState")
        for name in animations:
            riv.add("AnimationState", animationId=names.index(name))
            riv.add("StateTransition", stateToId=2, duration=end, flags=flags, exitTime=100)

    choose("Pose", "mode", ["idle", "listening", "thinking", "talking", "still"], 700)
    choose("Mood", "mood", ["happy", "excited", "caring", "surprised"], 500)
    choose("Mouth", "mouth", [f"mouth {s}" for s in shapes], 45)
    riv.add("StateMachineLayer", name="Blink")
    riv.add("AnyState")
    riv.add("EntryState")
    riv.add("StateTransition", stateToId=3)
    riv.add("ExitState")
    riv.add("AnimationState", animationId=names.index("blink"))
    play_once("Walk", steps, 180, 600, EXIT_AT_PERCENT | INTERRUPTED)  # the next step may begin while this one fades out. Before the next two, so the hand stays at the chin and a gesture keeps its arms
    riv.add("StateMachineLayer", name="Think")  # states: 1 waits, 3 begins, 4 goes on, 5 ends
    thinks = lambda yes: riv.add("TransitionNumberCondition", inputId=inputs.index("mode"), opValue=0 if yes else 1, value=2)
    riv.add("AnyState")
    riv.add("EntryState")
    riv.add("StateTransition", stateToId=3, duration=120)
    thinks(True)
    riv.add("ExitState")
    riv.add("AnimationState", animationId=names.index("think begins"))
    riv.add("StateTransition", stateToId=5, duration=160)
    thinks(False)
    riv.add("StateTransition", stateToId=4, duration=120, flags=EXIT_AT_PERCENT, exitTime=100)
    riv.add("AnimationState", animationId=names.index("think"))
    riv.add("StateTransition", stateToId=5, duration=120)
    thinks(False)
    riv.add("AnimationState", animationId=names.index("think ends"))
    riv.add("StateTransition", stateToId=3, duration=160)
    thinks(True)
    riv.add("StateTransition", stateToId=1, duration=200, flags=EXIT_AT_PERCENT, exitTime=100)
    play_once("Gesture", gestures, 250, 600)
    return bytes(riv.data), gestures


if __name__ == "__main__":
    source = Path(sys.argv[1]).read_text(encoding="utf-8")
    riv, gestures = build(json.loads(source[source.index("{"):source.rindex("}") + 1]))
    Path(sys.argv[2]).write_bytes(riv)
    print(f"{sys.argv[2]}: {len(riv) // 1024} KB")
    print("GESTURES in web/character.js:", gestures)
