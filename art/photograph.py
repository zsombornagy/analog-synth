"""Models and photographs the props in the magazine look, as cut-outs on a clear background.

Needs Blender as a Python module: pip install bpy (Python 3.13).
Usage: python art/photograph.py outdir [--evening] [name ...]
With --evening they stand in a dark room with a warm lamp, for the theme Amber.
Then run art/reproduce.py to print them. Four at a time is comfortable on eight cores.
"""

import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

SAMPLES = 40
EVENING = "--evening" in sys.argv

# ── A small modelling kit ─────────────────────────────────────────────────


def material(name, colour, rough=0.5, metal=0.0, glow=0.0):
    """A material by name, made on first use. Colours are plain 0..1 RGB."""
    found = bpy.data.materials.get(name)
    if found:
        return found
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*colour, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if glow:
        b.inputs["Emission Color"].default_value = (*colour, 1)
        b.inputs["Emission Strength"].default_value = glow
    return m


def wood():
    m = material("wood", (0.2, 0.08, 0.03), 0.35)
    tree = m.node_tree
    if not any(n.type == "TEX_NOISE" for n in tree.nodes):
        coord = tree.nodes.new("ShaderNodeTexCoord")
        stretch = tree.nodes.new("ShaderNodeMapping")
        stretch.inputs["Scale"].default_value = (3, 1.2, 26)
        noise = tree.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 1.4
        ramp = tree.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].color = (0.06, 0.02, 0.008, 1)
        ramp.color_ramp.elements[1].color = (0.42, 0.19, 0.07, 1)
        ramp.color_ramp.elements[0].position = 0.35
        ramp.color_ramp.elements[1].position = 0.65
        b = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
        tree.links.new(coord.outputs["Object"], stretch.inputs["Vector"])
        tree.links.new(stretch.outputs["Vector"], noise.inputs["Vector"])
        tree.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
        tree.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    return m


BLACK = lambda: material("black", (0.018, 0.018, 0.02), 0.42)
CHARCOAL = lambda: material("charcoal", (0.05, 0.05, 0.055), 0.5)
IVORY = lambda: material("ivory", (0.8, 0.76, 0.66), 0.25)
BEIGE = lambda: material("beige", (0.62, 0.55, 0.42), 0.5)
WHITE = lambda: material("white", (0.85, 0.85, 0.82), 0.5)
SILVER = lambda: material("silver", (0.7, 0.7, 0.72), 0.28, 1.0)
RED = lambda: material("red", (0.7, 0.03, 0.02), 0.4)
ORANGE = lambda: material("orange", (0.85, 0.24, 0.02), 0.4)
YELLOW = lambda: material("yellow", (0.88, 0.62, 0.04), 0.4)
BLUE = lambda: material("blue", (0.03, 0.2, 0.6), 0.4)
LAMP = lambda: material("lamp", (1, 0.08, 0.02), 0.4, glow=4)
GREEN = lambda: material("green", (0.22, 0.47, 0.15), 0.45)
NAVY = lambda: material("navy", (0.07, 0.25, 0.62), 0.4)
CREAM = lambda: material("cream", (0.78, 0.69, 0.5), 0.45)
PEACH = lambda: material("peach", (0.9, 0.38, 0.17), 0.45)
SKY = lambda: material("sky", (0.1, 0.38, 0.8), 0.35)
BRASS = lambda: material("brass", (0.72, 0.47, 0.16), 0.3, 1.0)
STEEL = lambda: material("steel", (0.56, 0.56, 0.55), 0.38, 0.85)


def finish(ob, mat, parent, bevel=0.0, smooth=False):
    ob.data.materials.append(mat)
    if bevel:
        mod = ob.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 3
    if smooth or bevel:
        for f in ob.data.polygons:
            f.use_smooth = smooth
    if parent:
        ob.parent = parent
    return ob


def box(at, size, mat, parent=None, bevel=0.02, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=rot)
    ob = bpy.context.object
    ob.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(ob, mat, parent, bevel)


def cylinder(at, radius, depth, mat, parent=None, bevel=0.01, rot=(0, 0, 0), sides=48):
    bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=depth, location=at, rotation=rot, vertices=sides)
    ob = finish(bpy.context.object, mat, parent, bevel)
    for f in ob.data.polygons:
        f.use_smooth = len(f.vertices) == 4
    return ob


