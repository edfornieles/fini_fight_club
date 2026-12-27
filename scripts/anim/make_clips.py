"""Procedural Fini animations, authored in Blender and exported as GLB clips.

Run:  Blender -b --python scripts/anim/make_clips.py -- <character.glb> <out_dir> [clip ...]

Every move is written in WORLD terms (Blender: -Y forward, +X = Fini's left,
+Z up) and converted to each bone's own rest axes, so the odd FBX bone
orientations never leak into the choreography.
"""
import bpy, sys, math
from mathutils import Quaternion, Vector, Matrix

argv = sys.argv[sys.argv.index("--") + 1:]
CHAR, OUT = argv[0], argv[1]
WANT = set(argv[2:]) or {"walk", "run", "jump", "catch"}
FPS = 30

X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
D = math.radians

def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=CHAR)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    bpy.context.scene.render.fps = FPS
    return arm

class Pose:
    """Collects world-space intentions per frame and keys them onto bones."""
    def __init__(self, arm, name, frames):
        self.arm, self.frames = arm, frames
        self.act = bpy.data.actions.new(name)
        arm.animation_data_create()
        arm.animation_data.action = self.act
        self.rest = {b.name: b.matrix_local.to_quaternion() for b in arm.data.bones}

    def world_rot(self, bone, axis, angle):
        """Rotation about a world axis, expressed in the bone's local rest frame."""
        r = self.rest[bone]
        return r.inverted() @ Quaternion(axis, angle) @ r

    def world_vec(self, bone, v):
        return self.rest[bone].inverted() @ v

    def key(self, f, rots, locs=None, scales=None):
        pb = self.arm.pose.bones
        for b in pb:
            b.rotation_mode = "QUATERNION"
            b.rotation_quaternion = Quaternion()
            b.location = Vector()
            b.scale = Vector((1, 1, 1))
        for bone, parts in rots.items():
            q = Quaternion()
            for axis, ang in parts:
                q = self.world_rot(bone, axis, ang) @ q
            pb[bone].rotation_quaternion = q
        for bone, v in (locs or {}).items():
            pb[bone].location = self.world_vec(bone, v)
        for bone, s in (scales or {}).items():
            # world-axis scale -> local: pick the local axis most aligned with each world axis
            r = self.rest[bone].to_matrix()
            loc = [1.0, 1.0, 1.0]
            for wi, wv in enumerate((X, Y, Z)):
                li = max(range(3), key=lambda i: abs(r.col[i].dot(wv)))
                loc[li] = s[wi]
            pb[bone].scale = Vector(loc)
        for b in pb:
            b.keyframe_insert("rotation_quaternion", frame=f)
            b.keyframe_insert("location", frame=f)
            b.keyframe_insert("scale", frame=f)

def sin(t): return math.sin(t * 2 * math.pi)
def cos(t): return math.cos(t * 2 * math.pi)
def ease(t): t = max(0, min(1, t)); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t

# Leg swing forward is a NEGATIVE rotation about +X (foot moves toward -Y).
FWD = -1

def gait(arm, name, n, stride, knee, bob, lean, arm_swing, elbow, air=0.0, bounce=0.0):
    """Shared walk/run cycle. t in [0,1): left foot plants at t=0, right at t=0.5."""
    P = Pose(arm, name, n)
    for f in range(n + 1):
        t = f / n
        sL, sR = sin(t), sin(t + 0.5)
        # knees bend most while the leg swings through (forward-moving phase)
        kL = max(0.0, cos(t + 0.25)) * knee
        kR = max(0.0, cos(t + 0.75)) * knee
        up = abs(sin(t * 2 + 0.25)) * bob          # two lifts per cycle (each passing pose)
        hop = max(0.0, sin(t * 2)) * air           # run: brief flight after each push-off
        sway = sin(t) * D(5)
        rots = {
            "Fin_Bone_Thigh_L": [(X, FWD * sL * stride)],
            "Fin_Bone_Thigh_R": [(X, FWD * sR * stride)],
            "Fin_Bone_Leg_L": [(X, -FWD * kL)],
            "Fin_Bone_Leg_R": [(X, -FWD * kR)],
            "Fin_Bone_Ankle_L": [(X, FWD * kL * 0.4)],
            "Fin_Bone_Ankle_R": [(X, FWD * kR * 0.4)],
            "Fin_Bone_Pelvis": [(Y, sway), (Z, sin(t) * D(6)), (X, lean * 0.4)],
            "Fin_Bone_Spine001": [(Z, -sin(t) * D(8)), (X, lean * 0.6)],
            "Fin_Bone_Spine002": [(Y, -sway * 0.6)],
            "Fin_Bone_Head": [(X, -lean * 0.4 + sin(t * 2) * D(2)), (Y, -sway * 0.4)],
            # arms swing opposite to legs; a little drag on the forearm
            "Fin_Bone_UpperArm_L": [(X, -FWD * sL * arm_swing)],
            "Fin_Bone_UpperArm_R": [(X, -FWD * sR * arm_swing)],
            "Fin_Bone_ForeArm_L": [(X, FWD * (elbow + sin(t - 0.08) * elbow * 0.3))],
            "Fin_Bone_ForeArm_R": [(X, FWD * (elbow + sin(t + 0.42) * elbow * 0.3))],
            # belly jiggle trails the bob
            "Fin_Bone_Belly_001": [(X, sin(t * 2 - 0.15) * D(3) * (1 + bounce))],
        }
        z = up + hop
        sq = 1 - bounce * max(0.0, -sin(t * 2 + 0.25)) * 0.06
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((0, 0, z))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.5, 1, sq)})
    return P.act

def jump(arm):
    n = 44
    P = Pose(arm, "fin_custom_jump", n)
    for f in range(n + 1):
        # beats: 0-12 crouch (anticipation), 12-15 launch, 15-30 air, 30-34 land squash, 34-44 settle
        c = ease(f / 12) if f < 12 else (1 - ease((f - 12) / 3) if f < 15 else 0)
        air = 0.0
        if 14 <= f <= 31:
            u = (f - 14) / 17
            air = 4 * u * (1 - u) * 0.42                 # parabola, peak 0.42m
        land = 0.0
        if 31 <= f <= 40:
            u = (f - 31) / 9
            land = math.sin(u * math.pi) * (1 - u * 0.5)  # squash then spring back
        stretch = 1 if 13 <= f <= 20 else 0
        st = math.sin(min(1, max(0, (f - 13) / 7)) * math.pi) * stretch
        tuck = math.sin(min(1, max(0, (f - 18) / 12)) * math.pi) if 18 <= f <= 30 else 0
        bend = c + land * 0.8
        rots = {
            "Fin_Bone_Thigh_L": [(X, FWD * (bend * D(40) + tuck * D(35)))],
            "Fin_Bone_Thigh_R": [(X, FWD * (bend * D(40) + tuck * D(35)))],
            "Fin_Bone_Leg_L": [(X, -FWD * (bend * D(70) + tuck * D(50)))],
            "Fin_Bone_Leg_R": [(X, -FWD * (bend * D(70) + tuck * D(50)))],
            "Fin_Bone_Ankle_L": [(X, FWD * (bend * D(30) - st * D(25)))],
            "Fin_Bone_Ankle_R": [(X, FWD * (bend * D(30) - st * D(25)))],
            "Fin_Bone_Spine001": [(X, c * D(18) + land * D(12) - st * D(6))],
            "Fin_Bone_Head": [(X, -FWD * (c * D(14) - st * D(10) + land * D(6)))],
            # arms: swing back on the crouch, fling up on launch, float out in the air
            "Fin_Bone_UpperArm_L": [(X, c * D(40) - st * D(150) - tuck * D(40)), (Y, -tuck * D(25))],
            "Fin_Bone_UpperArm_R": [(X, c * D(40) - st * D(150) - tuck * D(40)), (Y, tuck * D(25))],
            "Fin_Bone_ForeArm_L": [(X, FWD * (c * D(20) + land * D(25)))],
            "Fin_Bone_ForeArm_R": [(X, FWD * (c * D(20) + land * D(25)))],
            "Fin_Bone_Belly_001": [(X, (land - st) * D(6))],
        }
        drop = -(c * 0.09 + land * 0.07)
        sq = 1 - c * 0.12 - land * 0.16 + st * 0.12
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((0, 0, drop + air))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.6, 1, sq)})
    return P.act

