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

def turned(parts):
    q = Quaternion()
    for axis, ang in parts: q = Quaternion(axis, ang) @ q
    return q

def between(A, B, u):
    """Part of the way from one whole pose to another, each bone by its shortest turn."""
    out = {}
    for bone in {**A, **B}:
        a, b = turned(A.get(bone, [])), turned(B.get(bone, []))
        if a.dot(b) < 0: b.negate()
        out[bone] = [a.slerp(b, u).to_axis_angle()]
    return out

DOWN = Vector((-.36, .06, -.035))     # where the hips lie, from where they stand
def curled(br=0.0, wriggle=0.0, chin=0.0, turn=0.0):
    """Curled up on its side in the grass, knees tucked, cheek on its paws, face to you. `chin` lifts the head."""
    body = turned([(Y, D(76 - chin * 8 + wriggle * 3)), (X, D(20 + br * 1.5))])
    spine = turned([(X, D(12)), (Y, D(-6 - chin * 14))])
    face = turned([(X, D(7 - chin * 8)), (Y, D(52 - chin * 34 + wriggle * 3)), (Z, D(3 + turn))])       # which way the face looks, in the world
    head = (body @ spine).inverted() @ face
    k = wriggle * 9
    return {
        "Fin_Bone_Pelvis": [body.to_axis_angle()], "Fin_Bone_Spine001": [spine.to_axis_angle()], "Fin_Bone_Head": [head.to_axis_angle()],
        "Fin_Bone_UpperArm_L": [(Y, D(26)), (X, D(-108))], "Fin_Bone_ForeArm_L": [(X, D(-20))],
        "Fin_Bone_UpperArm_R": [(Y, D(-18)), (X, D(-74 - k))], "Fin_Bone_ForeArm_R": [(X, D(-50))],
        "Fin_Bone_Thigh_L": [(X, -D(58 + k))], "Fin_Bone_Thigh_R": [(X, -D(72 - k))],
        "Fin_Bone_Leg_L": [(X, D(46))], "Fin_Bone_Leg_R": [(X, D(54))],
        "Fin_Bone_Belly_001": [(X, br * D(5))],
    }

def slumber(arm):
    """Fast asleep on the ground: long slow breaths, and one small wriggle deeper into the grass (f100). Loops."""
    n = 192
    P = Pose(arm, "fin_custom_slumber", n)
    for f in range(n + 1):
        br = -cos(f / n * 2)
        wr = math.sin((f - 98) / 6 * math.pi) * bell(f, 98, 128)
        sq = 1 + br * .022
        P.key(f, curled(br, wr), locs={"Fin_Bone_Pelvis": DOWN + Vector((wr * .008, 0, br * .004))}, scales={"Fin_Bone_Spine001": (1 + br * .03, 1 + br * .03, sq)})
    for b in ("Fin_Bone_Hand_L", "Fin_Bone_Hand_R", "Fin_Bone_Head", "Fin_Bone_Pelvis", "Fin_Bone_Foot_L"): checks(arm, b, (0,))
    return P.act

def sat(lo=0.0, lf=0.0, le=-10.0, ro=0.0, rf=0.0, re=-10.0, sp=0.0, nod=0.0, turn=0.0, tilt=0.0, kick=0.0):
    return {
        "Fin_Bone_UpperArm_L": [(Y, -D(lo)), (X, D(lf))], "Fin_Bone_ForeArm_L": [(X, D(le))],
        "Fin_Bone_UpperArm_R": [(Y, D(ro)), (X, D(rf))], "Fin_Bone_ForeArm_R": [(X, D(re))],
        "Fin_Bone_Spine001": [(X, D(sp))], "Fin_Bone_Head": [(X, D(nod)), (Z, D(turn)), (Y, D(tilt))], **sitting(kick, 0),
    }

def nestle(arm):
    """Time to sleep. A yawn (f8-44), a sleepy turn on the spot like a cat (f52-96), pats the grass soft (f112, 122),
    lies down (f134-160), wriggles in (f164-184) and lets out a long breath (f192). Ends asleep."""
    n = 216
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, tilt, crouch
        (0,    10,   0, -10,  10,   0, -10,  2,  -4,   0, .10),
        (12,   30, -30, -50,  30, -86, -80, -2,  -8,  -4, .02),
        (24,   86,  10, -40,  30, -92, -88, -12, -24, -6, -.2),   # aaaah
        (36,   82,  10, -40,  30, -92, -88, -12, -23, -5, -.2),
        (50,    8,   0, -10,   8,   0, -10, 10,  14,  10, .36),   # heavy head
        (74,    8,   0, -10,   8,   0, -10, 12,  16,  -9, .40),
        (96,    8,   0, -10,   8,   0, -10, 12,  15,   7, .42),
        (108,  20, -52, -16,  20, -52, -16, 42,  12,   0, 1.10),  # down to feel the grass
        (128,  20, -52, -16,  20, -52, -16, 44,  12,   0, 1.15),
        (216,  20, -52, -16,  20, -52, -16, 44,  12,   0, 1.15),
    ]
    P = Pose(arm, "fin_custom_nestle", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, hd, tilt, cr = keyed(K, f)
        cp = max(cr, 0)
        step = math.sin((f - 50) / 5.5 * math.pi) * bell(f, 50, 98) ** .5 if 50 < f < 98 else 0
        turn = 360 * ease((f - 52) / 44)
        pat = bell(f, 107, 115) - bell(f, 115, 123)
        shiver = math.sin(f / 1.3 * math.pi) * bell(f, 20, 40)
        stood = {
            "Fin_Bone_UpperArm_L": [(Y, -D(lo)), (X, D(lf) + pat * D(16))], "Fin_Bone_ForeArm_L": [(X, D(le))],
            "Fin_Bone_UpperArm_R": [(Y, D(ro)), (X, D(rf) - pat * D(16))], "Fin_Bone_ForeArm_R": [(X, D(re))],
            "Fin_Bone_Pelvis": [(Y, step * D(5)), (Z, D(turn) if f < 97 else 0)],
            "Fin_Bone_Spine001": [(X, D(sp))], "Fin_Bone_Head": [(X, D(hd) + shiver * D(.8)), (Y, D(tilt) + step * D(3))],
            **legs(cp, {"L": max(0, step) * .5, "R": max(0, -step) * .5}),
        }
        at = Vector((step * .015, 0, -cp * .06 - min(cr, 0) * .04))
        u = ease((f - 130) / 30)
        br, wr = (-cos((f - 160) / 96) if f > 160 else -1), math.sin((f - 163) / 5 * math.pi) * bell(f, 162, 188)
        chin = 1 - ease((f - 152) / 40)
        rots = between(stood, curled(br, wr, chin), u)
        sq = lerp(1 - cp * .09 - min(cr, 0) * .45, 1 + br * .022, u)
        P.key(f, rots, locs={"Fin_Bone_Pelvis": at.lerp(DOWN + Vector((wr * .012, 0, br * .004)), u) + Vector((0, 0, bell(f, 130, 160) * .05))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6 * (1 - u) + br * .03 * u, 1, sq)})
    for b in "LR": checks(arm, f"Fin_Bone_Hand_{b}", (112, 145, 200))
    return P.act

def rouse(arm):
    """Woken up on the ground. One eye (f8), no (f20), head up (f34), pushes itself up to sit (f44-64), rubs its eyes with both
    paws (f70-100), the biggest yawn (f110-136), sees it's you (f152), waves a sleepy paw (f158-182) and gets up (f186-210)."""
    n = 214
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, head nod, turn, tilt      (sitting)
        (0,    16, -20, -10,  16, -20, -10, 10,  10,   0,  0),
        (66,   16, -20, -10,  16, -20, -10, 10,  10,   0,  0),
        (74,  -34, -98, -46, -34, -98, -46,  8,  13,   0,  0),   # rubs its eyes
        (100, -34, -98, -46, -34, -98, -46,  8,  13,   0,  0),
        (112,  40, -40, -70,  30, -86, -80, -4, -10,   0, -4),   # ha...
        (124,  92,  10, -40,  30, -92, -88,-12, -24,   0, -6),   # ...aaaah
        (134,  88,  10, -40,  30, -92, -88,-12, -23,   0, -5),
        (145,  14, -10, -10,  14, -10, -10,  6,   9,   0,  3),
        (152,  14, -10, -10,  14, -10, -10, -2,  -6,   0,  9),   # it's you
        (160,  84, -20, -58,  14, -10, -10, -2,  -5,   0, 11),
        (180,  84, -20, -58,  14, -10, -10, -2,  -5,   0, 11),
        (190,  30, -30, -10,  30, -30, -10, 12,  -2,   0,  0),
        (214,  10,   0, -10,  10,   0, -10,  2,  -4,   0,  0),
    ]
    P = Pose(arm, "fin_custom_rouse", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, hd, turn, tilt = keyed(K, f)
        rub = math.sin((f - 74) / 4 * math.pi) * bell(f, 72, 102) ** .5 if 72 < f < 102 else 0
        hi = math.sin((f - 158) / 4.4 * math.pi) * bell(f, 156, 183) ** .5 if 156 < f < 183 else 0
        shiver = math.sin(f / 1.3 * math.pi) * bell(f, 120, 137)
        up = sat(lo + hi * 13, lf + rub * 7, le, ro, rf - rub * 7, re, sp, hd + shiver * .8, turn + rub * 4, tilt + rub * 3, hi)
        up["Fin_Bone_ForeArm_L"] = [(X, D(le)), (Y, -hi * D(18))]
        chin = bell(f, 4, 20) * .35 + ease((f - 26) / 12)
        u, stand = ease((f - 42) / 22), ease((f - 186) / 15)
        cr = lerp(1.0, .10, ease((f - 196) / 16))
        rots = between(curled(-1, 0, min(1, chin), bell(f, 34, 48) * 8), up, u)
        if stand: rots = between(rots, {**up, **legs(cr)}, stand)
        at = DOWN.lerp(Vector((0, 0, -SEAT)), u).lerp(Vector((0, 0, -cr * .065)), stand)
        sq = 1 + bell(f, 112, 140) * .06 - bell(f, 56, 72) * .05 - stand * cr * .07
        P.key(f, rots, locs={"Fin_Bone_Pelvis": at + Vector((0, 0, bell(f, 186, 200) * .03))}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})
    for b in "LR": checks(arm, f"Fin_Bone_Hand_{b}", (0, 85, 126, 170))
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

def gale(arm):
    """Leaning into the wind, which blows towards its left. One paw keeps its hat on, the other has a kite. A big gust (f72-100)
    slides it back on its heels, and it leans in harder. Loops."""
    n = 180
    K = [  # frame, lean (into the wind), head tilt, nod, crouch, slide, hat arm lift, kite arm out, kite arm fwd
        (0,   16, -12,   4, .34, 0,    .20, 62, -20),
        (38,  12,  -8,   0, .20, 0,    .24, 66, -22),
        (66,  13, -10,   6, .40, 0,    .16, 58, -22),
        (80,  -9,  12,  -6, .16, .11,  .55, 92, -10),   # whoa
        (96,  -3,   6,   0, .34, .13,  .40, 84, -18),
        (116, 25, -19,  12, .62, .07,  .10, 60, -34),   # digs in
        (146, 22, -17,   9, .50, .01,  .14, 58, -30),
        (180, 16, -12,   4, .34, 0,    .20, 62, -20),
    ]
    P = Pose(arm, "fin_custom_gale", n)
    for f in range(n + 1):
        lean, tilt, nod, cr, slide, hat, out, fwd = keyed(K, f)
        buff = sin(f / n * 9) * .6 + sin(f / n * 14) * .4                     # the wind never holds still
        step = max(0, math.sin((f - 120) / 13 * math.pi)) * bell(f, 118, 176)   # little steps back to its place
        hold = holding_leaf(buff * 1.5, hat)
        lift = bell(f, 72, 94)                                               # its upwind foot leaves the ground
        rots = {
            **hold,
            "Fin_Bone_UpperArm_L": [(Y, -D(out) - buff * D(5)), (X, D(fwd))], "Fin_Bone_ForeArm_L": [(X, D(-14)), (Y, -buff * D(5))],
            "Fin_Bone_Pelvis": [(Y, -D(lean) * .45)],
            "Fin_Bone_Spine001": [(X, D(5 + cr * 8)), (Y, -D(lean) * .65 - buff * D(1.2))],
            "Fin_Bone_Head": [(X, D(nod)), (Y, -D(tilt) + buff * D(2)), (Z, -D(9))],
            "Fin_Bone_Belly_001": [(Y, buff * D(3))],
            **legs(cr, {"R": lift * .5 + step * .35}),
        }
        for s in "LR":                                                       # legs stay planted under a leaning body
            rots[f"Fin_Bone_Thigh_{s}"] = rots[f"Fin_Bone_Thigh_{s}"] + [(Y, D(lean) * .45 + (D(13 + 26 * lift) if s == "R" else -D(13)))]
        sq = 1 - cr * .08
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((slide - D(lean) * .12, 0, -cr * .065))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (0, 80, 120)); checks(arm, "Fin_Bone_Hand_R", (0, 80)); checks(arm, "Fin_Bone_Foot_R", (0, 84))
    return P.act

LIFT = dict(up=40, down=128, end=196)
def kite(arm):
    """The kite wins. Two tugs (f10, f24), and it is off its feet (f40-128), paddling its legs in the air and loving it.
    Lands with a squash, sways, and gives a jump for joy."""
    B, n = LIFT, LIFT["end"]
    K = [  # frame, kite arm out, fwd, other arm out, fwd, spine, nod, tilt, crouch, lean
        (0,    62, -20,  84,  24,  7,   4,  12, .34, 16),
        (8,    64, -20,  70,  10,  7,   0,   4, .34,  8),
        (13,  118,  -8,  40,   0, -4, -18, -10, -.30, -6),   # tug
        (20,   84, -20,  30, -20,  8,   2,   0, .55,  8),
        (27,  124,  -8,  50,   0, -6, -22, -10, -.40, -6),   # tug!
        (35,   96, -20,  40, -20, 10,   4,   0, .80,  6),
        (42,  140,  -8,  70,  -8, -8, -16,  -8, -.50, -4),   # and up
        (60,  142, -10,  92,  -8, -4,  -6,  -8, 0,    -5),
        (100, 142, -10,  92,  -8, -4,  -6,  -8, 0,    -5),
        (122, 132, -12,  90,  -8,  0,   6,  -4, 0,     0),
        (132,  80, -20,  76,  -6, 18,  12,   0, 1.05,  0),   # down
        (144, 100, -14,  86,  -6, -3,  -8,   0, -.05,  0),
        (150,  78, -20,  60, -10, 12,   2,   0, .70,   0),
        (156, 120, -14, 110, -14, -8, -16,   0, -.30,  0),   # again! again!
        (166,  84, -20,  70,  -8, 12,   4,   0, .70,   4),
        (196,  62, -20,  84,  24,  7,   4,  12, .34,  16),
    ]
    P = Pose(arm, "fin_custom_kite", n)
    for f in range(n + 1):
        lo, lf, ro, rf, sp, nod, tilt, cr, lean = keyed(K, f)
        a, b = B["up"], B["down"]
        air = 0.0
        if a < f < b:
            u = (f - a) / (b - a)
            air = .74 * ease(min(1, u / .3)) * ease(min(1, (1 - u) / .24)) + math.sin(u * 5 * math.pi) * .045 * bell(f, a, b)
        if 154 < f < 164: air = .16 * bell(f, 154, 164)
        fly = bell(f, a, b) ** .5
        paddle = math.sin((f - a) / 6.5 * math.pi) * fly
        swing = math.sin((f - a) / 29 * math.pi) * fly
        cp = max(cr, 0)
        g = ease((f - 170) / 26) if f > 170 else 1 - ease(f / 8) if f < 8 else 0
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(lo)), (X, D(lf))], "Fin_Bone_ForeArm_L": [(X, D(-14) * g)],
            "Fin_Bone_UpperArm_R": [(Y, D(ro) + paddle * D(14)), (X, D(rf))], "Fin_Bone_ForeArm_R": [(Y, D(36) * g), (X, D(12) * g)],
            "Fin_Bone_Pelvis": [(Y, swing * D(11) - D(lean) * .45)],
            "Fin_Bone_Spine001": [(X, D(sp)), (Y, -D(lean) * .65 + swing * D(4))],
            "Fin_Bone_Head": [(X, D(nod)), (Y, -D(tilt) - swing * D(7)), (Z, -D(9) * g)],
            "Fin_Bone_Belly_001": [(X, (bell(f, 129, 140) + bell(f, 163, 172)) * D(7))],
            **legs(cp),
        }
        for s in "LR":
            k = paddle if s == "L" else -paddle
            side = D(13) * g if s == "R" else -D(13) * g
            rots[f"Fin_Bone_Thigh_{s}"] = [(X, -cp * D(34) - fly * D(22) - k * D(34)), (Y, D(lean) * .45 * (1 - fly) + side)]
            rots[f"Fin_Bone_Leg_{s}"] = [(X, cp * D(62) + fly * D(34) + max(0, -k) * D(26))]
            rots[f"Fin_Bone_Ankle_{s}"] = [(X, -cp * D(28) - min(cr, 0) * D(50) + fly * D(20))]
        sq = 1 - cp * .14 - min(cr, 0) * .2 + fly * .04
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((swing * .13 + fly * .1 - D(lean) * .12, 0, air - cp * .075 - min(cr, 0) * .06))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (0, 13, 60, 132)); checks(arm, "Fin_Bone_Foot_L", (0, 60, 90, 132)); checks(arm, "Fin_Bone_Hand_R", (60,))
    return P.act

def lamp(out, fwd, sway=0.0):
    """Left paw held up in front with a lantern hanging from it. Shared by the two fog moves."""
    return {"Fin_Bone_UpperArm_L": [(Y, -D(out) - sway * D(2)), (X, D(fwd))], "Fin_Bone_ForeArm_L": [(X, D(-20))]}

