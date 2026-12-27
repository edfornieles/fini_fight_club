/**
 * Notices for our Discord. The morning cron (api/daily.js) posts the ones dated today, once, at 9 in the morning UTC.
 * A notice with no date is a draft and is never posted. Only ed approves the words and the day.
 * Because this list ships with the site, a notice can't go out before the page it links to.
 *
 * New pack version or new game: copy one, change the words, leave `on` empty and show ed.
 */
export const NEWS = [
  {
    on: "",
    title: "Make a game with the Finiboos",
    words:
      "What would Twix do in a rhythm game? What does Truffle guard at night?\n\n" +
      "We're putting together a pack for people who make things: real Finiboos in 3D, their moves, their faces. It's free if your game is free. Make something that belongs in this world and it could get its own button next to Battle and Race.\n\n" +
      "You don't need a studio. You need an idea, and a rough one is fine.",
    path: "/make",
    picture: "/news/make.jpg",
  },
];

export const newsFor = (date, all = NEWS) => all.filter((n) => n.on && n.on === date.toISOString().slice(0, 10));

/** Nobody gets pinged: Discord is told to ignore every mention. */
export const newsPost = (n, site) => ({
  embeds: [{ title: n.title, description: n.words, url: site + n.path, color: 0xffd84d, image: { url: site + n.picture } }],
  allowed_mentions: { parse: [] },
});