def catch_throw(arm):
    """Ball comes in -> reach & catch (f22) -> absorb & hug -> wind up overhead
    -> throw (release f54) -> follow-through -> settle. Loops cleanly."""
    n = 78
    K = [  # frame, armX(-=fwd/up), armIn, fore(-=flex), spine(+=fwd), head(+=nod), crouch, stretch
        (0,  -25, 10, -30,   5,  -6, .30, 0),
        (12, -40, 12, -35,   0, -14, .50, 0),
        (22, -100, 20, -8,  -6, -10, .15, 1),
        (27, -55, 30, -60,  14,   6, .75, -1),
        (36, -45, 32, -70,   4,   0, .30, 0),
        (41, -40, 30, -70,   8,   2, .55, -.4),   # quick dip: load the legs
        (49, -160, 12,  15, -14,  -8, -.25, 1),   # rise onto tiptoes, ball overhead (elbows open)
        (54, -95,  6,   5,  20,   6, -.35, 1),    # throw: push up & forward (release)
        (62, -40,  0, -12,  12,   4, .25, 0),     # follow-through, soft landing
        (78, -25, 10, -30,   5,  -6, .30, 0),
    ]
    def at(f):
        for (fa, *a), (fb, *b) in zip(K, K[1:]):
            if fa <= f <= fb:
                u = ease((f - fa) / (fb - fa))
                return [lerp(x, y, u) for x, y in zip(a, b)]
        return K[-1][1:]
    P = Pose(arm, "fin_custom_catch_throw", n)
    for f in range(n + 1):
        ax, ain, fore, sp, hd, cr, stt = at(f)
        # little happy wiggle while hugging the ball
        wig = math.sin((f - 27) / 11 * math.pi * 2) * D(7) if 27 <= f <= 40 else 0
        rots = {
            "Fin_Bone_UpperArm_L": [(X, D(ax)), (Y, D(ain))],
            "Fin_Bone_UpperArm_R": [(X, D(ax)), (Y, -D(ain))],
            "Fin_Bone_ForeArm_L": [(X, D(fore))],
            "Fin_Bone_ForeArm_R": [(X, D(fore))],
            "Fin_Bone_Spine001": [(X, D(sp)), (Z, wig)],
            "Fin_Bone_Head": [(X, D(hd)), (Y, -wig * 0.6)],
            "Fin_Bone_Thigh_L": [(X, -max(cr, 0) * D(35))], "Fin_Bone_Thigh_R": [(X, -max(cr, 0) * D(35))],
            "Fin_Bone_Leg_L": [(X, max(cr, 0) * D(60))], "Fin_Bone_Leg_R": [(X, max(cr, 0) * D(60))],
            "Fin_Bone_Ankle_L": [(X, -cr * D(25))], "Fin_Bone_Ankle_R": [(X, -cr * D(25))],
            "Fin_Bone_Belly_001": [(X, -stt * D(5))],
        }
        sq = 1 + stt * 0.08 - cr * 0.06
        hop = 0.05 * max(0, math.sin((f - 50) / 12 * math.pi)) if 50 <= f <= 62 else 0
        # crouch lowers the body; negative "crouch" (tiptoe) lifts it
        lift = -cr * 0.07 if cr > 0 else -cr * 0.05
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((0, 0, lift + hop))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.6, 1, sq)})
    # Self-check: paw height at the story beats (catch, hug, dip, wind-up, release).
    for f in (0, 22, 36, 41, 49, 54, 62):
        bpy.context.scene.frame_set(f)
        hz = (arm.matrix_world @ arm.pose.bones["Fin_Bone_Hand_L"].head).z
        hy = (arm.matrix_world @ arm.pose.bones["Fin_Bone_Hand_L"].head).y
        print(f"CHECK f{f}: paw height {hz:.2f}  forward {-hy:.2f}")
    return P.act

def eat(arm):
    """Take a treat -> paws to mouth -> three chomps (f22, f34, f46) -> swallow
    -> happy tummy rub. Bites are where the site shrinks the treat."""
    n = 90
    K = [  # frame, armX, armIn, fore, spine, head, crouch, stretch
        (0,  -25, 10, -30,  5,  -6, .30, 0),
        (8,  -80, 14, -20, 10,   4, .35, 0),    # reach for the treat
        (15, -72, -30, -70, 12,   8, .40, 0),    # paws to mouth
        (22, -72, -30, -70, 12,   9, .55, -.6),  # CHOMP 1
        (28, -72, -30, -70, 10,   2, .40, .3),
        (34, -72, -30, -70, 12,   9, .55, -.6),  # CHOMP 2
        (40, -72, -30, -70, 10,   2, .40, .3),
        (46, -72, -30, -70, 13,  10, .55, -.7),  # CHOMP 3 (last bite)
        (56, -40, 25, -50, -6, -16, .10, 1),    # swallow, chin up, stretch
        (64, -30, 40, -75,  4,  -4, .35, 0),    # paws on tummy
        (80, -30, 40, -75,  4,  -4, .35, 0),
        (90, -25, 10, -30,  5,  -6, .30, 0),
    ]
    def at(f):
        for (fa, *a), (fb, *b) in zip(K, K[1:]):
            if fa <= f <= fb:
                u = ease((f - fa) / (fb - fa))
                return [lerp(x, y, u) for x, y in zip(a, b)]
        return K[-1][1:]
    P = Pose(arm, "fin_custom_eat", n)
    for f in range(n + 1):
        ax, ain, fore, sp, hd, cr, stt = at(f)
        # munching jiggle between chomps, then a happy side-to-side tummy rub
        munch = math.sin(f / 3 * math.pi) * D(3) if 15 <= f <= 50 else 0
        wig = math.sin((f - 62) / 9 * math.pi * 2) * D(9) if 62 <= f <= 82 else 0
        rots = {
            "Fin_Bone_UpperArm_L": [(X, D(ax)), (Y, D(ain))],
            "Fin_Bone_UpperArm_R": [(X, D(ax)), (Y, -D(ain))],
            "Fin_Bone_ForeArm_L": [(X, D(fore))],
            "Fin_Bone_ForeArm_R": [(X, D(fore))],
            "Fin_Bone_Spine001": [(X, D(sp)), (Z, wig)],
            "Fin_Bone_Head": [(X, D(hd)), (Y, -wig * 0.6 + munch)],
            "Fin_Bone_Thigh_L": [(X, -max(cr, 0) * D(35))], "Fin_Bone_Thigh_R": [(X, -max(cr, 0) * D(35))],
            "Fin_Bone_Leg_L": [(X, max(cr, 0) * D(60))], "Fin_Bone_Leg_R": [(X, max(cr, 0) * D(60))],
            "Fin_Bone_Ankle_L": [(X, -cr * D(25))], "Fin_Bone_Ankle_R": [(X, -cr * D(25))],
            "Fin_Bone_Belly_001": [(X, -stt * D(5))],
        }
        sq = 1 + stt * 0.08 - cr * 0.06
        hop = 0.03 * max(0, math.sin((f - 66) / 8 * math.pi)) if 66 <= f <= 82 else 0
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((0, 0, -cr * 0.07 + hop))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.6, 1, sq)})
    for f in (0, 15, 22, 28, 46, 64):
        bpy.context.scene.frame_set(f)
        h = arm.matrix_world @ arm.pose.bones["Fin_Bone_Hand_L"].head
        hd = arm.matrix_world @ arm.pose.bones["Fin_Bone_Head"].head
        print(f"CHECK f{f}: paw z {h.z:.2f} fwd {-h.y:.2f} x {h.x:.2f} | head z {hd.z:.2f} fwd {-hd.y:.2f}")
    return P.act

def keyed(K, f):
    """Eased values between hand-set key poses: K is [(frame, value, value, ...), ...]."""
    for (fa, *a), (fb, *b) in zip(K, K[1:]):
        if fa <= f <= fb:
            u = ease((f - fa) / (fb - fa))
            return [lerp(x, y, u) for x, y in zip(a, b)]
    return K[-1][1:]

