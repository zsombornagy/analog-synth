"""Models and photographs the props in the magazine look, as cut-outs on a clear background.

Needs Blender as a Python module: pip install bpy (Python 3.13).
Usage: python art/photograph.py outdir [name ...]
Then run art/reproduce.py to print them. Four at a time is comfortable on eight cores.
"""

import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

SAMPLES = 40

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
    light((-5, -4, 8), (0, 0, 0), 1.6, 1000 * power)
    light((7, -5, 3), (0, 0, 0), 5, 230 * power * fill / 0.35)
    light((2, 7, 5), (0, 0, 0), 3, 420 * power)
    scene.world = scene.world or bpy.data.worlds.new("World")
    scene.world.use_nodes = True
    background = next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND")
    background.inputs["Color"].default_value = (0.5, 0.52, 0.56, 1)
    background.inputs["Strength"].default_value = 0.22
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
    # Keys.
    for i in range(whites):
        box((-width / 2 + (i + 0.5) * 0.235, -0.52, 0.5), (0.222, 1.12, 0.16), IVORY(), bevel=0.015)
        if i % 7 in (0, 1, 3, 4, 5) and i < whites - 1:
            box((-width / 2 + (i + 1) * 0.235, -0.3, 0.63), (0.125, 0.7, 0.16), BLACK(), bevel=0.02)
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
    text("RHYTHM COMPOSER", (-1.95, 1.1, 0.35), 0.17, ORANGE(), unit)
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


def panel_knob():
    """The knob used on the app's own panels, from straight above and without its pointer."""
    cylinder((0, 0, 0.1), 1.0, 0.2, BLACK(), bevel=0.05, sides=128)
    for k in range(28):
        a = k * 2 * math.pi / 28
        cylinder((math.cos(a) * 0.84, math.sin(a) * 0.84, 0.55), 0.07, 0.75, CHARCOAL(), bevel=0.02, sides=16)
    cylinder((0, 0, 0.55), 0.84, 0.75, CHARCOAL(), bevel=0.06, sides=96)
    cylinder((0, 0, 0.95), 0.64, 0.08, SILVER(), bevel=0.03, sides=96)
    shoot((0, 0, 9), (0, 0, 0), 145, (300, 300), 0.7)


PROPS = [synth, crt, cassette, drum_machine, headphones, floppy, panel_knob]

if __name__ == "__main__":
    out = Path(sys.argv[1]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    for prop in PROPS:
        if sys.argv[2:] and prop.__name__ not in sys.argv[2:]:
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        prop()
        bpy.context.scene.render.filepath = str(out / f"{prop.__name__}.png")
        bpy.ops.render.render(write_still=True)
        print("photographed", prop.__name__, flush=True)
