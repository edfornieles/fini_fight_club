"""Extract ONE named prop mesh from a clip GLB into a clean, normalized,
standalone GLB for hand-placing via the app's prop system (Route B).

The mesh is isolated, its animation/parenting baked off, centred on X/Y with its
base at the origin (so it sits on a surface), and scaled so its largest
dimension == 1 unit (the app rescales to taste).

Usage: blender -b -P extract_prop_mesh.py -- <src.glb> <object_name> <out.glb>
"""
import bpy, sys

a = sys.argv[sys.argv.index("--") + 1:]
src_glb, obj_name, out_glb = a[0], a[1], a[2]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src_glb)

target = None
for o in bpy.data.objects:
    if o.type != "MESH":
        continue
    if o.name == obj_name or o.name.split(".")[0] == obj_name or obj_name in o.name:
        target = o
        break
if target is None:
    print("NOT_FOUND", obj_name)
    raise SystemExit(1)

# Operate on the mesh's LOCAL (native) geometry — ignore the object's scene
# transform, which for scaled-down scenes (e.g. watching-tv) has a near-zero
# scale that would collapse the mesh. Bake only rotation so the prop is upright.
target.animation_data_clear()
target.parent = None
target.location = (0, 0, 0)
target.scale = (1, 1, 1)
bpy.ops.object.select_all(action="DESELECT")
target.select_set(True)
bpy.context.view_layer.objects.active = target
try:
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
except Exception:
    pass

verts = [v.co for v in target.data.vertices]
xs = [v.x for v in verts]; ys = [v.y for v in verts]; zs = [v.z for v in verts]
cx = (min(xs) + max(xs)) / 2
cy = (min(ys) + max(ys)) / 2
zmin = min(zs)
dim = max(max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs), 1e-6)
s = 1.0 / dim
for v in target.data.vertices:
    v.co.x = (v.co.x - cx) * s
    v.co.y = (v.co.y - cy) * s
    v.co.z = (v.co.z - zmin) * s

for o in list(bpy.data.objects):
    if o is not target:
        bpy.data.objects.remove(o, do_unlink=True)

bpy.ops.export_scene.gltf(filepath=out_glb, export_format="GLB")
print("EXPORTED", out_glb, "src_dim", round(dim, 3), "verts", len(target.data.vertices))
