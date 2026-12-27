import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
const G={"Ready for weather":[["fin_happy_idle2","Happy standing"],["fin_happy_jump","Big jump"],["fin_superhappy_jumpwave","Jump for joy"],["fin_custom_jump","Hop (squash and land)"],["fin_dance","Dance"],["fin_happy_dancesequence","Long dance"],["fin_dancingwithstars","Spinning dance"],["fin_happy_butterfly","Chasing a butterfly"],["fin_hugesurprise","Huge surprise"],["fin_neutral_idle","Calm standing"],["fin_neutral_yawn","Yawn"],["fin_neutral_littlecold","A little cold"],["fin_shiver","Shiver"],["fin_cough","Cough"],["fin_mope","Mope"],["fin_distresssway","Worried sway"],["fin_supersad_idle","Very sad standing"],["fin_happy_watchingtv","Sitting"],["fin_rollingaroundtherain","Rolling on the ground"],["fin_throwstorm","Blown over by a storm"]],
"Everyday moves":[["fin_wave","Small wave"],["fin_neutral_wave","Leaning wave"],["fin_happy_jumpwave","Happy wave"],["fin_neutral_jump","Small bounce"],["fin_neutral_butterfly","Watching a butterfly"],["fin_bored","Bored, looking round"],["fin_hungrystomach","Hungry tummy"],["fin_neutral_sleepyeyes","Sleepy sway"],["fin_neutral_idle2","Copy of calm standing"],["fin_cloud","Under a cloud (just stands)"],["fin_happy_workout","Workout (just stands)"],["fin_neutral_workout","Copy of workout"],["fin_sad_workout","Copy of workout"],["fin_supersad_workout","Copy of workout"],["fin_neutral_watchingtv","Sitting, calm"],["fin_watchingtv","Sitting, older take"],["fin_happy_walk","Walk around, happy"],["fin_neutral_walk","Walk around, calm"],["fin_walk","Walk around, older take"],["fin_custom_walk","Walk on the spot"],["fin_custom_run","Run on the spot"],["fin_happy_flying","Flying, happy"],["fin_neutral_flying","Flying, calm"],["fin_custom_catch_throw","Catch and throw"],["fin_custom_eat","Eat"],["fin_custom_faces","Face test"],["fin_dojo_bow","Bow"]],
"Too distressing: keep out":[["fin_angry","Angry"],["fin_banginghead","Banging head"],["fin_raincrying","Crying on the ground"],["fin_raindesperate","Desperate in rain"],["fin_supersad_laying","Lying down, very sad"],["fin_neardead","Near dead"],["fin_dying","Dying"],["fin_vomit_little","Being sick, a little"],["fin_vomit_badly","Being sick, badly"],["fin_vomit_little_floor","Being sick, on floor"],["fin_vomit_badly_floor","Being sick, on floor, badly"]]};

const at = "http://localhost:5199/", ids = [...readFileSync("src/game/run/roster.ts", "utf8").matchAll(/^\s+\["([^"]+)", (\d+), \d, "/gm)].map((m) => m[2]);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const MOOD = (c) => /sad|mope|cry|desper|dying|dead|distress|storm|raining|rolling|bang/.test(c) ? "sad" : /cough|cold|shiver|vomit/.test(c) ? "poorly" : /yawn|sleepy/.test(c) ? "sleepy" : /neutral|bored|hungry|cloud|bow|walk/.test(c) ? "calm" : "happy";
const jobs = Object.values(G).slice(0, 2).flat().map(([c, d], i) => ({ c, d, id: ids[(i * 7) % ids.length] })), done = {};
await Promise.all([0, 1, 2, 3].map(async () => {
  for (let j; (j = jobs.shift());) {
    const p = await b.newPage({ viewport: { width: 300, height: 300 } });
    await p.goto(`${at}?film=1&fini=${j.id}&move=${j.c}&mood=${MOOD(j.c)}`);
    await p.waitForFunction(() => window.__to && window.__long, null, { timeout: 60000 });
    await p.waitForFunction(() => { window.__to(0, true); return window.__ready(); }, null, { timeout: 90000, polling: 200 });
    await p.waitForTimeout(900);
    done[j.c] = await p.evaluate(() => { const out = []; let f = 0; for (const k of [0.08, 0.3, 0.58, 0.8]) { const end = Math.round(window.__long * k * 30); while (f < end) { f++; window.__to(f / 30, f === end); } out.push(window.__shot()); } return out; });
    await p.close();
  }
}));
let i = 0;
for (const l of Object.values(G).slice(0, 2)) {
  const h = l.map(([c, d]) => `<div><p>${done[c].map((x) => `<img src="${x}">`).join("")}</p><b>${d}</b></div>`).join("");
  const g = await b.newPage({ viewport: { width: 1400, height: 400 }, deviceScaleFactor: 1.3 });
  await g.setContent(`<style>body{margin:0;padding:24px;background:#fff;font:600 19px Nunito,Arial,sans-serif;color:#2d2433}main{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}p{margin:0;display:flex;background:#e9eef5;border-radius:12px;overflow:hidden}img{width:25%}b{display:block;margin:6px 4px 0}</style><main>${h}</main>`);
  writeFileSync(`widget/shots/moves${i++}.jpg`, await g.screenshot({ type: "jpeg", quality: 86, fullPage: true }));
}
await b.close();
