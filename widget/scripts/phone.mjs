/** Uses the app on a real or emulated phone the way a person would, with real taps, and keeps pictures.
 *  `node widget/scripts/phone.mjs <folder for pictures>`, with the phone on adb and the app installed.
 *  With `quick` after the folder it only opens the app, looks around and goes back: enough for a second version of Android. */
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";

const out = process.argv[2] ?? "shots", APP = "boo.fini.widget", failed = [];
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/report.txt`, "");
const adb = (...a) => execFileSync("adb", a, { maxBuffer: 1e8 });
const sh = (c) => adb("shell", c).toString();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const note = (s) => { console.log(s); appendFileSync(`${out}/report.txt`, s + "\n"); };
const check = (what, ok, more = "") => { note(`${ok ? "ok  " : "FAIL"} ${what} ${more}`); if (!ok) failed.push(what); };
const shot = (n) => { writeFileSync("/tmp/s.png", adb("exec-out", "screencap", "-p")); spawnSync("convert", ["/tmp/s.png", "-resize", "540x", "-quality", "82", `${out}/${n}.jpg`]); };

// ---- the page, over the WebView's debugging socket
let socket, asked = 0;
const waiting = new Map();
// Google's services update themselves on a phone that has just started, and Android closes every app that was using them. Open it again, at most three times, and say why it went: a crash of our own still fails the run at the end.
let reopened = 0;
async function reopen() {
  if (++reopened > 3) throw new Error("the app won't stay open");
  note("the app was closed, opening it again: " + sh(`logcat -d | grep -F ${APP} || true`).split("\n").filter((l) => /(Killing|has died|FATAL|am_crash|am_kill)/.test(l) && l.includes(APP)).slice(-3).join(" | ").slice(0, 600));
  sh(`am start -W -n ${APP}/.MainActivity`);
}
async function attach() {
  for (let i = 0; i < 40; i++) {
    try {
      const pid = sh(`pidof ${APP} || true`).trim();
      if (!pid) await reopen();
      adb("forward", "tcp:9333", `localabstract:webview_devtools_remote_${pid}`);
      const page = (await (await fetch("http://127.0.0.1:9333/json")).json()).find((p) => p.type === "page");
      socket = new WebSocket(page.webSocketDebuggerUrl);
      await new Promise((ok, no) => { socket.onopen = ok; socket.onerror = no; });
      socket.onmessage = (m) => {
        const d = JSON.parse(m.data);
        if (d.method === "Runtime.exceptionThrown") check("no errors in the page", false, d.params.exceptionDetails.exception?.description?.slice(0, 400));
        if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") note("console: " + d.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 300));
        waiting.get(d.id)?.(d.result);
      };
      socket.onclose = () => { for (const f of waiting.values()) f({ exceptionDetails: { exception: { description: "the page or the phone stopped" } } }); };
      send("Runtime.enable");
      return;
    } catch { await wait(1500); }
  }
  throw new Error("the page never opened");
}
const send = (method, params = {}) => new Promise((r) => { if (socket.readyState !== 1) return r({ exceptionDetails: { exception: { description: "the page or the phone stopped" } } }); const id = ++asked, late = setTimeout(() => { waiting.delete(id); r({ exceptionDetails: { exception: { description: "the page didn't answer for a minute: " + JSON.stringify(params).slice(0, 120) } } }); }, 60000); waiting.set(id, (v) => { clearTimeout(late); waiting.delete(id); r(v); }); socket.send(JSON.stringify({ id, method, params })); });
const page = async (expression) => { const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
async function until(expression, ms = 60000) { for (const end = Date.now() + ms; Date.now() < end;) { try { if (await page(expression)) return true; } catch { /* the page is still opening */ } await wait(500); } return false; }
let dpr = 1;
const px = (n) => Math.round(n * dpr);
const touch = (x, y) => sh(`input tap ${px(x)} ${px(y)}`);
const drag = (x1, y1, x2, y2, ms) => sh(`input swipe ${px(x1)} ${px(y1)} ${px(x2)} ${px(y2)} ${ms}`);
/** Taps the button that says this. A very slow phone sometimes loses a tap, so say what should come of it and it tries up to three times. */
async function press(text, then) {
  const find = `(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||b.innerText).includes(${JSON.stringify(text)}));if(!b)return null;b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`;
  if (!(await until(`!!${find}`, 20000))) { check(`find "${text}"`, false, "on a page saying: " + (await page("document.body.innerText.replace(/\\s+/g,' ').slice(0,200)"))); shot("lost-" + text.replace(/\W/g, "")); return; }
  await wait(700);
  for (let i = 0; i < 3; i++) {
    const at = await page(find);
    if (at) touch(...at);
    await wait(900);
    if (!then || (await until(then, 10000))) return;
    note(`"${text}": tap ${i + 1} did nothing`);
  }
}
const state = async () => JSON.parse(await page("FiniNative.load()"));

// ---- the home screen, by what is on it
function onScreen(match) {
  let seen = "";
  for (let i = 0; i < 6; i++) {
    try {
      sh("rm -f /sdcard/ui.xml");
      const said = sh("uiautomator dump /sdcard/ui.xml 2>&1").trim(), xml = sh("cat /sdcard/ui.xml 2>/dev/null || true"), nodes = [...xml.matchAll(/<node [^>]+>/g)].map((m) => m[0]), node = nodes.find((n) => match.test(n));
      if (node) { const [a, b, c, d] = node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/).slice(1).map(Number); return { x: (a + c) >> 1, y: (b + d) >> 1, node }; }
      seen = nodes.length ? nodes.map((n) => n.match(/ text="([^"]+)"/)?.[1]).filter(Boolean).join(" | ").slice(0, 300) || `${nodes.length} things without words` : said;
    } catch (e) { seen = String(e.stderr ?? e.message).slice(0, 200); }
  }
  note(`not on the screen: ${match}. What is: ${seen}`);
  return null;
}
/** The home screen page with the widget on it. The launcher may have put it on the second page, and pressing home twice goes to the first. */
async function goHome() {
  for (let i = 0; i < 3; i++) {
    sh("input keyevent KEYCODE_HOME");
    await wait(4000);
    if (onScreen(/widget:id\/name"/)) return;
    drag(340, 300, 40, 300, 300);
    await wait(2500);
    if (onScreen(/widget:id\/name"/)) return;
    shot(`lost-widget${i + 1}`);
  }
}
async function tapScreen(what, match) { const at = onScreen(match); check(what, !!at); if (at) sh(`input tap ${at.x} ${at.y}`); await wait(1500); return !!at; }

const DONE = new Error("done"), front = () => /boo\.fini/.test(sh("dumpsys activity activities | grep -m1 -iE 'topResumedActivity|mResumedActivity'"));
/** The phone's own back button closes what is open, one thing at a time, and then puts the app away without ending it. Starts with your account open. */
async function goBack() {
  const title = "document.querySelector('.sheet h1')?.innerText ?? ''", pid = sh(`pidof ${APP} || true`).trim();
  sh("input keyevent KEYCODE_BACK");
  check("back goes from your account to the settings", await until(`${title}==='Settings'`, 15000), await page(title));
  sh("input keyevent KEYCODE_BACK");
  check("back closes the settings", await until(`${title}===''`, 15000), await page(title));
  check("the app is still open", front());
  sh("input keyevent KEYCODE_BACK");
  await wait(4000);
  check("back puts the app away", !front());
  check("and it is still running", sh(`pidof ${APP} || true`).trim() === pid);
}
async function quick() {
  await page(`(()=>{const m=Math.floor(Date.now()/60000),d=Math.floor(m/1440);FiniNative.save(JSON.stringify({adult:true,finis:[1077],favourite:1077,met:m-4320,unwrapped:d,woke:d,links:{1077:{source:"daylight",config:{}}}}));location.reload()})()`);
  await wait(5000);
  check("the scene appears", await until("document.documentElement.dataset.ready==='1'", 120000));
  await wait(5000);
  shot("01-home");
  await press("Settings", "!!document.querySelector('[role=switch]')");
  shot("02-settings");
  await press("Sign in", "/Your account/.test(document.body.innerText)");
  shot("03-account");
  await goBack();
}

// This phone draws everything without a graphics card, so it can stop answering for a few seconds. Android's box about that would swallow the next taps. It is still counted at the end.
sh("settings put global hide_error_dialogs 1");
try {
  sh(`am start -W -n ${APP}/.MainActivity`);
  await attach();
  // Only a phone that has settled is worth testing: the same app must still be there after half a minute.
  for (let same = sh(`pidof ${APP} || true`).trim(), i = 0; i < 4; i++) {
    await wait(30000);
    const now = sh(`pidof ${APP} || true`).trim();
    if (now && now === same && socket.readyState === 1) break;
    await attach();
    same = sh(`pidof ${APP} || true`).trim();
  }
  note("WebView " + (await page("navigator.userAgent.match(/Chrome\\/[\\d.]+/)[0]")));
  dpr = await page("devicePixelRatio");
  const W = await page("innerWidth"), H = await page("innerHeight"), ready = "document.documentElement.dataset.ready==='1'";
  note(`${W}x${H} at ${dpr}`);
  if (process.argv[3] === "quick") { await quick(); throw DONE; }
  await press("14 or over", "/Press the pack/.test(document.body.innerText)");
  check("the pack appears", await until(ready, 90000));
  note(`graphics: ${await page("document.documentElement.dataset.graphics ?? ''")}, ${await page("document.querySelector('canvas')?.width")} across`);
  await wait(4000);
  shot("01-pack");
  // Pressing the pack rips it. Once it's open, another press would turn the first card over, so give a slow phone time to show it.
  const card = "/turn it over/.test(document.body.innerText)||!!document.querySelector('.reveal')", says = () => page("document.body.innerText.replace(/\\s+/g,' ').slice(0,200)");
  for (let i = 0; i < 4 && !(await page(card)); i++) {
    touch(W / 2, H * 0.42);
    await until(card, 15000);
    note(`rip ${i + 1}: ${await says()}`);
    shot(`02-rip${i + 1}`);
  }
  for (let i = 0; i < 5; i++) {
    check(`card ${i + 1}`, await until(card, 30000), await says());
    if (!(await page("!!document.querySelector('.reveal')"))) touch(W / 2, H * 0.45);
    await until("!!document.querySelector('.reveal button')", 20000);
    await wait(3500);
    shot(`03-card${i + 1}`);
    touch(...(await page("(()=>{const r=document.querySelector('.reveal button').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")));
    await wait(1500);
  }
  check("five Finis", (await state()).finis.length === 5);
  // One that isn't packed in the app comes from fini.boo and stays on the phone, and one that doesn't exist is an error rather than a web page.
  const bytes = (id) => page(`fetch('/characters/${id}.glb').then(r=>r.arrayBuffer()).then(b=>b.byteLength,()=>0)`);
  const far = await bytes(2149);
  check("fetches a Finiboo that isn't in the app", far > 100000, `${far} bytes`);
  check("keeps it", await page("fetch('/here.json').then(r=>r.json()).then(l=>l.includes(2149)&&l.length===31)"));
  const [special, newest, face] = [await bytes(11818), await bytes(1111), await page("fetch('/cards/11818.webp').then(r=>r.arrayBuffer()).then(b=>b.byteLength,()=>0)")];
  check("fetches Marxiboo and the newest of Gen 1", special > 100000 && newest > 100000 && face > 3000, `${special}, ${newest}, ${face} bytes`);
  check("knows when there is no such Finiboo", (await bytes(99999)) === 0);
  await wait(6000);
  shot("04-choose");
  touch(W / 2, H * 0.55);
  await wait(3500);
  shot("05-picked");
  await press("Pick ", "/What should/.test(document.body.innerText)");
  await wait(8000);
  shot("06-link");
  await press("Weather", "!!document.querySelector('input')");
  for (let i = 0; i < 4 && !(await page("document.querySelector('.sheet input, input')?.value")); i++) { // a busy phone can take a while to put the cursor there
    await until("!!document.querySelector('input')", 15000);
    const box = await page("(()=>{const r=document.querySelector('input')?.getBoundingClientRect();return r&&[r.x+r.width/2,r.y+r.height/2]})()");
    if (!box) { await press("Weather", "!!document.querySelector('input')"); continue; }
    await wait(1200);
    touch(...box);
    await wait(1500);
    sh("input text London");
    await wait(1500);
  }
  await until("!!document.querySelector('.found small')", 25000); // what was looked up, not the towns suggested before typing
  await wait(500);
  shot("07-search");
  check("finds places", await page("!!document.querySelector('.found small')"));
  await page("document.querySelector('.found small')?.closest('button').click()");
  await wait(2500);
  shot("08-pin");
  await press("Add the widget", "!/on your home screen/.test(document.body.innerText)");
  await wait(3500);
  shot("09-ask-to-add");
  await tapScreen("Android offers to add it", /text="(Add automatically|Add to home screen|Add)"/i);
  await wait(2500);
  check("a widget is on the home screen", (await page("JSON.parse(FiniNative.status()).widgets")) === 1);

  sh(`am start -n ${APP}/.MainActivity`);
  await wait(6000);
  shot("10-home");
  note("weather: " + (await page("document.querySelector('.fact')?.innerText")));

  // Every link, for real.
  const real = {
    weather: { value: "51.5,-0.12", label: "London" }, football: null, company: { value: "AAPL", label: "Apple" }, coin: { value: "bitcoin", label: "Bitcoin" },
    investments: { holdings: [{ value: "VOD.L", label: "Vodafone", shares: 10 }, { value: "MSFT", label: "Microsoft", shares: 1 }] },
    steam: { value: "76561197960435530" }, chess: { value: "hikaru" }, battery: {}, countdown: { value: `${new Date().getFullYear() + 1}-12-25`, label: "Christmas" }, daylight: {},
  };
  await page("window.__ask=(m,a)=>new Promise(r=>{const o=window.__finiReply,id=9e5+Math.floor(Math.random()*1e5);window.__finiReply=(i,v)=>{if(i===id){window.__finiReply=o;r(v)}else o(i,v)};FiniNative.call(id,m,JSON.stringify(a));setTimeout(()=>r({error:'no answer'}),30000)}).then(JSON.stringify)");
  for (const [source, q] of [["football", "Leeds United"], ["company", "Nintendo"], ["company", "bitcoin"]]) note(`search ${source} ${q}: ${(await page(`__ask('search',{source:'${source}',q:'${q}'})`)).slice(0, 400)}`);
  real.football = JSON.parse(await page("__ask('search',{source:'football',q:'Leeds United'})"))[0] ?? {};
  // Found by name, then its last game, its next, and what the scoreboard is told. The last is one picked in an older app, by its number.
  for (const [sport, q] of [["soccer", "Arsenal"], ["soccer", "Accrington Stanley"], ["basketball", "Los Angeles Lakers"], ["basketball", "Las Vegas Aces"]]) {
    const team = JSON.parse(await page(`__ask('search',{source:'football',q:'${q}'})`)), it = Array.isArray(team) && team.find((t) => t.sport === sport);
    note(`${it ? "ok  " : "SKIP"} team ${q}: ${JSON.stringify(it || team).slice(0, 200)}`);
    if (it) note(`     ${await page(`__ask('read',${JSON.stringify({ source: "football", config: it })})`)}`);
  }
  note(`     Brighton, by its address: ${await page(`__ask('read',${JSON.stringify({ source: "football", config: { value: "brighton-hove-albion", label: "Brighton and Hove Albion", sport: "soccer" } })})`)}`);
  note(`     by number: ${await page(`__ask('read',${JSON.stringify({ source: "football", config: { value: "133604", label: "Arsenal", sport: "soccer" } })})`)}`);
  for (const [source, config] of Object.entries(real)) {
    const r = JSON.parse(await page(`__ask('read',${JSON.stringify({ source, config })})`));
    note(`${r.error || r.problem ? "SKIP" : "ok  "} ${source}: ${JSON.stringify(r).slice(0, 420)}`);
  }

  // Every coin we offer, once fini.boo/api/coin is live.
  for (const [label, value] of Object.entries({ Ethereum: "ethereum", Solana: "solana", Dogecoin: "dogecoin", Litecoin: "litecoin", Cardano: "cardano", XRP: "ripple", Chainlink: "chainlink" })) {
    const r = JSON.parse(await page(`__ask('read',${JSON.stringify({ source: "coin", config: { value, label } })})`));
    note(`${r.error || r.problem ? "SKIP" : "ok  "} coin ${label}: ${JSON.stringify(r).slice(0, 420)}`);
  }

  try { const t = await (await fetch("https://steamcommunity.com/profiles/76561197960435530/?xml=1")).text(); note("steam from here: " + t.slice(0, 200).replace(/\s+/g, " ")); } catch (e) { note("steam from here: " + e); }

  await press("Feed");
  await wait(3500);
  shot("11-feed");
  // A snack stands in a different place when somebody is visiting, because the camera steps back.
  const fed = "Object.values(JSON.parse(FiniNative.load()).kept.home.today.fed).reduce((a,b)=>a+b,0)", css = (v) => page(`parseFloat(document.documentElement.style.getPropertyValue('${v}'))`);
  // Under a tall hat the mouth is further down, so a second round drops them lower. The five in a pack are different every time.
  feeding: for (const down of [0.13, 0.21]) for (const [x, y] of [[0.357, 0.65], [0.643, 0.65], [0.214, 0.65], [0.44, 0.65]]) {
    drag(W * x, H * y, await css("--headx"), (await css("--head")) + H * down, 1500);
    await wait(1500);
    if ((await page(fed)) > 0) { note(`fed ${(await state()).favourite} from ${x}, ${down} below the top of its head`); break feeding; }
  }
  shot("12-eat");
  await wait(5000);
  check("a treat is eaten", (await page(fed)) === 1);
  const purse = async () => (await state()).stars, before = await purse();
  await press("stars. Today", "/Open today's gift/.test(document.body.innerText)");
  await wait(1200);
  await press("Open today's gift", `JSON.parse(FiniNative.load()).stars>${before}`);
  await wait(1200);
  shot("12-today");
  check("the daily gift pays", (await purse()) > before, `${before} -> ${await purse()}`);
  await press("Close", "!document.querySelector('[role=dialog]')");
  await press("Play");
  await wait(3000);
  touch(W * 0.5, H * 0.675);
  touch(W * 0.325, H * 0.645);
  await wait(1200);
  shot("13-ball");
  await wait(5000);
  await press("Chat", "!!document.querySelector('.chat')");
  // Something it said while playing can still be up, so wait for words about the forecast and keep them as they are seen.
  const reply = "(window.__sky=[document.querySelector('.bubble')?.innerText??''].find(t=>/%|raining|snowing|ease off|the forecast/.test(t))??window.__sky??'')";
  await press("Will it rain today?", `!!document.querySelector('.dotty')||!!${reply}`);
  await until(`!!${reply}`, 60000);
  const forecast = await page(reply);
  check("answers from the real forecast", /%|raining|snowing|ease off|in the forecast/.test(forecast), forecast);
  shot("14-chat");
  await press("Your collection", "[...document.querySelectorAll('button')].some(b=>b.innerText.trim()==='Clan')");
  await wait(7000);
  shot("15-family");
  await press("Clan", "[...document.querySelectorAll('button[aria-pressed=true]')].some(b=>b.innerText.trim()==='Clan')");
  check("organised by clan", await until("[...document.querySelectorAll('button[aria-pressed=true]')].some(b=>b.innerText.trim()==='Clan')", 15000));
  await wait(1500);
  shot("16-clan");
  await press("Only mine", "!!document.querySelector('button.pocket')"); // the first page may be all ones you haven't met
  await page("document.querySelector('button.pocket').click()");
  check("a card comes out of the binder", await until("!!document.querySelector('dialog[open] .fc img.is-out')", 60000)); // and whoever is on it moves
  await wait(1500);
  shot("16-card");
  await page("document.querySelector('dialog[open]').close()");
  await wait(500);
  await press("Close", "!document.querySelector('[role=dialog]')");

  const moods = ["happy", "parcel", "packed", "eat", "love"], fav = (await state()).favourite;
  const all = `(()=>${JSON.stringify(moods)}.map(m=>FiniNative.frames(${fav},m)))()`;
  for (let i = 0; i < 120 && (await page(all)).some((n) => n < 8); i++) await wait(4000);
  check("widget pictures of the favourite", (await page(all)).every((n) => n === 8), JSON.stringify(await page(all)));
  const ids = (await state()).finis;
  await until(`${JSON.stringify(ids)}.every(id=>FiniNative.frames(id,'love')===8)`, 120000); // the other four, for the menu
  // Give it some history, so there are things about the place and it is home for now.
  const minute = await page("Math.floor(Date.now()/6e4)-new Date().getTimezoneOffset()"), today = Math.floor(minute / 1440);
  // Written behind the page's back, then opened afresh. A page that saves something of its own in between puts back how things were, so look, and do it again.
  const change = async (o) => {
    for (let i = 0; i < 3; i++) {
      await page(`FiniNative.save(JSON.stringify({...JSON.parse(FiniNative.load()),...${JSON.stringify(o)}}));delete document.documentElement.dataset.ready;setTimeout(()=>location.reload(),0)`);
      await wait(3000);
      const open = await until(ready), now = await state();
      if (Object.keys(o).every((k) => JSON.stringify(now[k]) === JSON.stringify(o[k]))) return open;
      note("the page saved over the change, trying again");
    }
    return false;
  };
  const has = ["pond", "gnome", "robot", "goal"];
  check("the app opens again", await change({ met: minute - 3 * 1440, unwrapped: today, finds: has, out: has }));
  check("pictures of what it found", await until(`${JSON.stringify(has)}.every(f=>FiniNative.frames(0,f)===1)`, 240000)); // a slow phone finishes its pictures of the others first
  await wait(4000);
  shot("16-home-with-finds");

  // Android can only list what is on a screen that holds still, so the widget does for the taps.
  await press("Settings", "!!document.querySelector('[role=switch]')");
  check("settings open", await until("!!document.querySelector('[role=switch]')", 15000));
  await wait(800);
  shot("17-settings");
  await page("[...document.querySelectorAll('label.row')].find(l=>/Moving widget/.test(l.innerText)).querySelector('input').click()");

  await until("JSON.parse(FiniNative.load()).still===true", 10000);
  check("the widget is told to hold still", (await state()).still === true);
  await goHome();
  shot("20-widget");
  if (await tapScreen("feed on the widget", /widget:id\/feed"/)) shot("21-widget-fed");
  await wait(4000);
  await tapScreen("menu on the widget", /widget:id\/menu"/);
  await wait(1000);
  shot("22-widget-menu");
  const now = onScreen(/widget:id\/name"/)?.node.match(/text="([^"]*)/)?.[1];
  const other = onScreen(new RegExp(`text="(?!${now?.split(" ·")[0]}")[^"]+" resource-id="[^"]*widget:id/who"`));
  check("another Fini in the menu", !!other);
  if (other) sh(`input tap ${other.x} ${other.y}`);
  await wait(3000);
  shot("23-widget-changed");
  const then = onScreen(/widget:id\/name"/)?.node.match(/text="([^"]*)/)?.[1];
  check("the widget changes to the one you picked", !!then && then !== now, `${now} -> ${then}`);
  await tapScreen("open from the widget", /widget:id\/words"/);
  await wait(6000);
  check("the app counts what was eaten on the widget", (await page(fed)) === 2, String(await page(fed)));
  shot("24-opened");
  // Two towns: the pin on the widget goes to the next one, and the app opens in the same place.
  const title = () => onScreen(/widget:id\/name"/)?.node.match(/text="([^"]*)/)?.[1] ?? "", traveller = Object.entries((await state()).called).find(([, n]) => n === then?.split(" ·")[0])?.[0];
  if (traveller) {
    const london = { value: "51.5,-0.12", label: "London" }, tokyo = { value: "35.69,139.69", label: "Tokyo" };
    await change({ links: { ...(await state()).links, [traveller]: { source: "weather", config: { ...london, towns: [london, tokyo] } } } });
    await goHome();
    const before = title();
    check("the widget says which town", /· London/.test(before), before);
    await tapScreen("next place on the widget", /widget:id\/place"/);
    await wait(9000);
    shot("24-widget-tokyo");
    const news = onScreen(/widget:id\/headline"/)?.node.match(/text="([^"]*)/)?.[1] ?? "";
    check("the widget goes to the next town", /· Tokyo/.test(title()) && /°C|warning|check/i.test(news), `${title()}: ${news}`);
    await tapScreen("open from Tokyo", /widget:id\/words"/);
    await wait(6000);
    check("the app is in the same town", await until("document.querySelector('.towns [aria-pressed=true]')?.innerText==='Tokyo'", 20000));
    shot("24-app-tokyo");
  }
  // The daily adventure: out, then home with a parcel. The first one is soon after you meet, unless it is late.
  const hour = (minute % 1440) / 60, thinks = async () => onScreen(/widget:id\/name"/)?.node.match(/text="([^"]*)/)?.[1] ?? "";
  if (hour > 11.5 && hour < 20) {
    // The widget is showing the Fini picked from its menu, so make that one the favourite: only the favourite goes out.
    const called = (await state()).called, shown = Number(Object.keys(called).find((id) => called[id] === then?.split(" ·")[0]));
    check("know who is on the widget", shown > 0, then);
    check("pictures for its outings", (await change({ favourite: shown })) && (await until(`['parcel','packed'].every(m=>FiniNative.frames(${shown},m)===8)`, 240000)));
    const home = async (o) => { await change(o); await wait(2000); await goHome(); };
    await home({ met: minute - 15, unwrapped: 0 });
    const lines = async () => [await thinks(), onScreen(/widget:id\/say"/)?.node.match(/text="([^"]*)/)?.[1]].join(" / ");
    { const l = await lines(); check("the widget says it is out", /is out \/ Off exploring/.test(l), l); }
    shot("25-widget-out");
    sh(`am start -n ${APP}/.MainActivity`);
    await wait(12000); // the scene is drawn without a graphics chip here: starting it twice at once can hold the phone up for the five seconds after which Android closes an app
    await home({ met: minute - 60, unwrapped: 0 });
    { const l = await lines(); check("the widget says it is back", /I'm home!/.test(l), l); }
    shot("26-widget-back");
    sh(`am force-stop ${APP}`);
    sh(`am start -W -n ${APP}/.MainActivity`);
    await attach();
    check("the app opens after its adventure", await until(ready, 90000));
    await press("See what", "/Put it in our home/.test(document.body.innerText)");
    await wait(3500);
    shot("27-unwrapped");
    await press("Put it in our home");
    await wait(3500);
    shot("28-put-out");
    check("something new brought home", (await state()).finds.length === has.length + 1);
  } else note("SKIP the adventure: too late in the day for a first one");
  // Changing your mind in the browser brings you back with nothing broken. This never signs in: the accounts are real ones.
  sh(`am start -W -a android.intent.action.VIEW -d "finiboo://signed-in?error=access_denied"`);
  check("back from the browser without signing in", await until("/Your account/.test(document.body.innerText)", 20000), await says());
  shot("30-account");
  check("still signed out", (await state()).account === null && !(await page("localStorage.getItem('session')")));
  await goBack();
  note("memory: " + sh(`dumpsys meminfo ${APP} | grep -m1 "TOTAL PSS"`).trim());
} catch (e) {
  if (e !== DONE) {
    check("the whole run", false, e.stack);
    try { shot("99-stopped"); } catch { /* no phone */ }
  }
}
let log = "";
try { log = sh("logcat -d -v brief *:E").split("\n").filter((l) => /boo\.fini|AndroidRuntime|Fini/.test(l)).slice(-60).join("\n"); } catch { check("the phone is still running", false); }
note("---- errors in the phone's log\n" + log);
note(`stopped answering for a moment ${(log.match(/ANR in/g) ?? []).length} times`);
check("no crash", !/FATAL EXCEPTION/.test(log));
note(failed.length ? `${failed.length} FAILED: ${failed.join("; ")}` : "ALL PASSED");
process.exit(failed.length ? 1 : 0);