def bell(f, a, b):
    """0 -> 1 -> 0 across frames a..b."""
    return math.sin((f - a) / (b - a) * math.pi) if a < f < b else 0

def holding_leaf(wave=0.0, lift=0.0):
    """Right paw up beside the head, holding a stem. Shared, so the two rain moves join up."""
    return {
        "Fin_Bone_UpperArm_R": [(Y, D(78 + wave + lift * 26)), (X, D(24 + lift * 6))],
        "Fin_Bone_ForeArm_R": [(Y, D(34 + wave * 0.5 + lift * 10)), (X, D(12))],
    }

def leaf(arm):
    """Cosy under a leaf, in the rain. Sways to the patter, peeks up at the leaf (f62-92), holds out
    a paw for a drip (caught f112), giggles, and settles. Loops."""
    n = 150
    K = [  # frame, armL out, armL fwd, foreL, spine, head nod (-=up), head tilt, crouch, body turn
        (0,    0, -18, -30,  3,  -2,  0, .18,  0),
        (54,   0, -18, -30,  3,  -2,  0, .18,  0),
        (66,  -6, -10, -20, -5, -17,  7, .05, -4),   # looks up at the leaf
        (86,  -6, -10, -20, -5, -17,  9, .05, -4),
        (102, -26, -62, -18, 4,   9, -9, .22,  9),   # paw out for a drip
        (111, -26, -62, -18, 4,   9, -9, .22,  9),
        (114, -24, -54, -30, 6,  12, -9, .38,  9),   # plip!
        (120, -14, -58, -62, 2,  -4,  4, .26,  3),   # paw to its cheek, giggling
        (134, -14, -58, -62, 2,  -4,  4, .26,  3),
        (150,  0, -18, -30,  3,  -2,  0, .18,  0),
    ]
    P = Pose(arm, "fin_custom_leaf", n)
    for f in range(n + 1):
        out, fwd, fore, sp, hd, tilt, cr, turn = keyed(K, f)
        t = f / n
        sway, beat = sin(t * 3), abs(sin(t * 6))          # three slow sways, a soft bounce on each side
        still = 1 - 0.75 * ease((f - 96) / 8) * (1 - ease((f - 116) / 6))
        gig = math.sin((f - 118) / 2.6 * math.pi) * bell(f, 117, 138)
        c = cr + beat * 0.10 * still
        rots = {
            **holding_leaf(sway * 3 * still + gig * 2),
            "Fin_Bone_UpperArm_L": [(Y, D(out) - sway * D(4)), (X, D(fwd))],
            "Fin_Bone_ForeArm_L": [(X, D(fore))],
            "Fin_Bone_Pelvis": [(Y, sway * D(4.5) * still), (Z, D(turn) * 0.4)],
            "Fin_Bone_Spine001": [(X, D(sp)), (Y, -sway * D(2) * still + gig * D(3)), (Z, D(turn) * 0.6)],
            "Fin_Bone_Head": [(X, D(hd) + gig * D(2)), (Y, D(tilt) + sway * D(3.5) * still - gig * D(3)), (Z, D(turn) * 0.5)],
            "Fin_Bone_Thigh_L": [(X, -c * D(32))], "Fin_Bone_Thigh_R": [(X, -c * D(32))],
            "Fin_Bone_Leg_L": [(X, c * D(58))], "Fin_Bone_Leg_R": [(X, c * D(58))],
            "Fin_Bone_Ankle_L": [(X, -c * D(26))], "Fin_Bone_Ankle_R": [(X, -c * D(26))],
            "Fin_Bone_Belly_001": [(X, sin(t * 6 - 0.12) * D(2.5) * still)],
        }
        sq = 1 - c * 0.07 + (0.03 if 66 <= f <= 86 else 0) * bell(f, 60, 94)
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((sway * 0.022 * still, 0, -c * 0.05))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_R", (0, 25, 66, 111, 126))
    checks(arm, "Fin_Bone_Hand_L", (0, 111, 126))
    return P.act

PUDDLE = dict(leave=36, land=51, stomps=(70, 80, 90), back=112, home=121, end=132)
def puddle(arm):
    """Spots a puddle, wiggles, jumps in with both feet (lands f51), stomps three times (f70, 80, 90),
    is very pleased with itself, and hops home (lands f121). The leaf stays up throughout."""
    B, n = PUDDLE, PUDDLE["end"]
    REACH, HOME = 0.60, 0.0
    K = [  # frame, armL out, armL fwd, foreL, spine, head nod, crouch, lift of the leaf
        (0,     0, -18, -30,   3,  -2, .18, 0),
        (10,   -8, -30, -20,  11,   9, .20, 0),    # is that a puddle?
        (17,   -8, -30, -20,  11,   9, .20, 0),
        (23,  -14,  24, -12,  18,  -7, .85, -.3),  # winds up
        (33,  -16,  34,  -8,  21, -10, 1.0, -.5),
        (37,  -70, -60,  10,  -8, -12, -.3, .8),   # GO
        (44, -100, -30,  -6,   2,   4, .30, 1),
        (50,  -84, -30,  -6,   4,   8, .05, 1),
        (54,  -48, -20, -20,  14,  -5, 1.1, .1),   # SPLASH
        (62,  -40, -26, -20,   6,   4, .20, .2),
        (92,  -46, -26, -20,   6,   4, .20, .2),
        (98, -104, -20,  -8,  -8, -14, -.2, .6),   # ta-da
        (105, -100, -20, -8,  -6, -12, .05, .6),
        (111, -20,  20, -14,  14,   4, .70, 0),
        (115, -46, -10, -10,   0,   0, .10, .5),
        (121, -30, -20, -20,   4,   2, .10, .4),
        (125, -10, -20, -30,  10,   5, .70, 0),
        (132,   0, -18, -30,   3,  -2, .18, 0),
    ]
    P = Pose(arm, "fin_custom_puddle", n)
    for f in range(n + 1):
        out, fwd, fore, sp, hd, cr, lf = keyed(K, f)
        air = fwd_y = 0.0
        if B["leave"] <= f <= B["land"]:
            u = (f - B["leave"]) / (B["land"] - B["leave"])
            air, fwd_y = 4 * u * (1 - u) * 0.46, REACH * u
        elif f < B["leave"]: fwd_y = HOME
        elif f <= B["back"]: fwd_y = REACH
        elif f <= B["home"]:
            u = (f - B["back"]) / (B["home"] - B["back"])
            air, fwd_y = 4 * u * (1 - u) * 0.2, REACH * (1 - u)
        tuck = bell(f, B["leave"] + 1, B["land"] - 1)
        hop2 = bell(f, B["back"], B["home"])
        wig = math.sin((f - 22) / 3.4 * math.pi) * bell(f, 21, 36)                   # bottom wiggle
        glee = math.sin((f - 96) / 3 * math.pi) * bell(f, 95, 108)
        knee = {"L": 0.0, "R": 0.0}                                                   # high knees, then STOMP
        dip = 0.0
        for i, s in enumerate(B["stomps"]):
            knee["LR"[i % 2]] = max(knee["LR"[i % 2]], math.sin(ease((f - s + 9) / 9) * math.pi) if s - 9 < f < s else 0)
            dip = max(dip, bell(f, s - 1, s + 6))
        c = cr + dip * 0.35
        lean = (knee["L"] - knee["R"])
        cp = max(c, 0)
        rots = {
            **holding_leaf(glee * 5 + lean * 4 + wig * 2, lf),
            "Fin_Bone_UpperArm_L": [(Y, D(out) - glee * D(14) - lean * D(10)), (X, D(fwd))],
            "Fin_Bone_ForeArm_L": [(X, D(fore))],
            "Fin_Bone_Pelvis": [(Y, wig * D(9) + lean * D(6)), (Z, wig * D(7))],
            "Fin_Bone_Spine001": [(X, D(sp)), (Y, -wig * D(6) - lean * D(4) + glee * D(6)), (Z, -wig * D(4))],
            "Fin_Bone_Head": [(X, D(hd) - dip * D(5)), (Y, -wig * D(3) + lean * D(7) - glee * D(6))],
            "Fin_Bone_Belly_001": [(X, (dip + bell(f, 51, 60)) * D(7))],
        }
        for s in "LR":
            k = knee[s]
            rots[f"Fin_Bone_Thigh_{s}"] = [(X, -(cp * D(34) + tuck * D(48) + hop2 * D(20) + k * D(74)))]
            rots[f"Fin_Bone_Leg_{s}"] = [(X, cp * D(62) + tuck * D(38) + hop2 * D(30) + k * D(64))]
            rots[f"Fin_Bone_Ankle_{s}"] = [(X, -cp * D(28) - tuck * D(10) + (D(26) if c < 0 else 0) * -c)]
        sq = 1 - cp * 0.15 - min(c, 0) * 0.35 + (tuck * 0.05) + max(lf - .5, 0) * 0.05
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((lean * 0.02, -fwd_y, air - cp * 0.075 - min(c, 0) * 0.05))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_R", (0, 33, 44, 51, 54, 98, 121))
    checks(arm, "Fin_Bone_Foot_L", (0, 33, 44, 51, 54, 61, 65, 70, 98))
    return P.act

