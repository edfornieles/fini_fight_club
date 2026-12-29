/**
 * Every 3D thing we made ourselves that goes in the pack. The models come straight out of the site's own scenes,
 * so a change there reaches the pack the next time make.mjs runs.
 * NOT here: public/props (tv, phone, remote, cushion, mushroom, flower), until ed says who made those.
 */
import type { ReactNode } from "react";
import { Euler, Group, Mesh, MeshStandardMaterial, type Object3D, SphereGeometry, Vector3 } from "three";
import { paintedItems } from "../../../src/components/three/paintedItems";
import { giftModels } from "../../../src/components/three/giftModels";
import { CUPS, KEEPSAKES, raceWheel } from "../../../src/components/three/trophies";
import { newRace } from "../../../src/game/rally/race";
import { GEAR as SPORT } from "../../../widget/web/src/gear";
import { Kart } from "../../../src/components/rally/Kart";
import { LuckyBox, useLuckyFace } from "../../../src/components/rally/LuckyBox";
import { Can } from "../../../src/components/three/money/Can";
import { CoolBox, Parasol } from "../../../src/components/three/weather/Heat";
import { SnowFriend } from "../../../src/components/three/weather/Snowy";
import { Kite } from "../../../src/components/three/weather/Windy";
// The rest are private to their files. vite.config.ts opens them up.
import * as TrackMagic from "../../../src/components/rally/TrackMagic";
import * as Valley from "../../../src/components/rally/Valley";
import * as Cove from "../../../src/components/rally/CoralCove";
import * as Starlight from "../../../src/components/rally/StarlightLoop";
import * as Props from "../../../src/components/three/FiniProps";
import * as Dojo from "../../../src/components/three/JapaneseDojoRoom";
import * as League from "../../../src/components/three/LeagueWorld3D";
import * as Bay from "../../../src/components/three/SplashBay";
import * as Wood from "../../../src/components/three/AcornWood";
import * as Volt from "../../../src/components/three/Voltara";
import * as Field from "../../../src/components/three/football/Field";
import * as Soul from "../../../src/components/soul/Things";
import * as SunDrop from "../../../src/components/rally/SunDrop";

const { Roller } = TrackMagic as any, { Mill, Balloon, Gate } = Valley as any, { Sailboat } = Cove as any, S = Starlight as any, { ChristmasTree, GiftBox, PartyBalloon } = Props as any,
  D = Dojo as any, L = League as any, { GreatClam, Castle, Things } = Bay as any, { GreatAcorn } = Wood as any, { Crystals, Lamps } = Volt as any, { Bat } = Field as any, { Flower, Coin, Station, Anything } = Soul as any;

export type Thing = {
  id: string; name: string; group: string;
  /** How big its longest side is, next to a Finiboo about 1.5 tall. Left out, it keeps the size it has on the site. */
  size?: number;
  make: () => ReactNode | Object3D;
  /** How many frames to let its scene run first, for things that grow or are placed as they go. */
  frames?: number;
  /** Which part of the scene to keep. */
  pick?: (root: Object3D) => Object3D;
  /** Parts that stay loose, so a game can turn them. */
  loose?: (root: Object3D) => Record<string, Object3D>;
  /** What a shader draws can't leave the browser, so it is painted onto the model instead. */
  photo?: boolean;
  /** Turn it so that its front faces you. */
  turn?: [number, number, number];
};
const ref = <T,>(current: T) => ({ current });
const at = (...path: number[]) => (o: Object3D) => path.reduce((x, i) => x.children[i], o);
const without = (o: Object3D, ...gone: number[]) => { gone.map((i) => o.children[i]).forEach((c) => o.remove(c)); return o; };
const only = (o: Object3D, ...kept: number[]) => { const g = new Group(); g.add(...kept.map((i) => o.children[i])); return g; };
const Lucky = () => <LuckyBox face={useLuckyFace()} />;
const flat = { map: null } as never;

