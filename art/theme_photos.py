"""Turns the photographs into the pictures of the themes that have no paper: Amber and Nineties.

Needs: pip install numpy pillow
Usage: python art/theme_photos.py amber    eveningdir src/assets/photos/amber
       python art/theme_photos.py nineties studiodir  src/assets/photos/nineties
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

MACHINES = ["cinema", "heirloom", "colossus", "reverie", "horizon", "bedrock", "drum_machine"]

# Eighteen colours. DOS had sixteen, but no wood, and not the peach, violet and pale green of some of the machines.
PALETTE = np.array([
    (16, 16, 24), (52, 52, 64), (96, 96, 108), (150, 150, 158), (204, 204, 204), (255, 255, 245),
    (72, 36, 20), (140, 76, 36), (196, 136, 76), (238, 214, 160), (176, 32, 32), (240, 84, 60),
    (248, 200, 56), (136, 196, 104), (40, 88, 184), (104, 176, 232),
    (244, 158, 100), (150, 44, 136),
]) / 255

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - 15 / 32


def load(path, width):
    """The machine alone, `width` pixels wide: its colours and how solid each pixel is."""
    im = Image.open(path).convert("RGBA")
    im = im.crop(im.getchannel("A").getbbox())
    # Clear pixels are black, and would darken the edge.
    a = np.asarray(im).astype(float) / 255
    a[..., :3] *= a[..., 3:]
    height = round(im.height * width / im.width)
    layers = [np.asarray(Image.fromarray(a[..., i].astype(np.float32)).resize((width, height), Image.BOX if width < 400 else Image.LANCZOS)) for i in range(4)]
    alpha = np.clip(layers[3], 0, 1)
    rgb = np.stack(layers[:3], axis=2) / np.maximum(alpha, 1e-3)[..., None]
    return np.clip(rgb, 0, 1), alpha


def amber(path, width):
    """As photographed, a little darker, so that it belongs to a dark page."""
    rgb, alpha = load(path, width)
    rgb = np.power(rgb, 1.25) * 0.9
    return np.dstack([rgb, alpha])


def nineties(path, width):
    """Few colours in a pattern of dots, with a dark line around it, like a drawing for a DOS program."""
    rgb, alpha = load(path, width - 2)
    solid = np.pad(alpha > 0.5, 1)
    rgb = np.pad(np.clip((rgb - 0.5) * 1.15 + 0.52, 0, 1), ((1, 1), (1, 1), (0, 0)))
    h, w = solid.shape
    dots = np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w]
    wanted = rgb + dots[..., None] * 0.13
    # The eye sees differences in green best and in blue least.
    far = ((wanted[:, :, None] - PALETTE) ** 2 * [0.3, 0.59, 0.2]).sum(axis=3)
    out = np.zeros((h, w, 4))
    out[solid, :3] = PALETTE[far.argmin(axis=2)][solid]
    near = np.zeros_like(solid)
    for axis, by in ((0, 1), (0, -1), (1, 1), (1, -1)):
        near |= np.roll(solid, by, axis)
    line = near & ~solid
    out[line, :3] = PALETTE[0]
    out[..., 3] = solid | line
    return out


# How wide the pictures are, large and small. On the page, a pixel of a large one of Nineties is two wide, and of a small one it is one.
LOOKS = {"amber": (amber, 720, 280), "nineties": (nineties, 159, 66)}

if __name__ == "__main__":
    look, photos, out = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3])
    make, large, small = LOOKS[look]
    out.mkdir(parents=True, exist_ok=True)
    for name in MACHINES:
        for suffix, width in (("", large), ("-small", small)):
            file = out / f"{name.replace('_', '-')}{suffix}.webp"
            picture = Image.fromarray((make(photos / f"{name}.png", width) * 255).round().astype(np.uint8))
            picture.save(file, method=6, **({"lossless": True} if look == "nineties" else {"quality": 86}))
            print(f"{file}: {picture.width} x {picture.height}, {file.stat().st_size / 1024:.1f} KB")
