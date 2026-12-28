/** The moves this app ships with. scripts/prepare.mjs reads the names from this file. */
import type { Mood } from "./native";

export const MOOD_CLIP: Record<Mood, string> = {
  thrilled: "fin_dance",
  happy: "fin_happy_idle2",
  calm: "fin_neutral_idle",
  sleepy: "fin_neutral_yawn",
  sad: "fin_mope",
  poorly: "fin_neutral_littlecold",
};
export const WAVE = "fin_wave", JUMP = "fin_happy_jump", EAT = "fin_custom_eat", CHEER = "fin_superhappy_jumpwave", SURPRISE = "fin_hugesurprise";

/** Older moves, given beats of their own. `secs` is how much of a long one is used. */
export const BORED = { clip: "fin_bored", huffs: 2, looks: 5.2 }, GIGGLE = "fin_happy_jumpwave";
export const ROLL = { clip: "fin_rollingaroundtherain", secs: 4.6, splashes: [0.5, 2.3, 3, 3.7], gets: 4 };
export const CHASE = { clip: "fin_happy_butterfly", secs: 8.4, sees: 0.5, turns: [2, 4.6, 6.4], stops: 7.6 };
export const TWIRL = { clip: "fin_dancingwithstars", spins: [1.2, 2.4, 4.6, 6.6], ends: 7.5 };

/** In the rain: a leaf to stand under, and a puddle. Times are in seconds, and match scripts/anim/make_clips.py. */
export const LEAF = { clip: "fin_custom_leaf", up: 62 / 30, down: 92 / 30, drip: 100 / 30, plip: 112 / 30, settled: 140 / 30 };
export const PUDDLE = { clip: "fin_custom_puddle", spots: 10 / 30, go: 34 / 30, land: 51 / 30, stomps: [70 / 30, 80 / 30, 90 / 30], proud: 96 / 30, home: 121 / 30, reach: 0.6 };

/** Clear skies and snow. Same rule: seconds, matching make_clips.py. */
export const BASK = { clip: "fin_custom_bask", full: 70 / 30, sigh: 84 / 30 };
export const FLUTTER = { clip: "fin_custom_butterfly", sees: 14 / 30, lands: 48 / 30, giggles: 56 / 30, leaves: 98 / 30, hops: [116 / 30, 134 / 30], wave: 143 / 30 };
export const GAZE = { clip: "fin_custom_stargaze" };
export const WISH = { clip: "fin_custom_wish", spots: 10 / 30, across: 46 / 30, folds: 64 / 30, wished: 112 / 30, eee: 118 / 30 };
export const FLAKE = { clip: "fin_custom_snowflake", out: 50 / 30, lands: 84 / 30, looks: 97 / 30, melts: 118 / 30 };
export const SNOWPLAY = { clip: "fin_custom_snowplay", pats: [22 / 30, 34 / 30, 46 / 30], admires: 60 / 30, scoop: 82 / 30, throws: 92 / 30, under: 104 / 30, shakes: [138 / 30, 146 / 30], done: 156 / 30 };

/** Weather that has gone on too long, and the day it changes. */
export const FEDUP = { clip: "fin_custom_fedup", looks: 40 / 30, breath: 64 / 30, sigh: 79 / 30, huffs: 104 / 30, taps: [112 / 30, 122 / 30, 132 / 30], gives: 150 / 30 };
export const WILT = { clip: "fin_custom_wilt", brow: 46 / 30, wiped: 70 / 30, fans: [98 / 30, 108 / 30, 118 / 30, 128 / 30, 138 / 30], sags: 150 / 30 };
export const ATLAST = { clip: "fin_custom_atlast", sees: 9 / 30, shakes: 22 / 30, shaken: 42 / 30, leaps: [55 / 30, 125 / 30], lands: [70 / 30, 142 / 30], spins: 78 / 30, sky: 152 / 30 };

/** Lying down to sleep, sleeping, being woken, and getting ready for the day. */
export const SLUMBER = { clip: "fin_custom_slumber" };
export const NESTLE = { clip: "fin_custom_nestle", yawns: 14 / 30, turns: 52 / 30, pats: [111 / 30, 119 / 30], down: 156 / 30, wriggles: 164 / 30, sighs: 192 / 30 };
export const ROUSE = { clip: "fin_custom_rouse", peeps: 8 / 30, no: 18 / 30, up: 46 / 30, rubs: 72 / 30, yawns: 112 / 30, blinks: 140 / 30, sees: 152 / 30, waves: 160 / 30, stands: 188 / 30 };
export const STRETCH = { clip: "fin_custom_stretch", folds: 4 / 30, up: 38 / 30, phew: 90 / 30, shakes: 98 / 30 };
export const WASH = { clip: "fin_custom_wash", scrubs: [12 / 30, 22 / 30, 32 / 30, 42 / 30], ear: 60 / 30, clean: 97 / 30 };

