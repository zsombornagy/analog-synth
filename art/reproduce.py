"""Prints the photographs the way a cheap 80s magazine would, and cuts them out with scissors.

Needs: pip install numpy opencv-python-headless pillow
Usage: python art/reproduce.py photosdir src/assets/print
"""

import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

PAPER = np.array([250, 246, 233])
# The four process inks, a little off, as they were.
INKS = {"c": (0, 146, 200), "m": (228, 28, 100), "y": (255, 214, 0), "k": (24, 21, 26)}
ANGLES = {"c": 15, "m": 75, "y": 0, "k": 45}

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 + 1 / 32


def load(path, width):
    im = Image.open(path).convert("RGBA")
    im = im.crop(im.getchannel("A").getbbox())
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    a = np.asarray(im).astype(float) / 255
    return a[..., :3], a[..., 3]


def screen(shape, period, angle):
    """A dot screen: 0..1 thresholds that grow round dots as tone gets darker."""
    y, x = np.mgrid[: shape[0], : shape[1]]
    t = np.radians(angle)
    u = (x * np.cos(t) + y * np.sin(t)) * 2 * np.pi / period
    v = (-x * np.sin(t) + y * np.cos(t)) * 2 * np.pi / period
    s = (np.cos(u) + np.cos(v)) / 4 + 0.5
    # Even out the thresholds, so a 30% tone covers 30% of the paper.
    order = np.sort(s, axis=None)
    return np.searchsorted(order, s) / s.size


def scissors(alpha, margin, facet):
    """The cut-out's outline: a little paper left around the object, in short straight snips."""
    pad = margin * 8
    a = np.pad((alpha > 0.4).astype(np.uint8), pad)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (margin * 2 + 1,) * 2)
    grown = cv2.morphologyEx(cv2.dilate(a, k), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (margin * 6 + 1,) * 2))
    outline = max(cv2.findContours(grown, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
    out = np.zeros_like(a)
    cv2.fillPoly(out, [cv2.approxPolyDP(outline, facet, True)], 1)
    return out.astype(bool), pad


def contrast(x, amount=1.25):
    return np.clip((x - 0.5) * amount + 0.5, 0, 1)


def on_paper(ink, alpha, margin, facet):
    """Lays the printed pixels on their piece of paper."""
    cut, pad = scissors(alpha, margin, facet)
    out = np.zeros((*cut.shape, 4), np.uint8)
    out[cut] = (*PAPER, 255)
    h, w = alpha.shape
    region = out[pad : pad + h, pad : pad + w]
    inside = alpha > 0.4
    region[inside, :3] = ink[inside]
    rows, cols = np.where(cut)
    return out[rows.min() : rows.max() + 1, cols.min() : cols.max() + 1]


def colour(path, width, period=7, margin=12, facet=5):
    """Four-colour halftone."""
    rgb, alpha = load(path, width)
    rgb = contrast(np.power(rgb, 0.92), 1.15)
    cmy = 1 - rgb
    k = np.clip(cmy.min(axis=2) * 1.25 - 0.3, 0, 1)
    cmy = np.clip((cmy - k[..., None] * 0.7) * 1.05, 0, 1)
    page = np.ones((*alpha.shape, 3)) * PAPER / 255
    for i, name in enumerate("cmyk"):
        tone = k if name == "k" else cmy[..., i]
        # Plates never line up exactly.
        tone = np.roll(tone, {"c": 1, "m": -1, "y": 0, "k": 0}[name], axis=1)
        dots = screen(alpha.shape, period, ANGLES[name]) < tone
        page[dots] *= np.array(INKS[name]) / 255
    return on_paper((page * 255).astype(np.uint8), alpha, margin, facet)


def mono(path, width, pixel=3, margin=12, facet=5):
    """One ink, dithered in chunky pixels like a digitised picture."""
    rgb, alpha = load(path, width // pixel)
    tone = contrast(np.power(rgb @ [0.3, 0.59, 0.11], 0.8), 1.35)
    h, w = tone.shape
    ink = tone < np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w]
    big = lambda a: np.repeat(np.repeat(a, pixel, 0), pixel, 1)
    picture = np.where(big(ink)[..., None], np.array(INKS["k"]), PAPER).astype(np.uint8)
    return on_paper(picture, big(alpha), margin, facet)


def knob(path, size, tint=None):
    """A panel knob: a tiny photo in three greys, or three tones of one ink inside its cap."""
    rgb, alpha = load(path, size)
    tone = contrast(np.power(rgb @ [0.3, 0.59, 0.11], 0.7), 1.3)
    levels = 3
    h, w = tone.shape
    d = np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w]
    q = np.clip(np.floor(tone * levels + d), 0, levels) / levels
    black = np.array(INKS["k"])
    out = np.zeros((h, w, 4), np.uint8)
    out[..., :3] = black + (PAPER - black) * q[..., None]
    if tint:
        coloured = rgb.max(axis=2) - rgb.min(axis=2) > 0.12
        out[coloured, :3] = (black + (np.array(tint) - black) * q[coloured][:, None]).astype(np.uint8)
    out[..., 3] = (alpha > 0.5) * 255
    return out


def fade(height=640, period=12):
    """A strip of dots that grow from nothing to solid, used as a mask to shade areas of flat colour."""
    y, x = np.mgrid[:height, :period]
    u, v = (x + y) * 2 * np.pi / period, (x - y) * 2 * np.pi / period
    s = (np.cos(u) + np.cos(v)) / 4 + 0.5
    s = np.searchsorted(np.sort(s, axis=None), s) / s.size
    out = np.zeros((height, period, 4), np.uint8)
    out[..., 3] = (s < y / height) * 255
    return out


MACHINES = ["cinema", "heirloom", "colossus", "reverie", "horizon", "bedrock", "drum_machine"]

# What to print, how, and how wide in device pixels (twice the size on the page).
PRINTS = {
    **{name: lambda p: colour(p, 780, 7, 14, 6) for name in MACHINES[:-1]},
    "synth": lambda p: colour(p, 1840, 8, 18, 6),
    "crt": lambda p: colour(p, 760, 7, 14, 6),
    "cassette": lambda p: colour(p, 760, 7, 14, 5),
    "drum_machine": lambda p: colour(p, 900, 7, 14, 6),
    "headphones": lambda p: mono(p, 720, 3, 14, 6),
    "floppy": lambda p: colour(p, 480, 7, 12, 4),
    "panel_knob": lambda p: knob(p, 96),
    "knob_brass": lambda p: knob(p, 96, (255, 196, 92)),
    "knob_blue": lambda p: knob(p, 96, (110, 190, 255)),
    "knob_bold": lambda p: knob(p, 136),
}

if __name__ == "__main__":
    photos, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    # Every machine once more, small, for the rack.
    jobs = [(name, name, reproduce) for name, reproduce in PRINTS.items()]
    jobs += [(f"{name}_small", name, lambda p: colour(p, 300, 4, 7, 3)) for name in MACHINES]
    for name, photo, reproduce in jobs:
        file = out / f"{name.replace('_', '-')}.webp"
        if not (photos / f"{photo}.png").exists():
            continue
        Image.fromarray(reproduce(photos / f"{photo}.png")).save(file, lossless=True, quality=100, method=6)
        print(f"{file}: {file.stat().st_size // 1024} KB")
    Image.fromarray(fade()).save(out / "dots.webp", lossless=True)