def peer(arm):
    """Out in the fog with a lantern. Peers one way, tiptoes round, peers the other, goes up on its toes to see over. Loops."""
    n = 240
    K = [  # frame, turn (+ = its left), spine fwd, nod, tilt, crouch, lamp out, lamp fwd, other arm out, fwd, fore
        (0,    18, 13,  -2,   6, .34, 66, -62,  14, -30, -60),
        (46,   22, 15,  -4,   8, .40, 72, -66,  14, -30, -60),
        (66,    0,  6,   4,   0, .22, 50, -62,  18, -30, -70),
        (92,  -22, 13,  -2,  -7, .36, 26, -78,  18, -30, -70),
        (134, -26, 16,  -4,  -9, .42, 22, -80,  18, -30, -70),
        (152,   0,  0,  -8,   0, -.70, 56, -92,  30, -10, -30),   # on its toes
        (182,   3, -2, -12,   3, -.85, 60, -96,  30, -10, -30),
        (200,   4, 10,   6,   0, .46, 52, -62,  14, -30, -60),
        (240,  18, 13,  -2,   6, .34, 66, -62,  14, -30, -60),
    ]
    P = Pose(arm, "fin_custom_peer", n)
    for f in range(n + 1):
        turn, sp, nod, tilt, cr, lo, lf, ro, rf, rfo = keyed(K, f)
        cp, br = max(cr, 0), sin(f / n * 4)
        walk = bell(f, 46, 94) + bell(f, 198, 238)
        step = math.sin(f / 6.5 * math.pi) * walk                             # on tiptoe, round to the other side
        wob = math.sin((f - 150) / 5 * math.pi) * bell(f, 150, 196)
        rots = {
            **lamp(lo, lf, br),
            "Fin_Bone_UpperArm_R": [(Y, D(ro) + wob * D(8)), (X, D(rf))], "Fin_Bone_ForeArm_R": [(X, D(rfo))],
            "Fin_Bone_Pelvis": [(Z, D(turn) * .35), (Y, step * D(4) + wob * D(1.6))],
            "Fin_Bone_Spine001": [(X, D(sp) + br * D(.8)), (Z, D(turn) * .3)],
            "Fin_Bone_Head": [(X, D(nod)), (Z, D(turn) * .7), (Y, D(tilt) - wob * D(2))],
            "Fin_Bone_Belly_001": [(X, br * D(2))],
            **legs(cp, {"L": max(0, step) * .55, "R": max(0, -step) * .55}),
        }
        toes = max(-min(cr, 0), walk * .5)
        for s in "LR": rots[f"Fin_Bone_Ankle_{s}"] = [(X, -cp * D(28) * (1 - walk) + toes * D(46))]
        sq = 1 - cp * .08 - min(cr, 0) * .05
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((step * .02 + turn * .0012, 0, -cp * .065 + toes * .075))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (0, 110, 170)); checks(arm, "Fin_Bone_Foot_L", (0, 60, 170)); checks(arm, "Fin_Bone_Hand_R", (0,))
    return P.act

def whosthere(arm):
    """Somebody in the fog, over on its left! It jumps (f12), ducks behind the lantern, tries a small brave wave (f58-92),
    reaches the light out (f104) and finds it has been waving at a bush (f122). Laughs, and bows to the bush (f172)."""
    n = 214
    K = [  # frame, turn, spine, nod, tilt, crouch, lamp out, lamp fwd, other out, fwd, fore, back
        (0,    18, 13,  -2,   6, .34, 66, -62,  14, -30, -60, 0),
        (9,    30, 10,  -4,   4, .20, 70, -60,  14, -30, -60, 0),
        (14,   26,-12, -14, -10, -.50, 80, -80,  70, -50, -40, .05),   # !
        (24,   20, 16,  12, -12, .80, 40, -92, -10, -70, -76, .10),    # behind the lantern
        (44,   22, 14,   8, -12, .74, 44, -92, -10, -70, -76, .10),
        (56,   26,  3,  -4,   8, .20, 48, -70, 120, -26,   0, .08),    # hello?
        (92,   28,  3,  -4,  10, .20, 48, -70, 120, -26,   0, .06),
        (104,  34, 17,  -2,   8, .42, 84, -58,  10, -20, -40, -.02),   # holds the light out
        (118,  36, 19,  -4,  10, .46, 86, -58,  10, -20, -40, -.03),
        (127,  10, -8, -16,  -4, -.10, 60, -50,  30, -20, -40, 0),     # it's a BUSH
        (134,   0, 14,  14,   0, .52, 40, -50, -14, -86, -86, 0),      # paw to its face, giggling
        (158,   0, 10,   8,   6, .40, 40, -50, -14, -86, -86, 0),
        (168,  30,  2,  -4,   0, .10, 52, -40,  30,   0, -20, 0),
        (177,  32, 32,  20,   0, .30, 52, -30,  20,  10, -10, 0),      # pardon me, bush
        (186,  32, 30,  18,   0, .30, 52, -30,  20,  10, -10, 0),
        (214,  18, 13,  -2,   6, .34, 66, -62,  14, -30, -60, 0),
    ]
    P = Pose(arm, "fin_custom_whosthere", n)
    for f in range(n + 1):
        turn, sp, nod, tilt, cr, lo, lf, ro, rf, rfo, back = keyed(K, f)
        cp = max(cr, 0)
        wave = math.sin((f - 56) / 5 * math.pi) * bell(f, 54, 94) ** .6 if 54 < f < 94 else 0
        shiver = math.sin(f / 1.6 * math.pi) * bell(f, 22, 48)
        tee = math.sin((f - 132) / 2.7 * math.pi) * bell(f, 130, 162)
        hop = bell(f, 10, 20) * .10
        rots = {
            **lamp(lo, lf, shiver),
            "Fin_Bone_UpperArm_R": [(Y, D(ro) + wave * D(17)), (X, D(rf))], "Fin_Bone_ForeArm_R": [(X, D(rfo)), (Y, wave * D(26))],
            "Fin_Bone_Pelvis": [(Z, D(turn) * .4), (Y, wave * D(3))],
            "Fin_Bone_Spine001": [(X, D(sp) + tee * D(3)), (Z, D(turn) * .3), (Y, shiver * D(2))],
            "Fin_Bone_Head": [(X, D(nod) + tee * D(3)), (Z, D(turn) * .6 + shiver * D(2)), (Y, D(tilt) + wave * D(4))],
            "Fin_Bone_Belly_001": [(X, tee * D(5))],
            **legs(cp),
        }
        for s in "LR": rots[f"Fin_Bone_Ankle_{s}"] = [(X, -cp * D(28) - min(cr, 0) * D(50))]
        sq = 1 - cp * .12 - min(cr, 0) * .12 + tee * .012
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((-back + turn * .0012, 0, hop - cp * .065 + abs(tee) * .012))},
              scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (14, 30, 112)); checks(arm, "Fin_Bone_Hand_R", (30, 70, 145))
    return P.act

def swelter(arm):
    """Far too hot. Sat in the grass fanning itself (f0-70), slows down, melts forward like ice cream (f96-130),
    peels itself up again and has another go. Loops."""
    n = 210
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt, melt
        (0,    26,  36,   6,  34, -70, -84,  -9, -12,  6, -6, 0),
        (60,   26,  36,   6,  34, -70, -84,  -8, -10,  6,  4, 0),
        (84,   22,  24,   4,  26, -50, -60,   4,   6,  2,  9, .25),
        (116,  40, -40, -10,  40, -40, -10,  34, -14,  0,  9, 1),     # blop
        (146,  40, -40, -10,  40, -40, -10,  36, -12,  0, -7, 1),
        (166,  24,  10,  -4,  24,  10,  -4,  14,  16,  0, -9, .3),
        (186,  26,  36,   6,  40, -20, -30, -12, -20,  0,  0, -.15),
        (210,  26,  36,   6,  34, -70, -84,  -9, -12,  6, -6, 0),
    ]
    P = Pose(arm, "fin_custom_swelter", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, nod, turn, tilt, melt = keyed(K, f)
        going = max(0, 1 - ease((f - 56) / 34)) if f < 100 else ease((f - 196) / 14)
        fan, br = math.sin(f / 5 * math.pi) * going, sin(f / n * 5)
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(lo)), (X, D(lf))], "Fin_Bone_ForeArm_L": [(X, D(le))],
            "Fin_Bone_UpperArm_R": [(Y, D(ro)), (X, D(rf) + fan * D(8))], "Fin_Bone_ForeArm_R": [(X, D(re) + fan * D(22))],
            "Fin_Bone_Spine001": [(X, D(sp) + br * D(1.2))],
            "Fin_Bone_Head": [(X, D(nod) + br * D(1)), (Z, D(turn) + fan * D(1.5)), (Y, D(tilt))],
            "Fin_Bone_Belly_001": [(X, br * D(4))],
            **sitting(fan * .8, br),
        }
        sq = 1 - max(melt, 0) * .2 - min(melt, 0) * .3
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((0, max(melt, 0) * .05, -SEAT))}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .9, 1 + max(melt, 0) * .1, sq)})
    checks(arm, "Fin_Bone_Hand_R", (5, 130)); checks(arm, "Fin_Bone_Hand_L", (5, 130))
    return P.act

def lolly(arm):
    """An ice lolly! Holds it up to admire (f20), licks (f48, 64, 80), bites off a great big piece (f96)... and the cold goes
    straight to its head (f108-142). Worth it: a long cool sigh, and a little kick of the feet."""
    n = 206
    K = [  # frame, armR out, fwd, fore, armL out, fwd, fore, spine, nod, turn, tilt
        (0,    34, -70, -84,  26,  36,   6,  -9, -12,  6,  -6),
        (18,   70, -80, -34,  26,  36,   6, -10, -16, -14, -8),    # look at THAT
        (32,   70, -80, -34,  26,  36,   6, -10, -16, -14,  6),
        (44,   -2, -92, -70,  26,  30,   6,  -2,   0, -4,   4),    # to its mouth
        (88,   -2, -92, -70,  26,  30,   6,  -2,   0, -4,   4),
        (97,   -6, -98, -74,  26,  30,   6,   7,  12, -4,   0),    # chomp
        (106,  30, -70, -40,  26,  20,   6,  -2,  -4,  0,   0),
        (112,  64, -40, -30, -30, -108, -60, 12,  18,  0,  -6),    # aaah cold
        (142,  64, -40, -30, -30, -108, -60, 10,  16,  0,   6),
        (156,  50, -40, -20,  30,  34,   6, -14, -24,  0,   0),    # ahhh
        (176,  50, -40, -20,  30,  34,   6, -12, -20,  0,   6),
        (206,  34, -70, -84,  26,  36,   6,  -9, -12,  6,  -6),
    ]
    P = Pose(arm, "fin_custom_lolly", n)
    for f in range(n + 1):
        ro, rf, re, lo, lf, le, sp, nod, turn, tilt = keyed(K, f)
        lick = sum(bell(f, a - 7, a + 7) for a in (48, 64, 80))
        brr = math.sin(f / 1.25 * math.pi) * bell(f, 106, 146) ** .6 if 106 < f < 146 else 0
        kick = math.sin((f - 156) / 5 * math.pi) * bell(f, 154, 194)
        rots = {
            "Fin_Bone_UpperArm_R": [(Y, D(ro)), (X, D(rf) - lick * D(7))], "Fin_Bone_ForeArm_R": [(X, D(re))],
            "Fin_Bone_UpperArm_L": [(Y, -D(lo) + brr * D(2)), (X, D(lf))], "Fin_Bone_ForeArm_L": [(X, D(le))],
            "Fin_Bone_Spine001": [(X, D(sp)), (Y, brr * D(1.6))],
            "Fin_Bone_Head": [(X, D(nod) - lick * D(13)), (Z, D(turn) + brr * D(2.4)), (Y, D(tilt))],
            "Fin_Bone_Belly_001": [(X, brr * D(3))],
            **sitting(kick * 3 + brr * .8, 0),
        }
        sq = 1 + bell(f, 146, 180) * .06 - bell(f, 106, 146) * .05
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((0, 0, -SEAT + bell(f, 104, 113) * .04))}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_R", (24, 60, 97, 126)); checks(arm, "Fin_Bone_Hand_L", (126,))
    return P.act

def stamp(arm):
    """A frosty morning. Hugs itself and stamps (f0-60), blows on its paws (f76-104), rubs them together (f110-140), stamps again. Loops."""
    n = 180
    K = [  # frame, arms out, fwd, fore, spine, nod, tilt, crouch
        (0,   -26, -74, -76,  8,   6,  4, .22),
        (56,  -26, -74, -76,  8,   6, -4, .22),
        (70,  -28, -92, -66, -6, -10,  0, .02),    # a big breath in
        (80,  -30, -96, -66, 12,   8,  0, .30),    # hhhhhh
        (102, -30, -96, -66, 13,   9,  0, .30),
        (112, -24, -78, -40,  6,   2,  5, .16),    # rub rub rub
        (142, -24, -78, -40,  6,   2, -5, .16),
        (180, -26, -74, -76,  8,   6,  4, .22),
    ]
    P = Pose(arm, "fin_custom_stamp", n)
    for f in range(n + 1):
        out, fwd, fore, sp, nod, tilt, cr = keyed(K, f)
        go = 1 if f < 50 else max(0, 1 - (f - 50) / 10) if f < 60 else ease((f - 150) / 14)
        step = math.sin(f / 7.5 * math.pi) * go                                # one foot, then the other
        rub = math.sin((f - 110) / 3 * math.pi) * bell(f, 108, 146) ** .5 if 108 < f < 146 else 0
        brr = math.sin(f / 1.5 * math.pi) * (.35 + .65 * go)
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(out)), (X, D(fwd) + rub * D(9))], "Fin_Bone_ForeArm_L": [(X, D(fore))],
            "Fin_Bone_UpperArm_R": [(Y, D(out)), (X, D(fwd) - rub * D(9))], "Fin_Bone_ForeArm_R": [(X, D(fore))],
            "Fin_Bone_Pelvis": [(Y, step * D(7))],
            "Fin_Bone_Spine001": [(X, D(sp)), (Y, -step * D(3) + brr * D(.8))],
            "Fin_Bone_Head": [(X, D(nod)), (Y, D(tilt) - step * D(4)), (Z, brr * D(1.1))],
            **legs(cr, {"L": max(0, step) * .95, "R": max(0, -step) * .95}),
        }
        sq = 1 - cr * .1 + bell(f, 62, 78) * .05
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((step * .03, 0, -cr * .065 + abs(step) * .025))}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (10, 90, 126)); checks(arm, "Fin_Bone_Foot_L", (4,))
    return P.act

SLIP = dict(on=38, off=132, far=.54)
def slip(arm):
    """Finds the puddle has frozen. Tries it with a toe (f14), hops on (f38), and goes: arms going round like windmills (f46-86),
    leans right back, saves it, and glides the rest on one foot, arms out, as if it had meant to (f94-126). Hops off, bows."""
    B, n = SLIP, 210
    K = [  # frame, armL out, fwd, armR out, fwd, fore, spine, nod, lean, crouch
        (0,   -26, -74, -26, -74, -76,  8,   6,   0, .22),
        (10,   20,   0,  20,   0, -10, 16,  20,   0, .20),   # what's this?
        (24,   30,   0,  30,   0, -10, 18,  22,   0, .24),
        (32,   10,  34,  10,  34, -10, 14,   0,   0, .90),
        (38,   70,   0,  70,   0,  -6, -4,  -8,   0, -.2),
        (46,   80,   0,  80,   0,  -6, 10,   0,   8, .50),
        (58,   86,   0,  86,   0,  -6,-18, -14, -10, .30),   # whoa
        (70,   86,   0,  86,   0,  -6, 24,  -6,   8, .60),   # whoa!
        (82,   86,   0,  86,   0,  -6,-14, -10,  -6, .34),
        (94,   92,   0,  92,   0,   0,  6, -10,  10, .10),   # oh. nice
        (126,  96,   0,  96,   0,   0,  6, -12,  12, .06),
        (134,  60,   0,  60,   0,  -8, 14,   4,   0, .80),
        (144,  98, -14,  98, -14,   0, -9, -18,   0, -.1),   # ta-da
        (168,  98, -14,  98, -14,   0, -8, -16,   0, 0),
        (184,  10, -40,  10, -40, -50, 10,   4,   0, .3),
        (210, -26, -74, -26, -74, -76,  8,   6,   0, .22),
    ]
    P = Pose(arm, "fin_custom_slip", n)
    for f in range(n + 1):
        lo, lf, ro, rf, fore, sp, nod, lean, cr = keyed(K, f)
        cp = max(cr, 0)
        mill = (f - 46) / 9 * math.pi if 46 < f < 88 else 0
        amp = bell(f, 44, 90) ** .5
        toe = bell(f, 10, 28)
        glide = bell(f, 90, 130) ** .5
        scrabble = math.sin((f - 46) / 3.4 * math.pi) * bell(f, 44, 88)
        # Out across the ice, a long way, and back again at the end in small steps.
        x = B["far"] * (ease((f - 34) / 60) * -1 + 2 * ease((f - 52) / 78)) * (1 - ease((f - 172) / 34))
        walk = math.sin((f - 172) / 5 * math.pi) * bell(f, 170, 208)
        out = -.42 * ease((f - 31) / 8) * (1 - ease((f - 126) / 10))   # forward on to the ice, and back
        hop = bell(f, 32, 42) * .14 + bell(f, 126, 136) * .10
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(lo) - math.sin(mill) * amp * D(34)), (X, D(lf) + math.cos(mill) * amp * D(40))], "Fin_Bone_ForeArm_L": [(X, D(fore))],
            "Fin_Bone_UpperArm_R": [(Y, D(ro) - math.sin(mill + 2) * amp * D(34)), (X, D(rf) + math.cos(mill + 2) * amp * D(40))], "Fin_Bone_ForeArm_R": [(X, D(fore))],
            "Fin_Bone_Pelvis": [(Y, D(lean) * .6 + walk * D(5)), (Z, D(24) * glide - D(20) * bell(f, 170, 206))],
            "Fin_Bone_Spine001": [(X, D(sp)), (Y, D(lean) * .4)],
            "Fin_Bone_Head": [(X, D(nod)), (Y, -D(lean) * .7)],
        }
        for s in "LR":
            k = 1 if s == "L" else -1
            w = max(0, walk * k) * .5
            back = glide * D(52) if s == "R" else 0
            tap = toe * D(44) if s == "L" else 0
            rots[f"Fin_Bone_Thigh_{s}"] = [(X, -cp * D(34) + scrabble * k * D(30) - tap - w * D(50) + back), (Y, -k * D(10) * amp)]
            rots[f"Fin_Bone_Leg_{s}"] = [(X, cp * D(62) + w * D(56) + (glide * D(14) if s == "R" else 0))]
            rots[f"Fin_Bone_Ankle_{s}"] = [(X, -cp * D(28) - min(cr, 0) * D(50) + tap * .3)]
        sq = 1 - cp * .12 - min(cr, 0) * .25
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((x, out, hop - cp * .07 - min(cr, 0) * .06 + abs(walk) * .015))}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})
    checks(arm, "Fin_Bone_Pelvis", (0, 38, 60, 80, 100, 130, 150, 190, 210)); checks(arm, "Fin_Bone_Foot_R", (110,))
    return P.act