/** Wind and fog. Same rule. */
export const GALE = { clip: "fin_custom_gale", gust: 66 / 30, held: 98 / 30, digs: 112 / 30 };
export const KITE = { clip: "fin_custom_kite", tugs: [10 / 30, 24 / 30], up: 40 / 30, wee: 62 / 30, down: 128 / 30, again: 155 / 30, lands: 164 / 30 };
export const PEER = { clip: "fin_custom_peer", steps: [48 / 30, 61 / 30, 74 / 30, 200 / 30, 213 / 30, 226 / 30], toes: 146 / 30, over: 196 / 30 };
export const WHO = { clip: "fin_custom_whosthere", jumps: 11 / 30, hides: 22 / 30, waves: 56 / 30, light: 98 / 30, bush: 121 / 30, giggles: 132 / 30, bows: 172 / 30, up: 190 / 30 };

/** Heat and frost. Same rule. */
export const SWELTER = { clip: "fin_custom_swelter", slows: 62 / 30, blop: 113 / 30, up: 164 / 30, again: 200 / 30 };
export const LOLLY = { clip: "fin_custom_lolly", out: 10 / 30, licks: [44 / 30, 60 / 30, 76 / 30], bites: 96 / 30, freezes: 106 / 30, ahh: 148 / 30, done: 190 / 30 };
export const STAMP = { clip: "fin_custom_stamp", steps: [7, 15, 22, 30, 37, 45, 157, 165, 172].map((f) => f / 30), breath: 62 / 30, blows: [80 / 30, 88 / 30, 96 / 30], rubs: 110 / 30 };
export const SLIP = { clip: "fin_custom_slip", toe: 14 / 30, on: 38 / 30, whoas: [56 / 30, 70 / 30], glides: 93 / 30, off: 135 / 30, tada: 144 / 30 };

/** Looking after today's plant. Same rule. */
export const WATER = { clip: "fin_custom_water", hup: 14 / 30, tips: 40 / 30, stops: 88 / 30, looks: 112 / 30, pleased: 124 / 30, puts: 146 / 30 };
export const INSPECT = { clip: "fin_custom_inspect", close: 36 / 30, other: 60 / 30, boop: 87 / 30, back: 93 / 30, nods: [110 / 30, 119 / 30] };
export const TEND = { clip: "fin_custom_tend", under: 40 / 30, up: 64 / 30, tells: [70 / 30, 84 / 30, 98 / 30], down: 113 / 30, gone: 124 / 30, pats: [136 / 30, 146 / 30] };
export const BRACE = { clip: "fin_custom_brace", blown: 12 / 30, holds: 54 / 30, peeps: 126 / 30, goes: 150 / 30 };
/** Old moves for money, with how much of each is used. */
export const COUGH = { clip: "fin_cough", secs: 6 }, FRET = { clip: "fin_distresssway", secs: 6.5 }, SHIVER = { clip: "fin_shiver", secs: 5 }, HUNGRY = { clip: "fin_hungrystomach", secs: 6.5 }, CROSS = { clip: "fin_angry", secs: 6 }, HELLO = { clip: "fin_neutral_wave", secs: 6 }, YAWN = { clip: "fin_neutral_yawn", secs: 7 };
export const TILTS = "fin_neutral_idle2", HOPELESS = "fin_supersad_idle", DROWSY = "fin_neutral_sleepyeyes";
/** A storm, from inside a den. */
export const HUDDLE = { clip: "fin_custom_huddle", up: 44 / 30, peeps: 104 / 30, shivers: 148 / 30 };
export const THUNDER = { clip: "fin_custom_thunder", flash: 2 / 30, counts: [34 / 30, 52 / 30, 70 / 30], boom: 83 / 30, eye: 137 / 30, gone: 160 / 30, brave: 179 / 30, bows: 214 / 30 };
/** At the football. Same rule. */
export const SCARF = { clip: "fin_custom_scarf", taps: [16 / 30, 48 / 30, 80 / 30, 112 / 30], long: 74 / 30, ends: 112 / 30 };
export const WINDMILL = { clip: "fin_custom_windmill", starts: 22 / 30, lands: [38, 54, 70, 86, 102].map((f) => f / 30), yes: 124 / 30, ends: 134 / 30 };
export const KICK = { clip: "fin_custom_kick", back: 24 / 30, thump: 34 / 30, wobbles: 42 / 30, looks: 66 / 30, back2: 106 / 30 };
export const CANTLOOK = { clip: "fin_custom_cantlook", hides: 12 / 30, peeps: 64 / 30, no: 94 / 30, breath: 132 / 30 };
export const APPLAUD = { clip: "fin_custom_applaud", claps: [30, 42, 54, 66, 78, 90, 102].map((f) => f / 30), nods: 122 / 30 };
export const KNIT = { clip: "fin_custom_knit", clicks: [0, 12, 24, 36, 48, 60, 72, 84, 154].map((f) => (f + 3) / 30), lifts: 100 / 30, nods: 118 / 30 };
/** At the other sports, with the ball, the bat or the stick. */
export const SHOOT = { clip: "fin_custom_shoot", takes: 15 / 30, bounce: 34 / 30, dips: 50 / 30, lets: 58 / 30, yes: 92 / 30 };
export const THROW = { clip: "fin_custom_throw", takes: 14 / 30, back: 28 / 30, lets: 42 / 30, looks: 68 / 30 };
export const SWING = { clip: "fin_custom_swing", ready: 12 / 30, pitch: 26 / 30, hits: 44 / 30, over: 52 / 30, looks: 70 / 30 };
export const SLAP = { clip: "fin_custom_slap", taps: [18 / 30, 26 / 30], back: 38 / 30, hits: 46 / 30, over: 54 / 30, yes: 72 / 30 };
/** In between, when nothing in particular is happening. */
export const SNEEZE = { clip: "fin_custom_sneeze", ahs: [10 / 30, 30 / 30, 44 / 30], choo: 51 / 30, who: 70 / 30, wipes: 95 / 30 };
export const HUM = { clip: "fin_custom_hum", notes: [22, 38, 52, 68, 82, 134, 148].map((f) => f / 30), twirls: 100 / 30, oh: 156 / 30, shy: 165 / 30 };
export const PLOP = { clip: "fin_custom_plop", bump: 23 / 30, leans: 44 / 30, looks: [62 / 30, 90 / 30], pats: [140 / 30, 148 / 30], up: 178 / 30, lands: 196 / 30 };
/** Something dangerous, a long way off. */
export const SHELTER = { clip: "fin_custom_shelter", hears: 6 / 30, ducks: 34 / 30, peeks: 138 / 30 };