def legs(c, extra=None):
    """Both knees bent by c (0 to 1), feet staying flat."""
    r = {}
    for s in "LR":
        e = (extra or {}).get(s, 0)
        r[f"Fin_Bone_Thigh_{s}"] = [(X, -(c * D(34) + e * D(60)))]
        r[f"Fin_Bone_Leg_{s}"] = [(X, c * D(62) + e * D(60))]
        r[f"Fin_Bone_Ankle_{s}"] = [(X, -c * D(28))]
    return r

def bask(arm):
    """Face to the sun: sways, takes one long breath in (full at f70), sighs it out (f84), and settles. Loops."""
    n = 150
    K = [  # frame, arms out, arms fwd, fore, spine, head nod (-=up), tilt, crouch, tall
        (0,   14,  8, -10, -4, -13, -4, .12, 0),
        (40,  14,  8, -10, -4, -13,  5, .12, 0),
        (70,  52, 20,  -4, -9, -20,  0, -.25, 1),   # breathes it all in
        (76,  54, 20,  -4, -9, -20,  0, -.25, 1),
        (92,  10,  2, -16,  3,  -4,  4, .42, -.5),  # and out
        (112, 12,  6, -12, -2, -11, -3, .16, 0),
        (150, 14,  8, -10, -4, -13, -4, .12, 0),
    ]
    P = Pose(arm, "fin_custom_bask", n)
    for f in range(n + 1):
        out, fwd, fore, sp, hd, tilt, cr, tall = keyed(K, f)
        sway = sin(f / n * 2) * (1 - bell(f, 52, 100) * 0.8)
        cp = max(cr, 0)
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(out) - sway * D(4)), (X, D(fwd))],
            "Fin_Bone_UpperArm_R": [(Y, D(out) - sway * D(4)), (X, D(fwd))],
            "Fin_Bone_ForeArm_L": [(X, D(fore))], "Fin_Bone_ForeArm_R": [(X, D(fore))],
            "Fin_Bone_Pelvis": [(Y, sway * D(4))],
            "Fin_Bone_Spine001": [(X, D(sp)), (Y, -sway * D(2))],
            "Fin_Bone_Head": [(X, D(hd)), (Y, D(tilt) + sway * D(4)), (Z, D(-7))],
            "Fin_Bone_Belly_001": [(X, -tall * D(6))],
            **legs(cp),
        }
        if cr < 0:
            for s in "LR": rots[f"Fin_Bone_Ankle_{s}"] = [(X, -cr * D(60))]
        sq = 1 + tall * 0.085 - cp * 0.05
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((sway * 0.02, 0, -cp * 0.06 - min(cr, 0) * 0.09))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.4 + max(tall, 0) * 0.05, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (0, 72, 92))
    return P.act

def butterfly(arm):
    """A butterfly comes to its raised left paw (lands f48), makes it giggle, and leaves (f98).
    The Fini hops after it twice (off the ground f104-116 and f120-134) and waves goodbye."""
    n = 176
    HOPS = ((104, 116, .20), (120, 134, .32))
    K = [  # frame, armL out, armL fwd, foreL, armR out, armR fwd, spine, head nod, tilt, crouch, body turn
        (0,    14,   8, -10,  14,   8, -4, -13,  0, .12,  0),
        (14,   10, -20, -24,  14,   0,  2,  -8, -8, .20,  8),   # what's that?
        (34,    6, -108, -8,   8,  -8, -2, -10, -8, .10, 10),   # holds up a paw, very still
        (47,    6, -110, -8,   6, -12, -2, -10, -8, .10, 10),
        (51,    5, -102, -12,   6, -30,  2,  -4, -9, .30, 10),   # it's on me
        (62,    6, -108, -10,  10, -76,  0,  -8, -10, .14, 10),  # other paw to its mouth
        (92,    6, -108, -10,  10, -76,  0,  -8, -10, .14, 10),
        (98,   26, -128, -2,  20, -40, -7, -20, -4, -.1,  6),   # off it goes
        (102,  20,  30, -14,  20,  30, 14, -16,  0, .85,  0),
        (108, 104, -50,   0, 104, -50, -8, -18,  0, .0,   0),
        (118,  40,  26, -14,  40,  26, 13, -16,  0, .80,  0),
        (126, 116, -56,   0, 116, -56, -9, -20,  0, .0,   0),
        (137,  50, -10, -16,  50, -10, 12,   2,  0, .85,  0),
        (146, 112, -20,   0,  14,   4, -3, -14,  6, .10,  0),   # bye
        (164, 112, -20,   0,  14,   4, -3, -14,  6, .10,  0),
        (176,  14,   8, -10,  14,   8, -4, -13,  0, .12,  0),
    ]
    P = Pose(arm, "fin_custom_butterfly", n)
    for f in range(n + 1):
        lo, lf, lfo, ro, rf, sp, hd, tilt, cr, turn = keyed(K, f)
        gig = math.sin((f - 60) / 2.7 * math.pi) * bell(f, 56, 96)
        wave = math.sin((f - 143) / 3.6 * math.pi) * bell(f, 142, 168)
        air = tuck = 0
        for a, b, h in HOPS:
            if a < f < b: u = (f - a) / (b - a); air = 4 * u * (1 - u) * h; tuck = bell(f, a, b)
        cp = max(cr, 0)
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(lo) - wave * D(15)), (X, D(lf))],
            "Fin_Bone_ForeArm_L": [(X, D(lfo)), (Y, -wave * D(20))],
            "Fin_Bone_UpperArm_R": [(Y, D(ro)), (X, D(rf))],
            "Fin_Bone_ForeArm_R": [(X, D(-14 - bell(f, 52, 98) * 56)), (Y, -bell(f, 52, 98) * D(30))],
            "Fin_Bone_Pelvis": [(Z, D(turn) * 0.4), (Y, wave * D(3))],
            "Fin_Bone_Spine001": [(X, D(sp)), (Z, D(turn) * 0.6), (Y, gig * D(2.2) - wave * D(3))],
            "Fin_Bone_Head": [(X, D(hd) + gig * D(2)), (Y, D(tilt) - gig * D(2.5)), (Z, D(turn) * 0.6)],
            "Fin_Bone_Belly_001": [(X, gig * D(3))],
            **legs(cp + tuck * .25),
        }
        sq = 1 - cp * 0.13 + tuck * 0.07 + abs(gig) * 0.012
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((0, 0, air - cp * 0.075 - min(cr, 0) * 0.05))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (0, 47, 62, 92, 108, 126, 150))
    checks(arm, "Fin_Bone_Hand_R", (62, 80))
    return P.act

SEAT = 0.115    # how far the hips come down to sit on the grass
def sitting(kick=0.0, swing=0.0):
    r = {}
    for s, k in (("L", 1), ("R", -1)):
        r[f"Fin_Bone_Thigh_{s}"] = [(X, -D(80)), (Z, D(k * (13 + swing * k * 3)))]
        r[f"Fin_Bone_Leg_{s}"] = [(X, D(8) + kick * k * D(5))]
        r[f"Fin_Bone_Ankle_{s}"] = [(X, -kick * k * D(16)), (Y, D(k * swing * 6))]
    return r

