"""Render a contact sheet of a clip on a character, side + 3/4 view.
Blender -b --python render_sheet.py -- <character.glb> <clip.glb> <out.png> [frames]"""
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
CHAR, CLIP, OUT = a[0], a[1], a[2]
N = int(a[3]) if len(a) > 3 else 8
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=CHAR)
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
before = set(bpy.data.actions)
bpy.ops.import_scene.gltf(filepath=CLIP)
new = [x for x in bpy.data.actions if x not in before]
act = new[0]
for o in list(bpy.data.objects):
    if o.type == "ARMATURE" and o != arm:
        for c in o.children_recursive: bpy.data.objects.remove(c)
        bpy.data.objects.remove(o)
arm.animation_data_create(); arm.animation_data.action = act
if hasattr(arm.animation_data, "action_slot") and act.slots:
    arm.animation_data.action_slot = act.slots[0]
s = bpy.context.scene
s.render.engine = "BLENDER_WORKBENCH"
s.display.shading.light = "STUDIO"; s.display.shading.color_type = "TEXTURE"
s.render.resolution_x, s.render.resolution_y = 260, 300
s.render.film_transparent = False
w = bpy.data.worlds.new("w"); s.world = w; w.color = (0.95, 0.93, 0.88)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); s.collection.objects.link(cam); s.camera = cam
cam.data.type = "ORTHO"; cam.data.ortho_scale = 1.6
# ground line
bpy.ops.mesh.primitive_plane_add(size=4, location=(0, 0, 0)); g = bpy.context.object
m = bpy.data.materials.new("g"); m.diffuse_color = (0.7, 0.8, 0.65, 1); g.data.materials.append(m)
lo, hi = act.frame_range
import os
tiles = []
for view, pos in (("side", (2.5, 0, 0.45)), ("front", (0, -2.5, 0.45))):
    cam.location = pos
    d = Vector((0, 0, 0.45)) - Vector(pos); cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    for i in range(N):
        f = round(lo + (hi - lo) * i / N)
        s.frame_set(f)
        p = f"{OUT}_{view}_{i}.png"; s.render.filepath = p
        bpy.ops.render.render(write_still=True); tiles.append(p)
print("TILES", len(tiles))
