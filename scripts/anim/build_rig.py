"""Build an animator-friendly Fini rig in Blender.

  Blender -b --python scripts/anim/build_rig.py -- <character.glb> <out.blend>

Adds to the shared Fini skeleton (Fin_Bone_*):
  * IK handles for hands and feet (+ elbow/knee poles), switchable with the
    "ik_arms" / "ik_legs" sliders on the root bone (0 = FK, 1 = IK).
  * Clean control shapes; helper/IK bones on their own bone collection.
  * A face panel: "eyes", "mouth", "brows" (whole numbers, keyframable) on the
    Face_Board bone. The face texture shows the chosen expression live in the
    viewport (sheets from public/face, made by face_atlas.py).
  * A "Fini" tab in the 3D view sidebar: expression buttons (click = set + key)
    and "Export clip for site" (deform bones only, clip named after the action).

How the site sees expressions: the face choice is baked into the *scale X* of
EyeL_Ctrl / Mouth_Ctrl / EyeBrow_L_Ctrl (1 + index/10). Official clips keep
those at 1, so they're unaffected.
"""
import bpy, sys, os, json, math
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
CHAR, OUT = argv[0], argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
META = json.load(open(f"{ROOT}/public/face/expressions.json"))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=CHAR)
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
arm.name = "Fini_Rig"
for o in bpy.data.objects:
    if o.type == "MESH" and o.name != "body":
        o.hide_set(True); o.hide_render = True

# ---------------------------------------------------------------- IK bones
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
eb = arm.data.edit_bones
def add(name, head, tail, parent="Fin_Root"):
    b = eb.new(name); b.head = head; b.tail = tail; b.parent = eb[parent]; b.use_deform = False
    return b
for s in ("L", "R"):
    # IK aims the chain's last bone TAIL at the handle; the Fini's bones aren't
    # connected (forearm tail != hand head), so the handles sit on the chain tails.
    fa_tail, leg_tail = eb[f"Fin_Bone_ForeArm_{s}"].tail.copy(), eb[f"Fin_Bone_Leg_{s}"].tail.copy()
    add(f"IK_Hand_{s}", fa_tail, fa_tail + Vector((0, 0, 0.08)))
    add(f"IK_Foot_{s}", leg_tail, leg_tail + Vector((0, 0, 0.08)))
    # Poles in each limb's own bend plane: out from the joint, away from the line start→end.
    for pole, upper, lower, fallback in (("Pole_Arm", "UpperArm", "ForeArm", Vector((0, 0.3, 0))), ("Pole_Leg", "Thigh", "Leg", Vector((0, -0.3, 0)))):
        a, j, e = eb[f"Fin_Bone_{upper}_{s}"].head, eb[f"Fin_Bone_{lower}_{s}"].head, eb[f"Fin_Bone_{lower}_{s}"].tail
        mid = (a + e) / 2
        out = (j - mid)
        out = out.normalized() * 0.3 if out.length > 1e-4 else fallback
        add(f"{pole}_{s}", j + out, j + out + Vector((0, 0, 0.05)))
bpy.ops.object.mode_set(mode="POSE")
pbs = arm.pose.bones

root = pbs["Fin_Root"]
for prop in ("ik_arms", "ik_legs"):
    root[prop] = 0.0
    ui = root.id_properties_ui(prop); ui.update(min=0.0, max=1.0, soft_min=0.0, soft_max=1.0, description="0 = FK (rotate bones), 1 = IK (drag the handles)")

def drive(owner, path, expr, src_bone, prop, index=-1):
    fc = owner.driver_add(path, index) if index >= 0 else owner.driver_add(path)
    d = fc.driver; d.type = "SCRIPTED"; d.expression = expr
    v = d.variables.new(); v.name = "x"; v.type = "SINGLE_PROP"
    v.targets[0].id = arm; v.targets[0].data_path = f'pose.bones["{src_bone}"]["{prop}"]'
    return fc

for s in ("L", "R"):
    for chain, tgt, pole, prop, end in (("ForeArm", "IK_Hand", "Pole_Arm", "ik_arms", "Hand"), ("Leg", "IK_Foot", "Pole_Leg", "ik_legs", "Ankle")):
        c = pbs[f"Fin_Bone_{chain}_{s}"].constraints.new("IK")
        c.target = arm; c.subtarget = f"{tgt}_{s}"; c.chain_count = 2
        c.pole_target = arm; c.pole_subtarget = f"{pole}_{s}"; c.pole_angle = 0.0
        drive(c, "influence", "x", "Fin_Root", prop)
        cr = pbs[f"Fin_Bone_{end}_{s}"].constraints.new("COPY_ROTATION")
        cr.target = arm; cr.subtarget = f"{tgt}_{s}"; cr.mix_mode = "REPLACE"; cr.target_space = cr.owner_space = "WORLD"
        drive(cr, "influence", "x", "Fin_Root", prop)

