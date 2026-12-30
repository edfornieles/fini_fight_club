// Brings a finished Honey Trap into the website: node scripts/honeytrap/bring.mjs <the game's folder>
// and the soft toys' page: node scripts/honeytrap/bring.mjs <its folder> toys
// It goes to the folder named in src/lib/honeyTrap.ts. Browsers keep films and pictures for a year, so give a changed game a new folder name there, and leave
// the last one beside it for a release: people in the middle of a game are still using it.
// One thing changes on the way in: the page can only be opened from /honeytrap, which asks for 16 and over first. (Inside it, the game turns its test
// controls into Leave by itself.)
import fs from "node:fs";
import path from "node:path";

const from = process.argv[2], toys = process.argv[3] === "toys", to = "public" + path.dirname((toys ? /HONEY_TOYS = "([^"]+)"/ : /HONEY_GAME = "([^"]+)"/).exec(fs.readFileSync("src/lib/honeyTrap.ts", "utf8"))[1]);
if (!from || !fs.existsSync(path.join(from, "index.html"))) throw new Error("Give the folder that holds the game's index.html");
fs.rmSync(to, { recursive: true, force: true });
fs.cpSync(from, to, { recursive: true });
const page = path.join(to, "index.html"), was = fs.readFileSync(page, "utf8");
const change = (s, a, b) => { if (!s.includes(a)) throw new Error(`The game's page has changed: "${a}" isn't there`); return s.replace(a, b); };
let html = change(was, "<head>", `<head><meta name="robots" content="noindex"><script>try{if(parent===window||!parent.honeyHost)throw 0}catch{location.replace("${toys ? "/honeytrap/toys" : "/honeytrap"}");document.write("<!--")}</script>`);
html = html.replace(/<meta name="claude:search"[^>]*>\n?/, "");
fs.writeFileSync(page, html);
let all = 0, big = [];
(function look(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) look(p); else { const n = fs.statSync(p).size; all += n; if (n > 2e6) big.push(`${path.relative(to, p)} ${(n / 1e6).toFixed(1)} MB`); } } })(to);
console.log(`${to}: ${(all / 1e6).toFixed(1)} MB. Biggest: ${big.join(", ") || "none over 2 MB"}`);