def leaning(f, K, P, n, extra=None, wob=None):
    """The gardener's moves share one skeleton: K is [(frame, armL out, fwd, fore, armR out, fwd, fore, spine, side lean, head nod (-=up),
    head turn, head tilt, crouch, hips across), ...]. Everything points to its left, where today's plant grows."""
    lo, lf, le, ro, rf, re, sp, side, hd, turn, tilt, cr, across = keyed(K, f)
    b = sin(f / n * 3) * (1 - min(1, abs(side) / 30))
    e = extra or {}
    cp = max(cr, 0)
    rots = {
        "Fin_Bone_UpperArm_L": [(Y, -D(lo + e.get("lo", 0))), (X, D(lf + e.get("lf", 0)))], "Fin_Bone_ForeArm_L": [(X, D(le + e.get("le", 0)))],
        "Fin_Bone_UpperArm_R": [(Y, D(ro + e.get("ro", 0))), (X, D(rf + e.get("rf", 0)))], "Fin_Bone_ForeArm_R": [(X, D(re + e.get("re", 0)))],
        "Fin_Bone_Pelvis": [(Y, D(side) * .3 + b * D(2)), (Z, D(turn) * .3)],
        "Fin_Bone_Spine001": [(X, D(sp + e.get("sp", 0))), (Y, D(side) * .7), (Z, D(turn) * .4 + D(e.get("sz", 0)))],
        "Fin_Bone_Head": [(X, D(hd + e.get("hd", 0))), (Z, D(turn) * .7 + D(e.get("hz", 0))), (Y, D(tilt) - D(side) * .35 + b * D(2) + D(e.get("ht", 0)))],
        "Fin_Bone_Belly_001": [(X, sin(f / n * 6) * D(2))],
        **legs(cp),
    }
    if cr < 0:
        for s in "LR": rots[f"Fin_Bone_Ankle_{s}"] = [(X, -cr * D(60))]
    sq = 1 - cp * .11 - min(cr, 0) * .4
    P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((across + b * .012, 0, -cp * .07 - min(cr, 0) * .09))},
          scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})

def water(arm):
    """Waters today's plant: heaves the can up (f18), leans over on tiptoe and pours (f42-88), gives it a last shake
    (f90-98), stands back to look (f112) and is very pleased (f124-140)."""
    n = 156
    K = [
        (0,    12,  -6, -14,  10,   0, -10,   2,   0,  -4,   0,  0,  .10,  0),
        (14,   10,  10,  -8,  16, -10, -20,  14,   8,   8,  18,  0,  .55, .00),    # hup
        (30,   54, -66, -30,  34,  16, -14,  -4,  -4,  -6,  20, -4,  -.05, .02),
        (42,   66, -76, -14,  52,  22, -14,   6,  17,   8,  34,  8,  -.16, .08),   # leans over and tips it
        (88,   66, -76, -14,  52,  22, -14,   7,  18,  10,  34, 10,  -.16, .08),
        (100,  60, -62, -20,  46,  18, -14,   4,  12,   6,  32,  4,  .10, .06),
        (112,  18,   2, -12,  14,   4, -14,  -6, -10,  -8,  30, 12,  .16, -.04),   # stands back
        (126,  24, -10, -40,  44, -50, -80,  -7,  -8, -12,  22, 14, -.10, -.03),   # a paw to its cheek
        (140,  24, -10, -40,  44, -50, -80,  -7,  -8, -12,  22, 14,  .02, -.03),
        (156,  12,  -6, -14,  10,   0, -10,   2,   0,  -4,   0,  0,  .10,  0),
    ]
    P = Pose(arm, "fin_custom_water", n)
    for f in range(n + 1):
        shake = math.sin((f - 88) / 2 * math.pi) * bell(f, 87, 100)
        slosh = math.sin(f / 5 * math.pi) * bell(f, 40, 92) * .6
        glee = math.sin((f - 122) / 3 * math.pi) * bell(f, 121, 144)
        leaning(f, K, P, n, dict(lf=shake * 12 + slosh * 3, lo=slosh * 2, sz=glee * 3, ht=glee * 4, ro=glee * 4))
    checks(arm, "Fin_Bone_Hand_L", (0, 14, 30, 42, 88, 112))
    checks(arm, "Fin_Bone_Head", (42, 88))
    return P.act

def inspect(arm):
    """Is it doing anything? Tiptoes in (f20), nose right up to today's plant (f36-78), head one way then the other,
    gives it one tiny poke (f88), jumps back (f92) and nods, satisfied (f112, 120)."""
    n = 142
    K = [
        (0,    10,   0, -10,  10,   0, -10,   2,   0,  -4,   0,  0,  .10,  0),
        (20,    6,  26, -10,   6,  26, -10,  -2,  -2,  -6,  26,  0, -.18, .02),
        (36,   -6,  34, -16,  -6,  34, -16,  16,  20,   6,  38, 14,  .30, .13),
        (52,   -6,  34, -16,  -6,  34, -16,  17,  21,   6,  38, 16,  .32, .13),
        (62,   -6,  34, -16,  -6,  34, -16,  15,  18,  -2,  40,-14,  .20, .13),
        (78,   -6,  34, -16,  -6,  34, -16,  15,  18,  -2,  40,-15,  .20, .13),
        (87,   64, -46,  -6,  -6,  30, -16,  12,  16,   2,  36,  6,  .18, .12),    # boop
        (94,   40,  10, -50,  50, -10, -50, -12, -14, -14,  30,  0, -.22, -.08),   # oh!
        (102,  14,   0, -20,  14,   0, -20,   0,  -4,  -4,  18,  4,  .14, -.02),
        (126,  12,   0, -14,  12,   0, -14,   2,   0,  -4,  10,  4,  .10,  0),
        (142,  10,   0, -10,  10,   0, -10,   2,   0,  -4,   0,  0,  .10,  0),
    ]
    P = Pose(arm, "fin_custom_inspect", n)
    for f in range(n + 1):
        nod = bell(f, 106, 114) + bell(f, 115, 123)
        leaning(f, K, P, n, dict(hd=nod * 17, sp=nod * 4))
    checks(arm, "Fin_Bone_Hand_L", (0, 87, 94))
    checks(arm, "Fin_Bone_Head", (36, 62))
    return P.act

def tend(arm):
    """A hard day for the plant. Goes over (f24), gets both paws under its hanging head and lifts it (f40-66), holds it there and
    tells it something (f66-112), lets go ever so gently (f120), and pats the earth twice (f136, 146)."""
    n = 176
    K = [
        (0,     4,   0,  -8,   4,   0,  -8,  11,   0,  14,   0,  5,  .30,  0),
        (24,    8, -14, -12,   6,  -8, -12,   8,  10,  10,  34,  4,  .22, .07),
        (40,   44, -58, -10,  -8, -44, -20,  18,  20,  14,  38,  4,  .60, .12),    # under its chin
        (66,   52, -96, -26, -18, -82, -34,   2,  13,  -4,  36, 10,  .02, .12),    # up you come
        (112,  52, -96, -26, -18, -82, -34,   3,  14,  -3,  36, 14,  .04, .12),
        (124,  48, -46, -14,  -6, -46, -14,   8,  10,   6,  34, -4,  .20, .08),
        (134,  34, -40,  -6,   4,  -6, -10,  30,  22,  16,  32,  4,  .85, .11),    # pat, pat
        (150,  34, -40,  -6,   4,  -6, -10,  30,  22,  16,  32,  4,  .85, .11),
        (164,   8,   4, -10,   8,   4, -10,   4,   2,   2,  26, 10,  .16, .03),
        (176,   4,   0,  -8,   4,   0,  -8,  11,   0,  14,   0,  5,  .30,  0),
    ]
    P = Pose(arm, "fin_custom_tend", n)
    for f in range(n + 1):
        pat = bell(f, 132, 140) + bell(f, 142, 150)
        talk = math.sin((f - 70) / 7 * math.pi) * bell(f, 68, 112)
        leaning(f, K, P, n, dict(lf=-pat * 16, ht=talk * 5, hd=abs(talk) * 3, lo=talk * 2, ro=talk * 2))
    checks(arm, "Fin_Bone_Hand_L", (40, 66, 112, 138))
    checks(arm, "Fin_Bone_Hand_R", (40, 66, 112))
    return P.act

def brace(arm):
    """Everything is blowing away. An arm up against it (f12-44), throws itself round today's plant (f56) and hangs on, eyes shut,
    shuddering (f56-118); peeps out (f126), and slowly lets go, still standing (f150)."""
    n = 178
    K = [
        (0,     2,  -8, -16,   2,  -8, -16,  12,   0,  12,   0,  4,  .32,  0),
        (12,   10,  14, -14,  58, -76, -52,  -8,  12,   2, -14,  6,  .24, .05),    # blown at, from its right
        (44,   10,  14, -14,  58, -76, -52,  -6,  15,   6, -14,  8,  .30, .08),
        (56,   60, -84, -40, -26, -78, -26,  12,  21,  15,  34, 10,  .55, .17),    # got you
        (118,  60, -84, -40, -26, -78, -26,  13,  22,  17,  34, 12,  .60, .17),
        (128,  58, -80, -38, -24, -74, -26,   6,  15,  -6, -16,  0,  .42, .15),    # is it over?
        (142,  58, -80, -38, -24, -74, -26,   6,  15,  -6, -20,  0,  .42, .15),
        (160,  10,  -4, -16,   8,  -4, -16,   2,   2,  -2,  20,  6,  .14, .03),
        (178,   2,  -8, -16,   2,  -8, -16,  12,   0,  12,   0,  4,  .32,  0),
    ]
    P = Pose(arm, "fin_custom_brace", n)
    for f in range(n + 1):
        blown = math.sin(f / 3.1 * math.pi) * bell(f, 8, 50)
        shud = math.sin(f / 1.5 * math.pi) * bell(f, 56, 122) ** .5 if 56 < f < 122 else 0
        leaning(f, K, P, n, dict(sz=blown * 2 + shud * 1.4, ht=blown * 3, hz=shud * 1.6, rf=blown * 5))
    checks(arm, "Fin_Bone_Hand_L", (56, 90, 118))
    checks(arm, "Fin_Bone_Hand_R", (20, 56, 90))
    return P.act

def huddle(arm):
    """Sat in the den hugging itself. A long look up at the noise (f40-80), a peep to either side (f100-140), and a shiver now and then. Loops."""
    n = 192
    K = [  # frame, arms out, fwd, fore, spine, nod, turn, tilt
        (0,   -27, -72, -80,  9,   5,   0,  4),
        (32,  -27, -72, -80, 10,   6,   0,  2),
        (46,  -27, -74, -82, -1, -20,  -9, -5),
        (78,  -27, -74, -82, -1, -20,   8,  5),
        (92,  -27, -72, -80, 12,   8,   0,  0),
        (106, -27, -72, -80, 10,   2,  24,  6),
        (126, -27, -72, -80, 10,   2, -24, -6),
        (146, -27, -72, -80, 11,   7,   0,  0),
        (192, -27, -72, -80,  9,   5,   0,  4),
    ]
    P = Pose(arm, "fin_custom_huddle", n)
    for f in range(n + 1):
        out, fwd, fore, sp, nod, turn, tilt = keyed(K, f)
        br, brr = sin(f / n * 5), math.sin(f / 1.4 * math.pi) * (bell(f, 146, 174) + bell(f, 8, 26) * .6)
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(out)), (X, D(fwd))], "Fin_Bone_ForeArm_L": [(X, D(fore))],
            "Fin_Bone_UpperArm_R": [(Y, D(out)), (X, D(fwd))], "Fin_Bone_ForeArm_R": [(X, D(fore))],
            "Fin_Bone_Spine001": [(X, D(sp) + br * D(1)), (Y, brr * D(1.6))],
            "Fin_Bone_Head": [(X, D(nod)), (Z, D(turn) + brr * D(1.8)), (Y, D(tilt))],
            "Fin_Bone_Belly_001": [(X, br * D(4))], **sitting(brr * .4, br),
        }
        sq = 1 + br * .012 - .03
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((0, 0, -SEAT))}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (0,))
    return P.act

def thunder(arm):
    """A flash (f0). It counts on a raised paw: one, two, three (f34, 52, 70). BOOM (f84): dives, paws over its head, shaking.
    One eye (f136). Is it gone? Looks up (f152). It's GONE. It was BRAVE (f176-208): both paws up, and a little bow to nobody."""
    n = 236
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt, down
        (0,   -27, -72, -80, -27, -72, -80,   9,   5,   0,  4, 0),
        (8,    20, -20, -40,  20, -20, -40, -12, -18, -10,  0, -.25),   # oh!
        (22,   10, -50, -50,  34, -96, -60,  -4,  -8, -10,  4, 0),
        (78,   10, -50, -50,  34, -96, -60,  -2, -10, -10, -4, 0),
        (84,   30, -30, -30,  30, -30, -30, -16, -24,   0,  0, -.4),    # BOOM
        (94,  -14, -172, -92, -14, -172, -92, 37,  6,   0,  0, 1),      # under its paws
        (130, -14, -172, -92, -14, -172, -92, 37,  6,   0,  0, 1),
        (138, -14, -172, -92,  26, -150, -60, 38,  6,   8, 12, .75),    # one eye
        (150, -14, -172, -92,  26, -150, -60, 38,  4, -14, -8, .75),
        (162,  14, -40, -40,  14, -40, -40,   0, -16,   0,  0, .1),
        (172,  20, -60, -70,  20, -60, -70,  12,   8,   0,  0, .3),
        (182, 112, -30,   0, 112, -30,   0, -13, -20,   0,  0, -.35),   # hooray
        (204, 112, -30,   0, 112, -30,   0, -11, -18,   0,  8, -.2),
        (218,  -4, -50, -60,  -4, -50, -60,  20,  16,   0,  0, .15),    # thank you, thank you
        (236, -27, -72, -80, -27, -72, -80,   9,   5,   0,  4, 0),
    ]
    P = Pose(arm, "fin_custom_thunder", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, nod, turn, tilt, down = keyed(K, f)
        count = sum(bell(f, a - 7, a + 9) for a in (34, 52, 70))
        brr = math.sin(f / 1.3 * math.pi) * bell(f, 88, 146) ** .5 if 88 < f < 146 else 0
        yay = math.sin((f - 178) / 5 * math.pi) * bell(f, 176, 210)
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(lo) + brr * D(1.5)), (X, D(lf) + yay * D(8))], "Fin_Bone_ForeArm_L": [(X, D(le))],
            "Fin_Bone_UpperArm_R": [(Y, D(ro) + brr * D(1.5)), (X, D(rf) + count * D(20) - yay * D(8))], "Fin_Bone_ForeArm_R": [(X, D(re) + count * D(26))],
            "Fin_Bone_Spine001": [(X, D(sp)), (Y, brr * D(1.6))],
            "Fin_Bone_Head": [(X, D(nod) + count * D(11)), (Z, D(turn) + brr * D(2)), (Y, D(tilt))],
            "Fin_Bone_Belly_001": [(X, brr * D(3))], **sitting(brr * .5 + yay * 2.4, 0),
        }
        sq = 1 - max(down, 0) * .16 - min(down, 0) * .22
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((0, max(down, 0) * .03, -SEAT + bell(f, 82, 92) * .06 + abs(yay) * .02))}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .7, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (0, 110, 190)); checks(arm, "Fin_Bone_Head", (110,))
    return P.act

def shelter(arm):
    """It hears it (f6). Down, paws over its head, small as it can be (f34-130). One careful look, both ways (f138), and back to holding itself."""
    n = 200
    K = [  # frame, arms out, fwd, fore, spine, nod, turn, tilt, down
        (0,   -27, -72, -80,  9,   5,   0,  4, 0),
        (10,  -20, -66, -76, -6, -16, -12, -4, -.15),
        (28,  -20, -66, -76, -6, -16, -12, -4, -.15),
        (42,  -14, -172, -92, 34,  2,  0,  0, 1),
        (128, -14, -172, -92, 36,  4,  0,  0, 1),
        (142, -16, -150, -80, 30,  2, -14, -6, .6),
        (156, -16, -150, -80, 30,  2, -14, -6, .6),
        (164, -16, -150, -80, 28,  2,  14,  6, .55),
        (174, -16, -150, -80, 28,  2,  14,  6, .55),
        (200, -27, -72, -80,  9,   5,   0,  4, 0),
    ]
    P = Pose(arm, "fin_custom_shelter", n)
    for f in range(n + 1):
        out, fwd, fore, sp, nod, turn, tilt, down = keyed(K, f)
        br, brr = sin(f / n * 5), math.sin(f / 1.5 * math.pi) * bell(f, 36, 136) ** .5 if 36 < f < 136 else 0
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(out) + brr * D(1.2)), (X, D(fwd))], "Fin_Bone_ForeArm_L": [(X, D(fore))],
            "Fin_Bone_UpperArm_R": [(Y, D(out) + brr * D(1.2)), (X, D(fwd))], "Fin_Bone_ForeArm_R": [(X, D(fore))],
            "Fin_Bone_Spine001": [(X, D(sp) + br * D(1)), (Y, brr * D(1.2))],
            "Fin_Bone_Head": [(X, D(nod)), (Z, D(turn) + brr * D(1.4)), (Y, D(tilt))],
            "Fin_Bone_Belly_001": [(X, br * D(3))], **sitting(brr * .4, br),
        }
        sq = 1 - max(down, 0) * .16 - min(down, 0) * .2
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((0, max(down, 0) * .03, -SEAT))}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .7, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (0, 90)); checks(arm, "Fin_Bone_Head", (90,))
    return P.act

def fan(f, K, P, extra=None, up=0.0, legsx=None, seat=None):
    """The football moves share one skeleton: K is [(frame, armL out, fwd, fore, armR out, fwd, fore, spine, side lean, head nod (-=up),
    head turn, head tilt, crouch (-=tiptoe)), ...]. `up` is how far off the ground it is, `extra` is added to any of them by name."""
    names = ("lo", "lf", "le", "ro", "rf", "re", "sp", "side", "hd", "turn", "tilt", "cr")
    v = dict(zip(names, keyed(K, f)))
    for k, a in (extra or {}).items(): v[k] = v.get(k, 0) + a
    cp, toe = max(v["cr"], 0), max(-v["cr"], 0)
    rots = {
        "Fin_Bone_UpperArm_L": [(Y, -D(v["lo"])), (X, D(v["lf"]))], "Fin_Bone_ForeArm_L": [(X, D(v["le"])), (Y, -D(v.get("lb", 0)))],
        "Fin_Bone_UpperArm_R": [(Y, D(v["ro"])), (X, D(v["rf"]))], "Fin_Bone_ForeArm_R": [(X, D(v["re"])), (Y, D(v.get("rb", 0)))],
        "Fin_Bone_Pelvis": [(Y, D(v["side"]) * .35), (Z, D(v["turn"]) * .25 + D(v.get("spin", 0)))],
        "Fin_Bone_Spine001": [(X, D(v["sp"])), (Y, D(v["side"]) * .65), (Z, D(v["turn"]) * .35)],
        "Fin_Bone_Head": [(X, D(v["hd"])), (Z, D(v["turn"]) * .6), (Y, D(v["tilt"]) - D(v["side"]) * .4)],
        "Fin_Bone_Belly_001": [(X, sin(f / 30) * D(2))],
        **(legs(cp, legsx) if seat is None else sitting(0, seat)),
    }
    if toe:
        for s in "LR": rots[f"Fin_Bone_Ankle_{s}"] = [(X, toe * D(60))]
    sq = 1 - cp * .11 + toe * .4 + v.get("sq", 0)
    P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((v.get("across", 0), 0, up - cp * .07 + toe * .09 - (SEAT if seat is not None else 0)))},
          scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})