const treats: [keyof typeof paintedItems, string][] = [["berry", "Berry"], ["honey", "Honey pot"], ["acorn", "Mossy acorn"], ["chili", "Chilli"], ["chamomile", "Chamomile teapot"], ["fizzy_pop", "Fizzy pop"], ["lucky_charm", "Lucky charm biscuit"], ["picnic", "Picnic basket"], ["tea_time", "Cup of tea"]];
const gear: [keyof typeof paintedItems, string][] = [["acornhelm", "Acorn helmet"], ["teacosy", "Tea cosy cape"], ["chiliscarf", "Chilli scarf"], ["berrypack", "Berry backpack"], ["starboots", "Star boots"], ["shell_up", "Shell shield"]];
const toys: [keyof typeof paintedItems, string][] = [["cheer", "Cheering horn"], ["first_bounce", "Ball on a spring"], ["tag_back", "Chasing vines"], ["counter_pop", "Pop"]];
const painted = (group: string, size: number, of: [keyof typeof paintedItems, string][]): Thing[] => of.map(([id, name]) => ({ id: id.replace("_", "-"), name, group, size, make: () => paintedItems[id]() }));

const karts: [string, string, string][] = [["racer", "Race car", "#fb2441"], ["monster", "Big wheel race car", "#13adc4"], ["rocket", "Rocket race car", "#f99222"], ["purple", "Purple race car", "#a46ae3"], ["green", "Green race car", "#65c628"]];
const kart = ([id, name, paint]: string[], index: number): Thing => ({
  id: `car-${id}`, name, group: "cars",
  make: () => <Kart race={newRace(1)} index={index} id={1024} preview={false} paint={paint} />,
  pick: (root) => { // the driver, the shield, the charm and the flames stay behind
    const body = root.children[0].children[1], kids = [...body.children];
    [kids[1], kids[2], kids[3], kids[kids.length - 1]].forEach((k) => body.remove(k));
    return body;
  },
  loose: (body) => {
    const groups = body.children.filter((c) => c.type === "Group"), wheels = groups.find((g) => g.children.length === 4 && g.children.every((c) => c.type === "Group"))!, steering = groups.find((g) => Math.abs(g.rotation.x + 0.65) < 0.01)!;
    return { steering_wheel: steering, ...Object.fromEntries(wheels.children.map((w) => [`wheel_${w.position.z > 0 ? "front" : "back"}_${w.position.x > 0 ? "left" : "right"}`, w])) };
  },
});

