/**
 * Authoritative proof animation: `fin_dojo_bow`
 *
 * A respectful, joyful ancient-Japanese dojo bow built with the 12 principles:
 * - Calm breathing settle (0.0–0.55s)
 * - Tiny upward anticipation inhale (0.55–0.95s)
 * - Smooth forward bow with head follow-through & tucked arms (0.95–1.85s)
 * - Warm pause at the bottom (1.85–2.35s)
 * - Springy rise with slight overshoot settle (2.35–3.25s)
 * - Joyful micro-wave return to exact loop pose (3.25–4.0s)
 */
export default {
  name: "fin_dojo_bow",
  fps: 24,
  duration: 4.0,
  loop: true,

  bones: {
    // Pelvis gives subtle grounded vertical breath & bow dip (in meters, Fin_Root space)
    Fin_Bone_Pelvis: {
      pos: [
        { t: 0.0, v: [0, 0, 0] },
        { t: 0.65, v: [0, 0.015, 0], ease: "inOutSine" },
        { t: 1.55, v: [0, -0.055, 0.04], ease: "inOutCubic" },
        { t: 2.25, v: [0, -0.055, 0.04], ease: "inOutSine" },
        { t: 2.95, v: [0, 0.025, 0], ease: "softOvershoot" },
        { t: 3.45, v: [0, 0, 0], ease: "inOutSine" },
        { t: 4.0, v: [0, 0, 0] },
      ],
    },

    // Primary bow arc on Spine001 + overlapping follow-through on Spine002 & Head
    Fin_Bone_Spine001: {
      rot: [
        { t: 0.0, v: [0, 0, 0] },
        { t: 0.7, v: [0, 0, -6], ease: "inOutSine" },
        { t: 1.55, v: [0, 0, 34], ease: "inOutCubic" },
        { t: 2.25, v: [0, 0, 34], ease: "inOutSine" },
        { t: 2.95, v: [0, 0, -5], ease: "softOvershoot" },
        { t: 3.55, v: [0, 0, 0], ease: "inOutSine" },
        { t: 4.0, v: [0, 0, 0] },
      ],
    },
    Fin_Bone_Spine002: {
      rot: [
        { t: 0.0, v: [0, 0, 0] },
        { t: 0.78, v: [0, 0, -5], ease: "inOutSine" },
        { t: 1.68, v: [0, 0, 20], ease: "inOutCubic" },
        { t: 2.35, v: [0, 0, 20], ease: "inOutSine" },
        { t: 3.05, v: [0, 0, -4], ease: "softOvershoot" },
        { t: 3.65, v: [0, 0, 0], ease: "inOutSine" },
        { t: 4.0, v: [0, 0, 0] },
      ],
    },
    Fin_Bone_Head: {
      rot: [
        { t: 0.0, v: [0, 0, 0] },
        { t: 0.85, v: [-5, 0, 0], ease: "inOutSine" },
        { t: 1.78, v: [16, 0, 0], ease: "inOutCubic" },
        { t: 2.4, v: [16, 0, 0], ease: "inOutSine" },
        { t: 3.1, v: [-6, 0, 0], ease: "softOvershoot" },
        { t: 3.7, v: [0, 0, 0], ease: "inOutSine" },
        { t: 4.0, v: [0, 0, 0] },
      ],
    },

    // Polite tucked arms during the bow, joyful micro-lift on recovery
    Fin_Bone_UpperArm_L: {
      rot: [
        { t: 0.0, v: [0, 0, 0] },
        { t: 1.45, v: [0, 12, -16], ease: "inOutCubic" },
        { t: 2.3, v: [0, 12, -16], ease: "inOutSine" },
        { t: 3.05, v: [0, -8, 12], ease: "softOvershoot" },
        { t: 3.65, v: [0, 0, 0], ease: "inOutSine" },
        { t: 4.0, v: [0, 0, 0] },
      ],
    },
    Fin_Bone_UpperArm_R: {
      rot: [
        { t: 0.0, v: [0, 0, 0] },
        { t: 1.45, v: [0, -12, 16], ease: "inOutCubic" },
        { t: 2.3, v: [0, -12, 16], ease: "inOutSine" },
        { t: 3.05, v: [0, 8, -12], ease: "softOvershoot" },
        { t: 3.65, v: [0, 0, 0], ease: "inOutSine" },
        { t: 4.0, v: [0, 0, 0] },
      ],
    },

    // Gentle squash-and-stretch on the cute belly bones
    Fin_Bone_Belly_001: {
      scale: [
        { t: 0.0, v: [1, 1, 1] },
        { t: 0.7, v: [1.04, 0.96, 1.04], ease: "inOutSine" },
        { t: 1.6, v: [0.95, 1.06, 0.95], ease: "inOutCubic" },
        { t: 2.3, v: [0.95, 1.06, 0.95], ease: "inOutSine" },
        { t: 3.0, v: [1.06, 0.95, 1.06], ease: "softOvershoot" },
        { t: 3.6, v: [1, 1, 1], ease: "inOutSine" },
        { t: 4.0, v: [1, 1, 1] },
      ],
    },
  },

  // Subtle living breath across the entire 4s cycle
  procedural(name, _t, phase) {
    const breath = Math.sin(phase * Math.PI * 2);
    if (name === "Fin_Bone_Spine002") {
      return { dScale: [1 + breath * 0.014, 1 - breath * 0.008, 1 + breath * 0.014] };
    }
    return null;
  },
};