def scarf(arm):
    """Sings with its scarf held out wide: four slow sways, a foot tapping on each, and on the last two it throws its head back for the
    long note (f74-112). Loops."""
    n = 128
    K = [
        (0,   74, -34, -14,  74, -34, -14, -2, 0,  -4, 0, 0, .12),
        (62,  74, -34, -14,  74, -34, -14, -2, 0,  -4, 0, 0, .12),
        (78,  92, -28,  -8,  92, -28,  -8, -8, 0, -17, 0, 0, .02),
        (108, 92, -28,  -8,  92, -28,  -8, -8, 0, -17, 0, 0, .02),
        (128, 74, -34, -14,  74, -34, -14, -2, 0,  -4, 0, 0, .12),
    ]
    P = Pose(arm, "fin_custom_scarf", n)
    for f in range(n + 1):
        w, beat = sin(f / n * 2), abs(sin(f / n * 4))
        fan(f, K, P, dict(side=w * 13, tilt=w * 7, lo=w * 9, ro=-w * 9, cr=beat * .16, across=w * .035),
            legsx={"L": max(0, w) * .22, "R": max(0, -w) * .22})
    for b in "LR": checks(arm, f"Fin_Bone_Hand_{b}", (0, 16, 48, 90))
    return P.act

def windmill(arm):
    """Whirls its scarf round and round over its head (six turns, f22-118), bouncing on every other one, and ends with both paws in the air."""
    n = 150
    K = [
        (0,   12,  -6, -14,  12,  -6, -14,  2,  0,  -4,  0,  0,  .12),
        (12,  20, -20, -30,  30,  20, -20, 12,  6,   8, -8,  0,  .62),     # winds up
        (24,  60, -40, -50, 122,   0, -10, -6, -4, -12, -8, -6, -.05),
        (116, 60, -40, -50, 122,   0, -10, -6, -4, -12, -8, -6, -.05),
        (128, 124, -4, -10, 124,  -4, -10,-10,  0, -18,  0,  0, -.20),     # YES
        (138, 118, -4, -10, 118,  -4, -10, -8,  0, -14,  0,  0,  .08),
        (150,  12, -6, -14,  12,  -6, -14,  2,  0,  -4,  0,  0,  .12),
    ]
    P = Pose(arm, "fin_custom_windmill", n)
    for f in range(n + 1):
        on = ease((f - 20) / 8) * (1 - ease((f - 114) / 8))
        a = (f - 22) / 16 * 2 * math.pi
        hop = abs(math.sin((f - 22) / 16 * math.pi)) * on
        land = max(0, 1 - 4 * abs(math.sin((f - 22) / 16 * math.pi))) * on
        fan(f, K, P, dict(ro=math.cos(a) * 20 * on, rf=math.sin(a) * 26 * on, rb=math.cos(a) * 14 * on, side=math.cos(a) * 4 * on,
                          lo=math.sin(a / 2) * 12 * on, tilt=math.sin(a / 2) * 6 * on, cr=land * .4, sq=hop * .03),
            up=hop * .11 + bell(f, 120, 136) * .10)
    checks(arm, "Fin_Bone_Hand_R", (24, 26, 30, 34, 38, 128))
    return P.act

def kick(arm):
    """A good look at the ball by its right foot (f0-16), a step in, and thump (f34). Wobbles on one leg (f36-54), then a paw over its eyes
    to see where that went (f66-104)."""
    n = 124
    K = [
        (0,   12,  -6, -14,  12,  -6, -14,  2,  0,  -4,   0,  0,  .12),
        (12,  26, -14, -20,  26, -14, -20, 14,  6,  15,  16,  4,  .30),    # that one
        (20,  34, -10, -20,  34, -10, -20, 12,  6,  13,  14,  4,  .26),
        (28,  58, -62, -14,  46,  44,  -8, 13, -8,   6,  10,  0,  .30),    # and back...
        (34,  64,  42,  -8,  56, -58, -10, -9, -7,  -2,   0,  0,  .06),    # thump
        (42,  84,  14,  -8,  84, -30, -10,-12, -9, -12,   0, -5, -.04),
        (54,  70,   4, -12,  70, -10, -12, -4,  6, -10,   0,  5,  .14),
        (66,  12,  -6, -14,  58, -78, -66, -2,  2, -14,   6,  4, -.10),    # where did it go
        (104, 12,  -6, -14,  58, -78, -66, -2,  2, -14,  -8, -4, -.10),
        (124, 12,  -6, -14,  12,  -6, -14,  2,  0,  -4,   0,  0,  .12),
    ]
    # the kicking leg: thigh forward, knee
    L = [(0, 0, 0), (16, 0, 0), (28, -46, 66), (34, 66, 4), (40, 82, 0), (52, 26, 30), (60, 0, 0), (124, 0, 0)]
    P = Pose(arm, "fin_custom_kick", n)
    for f in range(n + 1):
        th, kn = keyed(L, f)
        wob = math.sin((f - 36) / 5 * math.pi) * bell(f, 36, 60)
        step = bell(f, 16, 26)
        fan(f, K, P, dict(side=wob * 6, lo=wob * 14, ro=-wob * 14, across=.02 * ease((f - 16) / 10) * (1 - ease((f - 54) / 12))), up=step * .02 + bell(f, 33, 42) * .025,
            legsx={"L": step * .4})
        pb = arm.pose.bones                                                       # the leg that swings has a pose of its own
        for bone, ang in (("Fin_Bone_Thigh_R", -D(th)), ("Fin_Bone_Leg_R", D(kn))):
            if th or kn:
                pb[bone].rotation_quaternion = P.world_rot(bone, X, ang)
                pb[bone].keyframe_insert("rotation_quaternion", frame=f)
    checks(arm, "Fin_Bone_Foot_R", (0, 28, 34, 40))
    checks(arm, "Fin_Bone_Hand_R", (66, 90))
    return P.act

def spun(S, f):
    """Turning on the spot: (frame, degrees), + is to its right."""
    return -keyed(S, f)[0]

def shoot(arm):
    """Basketball. Picks the ball up from by its right foot (f16), bounces it once at its side (f34), turns to the hoop over its right
    shoulder, dips (f50), and up it goes (lets go f58). Watches it, on tiptoe, leaning to help it in (f66-84). It's in: YES (f94)."""
    n = 136
    K = [
        (0,   12,  -6, -14,  12,  -6, -14,  2,  0,  -4,   0,  0,  .12),
        (15,   6, -52, -12,  22, -40, -12, 24,  8,  12,  10,  4,  .66),    # got it
        (27,  -8, -62, -58,  -8, -62, -58,  0,  0,   4,   4,  0,  .10),
        (34,  -6, -50, -30,  -6, -50, -30,  8,  0,  16,   4,  0,  .34),    # bounce
        (42,  -8, -66, -62,  -8, -66, -62,  0,  0,  -8,  10,  0,  .10),
        (51,  -6, -84, -70,  -6, -84, -70,  9,  0, -12,  10,  0,  .62),    # and...
        (58,   8,-158, -18,   8,-158, -18, -8,  0, -20,  10,  0, -.40),
        (68,  12,-150,  -8,  12,-150,  -8, -6,  0, -18,  10,  0, -.34),
        (76,  34, -70, -40,  34, -70, -40, -2,-10, -14,  10,-12, -.24),    # go on
        (86,  34, -70, -40,  34, -70, -40, -2, 10, -14,  10, 12, -.24),
        (94, 124,  -4, -10, 124,  -4, -10,-10,  0, -18,   0,  0, -.20),    # YES
        (112,118,  -4, -10, 118,  -4, -10, -8,  0, -14,   0,  0,  .08),
        (136, 12,  -6, -14,  12,  -6, -14,  2,  0,  -4,   0,  0,  .12),
    ]
    S = [(0, 0), (27, 0), (42, 34), (50, 78), (88, 78), (98, 0), (136, 0)]
    P = Pose(arm, "fin_custom_shoot", n)
    for f in range(n + 1):
        fan(f, K, P, dict(spin=spun(S, f)), up=bell(f, 53, 67) * .13 + bell(f, 88, 102) * .11 + bell(f, 102, 112) * .05)
    for b in "LR": checks(arm, f"Fin_Bone_Hand_{b}", (15, 27, 34, 42, 51, 58))
    return P.act

def throw(arm):
    """A long pass, or a pitch. Scoops the ball up from by its right foot (f14), paw back behind its ear with the other one pointing (f30),
    and lets fly (f42). Then a paw over its eyes to see how far that went (f66-96)."""
    n = 118
    K = [
        (0,   12,  -6, -14,  12,  -6, -14,  2,  0,  -4,   0,  0,  .12),
        (14,  24, -20, -20,  24, -34, -10, 24, 10,  12,  10,  4,  .66),    # got it
        (28,  30, -84, -10,  96,  26, -76, -8, -8,  -4,   0, -4,  .06),    # back...
        (36,  26, -92,  -6, 100,  38, -84,-13,-10,  -8,   0, -6,  .02),
        (42,  50,  10, -20,  62,-112, -14, 12,  6,   2,   0,  4, -.10),    # and there it goes
        (49,  56,  30, -30,  -6, -56, -20, 24,  8,   0,   0,  6,  .38),
        (60,  30,   0, -20,  20, -20, -20,  4,  0, -12,   0,  0,  .10),
        (68,  12,  -6, -14,  58, -78, -66, -2,  2, -14,   8,  4, -.10),
        (96,  12,  -6, -14,  58, -78, -66, -2,  2, -14,  -8, -4, -.10),
        (118, 12,  -6, -14,  12,  -6, -14,  2,  0,  -4,   0,  0,  .12),
    ]
    S = [(0, 0), (16, 0), (30, 38), (36, 40), (43, -14), (50, -20), (64, 0), (118, 0)]
    P = Pose(arm, "fin_custom_throw", n)
    for f in range(n + 1):
        lift = bell(f, 24, 42)                                                     # the front foot comes up for it
        fan(f, K, P, dict(spin=spun(S, f)), up=bell(f, 40, 48) * .03, legsx={"L": lift * .55})
    checks(arm, "Fin_Bone_Hand_R", (14, 28, 36, 42, 49)); checks(arm, "Fin_Bone_Hand_L", (28, 36))
    return P.act

def swing(arm):
    """At bat. Two paws by its right shoulder, bat up, waggling it (f12-36), a little step, and swings right round (meets the ball f44, bat over
    its left shoulder f52). Lets it down, and looks up after the ball with a paw over its eyes (f68-100)."""
    n = 124
    K = [
        (0,   12,  -6, -14,  12,  -6, -14,  2,  0,  -4,   0,  0,  .12),
        (12, -42, -78, -26,  30, -56, -92,  6,  4,   0, -12, -4,  .34),    # ready
        (34, -42, -78, -26,  30, -56, -92,  6,  4,   0, -12, -4,  .38),
        (39, -46, -74, -34,  38, -44, -98,  4,  8,   0, -14, -6,  .44),
        (44,   8, -74,  -8,  -8, -74,  -8,  4,  0,   4,   0,  0,  .16),    # crack
        (52,  42, -86, -80, -48, -92, -36, -4, -6,  -8,  10,  4,  .04),
        (62,  38, -76, -80, -44, -82, -36, -4, -4, -14,  10,  4,  .04),
        (70,  58, -78, -66,  14,  -8, -14, -2, -2, -16,  -6, -4, -.10),    # look at it go
        (100, 58, -78, -66,  14,  -8, -14, -2, -2, -16,   8,  4, -.10),
        (124, 12,  -6, -14,  12,  -6, -14,  2,  0,  -4,   0,  0,  .12),
    ]
    S = [(0, 0), (12, 26), (34, 26), (39, 38), (44, 0), (52, -46), (62, -40), (72, 0), (124, 0)]
    P = Pose(arm, "fin_custom_swing", n)
    for f in range(n + 1):
        wag = math.sin((f - 12) / 6 * math.pi) * bell(f, 12, 36)
        fan(f, K, P, dict(spin=spun(S, f), side=wag * 3, re=wag * 6, cr=abs(wag) * .06), up=bell(f, 42, 50) * .02, legsx={"L": bell(f, 34, 43) * .5})
    for b in "LR": checks(arm, f"Fin_Bone_Hand_{b}", (12, 34, 39, 44, 52, 62))
    return P.act

def slap(arm):
    """A slap shot. Leans over its stick (f12), taps the ice twice (f18, f26), winds up to its left (f38), and hits it away past its right side
    (f46). Slides after it a little on one skate, sees it go in, and up goes the stick: YES (f72)."""
    n = 122
    K = [
        (0,   12,  -6, -14,  12,  -6, -14,  2,  0,  -4,   0,  0,  .12),
        (12,  10, -44, -20,   2, -34, -12, 16,  6,   8,  12,  2,  .42),
        (28,  10, -44, -20,   2, -34, -12, 16,  6,   8,  12,  2,  .42),
        (38,  76, -46, -30, -34, -70, -20,  6, -8,   2,  14, -4,  .20),    # winds up
        (46, -14, -46, -10,  34, -30,  -8, 20,  8,   4,  12,  4,  .56),    # bang
        (54, -46, -84, -10,  78, -40, -10,  2,  6,  -8,  14,  2,  .10),
        (64, -30, -74, -10,  60, -44, -10,  2,  2, -10,  14,  0,  .10),
        (72,  34, -40, -40, 132,  -8,  -8, -9,  0, -16,   0,  0, -.20),    # YES
        (98,  34, -40, -40, 126,  -8,  -8, -7,  0, -14,   0,  6,  .06),
        (122, 12,  -6, -14,  12,  -6, -14,  2,  0,  -4,   0,  0,  .12),
    ]
    S = [(0, 0), (12, 24), (28, 24), (38, 6), (46, 40), (54, 74), (64, 70), (74, 0), (122, 0)]
    P = Pose(arm, "fin_custom_slap", n)
    for f in range(n + 1):
        tap = bell(f, 15, 21) + bell(f, 23, 29)
        fan(f, K, P, dict(spin=spun(S, f), rf=tap * 10, lf=tap * 8), up=bell(f, 66, 80) * .12 + bell(f, 82, 94) * .06, legsx={"R": bell(f, 48, 66) * .5})
    for b in "LR": checks(arm, f"Fin_Bone_Hand_{b}", (12, 38, 46, 54, 72))
    return P.act

def cantlook(arm):
    """Can't watch. Both paws over its eyes (f12-60), one comes down to peep (f64-92), no, no, back up (f96-128), and a deep breath (f140)."""
    n = 168
    K = [
        (0,   12,  -6, -14,  12,  -6, -14,  2,  0,  -4,   0,  0,  .12),
        (6,   30, -30, -30,  30, -30, -30, -6,  0, -10,   0,  0, -.06),    # oh no
        (14, -30,-100, -46, -30,-100, -46,  9,  0,  10,   0,  0,  .46),
        (58, -30,-100, -46, -30,-100, -46, 10,  0,  11,   0,  0,  .48),
        (68, -30,-100, -46,   0, -72, -62,  2, -5,  -2, -14, -8,  .28),    # is it safe
        (90, -30,-100, -46,   0, -72, -62,  2, -5,  -2,  12, -8,  .28),
        (97, -30,-100, -46, -30,-100, -46, 13,  0,  14,   0,  0,  .62),    # it is not
        (128,-30,-100, -46, -30,-100, -46, 12,  0,  12,   0,  0,  .55),
        (142,  6, -30, -40,   6, -30, -40, -6,  0,  -9,   0,  0, -.05),
        (152,  6, -30, -40,   6, -30, -40,  6,  0,   3,   0,  0,  .20),
        (168, 12,  -6, -14,  12,  -6, -14,  2,  0,  -4,   0,  0,  .12),
    ]
    P = Pose(arm, "fin_custom_cantlook", n)
    for f in range(n + 1):
        brr = math.sin(f / 1.5 * math.pi) * (bell(f, 16, 58) + bell(f, 98, 130))
        rock = math.sin((f - 14) / 11 * math.pi) * (bell(f, 14, 60) + bell(f, 97, 130))
        fan(f, K, P, dict(side=rock * 6 + brr * .8, tilt=brr * 1.2, cr=abs(rock) * .08))
    for b in "LR": checks(arm, f"Fin_Bone_Hand_{b}", (30, 80, 110))
    return P.act

CLAPS = [30, 42, 54, 66, 78, 90, 102]
def applaud(arm):
    """Claps them off, whatever the score: paws up in front of it, seven claps, the last ones the hardest, and a nod (f118-134)."""
    n = 144
    K = [
        (0,   12,  -6, -14,  12,  -6, -14,  3,  0,   5,   0,  0,  .16),
        (12,   8,  -6, -14,   8,  -6, -14,  8,  0,  12,   0,  0,  .24),    # a breath
        (24,   4, -92, -22,   4, -92, -22, -4,  0,  -8,   0,  0,  .06),
        (106,  4, -96, -22,   4, -96, -22, -5,  0, -10,   0,  0,  .04),
        (118, 10, -30, -40,  10, -30, -40,  2,  0,  -2,   0,  0,  .12),
        (124, 10, -30, -40,  10, -30, -40,  6,  0,  10,   0,  0,  .16),
        (132, 10, -20, -30,  10, -20, -30,  2,  0,  -4,   0,  0,  .12),
        (144, 12,  -6, -14,  12,  -6, -14,  3,  0,   5,   0,  0,  .16),
    ]
    P = Pose(arm, "fin_custom_applaud", n)
    for f in range(n + 1):
        on = ease((f - 20) / 8) * (1 - ease((f - 103) / 8))
        apart = abs(math.sin((f - 30) / 12 * math.pi)) ** .7                       # shut on every clap
        hit = sum(max(0, 1 - abs(f - c) / 3) for c in CLAPS)
        out = (apart * 62 - 36) * on
        fan(f, K, P, dict(lo=out, ro=out, turn=math.sin((f - 24) / 80 * 2 * math.pi) * 12 * on, cr=hit * .10, tilt=math.sin((f - 30) / 24 * math.pi) * 4 * on))
    for b in "LR": checks(arm, f"Fin_Bone_Hand_{b}", (30, 36, 42))
    return P.act