def stargaze(arm):
    """Sat back on its paws, looking up. The eyes travel from one side of the sky to the other, feet tapping. Loops."""
    n = 210
    K = [  # frame, head nod, head turn, tilt, lean
        (0,   -21, -14, -5, -11),
        (50,  -21, -14, -5, -11),
        (90,  -27,   0,  0, -13),
        (125, -22,  15,  6, -11),
        (165, -22,  15,  6, -11),
        (210, -21, -14, -5, -11),
    ]
    P = Pose(arm, "fin_custom_stargaze", n)
    for f in range(n + 1):
        nod, turn, tilt, lean = keyed(K, f)
        br, tap = sin(f / n * 3), sin(f / n * 7)
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(22)), (X, D(42))], "Fin_Bone_UpperArm_R": [(Y, D(22)), (X, D(42))],
            "Fin_Bone_ForeArm_L": [(X, D(8))], "Fin_Bone_ForeArm_R": [(X, D(8))],
            "Fin_Bone_Spine001": [(X, D(lean) - br * D(1.2)), (Z, D(turn) * 0.25)],
            "Fin_Bone_Head": [(X, D(nod)), (Z, D(turn)), (Y, D(tilt))],
            "Fin_Bone_Belly_001": [(X, br * D(2.5))],
            **sitting(tap, br),
        }
        sq = 1 + br * 0.012
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((0, 0, -SEAT))}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (0, 90)); checks(arm, "Fin_Bone_Foot_L", (0,)); checks(arm, "Fin_Bone_Pelvis", (0,))
    return P.act

def wish(arm):
    """Still sat: sees a shooting star (f10), points along its path from its right to its left (f16-46),
    folds its paws and wishes (f64-112), then can hardly keep it in (f118-140)."""
    n = 164
    K = [  # frame, armR out, armR fwd, foreR, armL out, armL fwd, foreL, spine, nod, turn, tilt
        (0,    22,   42,   8,  22,  42,   8, -11, -21, -14, -5),
        (10,   22,   36,   6,  22,  36,   6, -13, -26, -20, -4),   # !
        (18,  112,  -24,   0,  24,  34,   6,  -5, -24, -24, -4),   # there!
        (46,  -26, -146,   0,  24,  34,   6,  -5, -25,  22,  6),   # all the way across
        (54,  -20, -124,  -6,  24,  20,   0,  -3, -18,  16,  4),
        (64,  -30,  -66, -62, -30, -66, -62,   6,   9,   0,  0),   # paws together
        (110, -30,  -66, -62, -30, -66, -62,   6,   9,   0,  0),
        (118,  60,  -70, -30,  60, -70, -30,  -4, -12,   0,  0),   # eee!
        (140,  60,  -70, -40,  60, -70, -40,  -4, -12,   0,  0),
        (164,  22,   42,   8,  22,  42,   8, -11, -21, -14, -5),
    ]
    P = Pose(arm, "fin_custom_wish", n)
    for f in range(n + 1):
        ro, rf, rfo, lo, lf, lfo, sp, nod, turn, tilt = keyed(K, f)
        br = math.sin((f - 64) / 23 * math.pi) * bell(f, 60, 114)
        eee = math.sin((f - 117) / 2.3 * math.pi) * bell(f, 115, 144)
        up = bell(f, 8, 15) * 0.03 + abs(eee) * 0.035
        rots = {
            "Fin_Bone_UpperArm_R": [(Y, D(ro) + eee * D(8)), (X, D(rf))], "Fin_Bone_ForeArm_R": [(X, D(rfo))],
            "Fin_Bone_UpperArm_L": [(Y, -D(lo) + eee * D(8)), (X, D(lf))], "Fin_Bone_ForeArm_L": [(X, D(lfo))],
            "Fin_Bone_Spine001": [(X, D(sp) + br * D(1.5)), (Z, D(turn) * 0.35), (Y, eee * D(4))],
            "Fin_Bone_Head": [(X, D(nod)), (Z, D(turn)), (Y, D(tilt) - eee * D(4))],
            "Fin_Bone_Belly_001": [(X, eee * D(4))],
            **sitting(eee * 2.4, 0),
        }
        sq = 1 + bell(f, 8, 20) * 0.05 + br * 0.015
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((0, 0, -SEAT + up))}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_R", (18, 32, 46, 64)); checks(arm, "Fin_Bone_Hand_L", (64, 130))
    return P.act

def snowflake(arm):
    """Snow is falling: looks up at it, holds out a paw (from f50), a flake lands (f84), it bends close
    to look (f96), it melts (f118), and it looks up again. Loops."""
    n = 168
    K = [  # frame, armL out, armL fwd, foreL, armR fwd, foreR, spine, nod, tilt, turn, crouch
        (0,   12,   0, -16,   0, -16, -4, -18, -5,  0, .10),
        (40,  12,   0, -16,   0, -16, -4, -18,  5,  0, .10),
        (58,   2, -88, -10, -10, -24, -2, -16, -6,  9, .12),
        (82,   2, -88, -10, -10, -24, -2, -16, -6,  9, .12),
        (86,   2, -80, -16, -14, -30,  3,   2, -8,  9, .24),   # one on my paw!
        (97,  -8, -84, -34, -20, -40,  9,  10, -8,  7, .30),   # look at it
        (116, -8, -84, -34, -20, -40,  9,  10, -8,  7, .30),
        (124, 10, -70, -40, -40, -50, -3,  -6,  6,  3, .10),   # gone! and laughing
        (142, 10, -50, -36, -34, -44, -3,  -8,  4,  2, .10),
        (168, 12,   0, -16,   0, -16, -4, -18, -5,  0, .10),
    ]
    P = Pose(arm, "fin_custom_snowflake", n)
    for f in range(n + 1):
        lo, lf, lfo, rf, rfo, sp, nod, tilt, turn, cr = keyed(K, f)
        still = 1 - bell(f, 60, 118) ** 0.5
        sway, beat = sin(f / n * 3) * still, abs(sin(f / n * 6)) * still
        gig = math.sin((f - 122) / 2.6 * math.pi) * bell(f, 121, 143)
        c = cr + beat * 0.12
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(lo) - sway * D(5)), (X, D(lf))], "Fin_Bone_ForeArm_L": [(X, D(lfo))],
            "Fin_Bone_UpperArm_R": [(Y, D(12) - sway * D(5)), (X, D(rf))], "Fin_Bone_ForeArm_R": [(X, D(rfo))],
            "Fin_Bone_Pelvis": [(Y, sway * D(5)), (Z, D(turn) * 0.4)],
            "Fin_Bone_Spine001": [(X, D(sp)), (Y, -sway * D(2) + gig * D(3)), (Z, D(turn) * 0.6)],
            "Fin_Bone_Head": [(X, D(nod) + gig * D(2)), (Y, D(tilt) + sway * D(3) - gig * D(3)), (Z, D(turn) * 0.6)],
            "Fin_Bone_Belly_001": [(X, sin(f / n * 6 - .1) * D(2.5) * still)],
            **legs(c),
        }
        sq = 1 - c * 0.07
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((sway * 0.022, 0, -c * 0.055))}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (0, 82, 97, 116))
    return P.act

