import { existsSync, readFileSync } from "node:fs";
import { documentFor, HOME_TITLE, listedAs, PAGE_HEADS, SITE, titleFor } from "./pageHeads";

const home = readFileSync("index.html", "utf8"), pages = Object.keys(PAGE_HEADS);
const rewrites = JSON.parse(readFileSync("vercel.json", "utf8")).rewrites as { source: string; destination: string }[];

describe("what search engines and shared links are told", () => {
  it("gives every page a document with its own words", () => {
    expect(home).toContain(`<title>${HOME_TITLE}</title>`);
    for (const page of pages) {
      const html = documentFor(page, home), { title, text, image } = PAGE_HEADS[page];
      expect(html).toContain(`<title>${title}</title>`);
      expect(html).toContain(`<link rel="canonical" href="${SITE}${page}" />`);
      expect(html).toContain(`<meta name="description" content="${text}"`);
      expect(html).toContain(`<meta property="og:description" content="${text}"`);
      expect(html).toContain('<div id="root"></div>');
      if (image) expect(html).toContain(`<meta property="og:image" content="${SITE}${image}"`);
      if (image && !image.startsWith("/api/")) expect(existsSync("public" + image)).toBe(true);
    }
  });
  it("has different titles and descriptions, short enough to be shown whole", () => {
    expect(new Set(pages.map((p) => PAGE_HEADS[p].title)).size).toBe(pages.length);
    expect(new Set(pages.map((p) => PAGE_HEADS[p].text)).size).toBe(pages.length);
    for (const p of pages) { expect(PAGE_HEADS[p].title.length).toBeLessThanOrEqual(60); expect(PAGE_HEADS[p].text.length).toBeLessThanOrEqual(155); }
  });
  it("serves each one before the catch-all, and lists exactly these in the site map", () => {
    const last = rewrites.findIndex((r) => r.source === "/(.*)");
    for (const page of pages) {
      const at = rewrites.findIndex((r) => r.source === page && r.destination === `/pages${page}.html`);
      expect(at).toBeGreaterThanOrEqual(0);
      expect(at).toBeLessThan(last);
    }
    const map = [...readFileSync("public/sitemap.xml", "utf8").matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    expect(map.sort()).toEqual([`${SITE}/`, ...pages.map((p) => SITE + p)].sort());
  });
  it("lists a page under one address however it was reached, and private ones under none", () => {
    expect(listedAs("/")).toBe("https://fini.boo/");
    expect(listedAs("/sulk/")).toBe("https://fini.boo/sulk");
    expect(listedAs("/start")).toBeNull();
    expect(titleFor("/start")).toBe(HOME_TITLE);
    expect(titleFor("/constructor")).toBe(HOME_TITLE);
  });
});
