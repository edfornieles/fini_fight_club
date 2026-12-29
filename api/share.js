/**
 * GET /team/<code>, /visit/<fini>, /puzzle and /puzzle/<score>/<trio> (rewritten here by vercel.json).
 * Chat apps read the preview tags; people are sent straight on to the game.
 * /fini/<id>, /postcard/<card>, /together?from=<id>, /make and /trade come here too, but only when a chat app asks: people get the page itself.
 */
import { readShare } from "./_lib/share.js";

const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function GET(request) {
  const url = new URL(request.url, "https://fini.boo");
  const share = readShare(url.searchParams);
  const origin = `https://${request.headers.get("x-forwarded-host") ?? url.host}`;
  const image = esc(share.image ? origin + share.image : `${origin}/api/card?${share.query}`);
  const [title, text, to] = [share.title, share.text, share.to].map(esc);
  return new Response(
    `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title}</title>
${share.stay ? "" : `<meta name="robots" content="noindex">
`}<meta name="description" content="${text}">
<meta name="theme-color" content="#f4a6c4">
<meta property="og:site_name" content="Finiboo">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${text}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
${share.stay ? "" : share.keepHash
  // A refresh would lose the note, which lives after the #.
  ? `<script>location.replace(${JSON.stringify(share.to)}+location.hash)</script>`
  : `<meta http-equiv="refresh" content="0;url=${to}">`}
</head>
<body><a href="${to}">Play on Finiboo</a></body>
</html>`,
    // Kept by nobody when it stands in for a page: the same address gives people the site.
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": share.stay ? "no-store" : "public, max-age=300" } },
  );
}