def knit(arm):
    """Sat in the grass, knitting: small quick needles, head on one side (f0-92), then it holds the thing up to see how long it's got
    (f100-134), nods, and carries on. Loops."""
    n = 168
    K = [
        (0,    2, -52, -56,   2, -52, -56, 10,  0,  15,   0,  4, 0),
        (48,   2, -52, -56,   2, -52, -56, 10,  0,  15,   0, -5, 0),
        (92,   2, -52, -56,   2, -52, -56, 10,  0,  15,   0,  4, 0),
        (104, 20, -96, -14,  20, -96, -14, -6,  0,  -8,   0,  9, 0),
        (134, 20, -96, -14,  20, -96, -14, -6,  0,  -8,   0, -9, 0),
        (150,  2, -52, -56,   2, -52, -56, 10,  0,  15,   0,  0, 0),
        (168,  2, -52, -56,   2, -52, -56, 10,  0,  15,   0,  4, 0),
    ]
    P = Pose(arm, "fin_custom_knit", n)
    for f in range(n + 1):
        busy = (1 - ease((f - 92) / 8)) + ease((f - 148) / 8)
        a = sin(f / 12) * busy
        nod = math.sin((f - 118) / 8 * math.pi) * bell(f, 118, 134)
        fan(f, K, P, dict(lf=a * 7, rf=-a * 7, lo=cos(f / 12) * 4 * busy, ro=cos(f / 12) * 4 * busy, hd=nod * 5 + a * .8, sq=sin(f / 42) * .008), seat=sin(f / 84) * .5)
    for b in "LR": checks(arm, f"Fin_Bone_Hand_{b}", (0, 120))
    return P.act

def sneeze(arm):
    """Something tickles. Its nose goes up (f10-40): ah... ah... (f46) and it all goes off at once (f52), up off its feet and back a step.
    Stands there wondering who did that (f66-88), and rubs its nose (f94-116)."""
    n = 128
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt, crouch, back
        (0,    10,   0, -10,  10,   0, -10,   2,  -4,   0,  0, .10, 0),
        (14,   16, -14, -30,  16, -14, -30,  -5, -13,   0,  4, .02, 0),     # ah
        (22,   14, -10, -24,  14, -10, -24,  -1,  -6,   0,  2, .12, 0),
        (34,   30, -30, -60,  30, -30, -60,  -9, -21,   0, -5, -.22, 0),    # aah
        (39,   28, -28, -56,  28, -28, -56,  -7, -17,   0, -4, -.15, 0),
        (48,   56, -30, -60,  56, -30, -60, -16, -31,   0,  0, -.50, 0),    # aaah
        (53,   84,  46, -10,  84,  46, -10,  30,   8,   0,  0, .90, .05),   # CHOO
        (60,   70,  38, -10,  70,  38, -10,  26,   7,   0,  0, .80, .09),
        (68,   18,   6, -10,  18,   6, -10,  -3, -10,   0,  0, .06, .08),
        (76,   14,   0, -10,  14,   0, -10,  -1,  -5,  26,  6, .10, .08),   # who was that?
        (88,   14,   0, -10,  14,   0, -10,  -1,  -5, -26, -6, .10, .07),
        (97,   10,   0, -10, -30, -96, -58,   5,   6,   0,  5, .16, .05),   # wipes its nose
        (114,  10,   0, -10, -30, -96, -58,   5,   6,   0,  5, .16, .02),
        (128,  10,   0, -10,  10,   0, -10,   2,  -4,   0,  0, .10, 0),
    ]
    P = Pose(arm, "fin_custom_sneeze", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, nod, turn, tilt, cr, back = keyed(K, f)
        cp, hop = max(cr, 0), bell(f, 50, 60) * .09
        quiver = math.sin(f / 1.4 * math.pi) * bell(f, 36, 51)
        rub = math.sin((f - 96) / 3.2 * math.pi) * bell(f, 94, 117) ** .5 if 94 < f < 117 else 0
        after = math.sin((f - 54) / 3 * math.pi) * bell(f, 53, 72)
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(lo)), (X, D(lf))], "Fin_Bone_ForeArm_L": [(X, D(le))],
            "Fin_Bone_UpperArm_R": [(Y, D(ro) + rub * D(8)), (X, D(rf))], "Fin_Bone_ForeArm_R": [(X, D(re))],
            "Fin_Bone_Spine001": [(X, D(sp) + quiver * D(1))],
            "Fin_Bone_Head": [(X, D(nod) + quiver * D(1.6) + after * D(4)), (Z, D(turn) + rub * D(4)), (Y, D(tilt) + rub * D(3))],
            "Fin_Bone_Belly_001": [(X, after * D(8))],
            **legs(cp + hop * 5),
        }
        for s in "LR": rots[f"Fin_Bone_Ankle_{s}"] = [(X, -cp * D(28) - min(cr, 0) * D(60))]
        sq = 1 - cp * .10 - min(cr, 0) * .22 + after * .02
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((0, back, hop - cp * .065 - min(cr, 0) * .07))}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_R", (48, 54, 105)); checks(arm, "Fin_Bone_Foot_L", (48, 55, 80))
    return P.act

def hum(arm):
    """A tune in its head. Paws behind its back, it sways from foot to foot and nods along (f12-150), gets carried away and twirls (f96-122),
    and remembers it isn't alone (f156)."""
    n = 184
    K = [  # frame, arms out, fwd, fore, spine, nod, turn, tilt, how much it sways, crouch
        (0,    10,   0, -10,   2,  -4,   0,  0, 0, .10),
        (14,   16,  44, -34,  -3,  -7,   0,  0, 1, .10),    # behind its back
        (90,   16,  44, -34,  -3,  -7,   0,  0, 1, .10),
        (98,   40,  10, -10,   2,   0,   0,  0, .2, .50),
        (108,  84,   0,  -8,  -4, -10,   0,  8, 0, -.30),   # round it goes
        (122,  62,  -6, -10,   4,   2,   0, -4, 0, .55),
        (132,  50, -16, -20,  -2,  -8,   0,  0, 1, .10),    # and on
        (150,  50, -16, -20,  -2,  -8,   0,  0, 1, .10),
        (158,   8,  -6, -14,  -4,  -4,   0,  0, 0, .02),    # oh. hello.
        (168,  -8, -44, -60,   6,   6,  -8, 10, 0, .22),    # shuffles, shy
        (174,  -8, -44, -60,   6,   6,  -8, 10, 0, .22),
        (184,  10,   0, -10,   2,  -4,   0,  0, 0, .10),
    ]
    P = Pose(arm, "fin_custom_hum", n)
    for f in range(n + 1):
        out, fwd, fore, sp, nod, turn, tilt, much, cr = keyed(K, f)
        s = math.sin(f / 15 * math.pi) * much                                   # one step a second
        beat = abs(math.cos(f / 15 * math.pi)) * much
        cp = max(cr, 0)
        rots = {
            "Fin_Bone_UpperArm_L": [(Y, -D(out) + s * D(4)), (X, D(fwd))], "Fin_Bone_ForeArm_L": [(X, D(fore)), (Y, D(18) * min(1, max(0, fwd / 44)))],
            "Fin_Bone_UpperArm_R": [(Y, D(out) + s * D(4)), (X, D(fwd))], "Fin_Bone_ForeArm_R": [(X, D(fore)), (Y, -D(18) * min(1, max(0, fwd / 44)))],
            "Fin_Bone_Pelvis": [(Y, s * D(6)), (Z, D(360) * ease((f - 98) / 22) if f < 121 else 0)],
            "Fin_Bone_Spine001": [(X, D(sp)), (Y, -s * D(3)), (Z, s * D(6))],
            "Fin_Bone_Head": [(X, D(nod) + beat * D(5)), (Z, D(turn)), (Y, D(tilt) + s * D(9))],
            "Fin_Bone_Belly_001": [(X, beat * D(3))],
            **legs(cp, {"L": max(0, s) * .35, "R": max(0, -s) * .35}),
        }
        for k in "LR": rots[f"Fin_Bone_Ankle_{k}"] = [(X, -cp * D(28) - min(cr, 0) * D(60))]
        sq = 1 - cp * .10 - min(cr, 0) * .15 + (beat - .5 * much) * .025
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((s * .035, 0, -cp * .065 - min(cr, 0) * .06 + bell(f, 101, 120) * .05))}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (30, 108, 170)); checks(arm, "Fin_Bone_Foot_L", (8, 30, 110))
    return P.act

def plop(arm):
    """Sits itself down in the grass with a bump (f16-26), leans back on its paws and swings its feet (f40-130), looks about, pats the ground beside it
    for you (f136-160), then rocks forward and hops up (f176-196)."""
    n = 212
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt     (sitting)
        (0,    40, -30, -10,  40, -30, -10,  8,   2,   0,   0),
        (24,   70, -10, -10,  70, -10, -10, 10,   8,   0,   0),   # bump
        (32,   60, -10, -10,  60, -10, -10, -2, -10,   0,   0),
        (46,   30,  42,   4,  30,  42,   4, -12, -9,   0,   6),   # leans back
        (78,   30,  42,   4,  30,  42,   4, -12, -13, 22,   8),
        (104,  30,  42,   4,  30,  42,   4, -12, -13, -22, -8),
        (128,  30,  42,   4,  30,  42,   4, -11, -8,   0,   0),
        (138,  58, -14,  -6,  26,  34,   0,  0,   4,  24,  10),   # here, next to me
        (158,  58, -14,  -6,  26,  34,   0,  0,   0,  10,  12),
        (170,  24, -60, -10,  24, -60, -10, -14, -8,   0,   0),   # and...
        (180,  34, -80, -10,  34, -80, -10, 30,  -6,   0,   0),   # up
        (212,  10,   0, -10,  10,   0, -10,  2,  -4,   0,   0),
    ]
    stood = sat(10, 0, -10, 10, 0, -10, 2, -4)
    P = Pose(arm, "fin_custom_plop", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, nod, turn, tilt = keyed(K, f)
        swing = math.sin(f / 11 * math.pi) * bell(f, 38, 134) ** .5 if 38 < f < 134 else 0
        pat = (bell(f, 138, 145) + bell(f, 146, 153)) * 16
        down = sat(lo + pat, lf, le, ro, rf, re, sp, nod, turn, tilt + swing * 2, swing * 2.2)
        u = ease((f - 6) / 17) * (1 - ease((f - 178) / 14))
        cr = .10 + bell(f, 0, 24) * .55 + bell(f, 188, 206) * .4
        up = {**down, **legs(cr)} if 0 < u else {**stood, **legs(cr)}
        a = ease(f / 10) * (1 - ease((f - 192) / 20))                                      # its own way of standing, at either end
        rots = between(between({**stood, **legs(cr)}, up, a), down, u)
        bump = bell(f, 22, 34)
        sq = 1 - bump * .13 + bell(f, 180, 194) * .08 - bell(f, 192, 206) * .05
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((0, 0, lerp(-cr * .065, -SEAT, u) + bell(f, 28, 36) * .02 + bell(f, 180, 196) * .10))}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (24, 60, 145)); checks(arm, "Fin_Bone_Foot_L", (0, 60, 190, 212)); checks(arm, "Fin_Bone_Pelvis", (0, 60, 212))
    return P.act

def upright(lo, lf, le, ro, rf, re, sp, nod, turn, tilt, cr, extra=None, hip=0.0):
    """Standing, however it is asked to. Below 0 it goes up on its toes."""
    cp = max(cr, 0)
    r = {
        "Fin_Bone_UpperArm_L": [(Y, -D(lo)), (X, D(lf))], "Fin_Bone_ForeArm_L": [(X, D(le))],
        "Fin_Bone_UpperArm_R": [(Y, D(ro)), (X, D(rf))], "Fin_Bone_ForeArm_R": [(X, D(re))],
        "Fin_Bone_Pelvis": [(Y, D(hip))],
        "Fin_Bone_Spine001": [(X, D(sp)), (Z, D(turn) * .3), (Y, -D(hip) * .5)],
        "Fin_Bone_Head": [(X, D(nod)), (Z, D(turn)), (Y, D(tilt))],
        **legs(cp, extra),
    }
    for k in "LR": r[f"Fin_Bone_Ankle_{k}"] = [(X, -cp * D(28) - min(cr, 0) * D(60))]
    return r

def stood(P, f, rots, cr, up=0.0, x=0.0, y=0.0, sq=0.0):
    """Keys it with its feet on the ground, and a body that gives a little."""
    q = 1 - max(cr, 0) * .10 - min(cr, 0) * .18 + sq
    P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((x, y, up - max(cr, 0) * .065 - min(cr, 0) * .07))}, scales={"Fin_Bone_Spine001": (1 + (1 - q) * .6, 1, q)})