export const things: Thing[] = [
  ...painted("food", 0.5, treats), ...painted("gear", 0.8, gear), ...painted("toys", 0.6, toys),
  ...karts.map(kart),
  { id: "star-smiling", name: "Smiling star", group: "stars", size: 0.9, photo: true, make: () => new Mesh((SunDrop as any).starBody, SunDrop.expressions[0]) },
  { id: "star-gasping", name: "Gasping star", group: "stars", size: 0.9, photo: true, make: () => new Mesh((SunDrop as any).starBody, SunDrop.expressions[1]) },
  { id: "star-screaming", name: "Screaming star", group: "stars", size: 0.9, photo: true, make: () => new Mesh((SunDrop as any).starBody, SunDrop.expressions[2]) },
  { id: "star-sweet", name: "Sweet star", group: "stars", size: 0.7, make: () => giftModels.star() },
  { id: "star-golden", name: "Big golden star", group: "stars", size: 1.6, make: () => <L.BigStar glow={flat} at={[0, 0, 0]} size={1} />, pick: at(0, 2) },
  { id: "bolt", name: "Lightning bolt", group: "stars", size: 0.8, make: () => giftModels.bolt() },
  { id: "chestnut", name: "Rolling chestnut", group: "race track", size: 2.4, make: () => <Roller at={100} race={{ ...newRace(1), track: "wood" }} />, pick: at(0, 1), turn: [0, 0, 0] },
  { id: "space-rock", name: "Purple space rock", group: "race track", size: 2.1, make: () => <Roller at={100} race={{ ...newRace(1), track: "star" }} />, pick: (o) => at(0, 1, 0)(o) },
  { id: "beach-ball", name: "Beach ball", group: "race track", size: 1.2, make: () => <Roller at={100} race={{ ...newRace(1), track: "cove" }} />, pick: at(0, 1) },
  { id: "lucky-box", name: "Lucky box", group: "race track", size: 1.2, make: () => <Lucky />, pick: at(0, 0) },
  { id: "race-gate", name: "Start and finish gate", group: "race track", make: () => <Gate />, turn: [0, Math.PI, 0] },
  { id: "moon-gate", name: "Moon gate", group: "race track", make: () => <S.StartArch />, pick: (o) => only(o.children[0], 0, 1, 2, 3, 4, 5, 6) },
  { id: "hoop", name: "Speed hoop", group: "race track", size: 5, make: () => <S.Hoops />, pick: (o) => only(at(0, 0)(o), 0, 2, 3, 4, 5, 6, 7, 8, 9) },
  { id: "windmill", name: "Windmill", group: "places", make: () => <Mill x={0} z={0} yaw={0} />, pick: at(0), loose: (o) => ({ sails: o.children.find((c) => c.type === "Group" && c.position.y === 8)! }) },
  { id: "hot-air-balloon", name: "Hot air balloon", group: "places", make: () => <Balloon x={0} y={0} z={0} color="#ff6f61" />, pick: at(0) },
  { id: "sailing-boat", name: "Sailing boat", group: "places", make: () => <Sailboat x={0} z={0} index={0} />, pick: at(0) },
  { id: "sandcastle", name: "Sandcastle", group: "places", size: 1.7, make: () => <Castle tint="#ffffff" />, pick: at(0) },
  { id: "oak-stump", name: "Oak stump with toadstools", group: "places", make: () => <L.Stump n={0} /> },
  { id: "floating-island", name: "Floating island", group: "places", make: () => <L.Isle n={0} /> },
  { id: "reef", name: "Reef with coral", group: "places", make: () => <L.Reef n={0} /> },
  { id: "space-station", name: "Space station", group: "places", size: 2, make: () => <Station time={ref({ value: 0 })} />, pick: at(0, 1) },
  { id: "toadstool", name: "Toadstool", group: "nature", size: 0.5, make: () => <L.Toadstool at={[0, 0, 0]} size={1} /> },
  { id: "coral", name: "Coral", group: "nature", size: 0.9, make: () => <L.Coral at={[0, 0, 0]} size={1} colour="#ff7f8a" seed={3} /> },
  { id: "golden-acorn", name: "Golden acorn", group: "nature", size: 1.3, make: () => <L.GoldenAcorn glow={flat} at={[0, 0, 0]} size={1} />, pick: (o) => { const n = at(0, 2)(o); return without(n, n.children.length - 1); } },
  { id: "great-acorn", name: "Great acorn", group: "nature", size: 1.6, make: () => <GreatAcorn dark={false} />, pick: (o) => only(o.children[0], 1, 2) },
  { id: "golden-shell", name: "Golden shell with a pearl", group: "nature", size: 1.4, make: () => <L.GoldenShell glow={flat} at={[0, 0, 0]} size={1} />, pick: (o) => only(at(0, 2)(o), 0, 1, 2) },
  { id: "great-clam", name: "Pink clam with a pearl", group: "nature", size: 1.6, make: () => <GreatClam tint="#ffffff" dark={false} />, pick: (o) => { const clam = o.children[0]; clam.children[2].position.y = 1.02; return clam; } },
  { id: "crystals", name: "Crystals", group: "nature", size: 1.6, make: () => <Crystals count={48} />, pick: (o) => { const m = (o.children[0] as any); for (let i = 0; i < m.count; i++) if (i % 8) m.setMatrixAt(i, m.matrix.clone().makeScale(0, 0, 0)); return m; } },
  { id: "garden-flower", name: "Garden flower", group: "nature", size: 0.8, make: () => <Flower c="#ff8fc7" h={0.62} /> },
  { id: "sprout-lamp", name: "Lamp that grew", group: "nature", size: 3.4, make: () => <Lamps />, pick: at(0, 0) },
  { id: "snow-friend", name: "Snow Finiboo", group: "nature", size: 0.9, frames: 90, make: () => <SnowFriend at={[0, 0, 0]} state={ref({ made: 3, squash: 0 })} phase="day" />, pick: at(0), turn: [0, 0.32, 0] },
  { id: "vase", name: "Vase of blossom", group: "home", size: 1, make: () => <D.SakuraVase /> },
  { id: "lantern", name: "Paper lantern", group: "home", size: 1.1, make: () => <D.ChochinLantern position={[0, 0, 0]} phase="dusk" />, pick: (o) => only(o.children[0], 0, 1, 2, 5, 6) },
  { id: "practice-rack", name: "Rack of practice sticks", group: "home", size: 1.5, make: () => <D.PracticeRack beam="#8a5a3f" />, turn: [0, -0.38, 0] },
  { id: "tv", name: "Little telly", group: "home", size: 0.8, make: () => KEEPSAKES.tv() },
  { id: "cushion", name: "Cloud cushion", group: "home", size: 0.9, make: () => KEEPSAKES.cushion() },
  { id: "mushroom-lamp", name: "Mushroom lamp", group: "home", size: 0.8, make: () => KEEPSAKES.mushroom() },
  { id: "pot-flower", name: "Flower", group: "home", size: 0.8, make: () => KEEPSAKES.flower() },
  { id: "rug", name: "Rug", group: "home", size: 1.4, make: () => KEEPSAKES.rug() },
  { id: "watering-can", name: "Watering can", group: "home", size: 0.6, frames: 90, make: () => <Can pose={ref({ grip: new Vector3(), tip: 0, shown: true })} onto={ref({ root: new Vector3() })} onDrop={() => {}} />, pick: at(0) },
  { id: "cool-box", name: "Cool box", group: "home", size: 0.7, make: () => <CoolBox at={[0, 0, 0]} open={ref(0)} />, pick: at(0), turn: [0, 0.38, 0], loose: (o) => ({ lid: o.children[3] }) },
  { id: "parasol", name: "Parasol", group: "home", size: 2.4, frames: 1, make: () => <Parasol high={ref(1.7)} time={{ value: 0 }} />, pick: at(0) },
  { id: "christmas-tree", name: "Christmas tree", group: "home", size: 1.5, make: () => <ChristmasTree /> },
  { id: "present", name: "Present", group: "home", size: 0.6, make: () => <GiftBox /> },
  { id: "party-balloon", name: "Party balloon", group: "toys", size: 1.1, make: () => <PartyBalloon /> },
  { id: "kite", name: "Kite", group: "toys", size: 1.1, frames: 90, make: () => <Kite pose={ref({ shown: true, to: new Vector3(0, 1, 0), grip: new Vector3(0, 0, 0), pull: 1 }) as never} time={{ value: 0 }} />, pick: (o) => only(o, 0, 2, 3) },
  { id: "storybook", name: "Open book", group: "toys", size: 1.1, make: () => <Anything time={ref({ value: 0 })} />, pick: at(0, 0), turn: [-0.5, 0, 0] },
  { id: "coin", name: "Star coin", group: "toys", size: 0.6, make: () => <Coin time={ref({ value: 0 })} /> },
  ...(["basketball", "gridiron", "baseball", "hockey"] as const).map((k, i): Thing => ({ id: ["basketball", "american-football", "baseball", "puck"][i], name: ["Basketball", "American football", "Baseball", "Puck"][i], group: "sport", size: [0.5, 0.55, 0.22, 0.26][i], make: () => SPORT[k].ball() })),
  { id: "bat", name: "Baseball bat", group: "sport", size: 1, make: () => <Bat material={new MeshStandardMaterial({ color: "#d9a066", roughness: 0.6 })} /> },
  { id: "cup-acorn", name: "Acorn cup", group: "prizes", size: 0.9, make: () => CUPS.meadow() },
  { id: "cup-beach", name: "Beach cup", group: "prizes", size: 0.9, make: () => CUPS.sunset() },
  { id: "cup-electric", name: "Electric cup", group: "prizes", size: 0.9, make: () => CUPS.moonlit() },
  { id: "wheel-wood", name: "Wood race prize", group: "prizes", size: 0.8, make: () => raceWheel("wood") },
  { id: "wheel-cove", name: "Cove race prize", group: "prizes", size: 0.8, make: () => raceWheel("cove") },
  { id: "wheel-star", name: "Star race prize", group: "prizes", size: 0.8, make: () => raceWheel("star") },
  ...["blue", "pink"].map((k, i): Thing => ({ id: `planet-${k}`, name: ["Blue planet", "Ringed planet"][i], group: "places", size: 3, make: () => { const g = new Group(); g.add(new Mesh(new SphereGeometry(1, 48, 32), new MeshStandardMaterial({ map: i ? S.paintPlanet() : S.paintWorld(), roughness: 0.9 }))); if (i) { const r = new Mesh(S.ringGeometry(1.35, 2.1), new MeshStandardMaterial({ map: S.paintRing(), transparent: true, side: 2, roughness: 1 })); r.setRotationFromEuler(new Euler(-1.25, 0.2, 0)); g.add(r); } return g; } })),
];
void Things;
