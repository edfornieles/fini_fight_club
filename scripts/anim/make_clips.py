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
        (10,   -8, -30, -20,  12,  16, .20, 0),    # is that a puddle?
        (17,   -8, -30, -20,  12,  16, .20, 0),
        (23,  -14,  24, -12,  20,   2, .85, -.3),  # winds up
        (33,  -16,  34,  -8,  24,   0, 1.0, -.5),
        (37,  -70, -60,  10,  -8, -12, -.3, .8),   # GO
        (44, -100, -30,  -6,   2,   4, .30, 1),
        (50,  -84, -30,  -6,   4,   8, .05, 1),
        (54,  -48, -20, -20,  18,  10, 1.1, .1),   # SPLASH
        (62,  -40, -26, -20,   6,  10, .20, .2),
        (92,  -46, -26, -20,   6,  10, .20, .2),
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
for k, act in built.items():
    export(arm, act, f"{OUT}/{act.name}.glb")