def group(at=(0, 0, 0), rot=(0, 0, 0), parent=None):
    bpy.ops.object.empty_add(location=at, rotation=rot)
    ob = bpy.context.object
    ob.parent = parent
    return ob


def text(words, at, size, mat, parent=None, rot=(0, 0, 0), align="LEFT"):
    bpy.ops.object.text_add(location=at, rotation=rot)
    ob = bpy.context.object
    ob.data.body = words
    ob.data.size = size
    ob.data.extrude = 0.002
    ob.data.offset = size * 0.018
    ob.data.align_x = align
    ob.data.materials.append(mat)
    ob.parent = parent
    return ob


def knob(at, radius, turn, parent, cap=SILVER):
    """A ribbed pot with a metal cap and a white pointer. `turn` is -1..1."""
    cylinder((at[0], at[1], at[2] + radius * 0.12), radius * 1.18, radius * 0.24, BLACK(), parent)
    cylinder((at[0], at[1], at[2] + radius * 0.7), radius, radius * 1.1, CHARCOAL(), parent, bevel=radius * 0.1, sides=28)
    cylinder((at[0], at[1], at[2] + radius * 1.27), radius * 0.74, radius * 0.08, cap(), parent, bevel=radius * 0.03)
    a = math.pi / 2 - turn * 2.4
    box((at[0] + math.cos(a) * radius * 0.6, at[1] + math.sin(a) * radius * 0.6, at[2] + radius * 1.33),
        (radius * 0.75, radius * 0.14, radius * 0.05), WHITE(), parent, bevel=0, rot=(0, 0, a))


def keys(whites, front, top, parent=None, middle=0.0, step=0.235):
    """A keyboard from C, `whites` white keys wide, with its front edge at y = front."""
    left = middle - whites * step / 2
    for i in range(whites):
        box((left + (i + 0.5) * step, front + 0.56, top), (step * 0.945, 1.12, 0.16), IVORY(), parent, bevel=0.015)
        if i % 7 in (0, 1, 3, 4, 5) and i < whites - 1:
            box((left + (i + 1) * step, front + 0.78, top + 0.13), (step * 0.53, 0.7, 0.16), BLACK(), parent, bevel=0.02)


def slider(at, length, value, parent, cap=WHITE):
    """A slot with a cap in it. `value` is 0..1."""
    box((at[0], at[1], at[2] + 0.004), (0.035, length, 0.008), BLACK(), parent, bevel=0)
    box((at[0], at[1] + (value - 0.5) * length * 0.8, at[2] + 0.055), (0.13, 0.075, 0.1), cap(), parent, bevel=0.012)


def cheeks(width, at, size, mat, foot=0.0):
    """The two sides of a case."""
    for side in (-1, 1):
        box((side * (width / 2 + size[0] / 2), at[0], at[1]), size, mat(), bevel=0.05, rot=(foot, 0, 0))


# ── The set ───────────────────────────────────────────────────────────────


def light(at, target, size, power, colour=(1, 1, 1)):
    bpy.ops.object.light_add(type="AREA", location=at)
    ob = bpy.context.object
    ob.data.size = size
    ob.data.energy = power
    ob.data.color = colour
    ob.rotation_euler = (Vector(target) - Vector(at)).to_track_quat("-Z", "Y").to_euler()


