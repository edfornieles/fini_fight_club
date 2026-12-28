import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage();
await p.goto(process.argv[2] ?? "http://localhost:5199/");
for (const id of (process.argv[3] ?? "1068,1046,1045,1179,1095,10,1039,1251,1,1029").split(",")) console.log(await p.evaluate(async (id) => { try { return await (await import("/src/probe.ts")).probe(id); } catch (e) { return id + " " + e; } }, id));
await b.close();