# Rest pose must not move with IK on; find each pole angle that keeps the chain still.
def chain_err(s, chain, end):
    bpy.context.view_layer.update()
    a = arm.matrix_world @ pbs[f"Fin_Bone_{end}_{s}"].head
    return a
for prop in ("ik_arms", "ik_legs"):
    for s in ("L", "R"):
        chain, end = ("ForeArm", "Hand") if prop == "ik_arms" else ("Leg", "Ankle")
        root[prop] = 0.0; bpy.context.view_layer.update()
        mid0 = (arm.matrix_world @ pbs[f"Fin_Bone_{chain}_{s}"].head).copy()
        c = pbs[f"Fin_Bone_{chain}_{s}"].constraints["IK"]
        root[prop] = 1.0
        best = None
        for deg in [d / 2 for d in range(-360, 360)]:
            c.pole_angle = math.radians(deg); bpy.context.view_layer.update()
            mid = arm.matrix_world @ pbs[f"Fin_Bone_{chain}_{s}"].head
            tail = arm.matrix_world @ pbs[f"Fin_Bone_{chain}_{s}"].tail
            e = (mid - mid0).length + (tail - (arm.matrix_world @ arm.data.bones[f"Fin_Bone_{chain}_{s}"].tail_local)).length
            if best is None or e < best[0]: best = (e, deg)
        c.pole_angle = math.radians(best[1])
        print(f"POLE {prop} {s}: {best[1]} deg, rest drift {best[0]:.4f}")
        root[prop] = 0.0
# IK starts off (exact FK rest pose); the Fini's limb bones are disconnected, so IK at rest drifts 2–7 cm.

# ---------------------------------------------------------------- face panel
board = pbs["Face_Board"]
FACE_BONES = {"eyes": ["EyeL_Ctrl", "EyeR_Ctrl"], "mouth": ["Mouth_Ctrl"], "brows": ["EyeBrow_L_Ctrl", "EyeBrow_R_Ctrl"]}
for part, bones in FACE_BONES.items():
    names = META[part]
    board[part] = 0
    board.id_properties_ui(part).update(min=0, max=len(names) - 1, description=" · ".join(f"{i} {n}" for i, n in enumerate(names)))
    for bn in bones:  # bake the choice into the control bone's scale X (what the site reads)
        drive(pbs[bn], "scale", "1 + round(x) / 10", "Face_Board", part, index=0)

# Face shader: base face, with each band swapped for the chosen row of its sheet.
mat = bpy.data.materials["faceMesh"]; nt = mat.node_tree; N = nt.nodes; L = nt.links
base = next(n for n in N if n.type == "TEX_IMAGE")
bsdf = next(n for n in N if n.type == "BSDF_PRINCIPLED")
alpha_in = next(l.to_socket for l in L if l.from_node == base and l.from_socket.name == "Alpha")
uv = N.new("ShaderNodeUVMap"); uv.uv_map = next(iter(bpy.data.objects["body"].data.uv_layers)).name
sep = N.new("ShaderNodeSeparateXYZ"); L.new(uv.outputs["UV"], sep.inputs[0])
def math_node(op, a, b=None):
    m = N.new("ShaderNodeMath"); m.operation = op
    for i, v in enumerate((a, b)):
        if v is None: continue
        if isinstance(v, (int, float)): m.inputs[i].default_value = v
        else: L.new(v, m.inputs[i])
    return m.outputs[0]