def snowplay(arm):
    """Pats a snow Fini together at its left side (pats land f22, f34, f46), admires it, scoops up what is
    left (f82), throws it as high as it can (leaves the paws f92), stands under it, and shakes it off (f138-154)."""
    n = 172
    PATS = (22, 34, 46)
    K = [  # frame, arms out, arms fwd, fore, spine, nod, tilt, turn, crouch
        (0,    12,    0, -16,  -4, -18,  0,  0, .10),
        (12,  -12,  -96,  -6,   2,   4,  0, 32, .10),
        (52,  -12,  -84,  -6,   8,   8,  0, 32, .35),
        (60,   60,  -30, -20,  -6, -10,  8, 26, -.1),   # look at that
        (68,   60,  -30, -20,  -6, -10,  8, 26, -.1),
        (80,   -4,  -34, -12,  30,  12,  0,  0, 1.1),   # scoop
        (84,   -4,  -34, -12,  30,  12,  0,  0, 1.1),
        (92,   24, -168,   4, -12, -20,  0,  0, -.4),   # THROW
        (100,  64, -120,   0,  -8, -22,  0,  0, .10),
        (134,  64, -112,   0,  -6, -20,  0,  0, .14),
        (139,  20,  -20, -20,  14,  14,  0,  0, .55),   # brrr, shake
        (153,  20,  -20, -20,  12,  10,  0,  0, .45),
        (159,  30,  -10, -12,  -5, -12,  5,  0, -.05),
        (172,  12,    0, -16,  -4, -18,  0,  0, .10),
    ]
    P = Pose(arm, "fin_custom_snowplay", n)
    for f in range(n + 1):
        out, fwd, fore, sp, nod, tilt, turn, cr = keyed(K, f)
        pat = max(bell(f, p - 7, p + 3) for p in PATS)            # paws lift, then come down on it
        dip = max(bell(f, p - 1, p + 6) for p in PATS)
        dance = math.sin((f - 98) / 9 * math.pi) * bell(f, 97, 136)
        shake = math.sin((f - 138) / 1.9 * math.pi) * bell(f, 137, 156)
        air = bell(f, 90, 100) * 0.11
        c = max(cr, 0) + dip * 0.25 + abs(dance) * 0.14
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(out) - dance * D(12) + shake * D(16)), (X, D(fwd - pat * 38))],
            "Fin_Bone_UpperArm_R": [(Y, D(out) - dance * D(12) + shake * D(16)), (X, D(fwd - pat * 38))],
            "Fin_Bone_ForeArm_L": [(X, D(fore))], "Fin_Bone_ForeArm_R": [(X, D(fore))],
            "Fin_Bone_Pelvis": [(Z, D(turn) * 0.55 - shake * D(9)), (Y, dance * D(6))],
            "Fin_Bone_Spine001": [(X, D(sp) + dip * D(8)), (Z, D(turn) * 0.45 + shake * D(12)), (Y, -dance * D(3))],
            "Fin_Bone_Head": [(X, D(nod) + dip * D(5)), (Z, D(turn) * 0.1 + shake * D(20)), (Y, D(tilt) + dance * D(6))],
            "Fin_Bone_Belly_001": [(X, dip * D(5)), (Z, shake * D(8))],
            **legs(c),
        }
        sq = 1 - c * 0.12 - min(cr, 0) * 0.28
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((dance * 0.03, 0, air - c * 0.075 - min(cr, 0) * 0.05))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.6, 1, sq)})
    for b in "LR": checks(arm, f"Fin_Bone_Hand_{b}", (15, 22, 46, 82, 92, 110))
    return P.act

def fedup(arm):
    """Too many wet days. The leaf droops, so does the Fini: it looks up at the rain sideways, heaves a sigh (f78),
    taps a foot (f112, 122, 132) and gives up again. Loops."""
    n = 180
    K = [  # frame, armL out, armL fwd, foreL, spine, head nod (-=up), tilt, crouch, leaf lift
        (0,    0,   2,  -6, 12,  15,  6, .34, -.55),
        (30,   0,   2,  -6, 12,  15,  6, .34, -.55),
        (44,  -4,   0,  -8,  2, -12, 15, .14, -.25),   # is it still raining?
        (62,  -4,   0,  -8,  2, -13, 16, .14, -.25),
        (74, -12,  10,  -4, -7, -10,  8, -.1, -.1),    # breathes in
        (90,   2,   4,  -4, 18,  22, -4, .55, -.8),    # haaah
        (102,  2,   4,  -4, 17,  21, -5, .50, -.75),
        (110, -34, 26, -92,  1,   3, -9, .06, -.4),    # paw on hip, foot tapping
        (142, -34, 26, -92,  1,   3, -9, .06, -.4),
        (160,  0,   2,  -6, 13,  16,  4, .36, -.6),
        (180,  0,   2,  -6, 12,  15,  6, .34, -.55),
    ]
    P = Pose(arm, "fin_custom_fedup", n)
    for f in range(n + 1):
        out, fwd, fore, sp, hd, tilt, cr, lf = keyed(K, f)
        sway = sin(f / n * 2) * (1 - bell(f, 40, 150) * 0.9)
        tap = sum(bell(f, s - 6, s + 1) for s in (112, 122, 132))
        cp = max(cr, 0)
        rots = {
            **holding_leaf(sway * 2, lf),
            "Fin_Bone_UpperArm_L": [(Y, D(out) - sway * D(3)), (X, D(fwd))],
            "Fin_Bone_ForeArm_L": [(X, D(fore))],
            "Fin_Bone_Pelvis": [(Y, sway * D(3) + D(3) * bell(f, 104, 148))],
            "Fin_Bone_Spine001": [(X, D(sp)), (Y, -sway * D(2))],
            "Fin_Bone_Head": [(X, D(hd)), (Y, D(tilt) + sway * D(3) + tap * D(2))],
            "Fin_Bone_Belly_001": [(X, bell(f, 78, 100) * D(6))],
            **legs(cp),
        }
        rots["Fin_Bone_Ankle_L"] = [(X, -cp * D(28) - tap * D(30))]
        if cr < 0:
            for s in "LR": rots[f"Fin_Bone_Ankle_{s}"] = [(X, -cr * D(60))]
        sq = 1 - cp * 0.12 - min(cr, 0) * 0.5
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((sway * 0.015, 0, -cp * 0.07 - min(cr, 0) * 0.09))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_R", (0, 50, 74, 90, 126))
    checks(arm, "Fin_Bone_Hand_L", (0, 126))
    return P.act

def wilt(arm):
    """Too much sun. Sags in the heat, wipes its brow (f52-74), fans itself with a paw (f96-140), sags again. Loops."""
    n = 180
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, head nod, tilt, crouch
        (0,    4,  -6,  -6,   4,  -6,  -6, 13,  16,  7, .40),
        (34,   4,  -6,  -6,   4,  -6,  -6, 15,  18,  8, .46),
        (50,  40, -78, -74,   4,  -4,  -6,  4,   0, -8, .22),   # paw to its brow
        (56,  40, -78, -74,   4,  -4,  -6,  4,   0, -8, .22),
        (72,  84, -58, -30,   4,  -2,  -6,  2,  -4,  8, .16),   # wiped off to the side
        (80,  60,  10, -10,   4,  -2,  -6,  3,   0,  8, .20),
        (94,   6,   0,  -8,  30, -66, -84, -2, -12, -6, .16),   # fans itself
        (140,  6,   0,  -8,  30, -66, -84, -2, -12, -6, .16),
        (158,  4,  -4,  -6,   6,  -8,  -8, 15,  19,  2, .50),
        (180,  4,  -6,  -6,   4,  -6,  -6, 13,  16,  7, .40),
    ]
    P = Pose(arm, "fin_custom_wilt", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, hd, tilt, cr = keyed(K, f)
        sway = sin(f / n * 2) * (1 - bell(f, 40, 150) * 0.7)
        fan = math.sin((f - 96) / 5 * math.pi) * bell(f, 92, 146) ** 0.5 if 92 < f < 146 else 0
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(lo) - sway * D(3)), (X, D(lf))],
            "Fin_Bone_ForeArm_L": [(X, D(le))],
            "Fin_Bone_UpperArm_R": [(Y, D(ro) - sway * D(3)), (X, D(rf) + fan * D(9))],
            "Fin_Bone_ForeArm_R": [(X, D(re) + fan * D(20))],
            "Fin_Bone_Pelvis": [(Y, sway * D(5))],
            "Fin_Bone_Spine001": [(X, D(sp)), (Y, -sway * D(2))],
            "Fin_Bone_Head": [(X, D(hd)), (Y, D(tilt) + sway * D(4)), (Z, fan * D(1.5))],
            "Fin_Bone_Belly_001": [(X, sin(f / n * 4) * D(3))],
            **legs(cr),
        }
        sq = 1 - cr * 0.13
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((sway * 0.03, 0, -cr * 0.07))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (0, 53, 72))
    checks(arm, "Fin_Bone_Hand_R", (0, 100, 120))
    return P.act

