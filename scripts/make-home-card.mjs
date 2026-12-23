// Redraws public/og/home.png, the preview picture for ordinary fini.boo links.
// Run from the project root: node scripts/make-home-card.mjs
import { writeFile } from "node:fs/promises";
import { drawCard } from "../api/_lib/drawCard.js";
import { readShare } from "../api/_lib/share.js";

const res = await drawCard(readShare(new URLSearchParams()));
await writeFile("public/og/home.png", Buffer.from(await res.arrayBuffer()));