/** Where in the move the widget's little loop is taken from: start and length, in seconds. */
export const LOOP: Record<Mood | "rain" | "asleep" | "wind" | "fog" | "frost" | "storm" | "cosy", { clip: string; from: number; length: number }> = {
  thrilled: { clip: "fin_dance", from: 1, length: 1.1 },
  happy: { clip: "fin_happy_idle2", from: 0.4, length: 1.2 },
  calm: { clip: "fin_neutral_idle", from: 0.5, length: 1.4 },
  sleepy: { clip: "fin_neutral_yawn", from: 0.5, length: 1.6 },
  sad: { clip: "fin_mope", from: 1, length: 1.6 },
  poorly: { clip: "fin_neutral_littlecold", from: 1, length: 1 },
  asleep: { clip: "fin_custom_slumber", from: 0, length: 3.2 },
  wind: { clip: "fin_custom_gale", from: 0.2, length: 1.2 },
  fog: { clip: "fin_custom_peer", from: 0.2, length: 1.1 },
  storm: { clip: "fin_custom_huddle", from: 4.8, length: 1.2 },
  frost: { clip: "fin_custom_stamp", from: 0.25, length: 1.5 },
  rain: { clip: "fin_custom_leaf", from: 4.7, length: 1.2 },
  cosy: { clip: "fin_custom_cosy", from: 0, length: 2.5 },
};