def march(arm):
    """Off it goes on the spot, knees up, eight proud steps of 12 frames (feet land f20, f32 ... f104), stamps to a halt (f114), salutes (f124-148),
    and stands there with its paws on its hips and its chest out (f156-176)."""
    n = 190
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt, crouch, how much it marches
        (0,    10,   0, -10,  10,   0, -10,   2,  -4,  0,  0, .10, 0),
        (8,    16,   0, -40,  16,   0, -40,  -6, -10,  0,  0, .04, .4),
        (16,   16,   0, -52,  16,   0, -52,  -7, -11,  0,  0, .04, 1),
        (54,   16,   0, -52,  16,   0, -52,  -7, -11, 12,  0, .04, 1),
        (92,   16,   0, -52,  16,   0, -52,  -7, -11, -8,  0, .04, 1),
        (106,  12,   0, -20,  12,   0, -20,  -5,  -8,  0,  0, .04, .7),
        (114,   8,   6,  -4,   8,   6,  -4,  -4,  -6,  0,  0, .26, 0),    # halt!
        (119,   6,   4,  -4,   6,   4,  -4,  -8, -10,  0,  0, -.10, 0),
        (126,   6,   4,  -4,  -10, -108, -44, -8, -10,  0, -9, -.06, 0),   # salute
        (146,   6,   4,  -4,  -10, -108, -44, -8, -10,  0, -9, -.06, 0),
        (151,   8,   0,  -8,  40, -40, -30,  -3,  -6,  0,  0, .14, 0),
        (159,  52,  20, -78,  52,  20, -78, -10, -13,  0,  7, -.12, 0),   # look at that
        (176,  52,  20, -78,  52,  20, -78, -10, -13,  0, -5, -.12, 0),
        (190,  10,   0, -10,  10,   0, -10,   2,  -4,  0,  0, .10, 0),
    ]
    P = Pose(arm, "fin_custom_march", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, nod, turn, tilt, cr, much = keyed(K, f)
        s = math.sin((f - 8) / 12 * math.pi) * much                    # left knee, right knee
        air = abs(s)
        land = (1 - abs(math.sin((f - 8) / 12 * math.pi))) ** 2 * much
        rots = upright(lo, lf + s * 46, le, ro, rf - s * 46, re, sp, nod + land * 5, turn, tilt - s * 4, cr + land * .16, {"L": max(0, s) * 1.15, "R": max(0, -s) * 1.15}, hip=s * 3)
        rots["Fin_Bone_Spine001"].append((Z, s * D(7)))
        rots["Fin_Bone_Belly_001"] = [(X, land * D(4))]
        stood(P, f, rots, cr + land * .16, up=air * .035 + bell(f, 107, 115) * .03, sq=air * .02 - bell(f, 113, 120) * .05)
    checks(arm, "Fin_Bone_Hand_R", (14, 26, 136, 166)); checks(arm, "Fin_Bone_Foot_L", (14, 20, 26, 114))
    return P.act

HOLD = (-24, -56, -58, -24, -56, -58)          # a mug, in both paws, in its lap
def cosy(arm):
    """Sat down with something warm in its paws. Rocks a little, wriggles its toes, looks at you now and then. Loops."""
    n = 150
    K = [  # frame, spine, nod, turn, tilt
        (0,    2,   5,   0,  5),
        (36,   0,   3,   6,  7),
        (62,  -3,  -7,   0, -4),    # still here?
        (92,  -3,  -7,   0, -4),
        (116,  2,   6,  -6,  0),
        (150,  2,   5,   0,  5),
    ]
    P = Pose(arm, "fin_custom_cosy", n)
    for f in range(n + 1):
        sp, nod, turn, tilt = keyed(K, f)
        br, rock = sin(f / n * 3), sin(f / n * 2)
        r = sat(*HOLD, sp - br * 1.2, nod, turn, tilt + rock * 2, sin(f / n * 6) * .5)
        r["Fin_Bone_Belly_001"] = [(X, br * D(2.5))]
        sq = 1 + br * .013
        P.key(f, r, locs={"Fin_Bone_Pelvis": Vector((rock * .008, 0, -SEAT))}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (0, 75)); checks(arm, "Fin_Bone_Hand_R", (0,)); checks(arm, "Fin_Bone_Head", (0,))
    return P.act

def cocoa(arm):
    """Still sat. Smells it (f14), blows on it twice (f34, f54), sips (f78-104), and there it goes, all the way down to its toes (f118).
    Then it looks at you, and pats the grass beside it, twice (f150, f160)."""
    n = 220
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt
        (0,   -24, -56, -58, -24, -56, -58,  2,   5,   0,  5),
        (14,  -26, -74, -60, -26, -74, -60,  8,  12,   0,  0),    # mmm
        (24,  -26, -72, -58, -26, -72, -58,  1,   0,   0,  4),
        (34,  -26, -72, -58, -26, -72, -58,  9,  12,   0,  0),    # fff
        (44,  -26, -72, -58, -26, -72, -58,  0,  -1,   0, -4),
        (54,  -26, -72, -58, -26, -72, -58,  9,  12,   0,  0),    # fff
        (64,  -26, -74, -58, -26, -74, -58,  2,   4,   0,  0),
        (78,  -30, -98, -56, -30, -98, -56, -4,  -9,   0,  0),    # sip
        (104, -30, -100, -56, -30, -100, -56, -8, -15, 0,  0),
        (118, -24, -60, -58, -24, -60, -58,  5,   3,   0,  8),    # ahh
        (136, -24, -60, -58, -24, -60, -58,  3,   2,   0, -5),
        (146,  58, -14,  -6, -20, -58, -60, -1,  -3,  26, 10),    # come and sit
        (166,  58, -14,  -6, -20, -58, -60, -1,  -5,  12, 12),
        (184,  30, -30, -30, -20, -58, -60, -3,  -8,   0, 10),
        (200, -24, -56, -58, -24, -56, -58,  0,  -4,   0,  7),
        (220, -24, -56, -58, -24, -56, -58,  2,   5,   0,  5),
    ]
    P = Pose(arm, "fin_custom_cocoa", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, nod, turn, tilt = keyed(K, f)
        pat = (bell(f, 146, 153) + bell(f, 156, 163)) * 18
        warm = math.sin((f - 108) / 3 * math.pi) * bell(f, 107, 128)
        r = sat(lo + pat, lf, le, ro, rf, re, sp, nod, turn, tilt + warm * 2.5, warm * 1.6)
        r["Fin_Bone_Belly_001"] = [(X, warm * D(4))]
        sq = 1 + bell(f, 22, 34) * .03 + bell(f, 42, 54) * .03 - bell(f, 106, 124) * .05
        P.key(f, r, locs={"Fin_Bone_Pelvis": Vector((0, 0, -SEAT + abs(warm) * .008))}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (34, 90, 150)); checks(arm, "Fin_Bone_Hand_R", (90, 150)); checks(arm, "Fin_Bone_Head", (90,))
    return P.act

def nod(arm):
    """Trying very hard to stay awake. Down goes its head (f10-56), jerks up again (f61): wasn't asleep! Looks left, looks right (f74-98). And over it
    goes, sideways this time (f112-154), catches itself with one foot (f159), and gives you a small, found-out wave (f176-196)."""
    n = 214
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt, crouch, lean over
        (0,    10,   0, -10,  10,   0, -10,   2,  -4,   0,  0, .10, 0),
        (22,    8,  -6, -10,   8,  -6, -10,   8,  12,   0,  4, .16, 1),
        (30,    8,  -6, -10,   8,  -6, -10,   6,   6,   0,  3, .14, 1),     # no...
        (56,    6, -14,  -8,   6, -14,  -8,  20,  34,   0,  8, .36, 3),
        (62,   44, -20, -30,  44, -20, -30,  -8, -18,   0,  0, -.28, 0),    # WHAT
        (69,   20,  -6, -20,  20,  -6, -20,  -2,  -7,   0,  0, .12, 0),
        (78,   12,   0, -14,  12,   0, -14,  -1,  -5,  28,  4, .10, 0),
        (88,   12,   0, -14,  12,   0, -14,  -1,  -5, -28, -4, .10, 0),
        (98,   12,   0, -14,  12,   0, -14,  -2,  -7,   0,  0, .10, 0),
        (122,   8,  -4, -10,   8,  -4, -10,   6,  10,   0, 12, .16, 6),
        (130,   8,  -4, -10,   8,  -4, -10,   4,   6,   0,  8, .14, 5),
        (154,   4,  -8,  -8,  16,  -8,  -8,  12,  24,   4, 26, .30, 19),    # timber
        (160,  70, -10, -10,  84, -20, -10,  -4, -12,   0, -8, .46, -5),    # caught it
        (170,  20,  -4, -14,  20,  -4, -14,   0,  -4,   0,  0, .12, 0),
        (180,  -6, -40, -50,  70, -60, -76,   4,   2,  -4,  9, .18, 0),     # hello
        (196,  -6, -40, -50,  70, -60, -76,   4,   2,  -4,  9, .18, 0),
        (214,  10,   0, -10,  10,   0, -10,   2,  -4,   0,  0, .10, 0),
    ]
    P = Pose(arm, "fin_custom_nod", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, hd, turn, tilt, cr, over = keyed(K, f)
        wave = math.sin((f - 178) / 4 * math.pi) * bell(f, 178, 198) ** .5 if 178 < f < 198 else 0
        breath = math.sin(f / 26 * math.pi) * (bell(f, 6, 60) + bell(f, 104, 156))
        rots = upright(lo, lf, le, ro + wave * 9, rf, re + wave * 5, sp + breath * 1.5, hd, turn, tilt, cr, {"R": bell(f, 150, 161) * .5}, hip=over)
        rots["Fin_Bone_Belly_001"] = [(X, breath * D(4))]
        stood(P, f, rots, cr, up=bell(f, 57, 67) * .05, x=over * .0028, sq=breath * .015)
    checks(arm, "Fin_Bone_Hand_R", (56, 186)); checks(arm, "Fin_Bone_Head", (0, 56, 154)); checks(arm, "Fin_Bone_Foot_L", (0, 154))
    return P.act

def welcome(arm):
    """Looking the other way (f0-14). Is that... (f20)? It IS (f28)! Two great big jumps (off f36-50 and f58-72), arms out as wide as they go (f82-116),
    and it hugs the air as if you were in it (f124-156)."""
    n = 184
    HOPS = ((36, 50, .24), (58, 72, .30))
    K = [  # frame, arms out, fwd, fore, spine, nod, turn, tilt, crouch
        (0,    10,   0, -10,   2,  -4,   0,  0, .10),
        (10,   10,   0, -12,   0,  -8, -32, -6, .08),    # la la
        (16,   10,   0, -12,   0,  -8, -30, -6, .08),
        (21,   14, -10, -22,   4,   0,   8,  4, .16),    # hm?
        (28,   40, -40, -66,  -9, -15,   0,  0, -.30),   # YOU
        (34,   30,  34, -14,  18, -14,   0,  0, .90),
        (43,  122, -50,   0, -10, -20,   0,  0, .0),
        (54,   46,  30, -14,  16, -14,   0,  0, .85),
        (65,  134, -56,   0, -12, -22,   0,  0, .0),
        (75,   60, -10, -14,  12,  -4,   0,  0, .80),
        (84,   88, -44,  -4,  -5, -13,   0,  8, .02),    # come here
        (100,  88, -44,  -4,  -5, -13,   0, -8, .02),
        (114,  92, -40,  -4,  -7, -15,   0,  6, -.04),
        (126, -34, -66, -56,   8,   7,   0,  9, .22),    # mmmf
        (140, -36, -66, -60,   8,   8,   0, -9, .22),
        (154, -34, -66, -56,   8,   7,   0,  9, .22),
        (184,  10,   0, -10,   2,  -4,   0,  0, .10),
    ]
    P = Pose(arm, "fin_custom_welcome", n)
    for f in range(n + 1):
        out, fwd, fore, sp, hd, turn, tilt, cr = keyed(K, f)
        air = tuck = 0
        for a, b, h in HOPS:
            if a < f < b: u = (f - a) / (b - a); air = 4 * u * (1 - u) * h; tuck = bell(f, a, b)
        eee = math.sin((f - 80) / 3 * math.pi) * bell(f, 78, 120)
        sway = math.sin((f - 118) / 14 * math.pi) * bell(f, 118, 170) ** .5 if 118 < f < 170 else 0
        rots = upright(out + eee * 6, fwd, fore, out - eee * 6, fwd, fore, sp, hd, turn, tilt + eee * 2, cr + tuck * .25 + abs(eee) * .10, hip=sway * 5 + eee * 2)
        rots["Fin_Bone_Belly_001"] = [(X, eee * D(4) + bell(f, 72, 82) * D(9))]
        stood(P, f, rots, cr + abs(eee) * .10, up=air + abs(eee) * .012, y=-ease((f - 74) / 20) * .10 * (1 - ease((f - 158) / 24)), sq=tuck * .06 - bell(f, 50, 57) * .05 - bell(f, 72, 80) * .06)
    checks(arm, "Fin_Bone_Hand_L", (28, 43, 95, 140)); checks(arm, "Fin_Bone_Foot_L", (0, 43, 65, 95))
    return P.act

def knock(arm):
    """Tiptoes up to the glass (steps f8-40), low down, and peeps up at you (f48). Knock knock (f70, f79). Waits, head on one side.
    Knock knock knock (f112, f120, f128). A little wave (f144-168), and it steps back to give you room (f172-196)."""
    n = 206
    TAPS = (70, 79, 112, 120, 128)
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt, crouch, how near
        (0,    10,   0, -10,  10,   0, -10,   2,  -4,   0,  0, .10, 0),
        (10,   14, -30, -50,  14, -30, -50,  10,  -6,   0,  0, .34, .1),
        (40,   14, -30, -50,  14, -30, -50,  12, -14,   0,  0, .42, 1),
        (50,    4, -30, -56,   4, -40, -60,  14, -28,   0, -7, .70, 1),     # are you in there?
        (62,    4, -30, -56,  14, -92, -40,  12, -24,   0, -4, .56, 1),
        (84,    4, -30, -56,  14, -92, -40,  12, -24,   0, -4, .56, 1),
        (92,    4, -30, -56,  10, -60, -60,  10, -22,   0, 14, .50, 1),     # hm
        (102,   4, -30, -56,  10, -60, -60,  10, -22,   0, 14, .50, 1),
        (109,   4, -30, -56,  14, -96, -38,   8, -20,   0,  0, .36, 1),
        (132,   4, -30, -56,  14, -96, -38,   8, -20,   0,  0, .36, 1),
        (142,  10,  -8, -20, 116, -34, -10,   0, -12,   0,  9, .10, 1),     # hello
        (166,  10,  -8, -20, 116, -34, -10,   0, -12,   0,  9, .10, 1),
        (178,  12, -10, -20,  12, -10, -20,   1,  -8,   0,  0, .14, .6),
        (206,  10,   0, -10,  10,   0, -10,   2,  -4,   0,  0, .10, 0),
    ]
    P = Pose(arm, "fin_custom_knock", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, hd, turn, tilt, cr, near = keyed(K, f)
        tap = max(bell(f, t - 5, t + 4) ** 2 for t in TAPS)
        pull = max(bell(f, t - 9, t - 1) for t in TAPS)
        wave = math.sin((f - 142) / 4 * math.pi) * bell(f, 141, 169) ** .5 if 141 < f < 169 else 0
        step = math.sin((f - 8) / 8 * math.pi) * (bell(f, 7, 42) ** .4 if 7 < f < 42 else 0) + math.sin((f - 170) / 7 * math.pi) * (bell(f, 170, 199) ** .4 if 170 < f < 199 else 0)
        rots = upright(lo, lf, le, ro + wave * 13, rf - tap * 10 + pull * 8, re + tap * 26 - pull * 14, sp + tap * 1.5, hd + tap * 2, turn, tilt - step * 3, cr, {"L": max(0, step) * .45, "R": max(0, -step) * .45}, hip=step * 3 + wave * 2)
        stood(P, f, rots, cr, up=abs(step) * .02, y=-near * 1.0, sq=-tap * .012)
    checks(arm, "Fin_Bone_Hand_R", (66, 70, 120, 154)); checks(arm, "Fin_Bone_Head", (0, 50)); checks(arm, "Fin_Bone_Foot_L", (0, 24, 70))
    return P.act

def breathe(arm):
    """Breathing with you. In for four seconds as its paws float up (f0-120), out for six as they come down (f120-300). Nothing else happens, slowly. Loops."""
    n = 300
    P = Pose(arm, "fin_custom_breathe", n)
    for f in range(n + 1):
        u = ease(f / 120) if f < 120 else 1 - ease((f - 120) / 180)                    # how full it is
        up, wide = u, math.sin(u * math.pi)
        coming = f >= 120
        out = lerp(6, 30, up) + wide * (44 if not coming else 12)                      # up round the sides, down the middle
        fwd = lerp(-24, -150, up) + wide * (18 if not coming else -4)
        fore = lerp(-30, -6, up) - wide * (6 if not coming else 40)
        cr = lerp(.34, -.20, u)
        rots = upright(out, fwd, fore, out, fwd, fore, lerp(4, -8, u), lerp(7, -15, u), 0, sin(f / n) * 2.5, cr)
        rots["Fin_Bone_Belly_001"] = [(X, -u * D(8))]
        stood(P, f, rots, cr, sq=u * .035)
    checks(arm, "Fin_Bone_Hand_L", (0, 60, 120, 200))
    return P.act

def sip(arm):
    """Reaches down beside it for its glass (f12), up (f26), and drinks (f40-86, a gulp every 12). Ahh (f96). Then: hic (f122). Oh. And hic (f146)!
    Laughs at itself, and puts the glass back (f176)."""
    n = 200
    GULPS, HICS = (46, 58, 70, 82), (122, 146)
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt, crouch
        (0,    10,   0, -10,  10,   0, -10,   2,  -4,   0,  0, .10),
        (12,   44, -30,  -6,  14, -10, -20,  12,   8,  28,  4, .62),
        (26,  -26, -62, -56, -26, -62, -56,  -1,  -2,   0,  4, .10),    # got it
        (40,  -30, -98, -56, -30, -98, -56,  -4, -10,   0,  0, .08),
        (62,  -30, -102, -56, -30, -102, -56, -8, -18,  0,  0, .04),
        (86,  -30, -106, -56, -30, -106, -56, -13, -27, 0,  0, -.04),   # to the last drop
        (97,  -24, -58, -58, -24, -58, -58,   5,   0,   0,  7, .22),    # ahh
        (114, -24, -58, -58, -24, -58, -58,   1,  -4,   0, -4, .10),
        (138, -24, -58, -58, -24, -58, -58,   0,  -4,  -8,  6, .10),
        (158, -24, -58, -58, -24, -58, -58,   3,   0,   0,  8, .14),
        (166, -24, -58, -58, -24, -58, -58,   2,  -2,   0,  0, .10),
        (177,  44, -30,  -6,  14, -10, -20,  12,   8,  28,  4, .62),
        (200,  10,   0, -10,  10,   0, -10,   2,  -4,   0,  0, .10),
    ]
    P = Pose(arm, "fin_custom_sip", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, hd, turn, tilt, cr = keyed(K, f)
        gulp = max(bell(f, g - 5, g + 6) for g in GULPS)
        hic = max(bell(f, h - 1, h + 7) for h in HICS)
        gig = math.sin((f - 150) / 2.8 * math.pi) * bell(f, 150, 170)
        rots = upright(lo + hic * 6, lf, le, ro + hic * 6, rf, re, sp - hic * 7, hd - gulp * 3 - hic * 9 + gig * 2, turn, tilt + gig * 2.5, cr, hip=gig)
        rots["Fin_Bone_Belly_001"] = [(X, -gulp * D(5) - hic * D(12) + gig * D(4))]
        stood(P, f, rots, cr, up=hic * .045, sq=hic * .06 + gulp * .012)
    checks(arm, "Fin_Bone_Hand_L", (12, 26, 60, 86, 105)); checks(arm, "Fin_Bone_Hand_R", (60, 105))
    return P.act

def mooncup(arm):
    """Looks up at the moon, goes up on its toes and reaches for it with both paws (f18-52), and it comes (f58)! Brings it down very carefully (f62-88)
    and looks, and looks (f88-138). Then lifts it (f156), lets it go (f160), and watches it all the way home (f160-206)."""
    n = 226
    K = [  # frame, arms out, fwd, fore, spine, nod, turn, tilt, crouch
        (0,    10,   0, -10,   2,  -4,   0,  0, .10),
        (12,   12,  -8, -20,  -4, -20,   0, -5, .10),
        (22,   14, -60, -30,   2, -18,   0,  0, .44),
        (36,   10, -158,  -6, -9, -26,   0,  3, -.44),    # nearly
        (52,    8, -162,  -4, -11, -28,  0, -3, -.56),
        (60,   -8, -156, -14, -9, -26,   0,  0, -.48),    # got you
        (74,  -20, -112, -36,  0, -10,   0,  0, .06),
        (88,  -22, -64, -52,   6,  10,   0,  0, .16),     # oh...
        (106, -22, -64, -52,   8,  13,   0,  9, .20),
        (126, -22, -64, -52,   8,  13,   0, -8, .20),
        (138, -22, -62, -52,   9,  12,   0,  0, .34),
        (152,   2, -146, -10, -7, -22,   0,  0, -.30),    # home you go
        (160,  26, -152,  -4, -9, -26,   0,  0, -.34),
        (182,  34, -96, -20,  -6, -24,   0,  6, .02),
        (204,  14, -30, -26,  -4, -20,   0, -4, .08),
        (226,  10,   0, -10,   2,  -4,   0,  0, .10),
    ]
    P = Pose(arm, "fin_custom_mooncup", n)
    for f in range(n + 1):
        out, fwd, fore, sp, hd, turn, tilt, cr = keyed(K, f)
        strain = math.sin((f - 34) / 3 * math.pi) * bell(f, 32, 58)
        br = math.sin((f - 88) / 12 * math.pi) * bell(f, 86, 140)
        rots = upright(out, fwd + strain * 2.5, fore, out, fwd - strain * 2.5, fore, sp + br * 1.2, hd, turn, tilt + strain * 1.5, cr, hip=strain * 1.4)
        rots["Fin_Bone_Belly_001"] = [(X, br * D(2.5))]
        stood(P, f, rots, cr, up=0, sq=br * .012)
    checks(arm, "Fin_Bone_Hand_L", (52, 60, 88, 120, 160)); checks(arm, "Fin_Bone_Head", (120,)); checks(arm, "Fin_Bone_Foot_L", (0, 52))
    return P.act

def cantwait(arm):
    """Paws balled up, bouncing on its toes (f8-58, a bounce every 10). Looks at the calendar at its left (f66). Can I? Reaches up (f82), rips today off (f90)
    and flings it over its head (f100)! Then it dances on the spot, too excited for words (f112-156)."""
    n = 184
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt, crouch, bounce, wiggle
        (0,    10,   0, -10,  10,   0, -10,   2,  -4,   0,  0, .10, 0, 0),
        (10,    2, -56, -84,   2, -56, -84,   2,  -8,   0,  0, .10, 1, 0),
        (56,    2, -56, -84,   2, -56, -84,   2,  -8,   0,  0, .10, 1, 0),
        (66,    8, -30, -60,   0, -56, -84,   3,  -4,  36,  6, .12, .2, 0),     # look
        (74,    8, -30, -60,   0, -56, -84,  -2,  -8,   0, -8, .10, .2, 0),     # can I?
        (84,   52, -78, -10,   4, -40, -60,   4,  -2,  34,  0, .06, 0, 0),      # paw on the corner
        (88,   52, -78, -10,   4, -40, -60,   6,   0,  34,  0, .14, 0, 0),
        (93,  -10, -30, -20,  20, -10, -30,   6,   6,   4,  0, .34, 0, 0),      # RIP
        (100,  40, -150,  0,  60, -80, -20,  -9, -22,   0,  0, -.40, 0, 0),     # whee
        (110,  70, -110, -10, 70, -110, -10,  -6, -20,   0,  0, .10, 0, .4),
        (122,  40, -70, -80,  40, -70, -80,   0, -10,   0,  0, .22, .6, 1),
        (152,  40, -70, -80,  40, -70, -80,   0, -10,   0,  0, .22, .6, 1),
        (184,  10,   0, -10,  10,   0, -10,   2,  -4,   0,  0, .10, 0, 0),
    ]
    P = Pose(arm, "fin_custom_cantwait", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, hd, turn, tilt, cr, bounce, wig = keyed(K, f)
        b = abs(math.sin((f - 8) / 10 * math.pi)) * bounce
        low = (1 - abs(math.sin((f - 8) / 10 * math.pi))) ** 2 * bounce
        w = math.sin((f - 110) / 5 * math.pi) * wig
        rots = upright(lo + b * 6, lf - b * 5, le, ro + b * 6, rf - b * 5, re, sp, hd + low * 4, turn, tilt + w * 7, cr + low * .30, {"L": max(0, w) * .5, "R": max(0, -w) * .5}, hip=w * 9)
        rots["Fin_Bone_Belly_001"] = [(X, low * D(6))]
        stood(P, f, rots, cr + low * .30, up=b * .055 + bell(f, 95, 107) * .06, x=w * .02, sq=b * .025)
    checks(arm, "Fin_Bone_Hand_L", (20, 66, 84, 100, 130)); checks(arm, "Fin_Bone_Foot_L", (0, 13, 100))
    return P.act

def jog(arm):
    """Off for a run, on the spot: light quick steps of 8 frames (feet land f16, f24 ... f128). Looks round to see if you're coming (f58), waves you along
    (f66-92), and pulls up on its toes, both paws out: come on, then (f140-160)!"""
    n = 182
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt, crouch, how much it runs
        (0,    10,   0, -10,  10,   0, -10,   2,  -4,  0,  0, .10, 0),
        (8,     8, -20, -60,   8, -20, -60,   8,  -8,  0,  0, .22, .5),
        (18,    8, -20, -78,   8, -20, -78,  10, -10,  0,  0, .14, 1),
        (50,    8, -20, -78,   8, -20, -78,  10, -10,  0,  0, .14, 1),
        (60,    8, -20, -78,  40, -50, -60,   4,  -8,-26, -6, .14, .9),    # coming?
        (68,    8, -20, -78, 112, -40, -20,   2, -10,-24, -8, .14, .9),    # this way!
        (90,    8, -20, -78, 112, -40, -20,   2, -10,-24, -8, .14, .9),
        (100,   8, -20, -78,   8, -20, -78,  12, -12,  0,  0, .14, 1.15),  # faster
        (126,   8, -20, -78,   8, -20, -78,  12, -12,  0,  0, .14, 1.15),
        (134,  20,   6, -20,  20,   6, -20,   8,  -4,  0,  0, .42, 0),
        (143,  84, -50, -16,  84, -50, -16,  -7, -14,  0,  7, -.34, 0),    # come on, then
        (158,  84, -50, -16,  84, -50, -16,  -6, -13,  0, -7, -.26, 0),
        (182,  10,   0, -10,  10,   0, -10,   2,  -4,  0,  0, .10, 0),
    ]
    P = Pose(arm, "fin_custom_jog", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, nod, turn, tilt, cr, much = keyed(K, f)
        s = math.sin((f - 8) / 8 * math.pi) * much
        air, land = abs(s), (1 - abs(math.sin((f - 8) / 8 * math.pi))) ** 2 * much
        busy = ease((f - 54) / 8) * (1 - ease((f - 90) / 8))                                  # that arm is waving
        wave = math.sin((f - 68) / 4 * math.pi) * bell(f, 66, 94) ** .5 if 66 < f < 94 else 0
        eee = math.sin((f - 140) / 2.6 * math.pi) * bell(f, 140, 162)
        rots = upright(lo + eee * 5, lf + s * 34, le, ro + wave * 13 + eee * 5, rf - s * 34 * (1 - busy), re - wave * 12, sp, nod + land * 4, turn, tilt - s * 3, cr + land * .14, {"L": max(0, s) * 1.05, "R": max(0, -s) * 1.05}, hip=s * 3.5)
        rots["Fin_Bone_Spine001"].append((Z, s * D(9)))
        rots["Fin_Bone_Belly_001"] = [(X, land * D(6))]
        stood(P, f, rots, cr + land * .14, up=air * .075, sq=air * .03 - land * .02 + abs(eee) * .01)
    checks(arm, "Fin_Bone_Hand_R", (20, 78, 150)); checks(arm, "Fin_Bone_Foot_L", (12, 16, 20))
    return P.act

SPENT = (4, -22, -14, 4, -22, -14, 34, -20, 0, 0, .72)        # paws on its knees
def panting(f, much=1.0, beat=10):
    """In and out, quick, with the whole of its back."""
    return math.sin(f / beat * math.pi) * much

def puff(arm):
    """Paws on its knees, puffing: six quick breaths, and a look up at you half way. Loops."""
    n = 120
    K = [(0, *SPENT), (30, *SPENT), (44, 4, -22, -14, 4, -22, -14, 28, -30, 0, 7, .66), (74, 4, -22, -14, 4, -22, -14, 28, -30, 0, 7, .66), (92, 4, -22, -14, 4, -22, -14, 38, 2, 0, -4, .78), (120, *SPENT)]
    P = Pose(arm, "fin_custom_puff", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, nod, turn, tilt, cr = keyed(K, f)
        b = panting(f)
        rots = upright(lo + b * 3, lf, le, ro + b * 3, rf, re, sp - b * 5, nod + b * 4, turn, tilt, cr - b * .06)
        rots["Fin_Bone_Belly_001"] = [(X, -b * D(7))]
        stood(P, f, rots, cr - b * .06, sq=b * .03)
    checks(arm, "Fin_Bone_Hand_L", (0, 60)); checks(arm, "Fin_Bone_Head", (0, 60))
    return P.act

def flop(arm):
    """Nothing left in its legs. Holds up a paw: one moment (f22-48). Sways one way, and the other (f56-84), and down it goes, on its bottom (f98). Sits there (f98-120). And over it goes, flat out
    in the grass (f134), heaving (f134-206); lifts one paw to say it's all right (f168-190), and drops it (f196). Pushes itself up (f210-228), wipes its brow (f238-258), flicks it away (f264),
    finds you, and is so pleased (f276-304). Up (f316-332), and it's paws on knees again."""
    n = 350
    S = [  # standing: frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt, crouch, lean over
        (0,   *SPENT, 0),
        (12,  *SPENT, 0),
        (24,    4, -22, -14,  34, -96, -10,  22, -20,   0,  5, .54, 0),    # one moment
        (46,    4, -22, -14,  34, -96, -10,  22, -20,   0,  5, .54, 0),
        (58,    4, -22, -14,  10, -20, -14,  27, -10,   0,  0, .60, 3),
        (68,   20, -10, -14,  30, -10, -14,  14,  -8,   0, 10, .42, 12),   # whoa
        (80,   40, -10, -14,  30, -10, -14,   6,  -6,   0,-12, .40, -13),
        (90,   70, -30, -10,  70, -30, -10,  -4, -12,   0,  0, .70, 0),    # and...
        (324,  26, -40, -10,  26, -40, -10,  26,  -4,   0,  0, .90, 0),
        (338, *SPENT, 0),
        (350, *SPENT, 0),
    ]
    K = [  # sitting: frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt
        (84,   70, -30, -10,  70, -30, -10,  -4,  -6,   0,   0),
        (98,   84, -20, -10,  84, -20, -10,  10,  10,   0,   0),    # bump
        (108,  20,   0,  -4,  20,   0,  -4,   8,  -4,   0,   8),
        (118,  14,   0,  -4,  14,   0,  -4,  10,  -2,   0, -12),
        (126,  60, -10, -10,  30, -10, -10,   4,  -6,   0, -16),    # going
        (226,  30, -30, -10,  30, -30, -10,  14,   4,   0,   0),
        (238,  34,  46,   4, -14, -116, -46, -4,  -8,  10,   8),    # its brow
        (256,  34,  46,   4,  26, -112, -40, -4,  -8, -12,  -8),
        (264,  34,  40,   4,  78, -30,  -4,  -2,  -4, -10,   0),    # flick
        (274,  34,  40,   4,  30, -30, -20,   2,   2,   0,   0),
        (282,  34,  40,   4,  58, -84, -34,  -4, -10,   0,  10),    # we did it
        (302,  34,  40,   4,  58, -84, -34,  -4, -10,   0,  12),
        (314,  24, -60, -10,  24, -60, -10, -12,  -6,   0,   0),
        (324,  34, -80, -10,  34, -80, -10,  30,  -4,   0,   0),
        (350,  34, -80, -10,  34, -80, -10,  30,  -4,   0,   0),
    ]
    P = Pose(arm, "fin_custom_flop", n)
    for f in range(n + 1):
        *u11, over = keyed(S, f)
        lo, lf, le, ro, rf, re, sp, nod, turn, tilt, cr = u11
        b = panting(f, 1 - .55 * ease((f - 200) / 40) * (1 - ease((f - 316) / 20)))
        up = upright(lo + b * 2, lf, le, ro + b * 2, rf, re, sp - b * 5, nod + b * 4, turn, tilt, cr, {"L": max(0, over) * .02, "R": max(0, -over) * .02}, hip=over)
        slo, slf, sle, sro, srf, sre, ssp, snod, sturn, stilt = keyed(K, max(84, f))
        yes = math.sin((f - 282) / 4 * math.pi) * bell(f, 280, 305) ** .5 if 280 < f < 305 else 0
        down = sat(slo, slf, sle, sro + yes * 8, srf, sre + yes * 9, ssp - b * 5, snod + b * 4 + yes * 2, sturn, stilt, bell(f, 96, 112) * 3 + yes * .8)
        out = curled(0, 0, .12 + max(0, b) * .10, 0)                                         # flat out, on its side: everything flung wherever it landed
        fine = ease((f - 166) / 8) * (1 - ease((f - 191) / 5))                               # no, I'm fine
        out.update({"Fin_Bone_UpperArm_L": [(Y, D(26 - fine * 70)), (X, D(-58 - fine * 20))], "Fin_Bone_ForeArm_L": [(X, D(-6))], "Fin_Bone_UpperArm_R": [(Y, D(20)), (X, D(-120))], "Fin_Bone_ForeArm_R": [(X, D(-4))],
                    "Fin_Bone_Thigh_L": [(X, -D(16))], "Fin_Bone_Thigh_R": [(X, -D(48))], "Fin_Bone_Leg_L": [(X, D(14))], "Fin_Bone_Leg_R": [(X, D(30))]})
        lies = (max(0, min(1, (f - 121) / 13)) ** 2) * (1 - ease((f - 208) / 20))
        u = ease((f - 86) / 12) * (1 - ease((f - 318) / 14))
        rots = between(between(up, down, u), out, lies) if lies else between(up, down, u)
        rots["Fin_Bone_Belly_001"] = [(X, -b * D(9) + (bell(f, 97, 108) + bell(f, 133, 143)) * D(12))]
        cp = max(cr, 0)
        sq = 1 - cp * .10 * (1 - u) + b * .035 - bell(f, 97, 107) * .15 - bell(f, 133, 142) * .06
        at = Vector((over * .003, 0, lerp(-cp * .065, -SEAT, u) + bell(f, 103, 112) * .025 + bell(f, 320, 336) * .06)).lerp(DOWN, lies) + Vector((0, 0, bell(f, 134, 143) * .035))
        P.key(f, rots, locs={"Fin_Bone_Pelvis": at}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_R", (0, 36, 160, 246, 292)); checks(arm, "Fin_Bone_Hand_L", (160, 180)); checks(arm, "Fin_Bone_Pelvis", (0, 98, 160, 350)); checks(arm, "Fin_Bone_Head", (0, 110, 160))
    return P.act

BEATS = (22, 31, 40, 50, 61, 73, 87, 104, 124, 147, 173)
def heart(arm):
    """Both paws on its chest (f14), and listens. Fast at first (a beat at f22, f31, f40 ...), then slower, and slower (... f124, f147, f173). There. A long breath out (f186), and it smiles at you."""
    n = 224
    K = [  # frame, arms out, fwd, fore, spine, nod, turn, tilt, crouch
        (0,    10,   0, -10,   2,  -4,   0,  0, .10),
        (14,  -40, -50, -80,   5,  10,   0,  0, .22),
        (44,  -40, -50, -80,   6,  13,   0,  6, .24),
        (84,  -40, -50, -80,   6,  14,   0, -6, .24),    # listening
        (130, -40, -50, -80,   5,  12,   0,  8, .20),
        (172, -40, -50, -80,   4,  10,   0,  4, .18),
        (184, -36, -50, -76,  -5, -10,   0,  0, -.10),   # in...
        (202,  -4, -20, -30,   6,   2,   0,  8, .26),    # ...and out
        (212,   4, -10, -20,   3,  -4,   0,  9, .16),
        (224,  10,   0, -10,   2,  -4,   0,  0, .10),
    ]
    P = Pose(arm, "fin_custom_heart", n)
    for f in range(n + 1):
        out, fwd, fore, sp, hd, turn, tilt, cr = keyed(K, f)
        kick = max((bell(f, b - 1, b + 5) + .55 * bell(f, b + 4, b + 10)) * lerp(1, .45, i / 10) for i, b in enumerate(BEATS))
        b = panting(f, bell(f, -30, 90) * .8, 11)
        rots = upright(out - kick * 3, fwd - kick * 5, fore, out - kick * 3, fwd - kick * 5, fore, sp - kick * 4 - b * 2, hd - kick * 3, turn, tilt, cr)
        rots["Fin_Bone_Belly_001"] = [(X, -kick * D(9) - b * D(4))]
        stood(P, f, rots, cr, up=kick * .012, sq=kick * .035 + b * .015)
    checks(arm, "Fin_Bone_Hand_L", (40, 120, 210))
    return P.act

LIFTS = dict(grips=48, tugs=(60, 72), up=96, chest=104, shove=132, top=140, lets=172, lands=181)
def lift(arm):
    """Looks down at it. Rubs its paws together (f14-34). Down, and grips (f48). Pulls: nothing (f60). Pulls again: nothing (f72). Right. And UP it comes (f86-104). Holds it there, shaking (f104-126),
    then shoves it as high as its arms go (f132-168), and lets go (f172). It lands (f181), and so does its hop of fright. Then: look at these (f206-250)."""
    n = 270
    GRIP = (17, -36, -4)
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt, crouch
        (0,    10,   0, -10,  10,   0, -10,   2,  -4,   0,  0, .10),
        (10,   10, -20, -40,  10, -20, -40,   8,  14,   0,  4, .16),     # hm
        (16,  -30, -52, -70, -30, -52, -70,   4,   6,   0,  0, .20),
        (34,  -30, -52, -70, -30, -52, -70,   2,  -6,   0,  0, .16),
        (48,  *GRIP, *GRIP, 38, -20,   0,  0, 1.12),                     # got it
        (56,  *GRIP, *GRIP, 38, -20,   0,  0, 1.12),
        (62,  *GRIP, *GRIP, 30, -26,   0,  5, .98),                      # nnn
        (68,  *GRIP, *GRIP, 38, -14,   0,  0, 1.12),
        (76,  *GRIP, *GRIP, 28, -28,   0, -6, .94),                      # NNN
        (84,  *GRIP, *GRIP, 40,  -8,   0,  0, 1.18),                     # right
        (96,   10, -56, -30,  10, -56, -30,   6, -12,   0,  0, .40),
        (104,   4, -50, -70,   4, -50, -70,  -6,  -8,   0,  0, .52),     # it's up!
        (124,   4, -50, -70,   4, -50, -70,  -6,  -8,   0,  0, .44),
        (131,   4, -50, -72,   4, -50, -72,  -2,  -2,   0,  0, .74),
        (140,   8, -92, -44,   8, -92, -44, -13, -16,   0,  0, -.30),    # as high as they go
        (168,   8, -92, -44,   8, -92, -44, -12, -15,   0,  0, -.10),
        (175,  50, -70, -10,  50, -70, -10,   0,   4,   0,  0, .20),     # gone
        (182,  70, -50, -40,  70, -50, -40, -10, -12,   0,  0, .06),     # eek
        (194,  16, -10, -20,  16, -10, -20,   4,   6,   0,  0, .34),
        (206,  84,   0, -96,  84,   0, -96,  -8, -12, -16,  8, -.08),    # look at this one
        (222,  84,   0, -96,  84,   0, -96,  -8, -12, -16,  8, -.08),
        (230,  84,   0, -96,  84,   0, -96,  -8, -12,  16, -8, -.08),    # and this one
        (248,  84,   0, -96,  84,   0, -96,  -8, -12,  16, -8, -.08),
        (270,  10,   0, -10,  10,   0, -10,   2,  -4,   0,  0, .10),
    ]
    P = Pose(arm, "fin_custom_lift", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, hd, turn, tilt, cr = keyed(K, f)
        rub = math.sin((f - 14) / 3 * math.pi) * bell(f, 13, 38) ** .5 if 13 < f < 38 else 0
        shake = math.sin(f / 1.1 * math.pi) * (bell(f, 56, 68) * .8 + bell(f, 69, 83) * 1.2 + .5 * bell(f, 84, 108) + .7 * bell(f, 102, 134) + 1.1 * bell(f, 134, 174))
        stagger = math.sin((f - 104) / 9 * math.pi) * (bell(f, 102, 130) + bell(f, 138, 172))
        pump = abs(math.sin((f - 206) / 6 * math.pi)) * (bell(f, 205, 225) ** .5 + bell(f, 229, 250) ** .5 if 205 < f < 250 else 0)
        hop = bell(f, 181, 192)
        rots = upright(lo + shake, lf + rub * 8 - shake * 1.5, le - pump * 14, ro + shake, rf - rub * 8 - shake * 1.5, re - pump * 14, sp, hd + shake * 1.2, turn, tilt + shake * .8, cr, {"L": max(0, stagger) * .22, "R": max(0, -stagger) * .22}, hip=stagger * 5)
        rots["Fin_Bone_Belly_001"] = [(X, shake * D(2) + bell(f, 190, 200) * D(8))]
        stood(P, f, rots, cr, up=hop * .09, x=stagger * .022, sq=pump * .012 - bell(f, 190, 198) * .05)
    checks(arm, "Fin_Bone_Hand_L", (48, 62, 84, 96, 104, 131, 140, 214))
    return P.act

def curl(arm):
    """Two dumbbells. Eyes them up, and down it goes for them (f34). Curls one, then the other (f56-108), faster (f108-140), then both at once, twice (f140-172). Up they go, out to the sides (f190), and it shakes.
    One arm starts to go (f206-222), and it hauls it back. Down (f262), and then it shakes its arms out (f278-306)."""
    n = 320
    HANG, UP, OUT, DOWN = (16, -8, -14), (8, -16, -128), (112, 34, -14), (24, -34, -6)
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt, crouch
        (0,   10,   0, -10,  10,   0, -10,   2,  -4,   0,  0, .10),
        (10,  14, -10, -20,  14, -10, -20,   6,  12,  22,  0, .16),      # that one
        (20,  14, -10, -20,  14, -10, -20,   6,  12, -22,  0, .16),      # and that one
        (34, *DOWN, *DOWN, 34, -16,   0,  0, 1.24),                      # got them
        (38, *DOWN, *DOWN, 34, -16,   0,  0, 1.24),
        (48, *HANG, *HANG, -2,  -4,   0,  0, .06),
        (56, *HANG, *HANG,  0,  -4,   0,  0, .12),
        (68,  *UP,  *HANG,  2,   2,  16,  6, .10),                       # one
        (80, *HANG, *HANG,  0,  -2,   0,  0, .16),
        (92, *HANG, *UP,    2,   2, -16, -6, .10),                       # two
        (104, *HANG, *HANG, 0,  -2,   0,  0, .16),
        (111, *UP,  *HANG,  2,  -2,  10,  5, .06),                       # three four five six
        (118, *HANG, *UP,   2,  -2, -10, -5, .06),
        (125, *UP,  *HANG,  2,  -2,  10,  5, .06),
        (132, *HANG, *UP,   2,  -2, -10, -5, .06),
        (142, *HANG, *HANG, 6,   4,   0,  0, .34),
        (150, *UP,  *UP,   -6,  -8,   0,  0, .04),                       # both
        (160, *HANG, *HANG, 6,   4,   0,  0, .34),
        (168, *UP,  *UP,   -6,  -8,   0,  0, .04),                       # and both
        (180, *UP,  *UP,    8,   6,   0,  0, .66),
        (190, *OUT, *OUT, -10, -14,   0,  0, -.24),                      # UP
        (204, *OUT, *OUT, -10, -14,   0,  0, -.10),
        (216, 66, -24, -20, *OUT,  -2,   4,  26,  14, .24),              # oh no
        (222, 62, -24, -20, *OUT,  -2,   4,  26,  15, .28),
        (232, *OUT, *OUT, -10, -14,   0,  0, -.20),                      # no you don't
        (240, *OUT, *OUT, -10, -14,   0,  0, -.10),
        (250, *HANG, *HANG, 4,   2,   0,  0, .30),
        (262, *DOWN, *DOWN, 34, -16,  0,  0, 1.24),                      # there
        (266, *DOWN, *DOWN, 34, -16,  0,  0, 1.24),
        (278, 34, -24, -30,  34, -24, -30,  -4,  -6,  0,  0, .10),
        (304, 34, -24, -30,  34, -24, -30,  -2,  -8,  0,  0, .10),
        (320, 10,   0, -10,  10,   0, -10,   2,  -4,  0,  0, .10),
    ]
    P = Pose(arm, "fin_custom_curl", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, hd, turn, tilt, cr = keyed(K, f)
        shake = math.sin(f / 1.1 * math.pi) * (.5 * bell(f, 140, 172) + 1.2 * bell(f, 186, 246))
        loose = math.sin((f - 278) / 3 * math.pi) * bell(f, 276, 307) ** .5 if 276 < f < 307 else 0
        rots = upright(lo + shake * 1.4 + loose * 14, lf, le - loose * 16, ro - shake * 1.4 - loose * 14, rf, re + loose * 16, sp, hd + shake, turn, tilt + shake * .6 + loose * 2, cr, hip=loose * 3)
        rots["Fin_Bone_Belly_001"] = [(X, loose * D(3) + bell(f, 260, 272) * D(6))]
        stood(P, f, rots, cr, up=abs(loose) * .012, sq=-bell(f, 34, 42) * .04 + bell(f, 186, 200) * .05 - bell(f, 260, 270) * .05)
    checks(arm, "Fin_Bone_Hand_L", (34, 48, 68, 150, 190, 216, 262)); checks(arm, "Fin_Bone_Hand_R", (34, 190))
    return P.act

def kettle(arm):
    """Takes hold of it in both paws (f24) and swings it: a bit (f58), higher (f84), much too high (f110). It goes round, and takes the Finiboo with it, twice (f124-168). Down it lands (f180).
    The world carries on turning (f184-226). Again! (f236)."""
    n = 270
    HOLD, HANG = (-30, -46, -30), (-32, -36, -34)
    def fling(up): return (-32, -36 - up * 48, -34 + up * 10)
    K = [
        (0,   10,   0, -10,  10,   0, -10,   2,  -4,   0,  0, .10),
        (12,   0, -26, -30,   0, -26, -30,  10,  14,   0,  5, .20),
        (24, *HOLD, *HOLD, 36, -18,   0,  0, 1.00),                      # got it
        (28, *HOLD, *HOLD, 36, -18,   0,  0, 1.00),
        (40, *HANG, *HANG, -2,   2,   0,  0, .10),
        (47, *HANG, *HANG, 16,  -2,   0,  0, .55),
        (58, *fling(.5), *fling(.5), -4, -4, 0,  0, .04),                # a bit
        (71, *HANG, *HANG, 20,  -4,   0,  0, .66),
        (84, *fling(.8), *fling(.8), -8, -6, 0,  0, -.10),               # higher
        (97, *HANG, *HANG, 24,  -6,   0,  0, .80),
        (110, *fling(1.15), *fling(1.15), -13, -10, 0, 0, -.32),         # whoa
        (122, *fling(.6), *fling(.6), 6, 0,  0,  0, .40),
        (132, *fling(1), *fling(1), -15, 6,  0,  0, .08),                # and off it goes
        (160, *fling(1), *fling(1), -15, 6,  0,  0, .08),
        (170, *fling(.4), *fling(.4), 8, -4, 0,  0, .40),
        (180, *HOLD, *HOLD, 36, -18,   0,  0, 1.00),                     # clonk
        (186, *HOLD, *HOLD, 32, -16,   0,  0, .96),
        (196,  40, -20, -10,  40, -20, -10,  0,  -2,   0,  0, .14),
        (224,  40, -20, -10,  40, -20, -10,  0,  -2,   0,  0, .14),
        (234,  30, -70, -60,  30, -70, -60, -6, -10,   0,  0, .30),
        (242, 120, -30, -20, 120, -30, -20, -10, -14,  0,  0, -.10),     # again!
        (254, 116, -30, -20, 116, -30, -20, -8, -12,   0,  0, -.04),
        (270,  10,   0, -10,  10,   0, -10,   2,  -4,  0,  0, .10),
    ]
    P = Pose(arm, "fin_custom_kettle", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, hd, turn, tilt, cr = keyed(K, f)
        round_ = ease((f - 122) / 48) * 2 * math.pi * 2
        going = bell(f, 122, 170)
        dizzy = bell(f, 184, 230) ** .6 if 184 < f < 230 else 0
        w = (f - 184) / 21 * 2 * math.pi
        patter = math.sin((f - 122) / 3.4 * math.pi) * going
        rots = upright(lo + dizzy * 10 * math.sin(w), lf, le, ro - dizzy * 10 * math.sin(w), rf, re, sp + dizzy * 7 * math.cos(w), hd + dizzy * 9 * math.cos(w + .6), turn, tilt + dizzy * 11 * math.sin(w + .6), cr,
                       {"L": max(0, patter) * .5, "R": max(0, -patter) * .5}, hip=dizzy * 6 * math.sin(w))
        rots["Fin_Bone_Pelvis"] = [(Y, D(dizzy * 6 * math.sin(w))), (Z, round_)]
        rots["Fin_Bone_Belly_001"] = [(X, bell(f, 178, 190) * D(8))]
        stood(P, f, rots, cr, up=bell(f, 126, 166) * .05 + abs(patter) * .015 + bell(f, 236, 246) * .10, x=dizzy * .03 * math.sin(w), sq=-bell(f, 178, 188) * .06 + going * .05)
    checks(arm, "Fin_Bone_Hand_L", (24, 40, 58, 84, 110, 146, 180)); checks(arm, "Fin_Bone_Hand_R", (24, 58, 146))
    return P.act

def limber(arm):
    """Sits down (f20), legs out, and goes for its toes. Bounce, bounce (f44, f56): nowhere near. Looks at them. A big breath (f76), and reeeach (f84-104): got one (f106)! Wriggles it, thrilled (f108-126).
    Then a lean that way (f140-156) and the other (f164-180), and up it hops (f196-214)."""
    n = 232
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt     (sitting)
        (0,    40, -30, -10,  40, -30, -10,  8,   2,   0,   0),
        (22,   60, -20, -10,  60, -20, -10, 10,   6,   0,   0),
        (34,   10, -70,  -6,  10, -70,  -6,  4,   2,   0,   0),
        (44,    4, -72,   0,   4, -72,   0, 24,  -2,   0,   0),   # bounce
        (50,    6, -74,  -4,   6, -74,  -4, 14,  -2,   0,   0),
        (56,    4, -72,   0,   4, -72,   0, 27,  -4,   0,   0),   # bounce
        (66,   10, -60, -20,  10, -60, -20,  8,  14,   0,   9),   # how far is it?
        (76,   84, -30, -10,  84, -30, -10,-12, -16,   0,   0),   # big breath
        (92,    2, -66,   0,   2, -66,   0, 36, -14,   0,   0),   # reeeach
        (104,   0, -62,   0,   0, -62,   0, 42, -20,   0,   0),
        (124,   0, -62,   0,   0, -62,   0, 40, -26,   0,   6),   # got it
        (134,  20, -30, -10,  20, -30, -10,  2,  -4,   0,   0),
        (142, 150, -10,  -6,  46, -10,  -6, -2,  -4,   0, -18),   # lean that way
        (156, 154, -10,  -6,  46, -10,  -6, -2,  -4,   0, -20),
        (166,  46, -10,  -6, 150, -10,  -6, -2,  -4,   0,  18),   # and the other
        (180,  46, -10,  -6, 154, -10,  -6, -2,  -4,   0,  20),
        (192,  24, -60, -10,  24, -60, -10, -12, -8,   0,   0),
        (202,  34, -80, -10,  34, -80, -10, 30,  -6,   0,   0),
        (232,  10,   0, -10,  10,   0, -10,  2,  -4,   0,   0),
    ]
    std = sat(10, 0, -10, 10, 0, -10, 2, -4)
    P = Pose(arm, "fin_custom_limber", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, nod, turn, tilt = keyed(K, f)
        strain = math.sin(f / 1.2 * math.pi) * bell(f, 84, 108)
        toes = math.sin((f - 108) / 4 * math.pi) * bell(f, 106, 128) ** .5 if 106 < f < 128 else 0
        side = bell(f, 134, 162) ** .7 - bell(f, 158, 188) ** .7
        down = sat(lo, lf + strain * 2, le, ro, rf - strain * 2, re, sp + strain, nod + strain, turn, tilt, toes * 2.4)
        down["Fin_Bone_Spine001"] = [(X, D(sp + strain)), (Y, -D(side * 17))]
        u = ease((f - 5) / 16) * (1 - ease((f - 198) / 14))
        cr = .10 + bell(f, 0, 22) * .55 + bell(f, 206, 224) * .4
        a = ease(f / 10) * (1 - ease((f - 212) / 20))
        rots = between(between({**std, **legs(cr)}, {**down, **legs(cr)}, a), down, u)
        bump = bell(f, 19, 30)
        sq = 1 - bump * .13 + bell(f, 66, 84) * .06 + bell(f, 200, 214) * .08 - bell(f, 212, 224) * .05
        P.key(f, rots, locs={"Fin_Bone_Pelvis": Vector((-side * .02, 0, lerp(-cr * .065, -SEAT, u) + bell(f, 25, 33) * .02 + bell(f, 200, 216) * .10))}, scales={"Fin_Bone_Spine001": (1 + (1 - sq) * .6, 1, sq)})
    checks(arm, "Fin_Bone_Hand_L", (44, 56, 104, 120, 150)); checks(arm, "Fin_Bone_Foot_L", (44, 104, 216, 232))
    return P.act

def balance(arm):
    """Paws together, eyes shut, very calm. One foot comes up (f22-40), and it stands there (f40-78). A wobble (f80). A bigger one (f92-112). Arms everywhere (f112-136), a hop to save it (f128, f140),
    and it holds. It HOLDS (f152-178). Puts its foot down, paws together, a little bow (f192-206)."""
    n = 228
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt, crouch, foot up, lean over
        (0,    10,   0, -10,  10,   0, -10,   2,  -4,  0,   0, .10, 0, 0),
        (16,  -40, -56, -76, -40, -56, -76,   0,   4,  0,   0, .06, 0, 0),
        (40,  -40, -56, -76, -40, -56, -76,  -2,   2,  0,   0, .04, 1, 5),     # calm
        (76,  -40, -56, -76, -40, -56, -76,  -2,   2,  0,   0, .04, 1, 5),
        (88,   10, -40, -30,  10, -40, -30,   0,  -2,  0,   8, .08, 1, 11),    # hm
        (98,   84, -10,  -6,  84, -10,  -6,  -2,  -4,  0, -10, .10, 1, -4),
        (108,  84, -10,  -6,  84, -10,  -6,   4,  -4,  0,  14, .16, 1.1, 17),  # uh oh
        (118, 120, -10,  -6,  50, -10,  -6,  -6,  -8,  0, -14, .20, 1.1, -13),
        (128,  50, -10,  -6, 120, -10,  -6,   8,  -6,  0,  12, .30, 1.1, 14),
        (142,  96, -10,  -6,  96, -10,  -6,   0,  -8,  0,   0, .20, 1, 6),     # got it
        (154,  92, -10,  -4,  92, -10,  -4,  -5, -10,  0,   5, -.02, 1, 5),    # look!
        (178,  92, -10,  -4,  92, -10,  -4,  -5, -10,  0,   5, -.02, 1, 5),
        (190, -40, -56, -76, -40, -56, -76,   0,   0,  0,   0, .08, 0, 0),
        (200, -40, -56, -76, -40, -56, -76,  18,  18,  0,   0, .16, 0, 0),     # thank you
        (212, -36, -50, -70, -36, -50, -70,   0,  -4,  0,   0, .10, 0, 0),
        (228,  10,   0, -10,  10,   0, -10,   2,  -4,  0,   0, .10, 0, 0),
    ]
    P = Pose(arm, "fin_custom_balance", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, hd, turn, tilt, cr, foot, over = keyed(K, f)
        flap = math.sin((f - 108) / 3.2 * math.pi) * bell(f, 106, 142)
        tremble = math.sin(f / 1.5 * math.pi) * (bell(f, 76, 100) * .5 + bell(f, 148, 184) * .8)
        hop = bell(f, 122, 130) + bell(f, 134, 142) * .7
        rots = upright(lo + flap * 24, lf + flap * 8, le, ro - flap * 24, rf - flap * 8, re, sp, hd, turn, tilt + tremble * 1.2, cr, {"R": foot * 1.5}, hip=over + tremble)
        rots["Fin_Bone_Thigh_R"].append((Y, foot * D(-24)))
        rots["Fin_Bone_Belly_001"] = [(X, hop * D(5) + tremble * D(1.5))]
        stood(P, f, rots, cr, up=hop * .06, x=over * .0045)
    checks(arm, "Fin_Bone_Foot_R", (0, 60, 160)); checks(arm, "Fin_Bone_Foot_L", (0, 60, 108, 118, 160))
    return P.act

def sore(arm):
    """The day after. One stiff step (f12-26), and ow (f30)! Bends over with a paw on its back and rubs it (f42-84). Straightens up, bit by bit, creak, creak (f92, f102, f112). There. Another step... ow (f134).
    And then it can't help laughing (f146-172)."""
    n = 206
    K = [  # frame, armL out, fwd, fore, armR out, fwd, fore, spine, nod, turn, tilt, crouch, foot up
        (0,    10,   0, -10,  10,   0, -10,   2,  -4,   0,  0, .10, 0),
        (12,   30,   0,  -4,  30,   0,  -4,   0,  -6,   0,  0, .06, 0),
        (24,   36,   0,  -4,  36,   0,  -4,  -2,  -6,   0,  6, .04, .55),     # careful
        (30,   70, -20, -30,  70, -20, -30,  -8, -14,   0,  0, .34, 0),       # OW
        (44,   10, -30, -20,  54,  44, -56,  28, -10, -10,  8, .44, 0),       # my back
        (84,   10, -30, -20,  54,  44, -56,  28, -10, -10,  8, .44, 0),
        (90,   10, -20, -20,  54,  44, -56,  19,  -9,  -6,  5, .34, 0),       # creak
        (98,   10, -20, -20,  54,  44, -56,  19,  -9,  -6,  5, .34, 0),
        (101,  10, -10, -14,  54,  44, -56,  10,  -8,  -3,  3, .22, 0),       # creak
        (109,  10, -10, -14,  54,  44, -56,  10,  -8,  -3,  3, .22, 0),
        (112,  10,   0, -10,  40,  20, -30,  -2,  -8,   0,  0, .08, 0),       # creak
        (120,  20,   0,  -6,  20,   0,  -6,  -2,  -8,   0,  0, .06, 0),
        (130,  24,   0,  -6,  24,   0,  -6,  -2,  -7,   0, -5, .04, -.45),    # and the other
        (135,  60, -10, -20,  60, -10, -20,   6,   4,   0,  0, .34, 0),       # ow
        (148, -26, -56, -58, -26, -56, -58,  12,   6,   0,  8, .28, 0),       # hee hee
        (172, -26, -56, -58, -26, -56, -58,   8,   0,   0, -6, .22, 0),
        (184,  10, -10, -14,  10, -10, -14,   0,  -8,   0,  8, .10, 0),
        (206,  10,   0, -10,  10,   0, -10,   2,  -4,   0,  0, .10, 0),
    ]
    P = Pose(arm, "fin_custom_sore", n)
    for f in range(n + 1):
        lo, lf, le, ro, rf, re, sp, hd, turn, tilt, cr, foot = keyed(K, f)
        rub = math.sin((f - 48) / 5 * math.pi) * bell(f, 46, 86) ** .5 if 46 < f < 86 else 0
        gig = math.sin((f - 146) / 2.8 * math.pi) * bell(f, 145, 176) ** .7 if 145 < f < 176 else 0
        ow = math.sin((f - 30) / 1.6 * math.pi) * bell(f, 29, 42) + math.sin((f - 134) / 1.6 * math.pi) * bell(f, 133, 144) * .7
        rots = upright(lo + ow * 3, lf, le, ro + ow * 3, rf + rub * 7, re - rub * 8, sp + gig * 1.5, hd + ow * 2 + gig * 2, turn, tilt + gig * 2.5, cr, {"L": max(0, foot), "R": max(0, -foot)}, hip=foot * -9 + rub * 1.5 + gig)
        rots["Fin_Bone_Belly_001"] = [(X, gig * D(4) + ow * D(3))]
        stood(P, f, rots, cr, up=(bell(f, 28, 36) + bell(f, 133, 140) * .6) * .03 + abs(gig) * .008)
    checks(arm, "Fin_Bone_Hand_R", (60, 160)); checks(arm, "Fin_Bone_Foot_L", (0, 24)); checks(arm, "Fin_Bone_Head", (0, 60))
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
                   ("fedup", fedup), ("wilt", wilt), ("atlast", atlast), ("slumber", slumber), ("nestle", nestle), ("rouse", rouse), ("stretch", stretch), ("wash", wash),
                   ("gale", gale), ("kite", kite), ("peer", peer), ("whosthere", whosthere),
                   ("swelter", swelter), ("lolly", lolly), ("stamp", stamp), ("slip", slip),
                   ("water", water), ("inspect", inspect), ("tend", tend), ("brace", brace), ("huddle", huddle), ("thunder", thunder), ("shelter", shelter),
                   ("scarf", scarf), ("windmill", windmill), ("kick", kick), ("cantlook", cantlook), ("applaud", applaud), ("knit", knit), ("shoot", shoot), ("throw", throw), ("swing", swing), ("slap", slap),
                   ("sneeze", sneeze), ("hum", hum), ("plop", plop),
                   ("march", march), ("cosy", cosy), ("cocoa", cocoa), ("nod", nod), ("welcome", welcome), ("knock", knock), ("breathe", breathe),
                   ("sip", sip), ("mooncup", mooncup), ("cantwait", cantwait),
                   ("jog", jog), ("puff", puff), ("flop", flop), ("heart", heart), ("lift", lift), ("curl", curl), ("kettle", kettle), ("limber", limber), ("balance", balance), ("sore", sore)):
    if name in WANT:
        built[name] = make(arm)
for k, act in built.items():
    export(arm, act, f"{OUT}/{act.name}.glb")