ATLAST = dict(up=54, down=70, spin=(78, 112), up2=124, down2=142, end=184)
def atlast(arm):
    """The weather has finally changed! Can't believe it (f10), shakes itself like a wet dog (f22-42), leaps (f54-70),
    spins right round with its arms out (f78-112), leaps again (f124-142) and holds its arms up to the sky."""
    B, n = ATLAST, ATLAST["end"]
    K = [  # frame, arms out, arms fwd, fore, spine, head nod, crouch
        (0,    10,   0, -10,   2,  -4, .12),
        (12,   24, -34, -60,  -6, -20, -.15),   # is that...?
        (18,   24, -34, -60,  -6, -20, -.15),
        (24,   20,   6, -14,  16,  12, .55),
        (40,   26,   6, -14,  14,  10, .55),
        (49,   16,  40,  -8,  22,  -6, 1.05),   # winds up
        (55,   80, -20,  -6, -10, -16, -.35),   # YES
        (64,   92, -12,  -4,  -4, -12, .10),
        (73,   60,  -6, -14,  14,   2, .95),
        (82,   88,   0,  -4,  -5, -14, .02),
        (108,  92,   0,  -4,  -5, -14, .02),
        (118,  18,  40,  -8,  20,  -4, 1.05),
        (125,  80, -20,  -6, -12, -18, -.35),
        (134,  94, -12,  -4,  -4, -12, .10),
        (145,  80,  -6, -10,  12,   0, .95),
        (153,  90, -14,  -4, -11, -22, -.12),   # arms to the sky
        (168,  86, -14,  -4, -10, -20, .02),
        (184,  10,   0, -10,   2,  -4, .12),
    ]
    P = Pose(arm, "fin_custom_atlast", n)
    for f in range(n + 1):
        out, fwd, fore, sp, hd, cr = keyed(K, f)
        air = tuck = 0.0
        for a, b, high in ((B["up"], B["down"], .40), (B["up2"], B["down2"], .52)):
            if a <= f <= b:
                u = (f - a) / (b - a)
                air, tuck = 4 * u * (1 - u) * high, math.sin(u * math.pi)
        s0, s1 = B["spin"]
        turn = 2 * math.pi * ease((f - s0) / (s1 - s0)) if f < s1 else 0
        step = math.sin((f - s0) / 4.25 * math.pi) * bell(f, s0, s1)                # little steps, to get round
        shake = math.sin((f - 21) / 2.1 * math.pi) * bell(f, 21, 43) ** 0.6 if 21 < f < 43 else 0
        glee = math.sin((f - 150) / 3 * math.pi) * bell(f, 149, 172)
        cp = max(cr, 0)
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(out) - shake * D(16) - glee * D(9)), (X, D(fwd))],
            "Fin_Bone_UpperArm_R": [(Y, D(out) - shake * D(16) - glee * D(9)), (X, D(fwd))],
            "Fin_Bone_ForeArm_L": [(X, D(fore))], "Fin_Bone_ForeArm_R": [(X, D(fore))],
            "Fin_Bone_Pelvis": [(Y, shake * D(6) + step * D(6)), (Z, turn - shake * D(12))],
            "Fin_Bone_Spine001": [(X, D(sp)), (Z, shake * D(20)), (Y, glee * D(4))],
            "Fin_Bone_Head": [(X, D(hd)), (Z, shake * D(24)), (Y, -glee * D(5) - shake * D(5))],
            "Fin_Bone_Belly_001": [(X, (bell(f, 70, 80) + bell(f, 142, 152)) * D(7)), (Z, -shake * D(8))],
        }
        for s in "LR":
            k = max(0, step if s == "L" else -step) * .55
            split = tuck * D(22) * (1 if s == "L" else -1)
            rots[f"Fin_Bone_Thigh_{s}"] = [(X, -(cp * D(34) + tuck * D(30) + k * D(50))), (Y, -split)]
            rots[f"Fin_Bone_Leg_{s}"] = [(X, cp * D(62) + tuck * D(44) + k * D(56))]
            rots[f"Fin_Bone_Ankle_{s}"] = [(X, -cp * D(28) - min(cr, 0) * D(50))]
        sq = 1 - cp * 0.15 - min(cr, 0) * 0.3 + tuck * 0.05
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((step * 0.02, 0, air - cp * 0.08 - min(cr, 0) * 0.06))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.6, 1, sq)})
    for b in "LR": checks(arm, f"Fin_Bone_Hand_{b}", (15, 32, 60, 95, 134, 160))
    return P.act

def rouse(arm):
    """Woken up, still in bed. One eye (f8), head up, rubs its eyes with both paws (f34-66), the biggest yawn
    (f78-106), blinks, sees it's you (f122) and waves a sleepy paw (f126-150)."""
    n = 164
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, head nod, turn, tilt, crouch
        (0,     4,   0, -10,   4,   0, -10,  5,  12,   0, 10, .15),
        (10,    4,   0, -10,   4,   0, -10,  4,   8,   8, 12, .12),   # one eye
        (20,    4,   0, -10,   4,   0, -10,  5,  12,   2, 11, .15),   # no
        (34,    -34, -98, -46, -34, -98, -46,  8,  13,   0,  0, .15),   # rubs its eyes
        (66,    -34, -98, -46, -34, -98, -46,  8,  13,   0,  0, .15),
        (78,   40, -40, -70,  30, -86, -80, -4, -10,   0, -4, .02),   # ha...
        (92,   92,  10, -40,  30, -92, -88,-13, -25,   0, -6, -.2),   # ...aaaah
        (102,  88,  10, -40,  30, -92, -88,-13, -24,   0, -5, -.2),
        (113,   6,   0, -10,   6,   0, -10,  6,   8,   0,  3, .25),
        (122,   6,   0, -10,   6,   0, -10, -2,  -6,   0,  9, .02),   # it's you
        (130,  84, -20, -58,   6,   0, -10, -2,  -5,   0, 11, .04),
        (148,  84, -20, -58,   6,   0, -10, -2,  -5,   0, 11, .04),
        (164,  10,   0, -10,  10,   0, -10,  2,  -4,   0,  0, .10),
    ]
    P = Pose(arm, "fin_custom_rouse", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, hd, turn, tilt, cr = keyed(K, f)
        rub = math.sin((f - 34) / 4 * math.pi) * bell(f, 32, 69) ** 0.5 if 32 < f < 69 else 0
        hi = math.sin((f - 128) / 4.4 * math.pi) * bell(f, 126, 152) ** 0.5 if 126 < f < 152 else 0
        shiver = math.sin(f / 1.3 * math.pi) * bell(f, 88, 105)
        cp = max(cr, 0)
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(lo) - hi * D(13)), (X, D(lf) + rub * D(7))], "Fin_Bone_ForeArm_L": [(X, D(le)), (Y, -hi * D(18))],
            "Fin_Bone_UpperArm_R": [(Y, D(ro)), (X, D(rf) - rub * D(7))], "Fin_Bone_ForeArm_R": [(X, D(re))],
            "Fin_Bone_Spine001": [(X, D(sp)), (Y, rub * D(1.5))],
            "Fin_Bone_Head": [(X, D(hd) + shiver * D(.8)), (Z, D(turn) + rub * D(4)), (Y, D(tilt) + rub * D(3))],
            **legs(cp),
        }
        sq = 1 - cp * 0.09 - min(cr, 0) * 0.45
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((0, 0, -cp * 0.06 - min(cr, 0) * 0.04))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.6, 1, sq)})
    for b in "LR": checks(arm, f"Fin_Bone_Hand_{b}", (40, 50, 96, 138))
    return P.act

