/** THE FAVOURITE, episode 1. A Fini watches its human bring home another Fini.
 *  film.tsx draws it. Luna stands at the middle of the room; the door is towards +z, the window behind at -z. Nobody ever sees the human's face. */
export type V3 = [number, number, number];
export const CAST = { luna: 1565, floss: 1207 } as const;
export type Who = keyof typeof CAST;
/** A face. `lid`: how far the lids are down, 0 to 5. `look`: where the light in the eye sits, which is where they look: left or right, up or down, -1 to 1.
 *  `wet`: tears standing in the eye. `brow`: inner ends up (sad) above 0, down (cross) below. `mouth`: a name from the face sheets. */
export type Face = { lid?: number; look?: [number, number]; wet?: number; brow?: number; high?: number; mouth: string };
export type Part = { at: V3; to?: V3; turn?: number; tilt?: number; roll?: number; arms?: [number, number]; face: Face; then?: [number, Face][]; tear?: [number, number]; stand?: string; from?: number };
/** A gloved hand: where the wrist is, how it is turned, how far the fingers are closed, 0 to 1. */
export type Hand = { side: 1 | -1; at: V3; to?: V3; turn: V3; close: number };
export type Shot = { name: string; long: number; still: number; beat: string; says?: string; sees: string; from: V3; to?: V3; look: V3; lookTo?: V3; fov: number; sharp: V3; blur: number; door: [number, number]; candle?: boolean; parts: Partial<Record<Who, Part>>; hands?: Hand[]; shoulder?: V3; flakes?: boolean; boots?: boolean };