px = math_node("MULTIPLY", sep.outputs["X"], 512.0)
py = math_node("MULTIPLY", math_node("SUBTRACT", 1.0, sep.outputs["Y"]), 512.0)  # pixel row from top
col, alp = base.outputs["Color"], base.outputs["Alpha"]
for part in ("eyes", "mouth", "brows"):
    x, y, w, h = META["bands"][part]; rows = len(META[part])
    img = bpy.data.images.load(f"{ROOT}/public/face/{part}.png"); img.pack()
    idx = N.new("ShaderNodeValue"); idx.label = f"{part} index"
    drive(idx.outputs[0], "default_value", "round(x)", "Face_Board", part)
    inside = math_node("MULTIPLY",
        math_node("MULTIPLY", math_node("GREATER_THAN", px, x - 0.001), math_node("LESS_THAN", px, x + w)),
        math_node("MULTIPLY", math_node("GREATER_THAN", py, y - 0.001), math_node("LESS_THAN", py, y + h)))
    on = math_node("MULTIPLY", inside, math_node("GREATER_THAN", idx.outputs[0], 0.5))
    au = math_node("DIVIDE", math_node("SUBTRACT", px, x), w)
    av = math_node("SUBTRACT", 1.0, math_node("DIVIDE", math_node("ADD", math_node("MULTIPLY", idx.outputs[0], h), math_node("SUBTRACT", py, y)), h * rows))
    comb = N.new("ShaderNodeCombineXYZ"); L.new(au, comb.inputs[0]); L.new(av, comb.inputs[1])
    tex = N.new("ShaderNodeTexImage"); tex.image = img; tex.interpolation = "Closest"; tex.extension = "CLIP"
    L.new(comb.outputs[0], tex.inputs[0])
    mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"
    L.new(on, mix.inputs["Factor"]); L.new(col, mix.inputs[6]); L.new(tex.outputs["Color"], mix.inputs[7])
    col = mix.outputs[2]
    # alpha: inside an active band the sheet decides (blank = see-through skin)
    alp = math_node("ADD", math_node("MULTIPLY", alp, math_node("SUBTRACT", 1.0, on)), math_node("MULTIPLY", tex.outputs["Alpha"], on))
L.new(col, bsdf.inputs["Base Color"])
L.new(alp, alpha_in)

# ---------------------------------------------------------------- control shapes
wgt = bpy.data.collections.new("WGT (control shapes)"); bpy.context.scene.collection.children.link(wgt)
def widget(name, kind, size):
    if kind == "circle":
        bpy.ops.mesh.primitive_circle_add(vertices=24, radius=size, fill_type="NOTHING")
    elif kind == "cube":
        bpy.ops.mesh.primitive_cube_add(size=size)
    else:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=size)
    o = bpy.context.active_object; o.name = f"WGT_{name}"
    for c in o.users_collection: c.objects.unlink(o)
    wgt.objects.link(o); return o
bpy.ops.object.mode_set(mode="OBJECT")
W = {"root": widget("root", "circle", 1.0), "ring": widget("ring", "circle", 0.6), "cube": widget("cube", "cube", 1.0), "ball": widget("ball", "sphere", 0.5)}
wgt.hide_viewport = True; wgt.hide_render = True
bpy.context.view_layer.objects.active = arm; arm.select_set(True)
bpy.ops.object.mode_set(mode="POSE")
shapes = {"Fin_Root": ("root", 6), "Fin_Bone_Pelvis": ("ring", 6), "Fin_Bone_Spine001": ("ring", 5), "Fin_Bone_Spine002": ("ring", 5),
          "Fin_Bone_Head": ("ring", 5), "Face_Board": ("cube", 1.2)}
for s in ("L", "R"):
    shapes.update({f"IK_Hand_{s}": ("cube", 1.2), f"IK_Foot_{s}": ("cube", 1.2), f"Pole_Arm_{s}": ("ball", 0.6), f"Pole_Leg_{s}": ("ball", 0.6)})
for bn, (w, sc) in shapes.items():
    pbs[bn].custom_shape = W[w]; pbs[bn].custom_shape_scale_xyz = (sc, sc, sc)
colls = arm.data.collections
main = colls.new("Body"); ik = colls.new("IK handles"); face = colls.new("Face"); helpers = colls.new("Helpers (hidden)")
for b in arm.data.bones:
    n = b.name
    (ik if n.startswith(("IK_", "Pole_")) else face if n == "Face_Board" else helpers if not n.startswith("Fin_") else main).assign(b)
helpers.is_visible = False
arm.data.display_type = "STICK"; arm.show_in_front = True