def shoot(at, target, lens, size, power=1.0, fill=0.35):
    """A hard key light from the upper left and a weak fill, like a small product studio."""
    scene = bpy.context.scene
    bpy.ops.object.camera_add(location=at)
    cam = bpy.context.object
    cam.rotation_euler = (Vector(target) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    scene.camera = cam
    if EVENING:
        # A lamp on the left, a little of it back from the wall, and the blue of a window behind.
        light((-5, -3, 6), (0, 0, 0), 2.2, 900 * power, (1, 0.66, 0.36))
        light((6, -6, 4), (0, 0, 0), 5, 200 * power * fill / 0.35, (1, 0.5, 0.26))
        light((3, 7, 5), (0, 0, 0), 3, 330 * power, (0.55, 0.68, 1))
    else:
        light((-5, -4, 8), (0, 0, 0), 1.6, 1000 * power)
        light((7, -5, 3), (0, 0, 0), 5, 230 * power * fill / 0.35)
        light((2, 7, 5), (0, 0, 0), 3, 420 * power)
    scene.world = scene.world or bpy.data.worlds.new("World")
    scene.world.use_nodes = True
    background = next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND")
    background.inputs["Color"].default_value = (0.5, 0.36, 0.26, 1) if EVENING else (0.5, 0.52, 0.56, 1)
    background.inputs["Strength"].default_value = 0.16 if EVENING else 0.22
    r = scene.render
    r.engine = "CYCLES"
    scene.cycles.samples = SAMPLES
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 5
    scene.view_settings.view_transform = "Standard"
    r.film_transparent = True
    r.resolution_x, r.resolution_y = size
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGBA"


# ── The props ─────────────────────────────────────────────────────────────


def synth():
    """A big polysynth: wooden cheeks, a raked panel of knobs, and four octaves."""
    whites = 29
    width = whites * 0.235
    box((0, 0.35, 0.18), (width + 0.1, 2.9, 0.36), BLACK(), bevel=0.03)
    for side in (-1, 1):
        x = side * (width / 2 + 0.16)
        cheek = box((x, 0.35, 0.36), (0.22, 3.05, 0.74), wood(), bevel=0.04)
        box((x, 1.35, 0.72), (0.22, 1.05, 0.5), wood(), bevel=0.05, rot=(0.3, 0, 0)).parent = cheek.parent
    keys(whites, -1.08, 0.5)
    # The panel leans back.
    panel = group((0, 1.0, 0.72), (0.3, 0, 0))
    box((0, 0.1, -0.08), (width + 0.06, 1.75, 0.16), CHARCOAL(), panel, bevel=0.02)
    for i, stripe in enumerate((RED, ORANGE, YELLOW)):
        box((0, 0.9 - i * 0.045, 0.004), (width, 0.04, 0.012), stripe(), panel, bevel=0)
    text("AFTERGLOW", (-width / 2 + 0.12, 0.56, 0.005), 0.23, WHITE(), panel)
    text("POLYPHONIC ANALOG SYNTHESIZER", (-width / 2 + 0.14, 0.44, 0.005), 0.075, WHITE(), panel)
    turns = [0.3, -0.6, 0.1, 0.8, -0.2, 0.5, -0.8, 0.0, 0.6, -0.4, 0.2, 0.7, -0.1]
    for row, y in enumerate((0.12, -0.3)):
        for i in range(13):
            if row == 0 and i > 9:
                continue
            x = -width / 2 + 0.3 + i * (width - 0.6) / 12
            knob((x, y, 0), 0.098, turns[(i * 3 + row * 5) % 13], panel)
            box((x, y - 0.17, 0.003), (0.16, 0.018, 0.004), WHITE(), panel, bevel=0)
    for x in (-1.75, -0.25, 1.32):
        box((x, -0.08, 0.003), (0.012, 0.78, 0.004), WHITE(), panel, bevel=0)
    # Buttons with lamps, and a small display.
    for i in range(16):
        x = -0.55 + i * 0.16
        box((x, 0.6, 0.03), (0.12, 0.13, 0.07), (IVORY, YELLOW, ORANGE, RED)[i // 4](), panel, bevel=0.012)
        if i % 5 == 0:
            cylinder((x, 0.72, 0.012), 0.022, 0.03, LAMP(), panel, bevel=0)
    box((width / 2 - 0.72, 0.14, 0.02), (1.05, 0.34, 0.05), BLACK(), panel)
    text("88.0", (width / 2 - 1.08, 0.05, 0.05), 0.27, LAMP(), panel)
    # Feet of the keyboard: wheels.
    box((0, -1.06, 0.3), (width + 0.1, 0.06, 0.34), BLACK(), bevel=0.02)
    shoot((-4.6, -7.4, 6.2), (0.05, 0.3, 0.42), 44, (1800, 1300), 1.15)


# Six machines, one for each voice. They are inventions: what each is known for gives it its shape, not another
# company's design.


def cinema():
    """Wide and heavy: a coloured slider for everything, in two banks, and a ribbon to slide along."""
    width = 36 * 0.21
    box((0, 0.5, 0.2), (width, 3.5, 0.4), CHARCOAL(), bevel=0.03)
    cheeks(width, (0.5, 0.46), (0.2, 3.65, 0.98), wood)
    keys(36, -1.2, 0.5, step=0.21)
    box((0, 0.12, 0.52), (width, 0.34, 0.14), BLACK(), bevel=0.02)
    box((0, 0.12, 0.6), (width * 0.72, 0.1, 0.02), RED(), bevel=0)
    panel = group((0, 1.35, 0.98), (0.42, 0, 0))
    box((0, 0, -0.1), (width, 2.1, 0.2), CREAM(), panel, bevel=0.03)
    box((0, 0.82, 0.006), (width - 0.3, 0.3, 0.012), RED(), panel, bevel=0)
    text("CINEMA", (-width / 2 + 0.28, 0.735, 0.015), 0.25, CREAM(), panel)
    caps = (RED, RED, ORANGE, YELLOW, CHARCOAL, CHARCOAL, BLUE, BLUE, ORANGE, RED, YELLOW, CHARCOAL)
    for bank, y in enumerate((0.32, -0.32)):
        for i in range(24):
            x = -width / 2 + 0.42 + i * (width - 0.84) / 23
            slider((x, y, 0), 0.46, 0.5 + 0.45 * math.sin(i * 1.7 + bank * 2.3), panel, caps[i // 2])
    for i in range(20):
        box((-width / 2 + 0.6 + i * (width - 1.2) / 19, -0.78, 0.04), (0.24, 0.2, 0.1), (WHITE, YELLOW, ORANGE, RED)[i // 5](), panel, bevel=0.015)
    shoot((-4.6, -8.2, 7.0), (0.05, 0.45, 0.42), 43, (1800, 1300), 1.1)


def heirloom():
    """A piece of furniture: walnut all round, a cream panel, and brass on the knobs."""
    width = 29 * 0.235
    box((0, 0.35, 0.2), (width + 0.3, 3.0, 0.4), wood(), bevel=0.08)
    box((0, -1.2, 0.36), (width + 0.7, 0.22, 0.56), wood(), bevel=0.09)
    cheeks(width, (0.35, 0.42), (0.34, 3.1, 0.7), wood)
    keys(29, -1.05, 0.52)
    box((0, 0.24, 0.6), (width, 0.36, 0.3), wood(), bevel=0.05)
    panel = group((0, 1.12, 0.82), (0.26, 0, 0))
    box((0, 0, -0.12), (width + 0.68, 1.6, 0.24), wood(), panel, bevel=0.08)
    box((0, 0, 0.004), (width + 0.1, 1.3, 0.03), CREAM(), panel, bevel=0.01)
    text("Heirloom", (width / 2 - 0.1, 0.36, 0.022), 0.27, material("brown", (0.13, 0.05, 0.02), 0.5), panel, align="RIGHT")
    turns = [0.2, -0.5, 0.7, -0.1, 0.4, -0.7, 0.05, 0.55, -0.3]
    for row, (y, count) in enumerate(((0.36, 6), (-0.02, 9), (-0.4, 9))):
        for i in range(count):
            knob((-width / 2 + 0.35 + i * (width - 0.7) / 8, y, 0.02), 0.12, turns[(i * 2 + row * 4) % 9], panel, BRASS)
    shoot((-4.6, -7.4, 6.2), (-0.1, 0.25, 0.42), 41, (1800, 1300), 1.15)


def colossus():
    """Two keyboards, one over the other, under a wall of knobs and two lit meters."""
    width = 36 * 0.215
    box((0, 0.2, 0.2), (width, 3.0, 0.4), NAVY(), bevel=0.03)
    cheeks(width, (0.75, 0.62), (0.2, 4.1, 1.24), BLACK)
    keys(36, -1.25, 0.5, step=0.215)
    box((0, 0.75, 0.62), (width, 1.7, 0.5), NAVY(), bevel=0.03)
    keys(36, -0.02, 0.98, step=0.215)
    panel = group((0, 1.95, 1.62), (0.66, 0, 0))
    box((0, 0, -0.1), (width, 1.8, 0.2), NAVY(), panel, bevel=0.03)
    box((0, 0.86, 0.01), (width, 0.06, 0.03), SILVER(), panel, bevel=0)
    text("COLOSSUS", (-width / 2 + 0.25, 0.5, 0.005), 0.29, WHITE(), panel)
    for x in (width / 2 - 0.65, width / 2 - 1.65):
        box((x, 0.56, 0.02), (0.88, 0.42, 0.05), BLACK(), panel, bevel=0.02)
        box((x, 0.56, 0.05), (0.78, 0.33, 0.01), material("meter", (1, 0.72, 0.3), 0.5, glow=0.9), panel, bevel=0)
        box((x + 0.06, 0.52, 0.06), (0.02, 0.26, 0.008), BLACK(), panel, bevel=0, rot=(0, 0, -0.5))
    for row, y in enumerate((0.12, -0.26, -0.62)):
        for i in range(16):
            knob((-width / 2 + 0.35 + i * (width - 0.7) / 15, y, 0), 0.105, math.sin(i * 1.9 + row * 1.3) * 0.8, panel, SILVER if row < 2 else SKY)
    shoot((-4.8, -8.4, 7.0), (0.05, 0.75, 0.75), 43, (1800, 1400), 1.2)


def reverie():
    """Slim and pale, one row of sliders, and two big buttons for the chorus."""
    width = 29 * 0.235
    box((0, 0.2, 0.15), (width + 0.3, 2.6, 0.3), PEACH(), bevel=0.1)
    cheeks(width, (0.2, 0.28), (0.24, 2.7, 0.5), WHITE)
    keys(29, -1.05, 0.38)
    panel = group((0, 0.86, 0.5), (0.16, 0, 0))
    box((0, 0, -0.08), (width + 0.02, 1.36, 0.16), WHITE(), panel, bevel=0.03)
    box((0, 0.5, 0.004), (width - 0.1, 0.26, 0.01), PEACH(), panel, bevel=0)
    text("reverie", (-width / 2 + 0.2, 0.425, 0.012), 0.24, CHARCOAL(), panel)
    for i in range(16):
        x = -width / 2 + 0.35 + i * 0.3
        slider((x, -0.12, 0), 0.62, 0.5 + 0.42 * math.sin(i * 0.75 + 0.6), panel, (ORANGE, CHARCOAL)[i // 4 % 2])
    for i, colour in enumerate((ORANGE, YELLOW)):
        box((width / 2 - 1.12 + i * 0.6, -0.12, 0.05), (0.5, 0.56, 0.12), colour(), panel, bevel=0.05)
        cylinder((width / 2 - 1.12 + i * 0.6, 0.08, 0.12), 0.04, 0.03, LAMP() if i == 0 else WHITE(), panel, bevel=0)
    shoot((-4.6, -7.4, 6.0), (-0.1, 0.05, 0.25), 41, (1800, 1200), 0.85)


def horizon():
    """Brushed metal with a sunset along the panel: a row of lit buttons from yellow to violet."""
    width = 36 * 0.215
    box((0, 0.3, 0.16), (width + 0.3, 2.9, 0.32), BLACK(), bevel=0.05)
    keys(36, -1.0, 0.42, step=0.215)
    for side in (-1, 1):
        box((side * (width / 2 + 0.13), 0.3, 0.34), (0.22, 3.0, 0.56), STEEL(), bevel=0.05)
    panel = group((0, 1.12, 0.62), (0.24, 0, 0))
    box((0, 0, -0.08), (width + 0.46, 1.75, 0.16), STEEL(), panel, bevel=0.04)
    glow = ((1, 0.78, 0.1), (1, 0.55, 0.04), (0.95, 0.25, 0.03), (0.8, 0.07, 0.06), (0.62, 0.04, 0.25), (0.3, 0.06, 0.42))
    for i in range(24):
        c = glow[i // 4]
        box((-width / 2 + 0.3 + i * (width - 0.6) / 23, -0.6, 0.05), (0.25, 0.24, 0.12), material(f"dusk{i // 4}", c, 0.35, glow=0.25), panel, bevel=0.02)
    for i in range(6):
        box((0, 0.8 - i * 0.05, 0.004), (width + 0.3, 0.046, 0.01), material(f"dusk{i}", glow[i], 0.35, glow=0.25), panel, bevel=0)
    text("HORIZON", (-width / 2 + 0.1, 0.18, 0.004), 0.3, BLACK(), panel)
    for i in range(9):
        slider((-width / 2 + 0.25 + i * 0.27, -0.16, 0), 0.4, 0.5 + 0.45 * math.sin(i * 0.9), panel, BLACK)
    for row, y in enumerate((0.24, -0.16)):
        for i in range(9):
            knob((-0.75 + i * 0.52, y, 0), 0.115, math.cos(i * 1.6 + row) * 0.8, panel, SILVER)
    shoot((-4.6, -8.0, 6.6), (-0.15, 0.25, 0.3), 40, (1800, 1250), 1.0)


def bedrock():
    """Short and stout: two octaves and a half, and a green panel that stands up behind them with only big knobs."""
    width = 18 * 0.27
    box((0, 0.2, 0.25), (width + 0.3, 2.9, 0.5), wood(), bevel=0.06)
    box((0, -1.2, 0.4), (width + 0.6, 0.2, 0.62), wood(), bevel=0.06)
    cheeks(width, (0.2, 0.46), (0.3, 3.0, 0.8), wood)
    keys(18, -1.08, 0.62, step=0.27)
    panel = group((0, 0.98, 1.42), (1.02, 0, 0))
    box((0, 0, -0.14), (width + 0.62, 2.05, 0.28), wood(), panel, bevel=0.07)
    box((0, 0, 0.004), (width + 0.24, 1.72, 0.03), GREEN(), panel, bevel=0.01)
    text("BEDROCK", (-width / 2 + 0.05, 0.56, 0.022), 0.27, CREAM(), panel)
    for row, y in enumerate((0.2, -0.42)):
        for i in range(6):
            knob((-width / 2 + 0.35 + i * (width - 0.7) / 5, y, 0.02), 0.21, (0.4, -0.5, 0.1, 0.75, -0.2, -0.75)[(i + row * 2) % 6], panel, SILVER)
    for i in range(3):
        box((width / 2 - 0.2 - i * 0.34, 0.63, 0.06), (0.2, 0.26, 0.1), (RED, CREAM, CREAM)[i](), panel, bevel=0.02)
    shoot((-4.2, -7.4, 5.6), (0.02, 0.2, 0.75), 50, (1600, 1400), 1.15)


def crt():
    """A beige monitor with a bulging screen, on a tilting foot."""
    box((0, 0.2, 1.62), (3.1, 0.7, 2.6), BEIGE(), bevel=0.12)
    box((0, 1.15, 1.62), (2.6, 1.7, 2.2), BEIGE(), bevel=0.25)
    box((0, -0.16, 1.78), (2.62, 0.05, 1.98), CHARCOAL(), bevel=0.1)
    glass = material("glass", (0.012, 0.03, 0.022), 0.08)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=64, radius=1, location=(0, -0.11, 1.78))
    ob = bpy.context.object
    ob.scale = (1.55, 0.22, 1.2)
    finish(ob, glass, None, smooth=True)
    mask = box((0, -0.3, 1.78), (2.3, 1.2, 1.68), BLACK(), bevel=0.2)
    cut = ob.modifiers.new("cut", "BOOLEAN")
    cut.object = mask
    cut.operation = "INTERSECT"
    mask.hide_render = True
    # A picture: sine waves in phosphor.
    trace = material("trace", (0.1, 0.95, 0.3), 0.5, glow=0.9)
    curve = bpy.data.curves.new("wave", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = 0.022
    for amp, freq, phase in ((0.5, 1.5, 0), (0.28, 3, 0.8), (0.14, 6, 2)):
        s = curve.splines.new("POLY")
        s.points.add(160)
        for i, p in enumerate(s.points):
            u = i / 160 * 2 - 1
            x, z = u * 1.02, math.sin(u * math.pi * freq + phase) * amp
            y = -0.11 - 0.222 * math.sqrt(max(0, 1 - (x / 1.55) ** 2 - (z / 1.2) ** 2))
            p.co = (x, y, z + 1.78, 1)
    wave = bpy.data.objects.new("wave", curve)
    curve.materials.append(trace)
    bpy.context.collection.objects.link(wave)
    for i in range(3):
        cylinder((0.62 + i * 0.27, -0.19, 0.53), 0.085, 0.1, CHARCOAL(), rot=(math.pi / 2, 0, 0))
    box((-1.12, -0.17, 0.53), (0.42, 0.04, 0.12), CHARCOAL(), bevel=0.01)
    cylinder((-0.72, -0.17, 0.53), 0.035, 0.05, LAMP(), rot=(math.pi / 2, 0, 0))
    box((0, 0.7, 0.12), (1.7, 1.5, 0.24), BEIGE(), bevel=0.08)
    shoot((3.6, -8.2, 3.6), (0, 0.4, 1.5), 62, (1300, 1240), 1.0)


def cassette():
    """The tape on the cover."""
    shell = group((0, 0, 0))
    box((0, 0, 0), (4.0, 2.55, 0.34), CHARCOAL(), shell, bevel=0.07)
    box((0, -1.0, 0.03), (2.7, 0.5, 0.42), CHARCOAL(), shell, bevel=0.03)
    box((0, 0.2, 0.175), (3.6, 1.7, 0.02), IVORY(), shell, bevel=0.05)
    for i, stripe in enumerate((RED, ORANGE, YELLOW)):
        box((0, -0.36 - i * 0.12, 0.19), (3.6, 0.115, 0.008), stripe(), shell, bevel=0)
    box((0, 0.06, 0.19), (1.7, 0.52, 0.02), BLACK(), shell, bevel=0.1)
    for side in (-1, 1):
        cylinder((side * 0.86, 0.06, 0.195), 0.27, 0.02, WHITE(), shell)
        cylinder((side * 0.86, 0.06, 0.205), 0.17, 0.02, BLACK(), shell)
        for k in range(6):
            a = k * math.pi / 3 + 0.2 * side
            box((side * 0.86 + math.cos(a) * 0.15, 0.06 + math.sin(a) * 0.15, 0.21), (0.07, 0.045, 0.03), WHITE(), shell, bevel=0, rot=(0, 0, a))
        for y in (-1.13, 1.13):
            cylinder((side * 1.84, y, 0.18), 0.06, 0.03, SILVER(), shell)
        cylinder((side * 0.75, -1.05, 0.24), 0.09, 0.02, BLACK(), shell, bevel=0)
    text("AFTERGLOW", (-1.65, 0.66, 0.187), 0.32, BLACK(), shell)
    text("SIDE A", (1.65, 0.7, 0.187), 0.17, RED(), shell, align="RIGHT")
    shell.rotation_euler = (0, 0, 0.12)
    shoot((0.9, -4.6, 8.2), (0, 0.02, 0), 62, (1400, 1000), 0.9)


def drum_machine():
    """A desktop rhythm box: sixteen pads, a row of knobs and a lamp display."""
    unit = group((0, 0, 0))
    box((0, 0, 0.1), (4.4, 2.9, 0.42), BEIGE(), unit, bevel=0.06)
    box((0, 0.62, 0.32), (4.15, 1.4, 0.05), CHARCOAL(), unit, bevel=0.02)
    text("HEARTBEAT", (-1.95, 1.09, 0.35), 0.2, ORANGE(), unit)
    for i in range(10):
        knob((-1.8 + i * 0.4, 0.62, 0.345), 0.105, math.sin(i * 2.1) * 0.8, unit, IVORY)
        knob((-1.8 + i * 0.4, 0.2, 0.345), 0.075, math.cos(i * 1.7) * 0.8, unit, ORANGE)
    box((1.45, 1.12, 0.35), (0.95, 0.2, 0.03), BLACK(), unit, bevel=0.01)
    text("120", (1.86, 1.05, 0.37), 0.17, LAMP(), unit, align="RIGHT")
    for i in range(16):
        x = -1.93 + i * 0.2573
        box((x, -0.62, 0.36), (0.215, 0.62, 0.12), (RED, ORANGE, YELLOW, WHITE)[i // 4](), unit, bevel=0.025)
        if i in (0, 4, 6, 10, 12):
            cylinder((x, -0.44, 0.425), 0.035, 0.02, LAMP(), unit, bevel=0)
    for i in range(3):
        box((-1.75 + i * 0.45, -1.17, 0.34), (0.36, 0.2, 0.08), CHARCOAL(), unit, bevel=0.02)
    unit.rotation_euler = (0, 0, -0.18)
    shoot((2.4, -6.2, 6.6), (0, -0.05, 0.1), 56, (1500, 1150), 1.0)


def headphones():
    """Closed studio headphones with a coiled lead."""
    bpy.ops.mesh.primitive_torus_add(major_radius=1.32, minor_radius=0.1, major_segments=96, location=(0, 0, 1.25), rotation=(math.pi / 2, 0, 0))
    band = finish(bpy.context.object, BLACK(), None, smooth=True)
    band.scale = (1, 1, 1.15)
    mask = box((0, 0, 0.2), (4, 1, 1.9), BLACK())
    mask.hide_render = True
    cut = band.modifiers.new("cut", "BOOLEAN")
    cut.object = mask
    cut.operation = "DIFFERENCE"
    for side in (-1, 1):
        cylinder((side * 1.33, 0, 0.95), 0.045, 0.9, SILVER())
        tilt = (0, math.pi / 2 + side * 0.1, 0)
        cylinder((side * 1.4, 0, 0.42), 0.66, 0.26, CHARCOAL(), bevel=0.08, rot=tilt, sides=96)
        cylinder((side * 1.55, 0, 0.42), 0.46, 0.06, SILVER(), bevel=0.02, rot=tilt, sides=96)
        cylinder((side * 1.59, 0, 0.42), 0.2, 0.05, ORANGE(), bevel=0.02, rot=tilt, sides=96)
        bpy.ops.mesh.primitive_torus_add(major_radius=0.46, minor_radius=0.2, major_segments=72, location=(side * 1.17, 0, 0.42), rotation=tilt)
        finish(bpy.context.object, BLACK(), None, smooth=True)
    lead = bpy.data.curves.new("lead", "CURVE")
    lead.dimensions = "3D"
    lead.bevel_depth = 0.032
    s = lead.splines.new("POLY")
    turns, steps = 26, 900
    s.points.add(steps - 1)
    for i, p in enumerate(s.points):
        t = i / (steps - 1)
        a = t * turns * 2 * math.pi
        p.co = (-1.35 + t * 2.7 + 0.09 * math.cos(a), -0.35 + 0.09 * math.sin(a), -0.3 - 0.3 * math.sin(t * math.pi) + 0.09 * math.sin(a), 1)
    lead.materials.append(BLACK())
    bpy.context.collection.objects.link(bpy.data.objects.new("lead", lead))
    shoot((4.6, -6.6, 3.2), (0, 0, 0.95), 58, (1200, 1200), 1.2, fill=0.7)


def floppy():
    """A 5¼-inch disk half out of its sleeve."""
    disk = group((0, 0, 0))
    box((0, 0, 0), (3, 3, 0.035), BLACK(), disk, bevel=0.012)
    cylinder((0, 0, 0.02), 0.52, 0.012, material("oxide", (0.12, 0.06, 0.035), 0.25), disk, bevel=0)
    cylinder((0, 0, 0.026), 0.34, 0.01, WHITE(), disk, bevel=0)
    box((0, -1.02, 0.02), (0.34, 0.72, 0.01), material("oxide", (0.12, 0.06, 0.035), 0.25), disk, bevel=0)
    box((-0.42, 1.05, 0.021), (1.9, 0.68, 0.01), IVORY(), disk, bevel=0)
    box((-0.42, 1.32, 0.027), (1.9, 0.13, 0.006), RED(), disk, bevel=0)
    text("SONGS", (-1.28, 0.84, 0.03), 0.34, BLUE(), disk)
    disk.rotation_euler = (0, 0, -0.16)
    shoot((-0.8, -4.2, 8.4), (0, 0, 0), 66, (1100, 1050), 0.8)


def panel_knob(cap=SILVER, reach=0.64):
    """The knob used on the app's own panels, from straight above and without its pointer."""
    cylinder((0, 0, 0.1), 1.0, 0.2, BLACK(), bevel=0.05, sides=128)
    for k in range(28):
        a = k * 2 * math.pi / 28
        cylinder((math.cos(a) * 0.84, math.sin(a) * 0.84, 0.55), 0.07, 0.75, CHARCOAL(), bevel=0.02, sides=16)
    cylinder((0, 0, 0.55), 0.84, 0.75, CHARCOAL(), bevel=0.06, sides=96)
    cylinder((0, 0, 0.95), reach, 0.08, cap(), bevel=0.03, sides=96)
    shoot((0, 0, 9), (0, 0, 0), 145, (300, 300), 0.7)


def knob_brass():
    panel_knob(BRASS)


def knob_blue():
    panel_knob(SKY)


def knob_bold():
    """For the machine with few, big knobs."""
    panel_knob(SILVER, 0.46)


PROPS = [synth, cinema, heirloom, colossus, reverie, horizon, bedrock, crt, cassette, drum_machine, headphones, floppy, panel_knob, knob_brass, knob_blue, knob_bold]

if __name__ == "__main__":
    out = Path(sys.argv[1]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    names = [name for name in sys.argv[2:] if name != "--evening"]
    for prop in PROPS:
        if names and prop.__name__ not in names:
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        prop()
        bpy.context.scene.render.filepath = str(out / f"{prop.__name__}.png")
        bpy.ops.render.render(write_still=True)
        print("photographed", prop.__name__, flush=True)