const HOPE: Face = { look: [0.5, -0.7], brow: 1, high: 1, mouth: "own" }, HELD: Face = { look: [0.4, 0], brow: 1, mouth: "own" }, FALL: Face = { look: [0.6, 0.5], brow: 2, lid: 1, mouth: "flat" }, BREAK: Face = { look: [0, 0.3], brow: 2, lid: 1, wet: 2, mouth: "wavy" }, GONE: Face = { look: [0.2, -0.3], brow: 2, wet: 2, mouth: "frown" };
export const SHOTS: Shot[] = [
  { name: "home", long: 2.4, still: 1.9, beat: "The wound", says: "HUMAN (at the door): We're home.", sees: "Luna has waited up. Light from the opening door slides across its face, and it smiles.",
    from: [0.1, 0.95, 3.1], to: [0.1, 0.95, 2.8], look: [0, 0.88, 0], fov: 34, sharp: [0, 0.9, 0.4], blur: 0.05, door: [0, 0.75], candle: true, parts: { luna: { at: [0, 0, 0], turn: 0.12, tilt: -0.1, face: { look: [0.5, 0], brow: 0, lid: 1, mouth: "flat" }, then: [[0.9, HOPE]] } } },
  { name: "other", long: 2.4, still: 1.6, beat: "The wound", says: "HUMAN: There you go, little one.", sees: "Over Luna's shoulder: two gloved hands set somebody else down in the light.",
    from: [-0.3, 1.75, -3.3], to: [-0.25, 1.7, -3.1], look: [0.95, 0.75, 2.2], fov: 34, sharp: [1.1, 0.7, 2.3], blur: 0.06, door: [1, 1], boots: true, candle: true, parts: { luna: { at: [-0.1, 0, 0], turn: 0.4, face: HELD }, floss: { at: [1.1, 0.35, 2.3], to: [1.1, 0, 2.3], turn: Math.PI + 0.5, face: { look: [-0.3, 0], brow: 1, mouth: "o" } } },
    hands: [{ side: -1, at: [0.35, 1.7, 2.45], to: [0.35, 1.35, 2.45], turn: [0, 0, 0.12], close: 0.5 }, { side: 1, at: [1.85, 1.7, 2.45], to: [1.85, 1.35, 2.45], turn: [0, 0, -0.12], close: 0.5 }] },
  { name: "falls", long: 2.4, still: 2.0, beat: "The desire", sees: "Luna is still smiling. Then it isn't.",
    from: [0.15, 0.95, 2.6], to: [0.12, 0.93, 2.3], look: [0, 0.9, 0], fov: 33, sharp: [0, 0.9, 0.4], blur: 0.05, door: [1, 1], candle: true, parts: { luna: { at: [0, 0, 0], turn: 0.2, face: HELD, then: [[1.0, { ...HELD, mouth: "flat" }], [1.6, FALL]] } } },
  { name: "cake", long: 3.2, still: 1.8, beat: "The desire", says: "LUNA: I waited up.", sees: "A tiny cake with a candle shaped like a 1. They have been together a year today.",
    from: [0.5, 0.45, 4.1], to: [0.5, 0.45, 3.9], look: [0.2, 0.75, 0.4], fov: 30, sharp: [0.1, 0.8, 0.7], blur: 0.03, door: [1, 1], candle: true, parts: { luna: { at: [0, 0, 0], turn: 0.15, tilt: -0.12, face: { look: [0.5, -0.7], brow: 2, mouth: "o" } } } },
  { name: "come", long: 2.8, still: 2.0, beat: "The escalation", says: "HUMAN: Come here, you.", sees: "The hands reach down. Luna holds up its arms.",
    from: [-1.9, 0.6, 4.0], look: [0.3, 1.55, 0.6], fov: 42, sharp: [0, 0.9, 0.2], blur: 0.04, door: [1, 1], candle: true, parts: { luna: { at: [0, 0, 0], turn: 0.35, tilt: -0.3, arms: [0.5, 1.4], face: HOPE } },
    hands: [{ side: -1, at: [0.0, 3.4, 1.9], to: [0.0, 2.75, 1.5], turn: [0.5, 0, 0.15], close: 0.15 }, { side: 1, at: [1.3, 3.4, 1.9], to: [1.2, 2.75, 1.5], turn: [0.5, 0, -0.15], close: 0.15 }] },
  { name: "past", long: 2.8, still: 1.8, beat: "The escalation", sees: "They go past Luna, and lift the other one.",
    from: [-3.7, 1.1, 2.6], to: [-3.6, 1.15, 2.6], look: [0.6, 1.3, 0.8], fov: 40, sharp: [1.2, 1.3, 1.0], blur: 0.05, door: [1, 1], candle: true, parts: { luna: { at: [-0.35, 0, 0.7], turn: 0.5, tilt: -0.3, arms: [-1, 0], face: { ...HOPE, mouth: "o" } }, floss: { at: [1.3, 0.1, 0.9], to: [1.3, 1.2, 0.9], turn: -0.9, face: { look: [-0.5, 0.4], brow: 1, mouth: "flat" } } },
    hands: [{ side: -1, at: [0.6, 1.5, 1.15], to: [0.6, 2.6, 1.15], turn: [0, -0.3, 0.12], close: 0.55 }, { side: 1, at: [2.05, 1.5, 0.9], to: [2.05, 2.6, 0.9], turn: [0, -0.3, -0.12], close: 0.55 }] },
  { name: "arms", long: 3.0, still: 1.1, beat: "The escalation", sees: "Silence. Luna's arms are still up.",
    from: [0, 1.35, 4.6], to: [0, 1.25, 4.2], look: [0, 0.85, 0], fov: 34, sharp: [0, 0.8, 0.2], blur: 0.03, door: [1, 0.8], candle: true, parts: { luna: { at: [0, 0, 0], turn: 0, tilt: -0.15, arms: [-1, 0], face: { look: [0.4, -0.7], brow: 2, wet: 1, mouth: "flat" } } } },
  { name: "song", long: 3.2, still: 2.2, beat: "The reversal", says: "The human hums a lullaby.\nLUNA: That's our song.", sees: "It is the tune they hum to Luna every night.",
    from: [-0.25, 0.95, 2.35], to: [-0.22, 0.95, 2.1], look: [0.02, 0.88, 0], fov: 32, sharp: [0, 0.9, 0.4], blur: 0.05, door: [0.8, 0.6], candle: true, parts: { luna: { at: [0, 0, 0], turn: -0.15, face: { ...BREAK, mouth: "o" }, tear: [1.2, 2.8] } } },
  { name: "over", long: 2.4, still: 1.4, beat: "The reversal", sees: "The newcomer looks back over the human's shoulder. It isn't proud. It looks sorry.",
    from: [-0.2, 2.6, 1.4], look: [0.1, 3.0, 5], fov: 36, sharp: [0.1, 3.0, 4.6], blur: 0.05, door: [1, 1], flakes: true, shoulder: [0.1, 2.05, 4.0], parts: { floss: { at: [0.1, 2.1, 4.75], to: [0.1, 2.15, 5.0], turn: Math.PI, face: { look: [0, 0.6], brow: 2, lid: 1, mouth: "flat" } } } },
  { name: "long", long: 4.2, still: 2.9, beat: "The reversal", says: "FLOSS (a whisper): Don't worry.\nI won't be here long.", sees: "Flakes of pink sugar are coming off it.",
    from: [0, 2.95, 2.55], to: [0.02, 2.95, 2.8], look: [0.1, 3.0, 5], fov: 38, sharp: [0.1, 3.0, 4.6], blur: 0.05, door: [1, 1], flakes: true, shoulder: [0.1, 1.95, 4.0], parts: { floss: { at: [0.1, 2.15, 5.0], to: [0.1, 2.15, 5.1], turn: Math.PI, tilt: 0.08, face: { look: [0, 0.6], brow: 2, lid: 1, wet: 1, mouth: "o" } } } },
  { name: "dark", long: 3.2, still: 1.2, beat: "The cliffhanger", sees: "The door closes. The candle goes out. What did it mean?",
    from: [0.05, 0.93, 2.1], to: [0.05, 0.92, 1.85], look: [0, 0.9, 0], fov: 34, sharp: [0, 0.9, 0.4], blur: 0.05, door: [0.35, 0], parts: { luna: { at: [0, 0, 0], turn: 0, face: { ...GONE, look: [0, 0] } } } },
];
export const FPS = 25;