# ---------------------------------------------------------------- sidebar UI (auto-runs on load)
ui_code = f'''import bpy, json
META = {json.dumps({k: META[k] for k in ("eyes", "mouth", "brows")})}

class FINI_OT_set_face(bpy.types.Operator):
    bl_idname = "fini.set_face"; bl_label = "Set face"; bl_options = {{"REGISTER", "UNDO"}}
    part: bpy.props.StringProperty(); value: bpy.props.IntProperty()
    def execute(self, ctx):
        rig = bpy.data.objects["Fini_Rig"]; pb = rig.pose.bones["Face_Board"]
        pb[self.part] = self.value
        # Faces snap between expressions: key with constant interpolation.
        prefs = ctx.preferences.edit; was = prefs.keyframe_new_interpolation_type
        prefs.keyframe_new_interpolation_type = "CONSTANT"
        path = f'pose.bones["Face_Board"]["{{self.part}}"]'
        try: pb.keyframe_insert(f'["{{self.part}}"]', group="Face")
        finally: prefs.keyframe_new_interpolation_type = was
        ad = rig.animation_data; act = ad.action
        fcs = getattr(act, "fcurves", None)
        if fcs is None:  # Blender 4.4+/5: curves live in the slot's channelbag
            from bpy_extras import anim_utils
            fcs = anim_utils.action_get_channelbag_for_slot(act, ad.action_slot).fcurves
        fc = fcs.find(path)
        if fc:
            for k in fc.keyframe_points: k.interpolation = "CONSTANT"
        return {{"FINISHED"}}

class FINI_OT_export(bpy.types.Operator):
    """Export the current action as a clip for the site (public/anim/<action>.glb)"""
    bl_idname = "fini.export_clip"; bl_label = "Export clip for site"
    filepath: bpy.props.StringProperty(subtype="FILE_PATH")
    def invoke(self, ctx, ev):
        rig = bpy.data.objects["Fini_Rig"]
        act = rig.animation_data.action.name if rig.animation_data and rig.animation_data.action else "clip"
        self.filepath = bpy.path.abspath(f"//{{act}}.glb"); ctx.window_manager.fileselect_add(self); return {{"RUNNING_MODAL"}}
    def execute(self, ctx):
        import struct
        rig = bpy.data.objects["Fini_Rig"]; act = rig.animation_data.action
        s = ctx.scene; s.frame_start, s.frame_end = int(act.frame_range[0]), int(act.frame_range[1])
        for o in bpy.data.objects: o.select_set(o == rig)
        ctx.view_layer.objects.active = rig
        bpy.ops.export_scene.gltf(filepath=self.filepath, export_format="GLB", use_selection=True, export_animations=True,
            export_animation_mode="ACTIVE_ACTIONS", export_force_sampling=True, export_frame_step=1, export_def_bones=True)
        b = open(self.filepath, "rb").read(); jl = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + jl])
        for a in j.get("animations", []): a["name"] = act.name
        js = json.dumps(j, separators=(",", ":")).encode(); js += b" " * ((4 - len(js) % 4) % 4)
        rest = b[20 + jl:]; out = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + len(rest)) + struct.pack("<II", len(js), 0x4E4F534A) + js + rest
        open(self.filepath, "wb").write(out)
        self.report({{"INFO"}}, f"Exported {{act.name}} → {{self.filepath}}"); return {{"FINISHED"}}

class FINI_PT_panel(bpy.types.Panel):
    bl_space_type = "VIEW_3D"; bl_region_type = "UI"; bl_category = "Fini"; bl_label = "Fini rig"
    def draw(self, ctx):
        rig = bpy.data.objects.get("Fini_Rig")
        if not rig: return
        col = self.layout.column()
        r = rig.pose.bones["Fin_Root"]
        col.label(text="Limbs (0 = FK, 1 = IK)")
        col.prop(r, '["ik_arms"]', text="Arms IK", slider=True); col.prop(r, '["ik_legs"]', text="Legs IK", slider=True)
        fb = rig.pose.bones["Face_Board"]
        for part in ("eyes", "mouth", "brows"):
            box = col.box(); cur = int(fb[part])
            box.label(text=f"{{part.title()}}: {{META[part][cur]}}  (click = set + keyframe)")
            g = box.grid_flow(columns=3, even_columns=True)
            for i, n in enumerate(META[part]):
                op = g.operator("fini.set_face", text=n, depress=(i == cur)); op.part = part; op.value = i
        col.separator(); col.operator("fini.export_clip", icon="EXPORT")

for c in (FINI_OT_set_face, FINI_OT_export, FINI_PT_panel):
    try: bpy.utils.register_class(c)
    except ValueError: pass
'''
txt = bpy.data.texts.new("fini_rig_ui.py"); txt.write(ui_code); txt.use_module = True
exec(compile(ui_code, "fini_rig_ui.py", "exec"), {})

# Start with a neutral action so keyframes have somewhere to go.
arm.animation_data_create(); arm.animation_data.action = bpy.data.actions.new("fin_new_clip")
bpy.ops.object.mode_set(mode="POSE")
bpy.context.scene.render.fps = 30
os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT))
print("SAVED", OUT)