/** How your day is going, and the things you look forward to. Same rule. */
export const MARCH = { clip: "fin_custom_march", lands: [20, 32, 44, 56, 68, 80, 92, 104].map((f) => f / 30), halt: 114 / 30, salutes: 124 / 30, eases: 148 / 30, proud: 156 / 30 };
export const COSY = { clip: "fin_custom_cosy" };
export const COCOA = { clip: "fin_custom_cocoa", smells: 8 / 30, blows: [30 / 30, 50 / 30], sips: 76 / 30, sipped: 104 / 30, ahh: 114 / 30, pats: [150 / 30, 160 / 30], back: 190 / 30 };
export const NOD = { clip: "fin_custom_nod", sinks: 10 / 30, jerks: 58 / 30, looks: 74 / 30, again: 104 / 30, trips: 158 / 30, waves: 176 / 30 };
export const WELCOME = { clip: "fin_custom_welcome", hm: 19 / 30, you: 26 / 30, leaps: [36 / 30, 58 / 30], lands: [50 / 30, 72 / 30], arms: 80 / 30, hugs: 124 / 30, ends: 156 / 30 };
export const KNOCK = { clip: "fin_custom_knock", peeps: 46 / 30, taps: [70, 79, 112, 120, 128].map((f) => f / 30), waits: 90 / 30, waves: 142 / 30, back: 172 / 30 };
export const BREATHE = { clip: "fin_custom_breathe", in: 4, out: 6 };
export const SIP = { clip: "fin_custom_sip", takes: 12 / 30, has: 26 / 30, tips: 38 / 30, gulps: [46, 58, 70, 82].map((f) => f / 30), ahh: 95 / 30, hics: [122 / 30, 146 / 30], laughs: 150 / 30, puts: 177 / 30 };
export const MOONCUP = { clip: "fin_custom_mooncup", sees: 10 / 30, reaches: 30 / 30, has: 58 / 30, down: 88 / 30, up: 140 / 30, goes: 160 / 30, bye: 204 / 30 };
export const CANTWAIT = { clip: "fin_custom_cantwait", bounces: [18, 28, 38, 48, 58].map((f) => f / 30), looks: 62 / 30, holds: 84 / 30, rips: 90 / 30, flings: 100 / 30, dances: 112 / 30, ends: 154 / 30 };

/** Going for a run, lifting things, stretching, and what it all feels like afterwards. Same rule. */
export const JOG = { clip: "fin_custom_jog", lands: [16, 24, 32, 40, 48, 56, 64, 72, 80, 88, 96, 104, 112, 120, 128].map((f) => f / 30), looks: 54 / 30, waves: 66 / 30, faster: 94 / 30, stops: 132 / 30, come: 140 / 30 };
export const PUFF = { clip: "fin_custom_puff" };
export const FLOP = { clip: "fin_custom_flop", moment: 20 / 30, whoas: [60 / 30, 74 / 30], bump: 98 / 30, dizzy: 104 / 30, thud: 134 / 30, fine: 166 / 30, drops: 196 / 30, up: 210 / 30, brow: 236 / 30, flick: 262 / 30, sees: 276 / 30, stands: 334 / 30 };
export const HEART = { clip: "fin_custom_heart", beats: [22, 31, 40, 50, 61, 73, 87, 104, 124, 147, 173].map((f) => f / 30), in: 176 / 30, out: 186 / 30 };
export const LIFT = { clip: "fin_custom_lift", rubs: [16 / 30, 22 / 30, 28 / 30], grips: 48 / 30, tugs: [57 / 30, 70 / 30], right: 78 / 30, heaves: 84 / 30, up: 96 / 30, shoves: 131 / 30, top: 140 / 30, lets: 172 / 30, lands: 181 / 30, feet: 192 / 30, shows: [204 / 30, 229 / 30], ends: 250 / 30 };
export const CURL = { clip: "fin_custom_curl", grips: 35 / 30, stands: 46 / 30, reps: [66 / 30, 90 / 30, 110 / 30, 117 / 30, 124 / 30, 131 / 30, 149 / 30, 167 / 30], shoves: 180 / 30, top: 190 / 30, slips: 208 / 30, saves: 228 / 30, puts: 262 / 30, loose: 278 / 30, ends: 320 / 30 };
export const KETTLE = { clip: "fin_custom_kettle", grips: 25 / 30, lifts: 38 / 30, highs: [58 / 30, 84 / 30, 110 / 30], lows: [47 / 30, 71 / 30, 97 / 30, 122 / 30], spins: 126 / 30, slows: 164 / 30, lands: 180 / 30, dizzy: 190 / 30, again: 238 / 30, ends: 270 / 30 };
export const LIMBER = { clip: "fin_custom_limber", bump: 20 / 30, bounces: [44 / 30, 56 / 30], looks: 62 / 30, breath: 70 / 30, reaches: 84 / 30, got: 106 / 30, leans: [138 / 30, 162 / 30], up: 200 / 30, lands: 216 / 30 };
export const BALANCE = { clip: "fin_custom_balance", calm: 12 / 30, hm: 80 / 30, uhoh: 100 / 30, hops: [130 / 30, 142 / 30], holds: 152 / 30, bows: 192 / 30 };
export const SORE = { clip: "fin_custom_sore", ows: [29 / 30, 133 / 30], rubs: 44 / 30, creaks: [87 / 30, 99 / 30, 110 / 30], laughs: 145 / 30, smiles: 180 / 30 };
