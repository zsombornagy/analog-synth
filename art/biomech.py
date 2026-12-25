"""Models the picture behind the Biomech theme: a wall of spines, ribs and ribbed pipes that fades into fog.

Needs Blender as a Python module: pip install bpy (Python 3.13).
Usage: python art/biomech.py out.png [width] [samples]
It is one picture and not a pattern, and symmetrical, since the app covers its middle.
"""

import math
import random
import sys

import bpy
from mathutils import Matrix, Vector

out = sys.argv[1]
WIDTH = int(sys.argv[2]) if len(sys.argv) > 2 else 960
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 24
FOG = (0.012, 0.0125, 0.0095)

random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def flesh(name, colour, rough, metal, near=9.0, far=17.0):
    """Something between bone and metal: worn on the edges, dirty in the corners, and lost in fog further back."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    new, link = t.nodes.new, t.links.new
    b = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED")
    end = next(n for n in t.nodes if n.type == "OUTPUT_MATERIAL")
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal

    grime = new("ShaderNodeTexNoise")
    grime.inputs["Scale"].default_value = 3.2
    grime.inputs["Detail"].default_value = 8
    coord = new("ShaderNodeNewGeometry")
    link(coord.outputs["Position"], grime.inputs["Vector"])
    ramp = new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[1].position = 0.7
    ramp.color_ramp.elements[0].color = (*(c * 0.35 for c in colour), 1)
    ramp.color_ramp.elements[1].color = (*colour, 1)
    link(grime.outputs["Fac"], ramp.inputs["Fac"])
    corners = new("ShaderNodeAmbientOcclusion")
    corners.inputs["Distance"].default_value = 0.5
    corners.samples = 4
    link(ramp.outputs["Color"], corners.inputs["Color"])
    dark = new("ShaderNodeMix")
    dark.data_type = "RGBA"
    dark.blend_type = "MULTIPLY"
    dark.inputs[0].default_value = 1
    link(corners.outputs["Color"], dark.inputs[6])
    link(corners.outputs["AO"], dark.inputs[7])
    link(dark.outputs[2], b.inputs["Base Color"])

    fine = new("ShaderNodeTexNoise")
    fine.inputs["Scale"].default_value = 24
    fine.inputs["Detail"].default_value = 6
    link(coord.outputs["Position"], fine.inputs["Vector"])
    bump = new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.03
    link(fine.outputs["Fac"], bump.inputs["Height"])
    link(bump.outputs["Normal"], b.inputs["Normal"])

    eye = new("ShaderNodeCameraData")
    depth = new("ShaderNodeMapRange")
    depth.inputs["From Min"].default_value = near
    depth.inputs["From Max"].default_value = far
    link(eye.outputs["View Z Depth"], depth.inputs["Value"])
    fog = new("ShaderNodeEmission")
    fog.inputs["Color"].default_value = (*FOG, 1)
    fog.inputs["Strength"].default_value = 1.6
    mix = new("ShaderNodeMixShader")
    link(depth.outputs["Result"], mix.inputs[0])
    link(b.outputs["BSDF"], mix.inputs[1])
    link(fog.outputs["Emission"], mix.inputs[2])
    link(mix.outputs["Shader"], end.inputs["Surface"])
    return m


BONE = flesh("bone", (0.42, 0.38, 0.28), 0.42, 0.15)
PIPE = flesh("pipe", (0.16, 0.155, 0.125), 0.3, 0.65)
DARK = flesh("dark", (0.07, 0.068, 0.055), 0.36, 0.5)


def mesh(name, verts, faces, mat, smooth=True):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.materials.append(mat)
    for f in data.polygons:
        f.use_smooth = smooth
    ob = bpy.data.objects.new(name, data)
    scene.collection.objects.link(ob)
    return ob


def curve(points, steps):
    """A smooth line through some points."""
    p = [Vector(v) for v in points]
    p = [p[0] * 2 - p[1], *p, p[-1] * 2 - p[-2]]
    line = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1 : i + 3]
        for k in range(steps):
            t = k / steps
            line.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    line.append(p[-2].copy())
    return line


def tube(line, radius, mat, sides=20, flat=1.0):
    """A tube along a line. `radius` is a function of the length so far and of the share of the whole."""
    total = sum((b - a).length for a, b in zip(line, line[1:]))
    verts, faces = [], []
    done, side = 0.0, Vector((0, 0, 1))
    for i, at in enumerate(line):
        ahead = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
        side = (side - ahead * side.dot(ahead)).normalized()
        up = ahead.cross(side)
        r = radius(done, done / total)
        for k in range(sides):
            a = 2 * math.pi * k / sides
            verts.append(at + side * math.cos(a) * r * flat + up * math.sin(a) * r)
        if i:
            o = (i - 1) * sides
            faces += [(o + k, o + (k + 1) % sides, o + sides + (k + 1) % sides, o + sides + k) for k in range(sides)]
        if i + 1 < len(line):
            done += (line[i + 1] - at).length
    return mesh("tube", verts, faces, mat)


def ribbed(radius, pitch, deep=0.16):
    """Like the hose of a gas mask: round rings with narrow valleys between them."""
    return lambda s, t: radius * (1 - deep + deep * abs(math.sin(math.pi * s / pitch)) ** 0.55)


def both(make):
    """Makes something on the right and once more, mirrored, on the left."""
    for x in (1, -1):
        make(lambda px, py, pz: (px * x, py, pz))


def vertebra():
    """One bone of a spine, looking at its back: made of simple parts that are then melted together."""
    parts = []

    def ball(at, size, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, location=at, rotation=rot)
        ob = bpy.context.object
        ob.scale = size
        parts.append(ob)

    def horn(line, r0, r1):
        parts.append(tube(curve(line, 10), lambda s, t: r0 + (r1 - r0) * t + 0.03 * math.sin(math.pi * t) + (0.045 * max(0, t - 0.8) / 0.2), BONE, 14))

    ball((0, 0, 0), (0.42, 0.34, 0.33))
    ball((0, 0, 0.25), (0.46, 0.37, 0.09))
    ball((0, 0, -0.25), (0.46, 0.37, 0.09))
    ball((0, -0.3, -0.02), (0.2, 0.3, 0.17))
    horn([(0, -0.3, 0), (0, -0.62, -0.1), (0, -0.86, -0.34)], 0.13, 0.07)
    for x in (1, -1):
        horn([(x * 0.25, -0.1, 0.02), (x * 0.6, -0.2, 0.1), (x * 0.98, -0.1, 0.02)], 0.14, 0.08)
        horn([(x * 0.2, -0.2, 0.05), (x * 0.3, -0.34, 0.28), (x * 0.26, -0.3, 0.44)], 0.1, 0.07)
        horn([(x * 0.2, -0.2, -0.05), (x * 0.33, -0.34, -0.26), (x * 0.3, -0.3, -0.4)], 0.09, 0.06)
    bpy.ops.object.select_all(action="DESELECT")
    for ob in parts:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    ob = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    ob.data.materials.clear()
    ob.data.materials.append(BONE)
    melt = ob.modifiers.new("melt", "REMESH")
    melt.mode = "VOXEL"
    melt.voxel_size = 0.022
    melt.use_smooth_shade = True
    soft = ob.modifiers.new("soft", "SMOOTH")
    soft.factor = 0.6
    soft.iterations = 7
    bpy.ops.object.modifier_apply(modifier="melt")
    bpy.ops.object.modifier_apply(modifier="soft")
    ob.hide_render = True
    return ob.data


BACKBONE = vertebra()


def spine(line, size, every):
    """Vertebrae along a line, each a little different, with a cord that shows between them."""
    done, last = every, None
    for i, at in enumerate(line):
        if last is not None:
            done += (at - last).length
        last = at
        scale = size(i / len(line))
        if done < every * scale:
            continue
        done = 0
        ahead = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
        front = Vector((0, -1, 0))
        front = (front - ahead * front.dot(ahead)).normalized()
        across = front.cross(ahead)
        ob = bpy.data.objects.new("bone", BACKBONE)
        scene.collection.objects.link(ob)
        turn = Matrix((across, -front, ahead)).transposed()
        wobble = Matrix.Rotation(random.uniform(-0.05, 0.05), 3, "Z") @ Matrix.Rotation(random.uniform(-0.05, 0.05), 3, "X")
        ob.matrix_world = Matrix.Translation(at) @ (turn @ wobble).to_4x4() @ Matrix.Diagonal((*(scale * random.uniform(0.95, 1.05) for _ in range(3)), 1))
    tube(line, lambda s, t: 0.2 * size(t), DARK, 16)


# The camera looks along +y. x is to the right, z is up.
V = lambda *a: a

# The great spine in the middle, and the ribs that hang from it like the vault of a church.
spine(curve([(0, 1.2, -7), (0, 0.5, -3), (0, 0.2, 0), (0, 0.6, 3), (0, 1.6, 7)], 60), lambda t: 1.25, 0.72)
for n in range(17):
    z = -6.8 + n * 0.86

    def rib(at, z=z):
        grow = 1 + 0.3 * math.sin(z * 0.9) + random.uniform(-0.06, 0.06)
        line = curve([at(0.5, 0.5, z), at(2.1, -0.35, z + 0.75 * grow), at(4.2, -0.1, z + 0.5), at(5.9, 1.3, z - 0.9), at(6.7, 3.2, z - 2.6)], 26)
        tube(line, lambda s, t: 0.235 * (1 - 0.55 * t) * (1 + 0.12 * math.sin(s * 4 + z * 3) + 0.05 * math.sin(s * 11 + z)) + 0.05 * math.exp(-((t * 14) ** 2)), BONE, 18, flat=0.62)

    both(rib)

# Pipes that come out between the ribs and run down the sides.
def pipes(at):
    tube(curve([at(1.35, 0.9, 8), at(1.5, 0.35, 4), at(1.25, 0.45, 0), at(1.6, 0.3, -4), at(1.4, 0.8, -8)], 220), ribbed(0.3, 0.17), PIPE, 22)
    tube(curve([at(7.6, 1.6, 8), at(6.9, 0.2, 4.4), at(7.5, -0.5, 1), at(6.6, -0.4, -2.5), at(7.3, 0.6, -8)], 260), ribbed(0.62, 0.3), PIPE, 30)
    tube(curve([at(9.6, 1.8, 7), at(8.7, 0.4, 3.4), at(9.1, 0.0, -0.4), at(8.2, 0.1, -3.6), at(9.4, 0.8, -8)], 260), ribbed(0.42, 0.2), PIPE, 26)
    tube(curve([at(3.0, 1.4, 8), at(3.5, 0.5, 5), at(5.2, -0.55, 3.4), at(6.2, -0.7, 0.6), at(5.6, -0.6, -2), at(3.6, 0.2, -4.2), at(3.2, 1.2, -8)], 240), ribbed(0.25, 0.14), PIPE, 22)
    for k in range(7):
        a = k * 0.9
        wave = lambda z, a=a: 0.22 * math.sin(z * 0.8 + a)
        tube(curve([at(10.3 + wave(z) + 0.24 * k, 0.9 + 0.3 * math.cos(z + a), z) for z in range(-8, 9, 2)], 30), lambda s, t, k=k: 0.09 + 0.02 * (k % 3), DARK, 12)
    for k in range(5):
        tube(curve([at(0.75 + 0.11 * k, 0.9, 8), at(0.8 + 0.12 * k + 0.05 * math.sin(k), 0.85, 0), at(0.75 + 0.11 * k, 0.9, -8)], 40), lambda s, t: 0.06, DARK, 10)


both(pipes)


# Smaller spines at the edges, bending inwards.
def side(at):
    spine(curve([at(12.6, 1.0, 7), at(12.1, 0.1, 3), at(12.5, -0.2, 0), at(11.9, 0.0, -3), at(12.6, 1.0, -7)], 80), lambda t: 0.95, 0.72)


both(side)

# A wall of ridges far behind.
for n in range(60):
    x = -15 + n * 0.51
    tube(curve([(x, 4.6 + 0.5 * math.sin(n * 0.9), -9), (x + 0.3 * math.sin(n), 4.2, 0), (x, 4.6 + 0.5 * math.sin(n * 0.9), 9)], 20), lambda s, t: 0.3, DARK, 10)


def light(at, target, size, power, colour):
    bpy.ops.object.light_add(type="AREA", location=at)
    lamp = bpy.context.object
    lamp.data.size, lamp.data.energy, lamp.data.color = size, power, colour
    lamp.rotation_euler = (Vector(target) - Vector(at)).to_track_quat("-Z", "Y").to_euler()


light((0, -5, 11), (0, 1, 0), 7, 2600, (1, 0.93, 0.78))
light((-13, -7, 3), (-5, 0, 0), 4, 700, (0.8, 0.92, 0.85))
light((13, -7, 3), (5, 0, 0), 4, 700, (0.8, 0.92, 0.85))
light((0, -3, -12), (0, 1, -2), 6, 420, (0.7, 0.85, 0.75))

world = bpy.data.worlds.new("dark")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (*FOG, 1)

bpy.ops.object.camera_add(location=(0, -11, 0), rotation=(math.pi / 2, 0, 0))
scene.camera = bpy.context.object
scene.camera.data.lens = 18
scene.camera.data.sensor_width = 36

r = scene.render
r.engine = "CYCLES"
r.resolution_x, r.resolution_y = WIDTH, round(WIDTH * 0.6)
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 3
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
r.image_settings.file_format = "PNG"
r.filepath = out
bpy.ops.render.render(write_still=True)
