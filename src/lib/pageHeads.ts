/** What each page is called in a search result, a browser tab and a shared link. Used twice: vite.config.ts writes a copy of the site's
 *  document for each page here (so a search engine or chat app that runs no code still gets the right one), and PageHead keeps the tab in
 *  step as people move around. A page here also needs its line in vercel.json and sitemap.xml; pageHeads.test.ts checks both. */
export const SITE = "https://fini.boo";

type Head = {
  title: string;
  /** Under the title in a search result, and in a shared link. */
  text: string;
  /** 1200 by 630. Without one, the front page's picture. */
  image?: string;
  /** What the picture shows. */
  alt?: string;
};

export const HOME_TITLE = "Finiboo: tell it what you love, it feels what happens";

export const PAGE_HEADS: Record<string, Head> = {
  "/honeytrap": {
    title: "Honey Trap: a spy drama you play | Finiboo",
    text: "He makes the best chips in the world. She's been sent to get them. A free story with games in it, for players of 16 and over.",
    image: "/specials/honeytrap/link.jpg",
    alt: "Aliboo and Jenboo from Honey Trap",
  },
  "/sulk": {
    title: "The Big Sulk: cheer up a cloud, together | Finiboo",
    text: "A cloud is in a mood. Five of you, throwing stars, can fix it. Free to play in your browser.",
    image: "/share/sulk-1.jpg",
    alt: "A huge grumpy cloud over three Finiboos riding small clouds",
  },
  "/run": { title: "Fight Club: your three against theirs | Finiboo", text: "Three Finiboos a side. The order they stand in decides more than you'd think. Free to play in your browser." },
  "/race": { title: "Rally: race a Finiboo, mostly sideways | Finiboo", text: "Pick a driver and take Acornwood mostly sideways. Free to play in your browser." },
  "/make": {
    title: "Make a game with Finiboos | Finiboo",
    text: "Real 3D characters, moves and an example game. Free to download.",
    image: "/api/card?page=make",
    alt: "Three Finiboos",
  },
  "/privacy": { title: "Privacy Policy | Finiboo", text: "What Finiboo keeps about you, why, and how to have it deleted." },
  "/terms": { title: "Terms and Conditions | Finiboo", text: "The terms for using Finiboo." },
};

/** "/race/" and "/race" are the same page. */
export const plain = (pathname: string) => pathname.replace(/(.)\/+$/, "$1");
export const titleFor = (pathname: string) => PAGE_HEADS[plain(pathname)]?.title ?? HOME_TITLE;
/** The one address search engines should list a page under, whatever came after it or in front of it (www). Null for pages nobody searches for. */
export const listedAs = (pathname: string) => (plain(pathname) === "/" ? `${SITE}/` : plain(pathname) in PAGE_HEADS ? SITE + plain(pathname) : null);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** The site's document with one page's own words in its head. Throws if index.html no longer has a tag it means to change. */
export function documentFor(path: string, home: string): string {
  const { title, text, image, alt } = PAGE_HEADS[path];
  let html = home;
  const swap = (was: RegExp, now: string) => {
    if (!was.test(html)) throw new Error(`index.html has nothing like ${was}, which ${path} needs`);
    html = html.replace(was, () => now);
  };
  const meta = (key: string, value: string) => swap(new RegExp(`(<meta (?:name|property)="${key}" content=)"[^"]*"`), `<meta ${key.includes(":") ? "property" : "name"}="${key}" content="${esc(value)}"`);
  swap(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>\n    <link rel="canonical" href="${SITE + path}" />`);
  meta("description", text);
  meta("og:title", title.replace(/ \| Finiboo$/, ""));
  meta("og:description", text);
  if (image) {
    meta("og:image", SITE + image);
    meta("og:image:alt", alt ?? "");
  }
  swap(/<noscript>[\s\S]*?<\/noscript>/, `<noscript><h1>${esc(title)}</h1><p>${esc(text)}</p><p><a href="/">Finiboo</a></p></noscript>`);
  return html;
}
