"""Extract the PROP objects from an assimp-converted clip GLB into a separate,
calibrated `<clip>.props.glb` that the app plays ALONGSIDE the retargeted Fini.

The source scene holds props (TV, cushions, remote, cellphone, mushrooms…) as
plain mesh objects next to the Fini skeleton. retarget_assimp.py drops all
meshes; this keeps ONLY the props, world-bakes their animation, and applies the
SAME first-frame calibration (cm->m scale + Fin_Root recenter) that the Fini
retarget used — so props land in the right place/size relative to the Fini.

Usage: blender -b -P extract_props.py -- <char.glb> <anim.(assimp).glb> <out.props.glb>
"""
import bpy, sys
from mathutils import Matrix

a = sys.argv[sys.argv.index("--") + 1:]
char_glb, anim_src, out_glb = a[0], a[1], a[2]
# Optional 4th arg: comma-separated extra object-name substrings to exclude
# (e.g. keep the cushions but drop "Remote" so it can be placed independently).
extra_exclude = tuple(x for x in (a[3].split(",") if len(a) > 3 else []) if x)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=char_glb)
char_arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
char_arm.name = "CHAR"

before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=anim_src)
imported = [o for o in bpy.data.objects if o not in before]

# Frame range across imported actions.
fmin, fmax = 1e9, -1e9
for act in bpy.data.actions:
    try:
        r = act.frame_range; fmin = min(fmin, r[0]); fmax = max(fmax, r[1])
    except Exception:
        pass
if fmin > fmax:
    fmin, fmax = 1, 60
fmin, fmax = int(fmin), int(fmax)
sc = bpy.context.scene
sc.frame_start, sc.frame_end = fmin, fmax

# ── Calibrate by matching the SOURCE Fini's bounding box to the CHARACTER's
#    (robust unit/scale recovery — bone-span ratios came out wildly off for
#    mesh scaling). char meshes were imported first; the source Fini body is the
#    biggest imported mesh. ─────────────────────────────────────────────────
char_meshes = [o for o in bpy.data.objects if o.type == "MESH" and o not in imported]
src_meshes = [o for o in imported if o.type == "MESH"]

def vcount(o):
    return len(o.data.vertices)

char_body = max(char_meshes, key=vcount)
# The Fini body is always named Fin_ETH in the sources. Anchor calibration on it
# explicitly — in prop-heavy scenes (forest) a Plant mesh can out-vertex the Fini
# and break the max-vcount heuristic.
src_body = next((o for o in src_meshes if "Fin_ETH" in o.name), None) or max(src_meshes, key=vcount)

sc.frame_set(fmin)
dg0 = bpy.context.evaluated_depsgraph_get()

def world_bb(o, dg):
    ev = o.evaluated_get(dg)
    pts = [ev.matrix_world @ v.co for v in ev.data.vertices]
    xs = [p.x for p in pts]; ys = [p.y for p in pts]; zs = [p.z for p in pts]
    return (Matrix.Identity(4), min(xs), min(ys), min(zs), max(xs), max(ys), max(zs))

_, cxmn, cymn, czmn, cxmx, cymx, czmx = world_bb(char_body, dg0)
_, sxmn, symn, szmn, sxmx, symx, szmx = world_bb(src_body, dg0)
scale = (czmx - czmn) / max(szmx - szmn, 1e-9)
# Align floor centres (x,y centre + z bottom).
from mathutils import Vector
char_floor = Vector(((cxmn + cxmx) / 2, (cymn + cymx) / 2, czmn))
src_floor = Vector(((sxmn + sxmx) / 2, (symn + symx) / 2, szmn))
calib = Matrix.Translation(char_floor) @ Matrix.Scale(scale, 4) @ Matrix.Translation(-src_floor)
print("CALIB scale", round(scale, 4), "char_body", char_body.name, "src_body", src_body.name)

# ── Identify props (mesh objects that are NOT the Fini body / face rig / a
#    render helper like the shadow-catcher plane or light icosphere) ──────────
EXCLUDE = ("Face_Board", "EyeBrow", "Sweat", "Mouth", "EyeL", "EyeR", "_Ctrl", "_Empty",
           "Fin_Bone", "Fin_Root", "Fin_Point", "FiniliarRig", "HumanRig",
           "Fin_ETH", "Finiliar", "Icosphere", "ShadowMatte", "ShadowCatcher", "Plane_Shadow")
props = [o for o in imported if o.type == "MESH"
         and not any(k in o.name for k in EXCLUDE)
         and not any(k in o.name for k in extra_exclude)]
print("PROPS", [p.name for p in props])
if not props:
    print("NO_PROPS")
    raise SystemExit(0)

# ── World-bake each prop's calibrated transform per frame (handles any source
#    parenting/animation uniformly) ───────────────────────────────────────────
# follow_root (5th arg): for clips whose retarget pins the Fini in place (walk,
# etc. — Fin_Root recentred to origin), the world-baked props would otherwise
# translate away from the now-stationary Fini. Subtract the source Fini body's
# per-frame displacement so props stay locked to it.
follow_root = len(a) > 4 and str(a[4]).lower() in ("1", "true", "root", "follow")

frames = list(range(fmin, fmax + 1))
baked = {p: [] for p in props}
body_app = []
for f in frames:
    sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    for p in props:
        baked[p].append(calib @ p.evaluated_get(dg).matrix_world)
    ev = src_body.evaluated_get(dg)
    pts = [ev.matrix_world @ v.co for v in ev.data.vertices]
    c = sum(pts, Vector((0.0, 0.0, 0.0))) / len(pts)
    body_app.append(calib @ c)

if follow_root:
    base = body_app[0]
    for i in range(len(frames)):
        T = Matrix.Translation(-(body_app[i] - base))
        for p in props:
            baked[p][i] = T @ baked[p][i]
    print("FOLLOW_ROOT applied (props locked to in-place Fini)")

for p in props:
    p.animation_data_clear()
    p.parent = None
    p.rotation_mode = "QUATERNION"

for i, f in enumerate(frames):
    for p in props:
        p.matrix_world = baked[p][i]
        p.keyframe_insert("location", frame=f)
        p.keyframe_insert("rotation_quaternion", frame=f)
        p.keyframe_insert("scale", frame=f)

# ── Strip everything except the props ───────────────────────────────────────
keep = set(props)
for o in list(bpy.data.objects):
    if o not in keep:
        bpy.data.objects.remove(o, do_unlink=True)

try:
    bpy.ops.export_scene.gltf(
        filepath=out_glb, export_format="GLB",
        export_animations=True, export_force_sampling=True,
    )
except TypeError:
    bpy.ops.export_scene.gltf(filepath=out_glb, export_format="GLB", export_animations=True)
print("EXPORTED", out_glb)