def stretch(arm):
    """Good morning! Toes, then tiptoes: folds right down (f22), reaches up and leans one way and the other (f40-84),
    lets it all go (f94) and shakes the sleep out (f98-112)."""
    n = 126
    K = [  # frame, arms out, arms fwd, fore, spine, head nod, lean, crouch
        (0,    10,   0, -10,   2,  -4,   0, .10),
        (20,    6, -34,  -6,  34,  24,   0, .55),    # down to its toes
        (27,    6, -34,  -6,  34,  24,   0, .55),
        (42,   86, -14,  -6, -10, -18,   0, -.4),    # and all the way up
        (54,   90, -14,  -6,  -8, -14,  15, -.4),
        (60,   90, -14,  -6,  -8, -14,  15, -.4),
        (74,   90, -14,  -6,  -8, -14, -15, -.4),
        (82,   90, -14,  -6,  -8, -14, -15, -.4),
        (94,   10,   8, -14,  12,   8,   0, .60),    # phew
        (112,  14,   4, -14,   6,   2,   0, .28),
        (126,  10,   0, -10,   2,  -4,   0, .10),
    ]
    P = Pose(arm, "fin_custom_stretch", n)
    for f in range(n + 1):
        out, fwd, fore, sp, hd, lean, cr = keyed(K, f)
        cp, shake = max(cr, 0), math.sin((f - 97) / 2.1 * math.pi) * bell(f, 97, 114) ** 0.6 if 97 < f < 114 else 0
        hum = math.sin(f / 1.2 * math.pi) * bell(f, 40, 90) * 0.5
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(out) + D(lean) - shake * D(12)), (X, D(fwd))], "Fin_Bone_UpperArm_R": [(Y, D(out) + D(lean) - shake * D(12)), (X, D(fwd))],
            "Fin_Bone_ForeArm_L": [(X, D(fore))], "Fin_Bone_ForeArm_R": [(X, D(fore))],
            "Fin_Bone_Pelvis": [(Y, D(lean) * 0.35), (Z, -shake * D(9))],
            "Fin_Bone_Spine001": [(X, D(sp)), (Y, D(lean) * 0.75), (Z, shake * D(15))],
            "Fin_Bone_Head": [(X, D(hd) + hum * D(1)), (Y, D(lean) * 0.35 - shake * D(4)), (Z, shake * D(18))],
            "Fin_Bone_Belly_001": [(X, bell(f, 90, 104) * D(7))],
            **legs(cp),
        }
        if cr < 0:
            for s in "LR": rots[f"Fin_Bone_Ankle_{s}"] = [(X, -cr * D(60))]
        sq = 1 - cp * 0.12 - min(cr, 0) * 0.32
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((D(lean) * 0.12, 0, -cp * 0.075 - min(cr, 0) * 0.09))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (24, 44, 58, 78))
    return P.act

def wash(arm):
    """Washes its face: scrubs both cheeks (f12-50), licks a paw and does behind one ear (f60-88), and is spotless (f98)."""
    n = 126
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, head nod, turn, tilt, crouch
        (0,    10,   0, -10,  10,   0, -10,  2,  -4,   0,   0, .10),
        (12,   -34, -96, -44, -34, -96, -44,  9,  12,   0,   0, .22),
        (50,   -34, -96, -44, -34, -96, -44,  9,  12,   0,   0, .22),
        (60,    8, -20, -20,  20, -112, -78,  4,   6,  -8,  15, .16),   # behind one ear
        (88,    8, -20, -20,  20, -112, -78,  4,   6,  -8,  15, .16),
        (98,   62, -20, -30,  62, -20, -30, -6, -12,   0,   0, -.12),  # ta-da
        (112,  58, -20, -30,  58, -20, -30, -6, -11,   0,   0, .02),
        (126,  10,   0, -10,  10,   0, -10,  2,  -4,   0,   0, .10),
    ]
    P = Pose(arm, "fin_custom_wash", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, hd, turn, tilt, cr = keyed(K, f)
        scrub = math.sin((f - 12) / 3.4 * math.pi) * bell(f, 10, 53) ** 0.5 if 10 < f < 53 else 0
        ear = math.sin((f - 60) / 3.6 * math.pi) * bell(f, 58, 90) ** 0.5 if 58 < f < 90 else 0
        cp = max(cr, 0)
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(lo)), (X, D(lf) + scrub * D(12))], "Fin_Bone_ForeArm_L": [(X, D(le) - scrub * D(8))],
            "Fin_Bone_UpperArm_R": [(Y, D(ro) + ear * D(8)), (X, D(rf) - scrub * D(12) + ear * D(10))], "Fin_Bone_ForeArm_R": [(X, D(re) + scrub * D(8) - ear * D(12))],
            "Fin_Bone_Pelvis": [(Y, scrub * D(2))],
            "Fin_Bone_Spine001": [(X, D(sp)), (Y, -scrub * D(3))],
            "Fin_Bone_Head": [(X, D(hd) + ear * D(3)), (Z, D(turn) + scrub * D(6)), (Y, D(tilt) - scrub * D(4))],
            "Fin_Bone_Belly_001": [(X, scrub * D(3))],
            **legs(cp),
        }
        if cr < 0:
            for s in "LR": rots[f"Fin_Bone_Ankle_{s}"] = [(X, -cr * D(60))]
        sq = 1 - cp * 0.1 - min(cr, 0) * 0.4
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((0, 0, -cp * 0.06 - min(cr, 0) * 0.09))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * 0.6, 1, sq)})
    for b in "LR": checks(arm, f"Fin_Bone_Hand_{b}", (20, 30, 74, 104))
    return P.act

def checks(arm, bone, frames):
    for f in frames:
        bpy.context.scene.frame_set(f)
        h = arm.matrix_world @ arm.pose.bones[bone].head
        print(f"CHECK f{f} {bone}: right {-h.x:.2f}  up {h.z:.2f}  forward {-h.y:.2f}")

def export(arm, act, path):
    for o in bpy.data.objects: o.select_set(o == arm)
    bpy.context.view_layer.objects.active = arm
    arm.animation_data.action = act
    s = bpy.context.scene
    s.frame_start, s.frame_end = int(act.frame_range[0]), int(act.frame_range[1])
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True,
                              export_animations=True, export_animation_mode="ACTIVE_ACTIONS",
                              export_force_sampling=True, export_frame_step=1)
    name_glb_animation(path, act.name)
    print("WROTE", path, act.name, act.frame_range[:])

def name_glb_animation(path, name):
    """Blender names the exported clip "Animation"; the site looks clips up by
    name, so rewrite it to the action's name (re-padding the JSON chunk)."""
    import json, struct
    b = open(path, "rb").read()
    jl = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20:20 + jl])
    for a in j.get("animations", []): a["name"] = name
    js = json.dumps(j, separators=(",", ":")).encode()
    js += b" " * ((4 - len(js) % 4) % 4)
    rest = b[20 + jl:]
    out = b[:12] + struct.pack("<I", len(js)) + b"JSON" + js + rest
    out = out[:8] + struct.pack("<I", len(out)) + out[12:]
    open(path, "wb").write(out)

arm = setup()
for a in list(bpy.data.actions):
    if a.users == 0: bpy.data.actions.remove(a)
built = {}
if "walk" in WANT:
    built["walk"] = gait(arm, "fin_custom_walk", 32, stride=D(26), knee=D(38), bob=0.018, lean=D(4), arm_swing=D(22), elbow=D(10))
if "run" in WANT:
    built["run"] = gait(arm, "fin_custom_run", 18, stride=D(48), knee=D(80), bob=0.03, lean=D(14), arm_swing=D(45), elbow=D(55), air=0.05, bounce=1.0)
if "jump" in WANT:
    built["jump"] = jump(arm)
if "catch" in WANT:
    built["catch"] = catch_throw(arm)
if "eat" in WANT:
    built["eat"] = eat(arm)
if "leaf" in WANT:
    built["leaf"] = leaf(arm)
if "puddle" in WANT:
    built["puddle"] = puddle(arm)
for name, make in (("bask", bask), ("butterfly", butterfly), ("stargaze", stargaze), ("wish", wish), ("snowflake", snowflake), ("snowplay", snowplay),
                   ("fedup", fedup), ("wilt", wilt), ("atlast", atlast), ("rouse", rouse), ("stretch", stretch), ("wash", wash)):
    if name in WANT:
        built[name] = make(arm)
for k, act in built.items():
    export(arm, act, f"{OUT}/{act.name}.glb")
