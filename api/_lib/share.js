/**
 * Shared by the link-preview functions. Plain JS with no imports from src/, because
 * Vercel does not bundle these. src/game/dojo/shareLinks.test.ts keeps the
 * list in step with the game's roster.
 */
import { GEN_ONE, NEW_SPECIALS } from "./genOne.js";

/** The first thirty: tokenId → [name, a line for Fini of the day] */
export const FINIS = {
  1077: ["Pip", "Guarding the biscuit tin. Nobody asked, but somebody has to."],
  1029: ["Toast", "Has made breakfast for everyone, including the moon."],
  1081: ["Doodle", "Drew you a picture. It's either a horse or a feeling."],
  1068: ["Comet", "Tripped over a star this morning. Both are fine."],
  1046: ["Nova", "Counting down from ten. Got distracted at six."],
  1045: ["Orbit", "Has been round the garden nine times and found something new each time."],
  121: ["Bongo", "Wrote a song about soup. It has eleven verses."],
  1083: ["Wags", "Dressed up today. No reason. That's the best reason."],
  1024: ["Scout", "Learned one new fact and has told everybody."],
  1179: ["Breeze", "Sneezed and tidied the whole room."],
  1095: ["Ember", "Trying very hard not to toast the curtains."],
  10: ["Ripple", "Splashed in one puddle. Then all the others, to be fair to them."],
  1214: ["Prism", "Can't pick a favourite colour. Is standing by that."],
  1004: ["Twix", "Had a big hair day and handled it with grace."],
  1052: ["Minty", "Shared a sweet. Then asked if you were going to finish it."],
  1075: ["Bolt", "Beep means hello. Boop means hello, but friendlier."],
  1145: ["Zip", "Already there. Waiting for you to catch up."],
  1030: ["Pixel", "Very small, very green, very sure of the plan."],
  1563: ["Nimbus", "Floated off mid-sentence. Will finish it tomorrow."],
  1071: ["Sunny", "Got up early to switch the morning on."],
  1565: ["Luna", "Whispering, so the stars can sleep in."],
  1207: ["Floss", "Mostly fluff. Entirely brave."],
  112: ["Jelly", "Wobbled at the right moment and won the argument."],
  1020: ["Cocoa", "Recommends a blanket. For any situation."],
  2078: ["Button", "Offers excellent shade and average advice."],
  1003: ["Coral", "Waved at everyone twice, in case they missed it."],
  1034: ["Truffle", "Knows a secret about the forest. It's a nice one."],
  1039: ["Fern", "Grew a new leaf overnight and would like you to notice."],
  1251: ["Reed", "Listening to the pond. The pond is doing well."],
  1: ["Twiggy", "Found a good stick. The best one so far."],
};

/** The picture for fini.boo itself, also in index.html. Chat apps keep a picture for weeks, so a new one needs a new name. */
const HOME = "/share/home-1.jpg";

const PAGES = {
  make: { ids: ["1068", "1095", "1052"], title: "Make a game with Finiboos", text: "Real 3D characters, moves and an example game. Free to download." },
  trade: { ids: ["1024", "1563", "1003"], title: "Swap Finiboos with a friend", text: "One of yours for one of theirs." },
};

/** What a postcard tells about, for the words beside its picture. In step with MOMENTS in src/world/postcards.ts. */
export const POSTCARDS = {
  soaked: "It got soaked.", storm: "There was thunder.", snow: "It snowed.", heat: "It got much too hot.", gale: "It was nearly blown away.", sun: "The sun came out, at last.",
  win: "Its team won, by a lot.", loss: "Its team lost. Be nice.", moon: "It was a full moon.", lights: "The northern lights were out.",
};

const TEAM =
  /^v1(?:[.~]\d{1,5}\.[1-9]\d?\.[1-9]\d?\.[a-z_]{1,24}\.[123]\.(?:-|[a-z_]{1,24})){3}$/;

/** What anyone in the game is called, or undefined. */
export const nameOf = (id) => (Object.hasOwn(FINIS, id) ? FINIS[id][0] : Object.hasOwn(GEN_ONE, id) ? GEN_ONE[id] : Object.hasOwn(NEW_SPECIALS, id) ? NEW_SPECIALS[id] : undefined);

/** Three different Finis we have pictures of, or null. */
export function trio(ids) {
  return ids.length === 3 && new Set(ids).size === 3 && ids.every((id) => nameOf(id))
    ? ids
    : null;
}

/** "v1.1077.3.4.cheer.1.-~…" → ["1077", …], or null if it isn't a real team link. */
export function teamIds(code) {
  if (!code || code.length > 240 || !TEAM.test(code)) return null;
  return trio(code.slice(3).split("~").map((row) => row.split(".")[0]));
}

/** What a shared link is about. Anything unexpected falls back to the general card. */
export function readShare(params) {
  const code = params.get("code") ?? "";
  const team = teamIds(code);
  if (team) {
    const names = team.map(nameOf);
    return {
      ids: team,
      title: "Can you beat this team?",
      text: `${names[0]}, ${names[1]} and ${names[2]} are ready.`,
      to: "/run#" + code,
      query: "code=" + encodeURIComponent(code),
    };
  }
  if (params.has("puzzle")) {
    const score = params.get("score") ?? "";
    const ids = trio((params.get("trio") ?? "").split("-"));
    if (ids && /^\d$/.test(score)) {
      return {
        ids,
        title: `Cup of the day: ${score} of 9 still standing`,
        text: "Everyone gets the same three Finiboos and the same boss. Your turn.",
        to: "/run#daily",
        query: `puzzle=1&score=${score}&trio=${ids.join("-")}`,
      };
    }
    return {
      ids: ids ?? ["1214", "1095", "1034"],
      title: "Cup of the day",
      text: "Everyone gets the same three Finiboos and the same boss. One go a day.",
      to: "/run#daily",
      query: "puzzle=1",
    };
  }
  if (params.has("visit")) {
    // Only which Fini it is. The note stays after the # and never reaches us.
    const id = params.get("visit") ?? "";
    const known = nameOf(id);
    return {
      ids: [known ? id : "1207"],
      title: known ? `${known} is at your door` : "A Finiboo is at your door",
      text: "They've brought you a note.",
      to: "/visit",
      query: known ? "visit=" + id : "",
      image: known ? undefined : HOME,
      keepHash: true,
    };
  }
  // /postcard/1207-soaked-20261228-day. The place and the score stay after the # and never reach us.
  const sent = (params.get("postcard") ?? "").match(/^(\d{1,5})-([a-z]+)-\d{8}-[a-z]+$/);
  if (sent && nameOf(sent[1]) && Object.hasOwn(POSTCARDS, sent[2])) {
    return { ids: [sent[1]], title: "You've got a postcard", text: `${nameOf(sent[1])} wrote to you. ${POSTCARDS[sent[2]]}`, to: "/postcard/" + sent[0], query: "postcard=" + sent[0], stay: true };
  }
  // /together?from=1207, a friend asked to help look after it. The code that lets them in stays after the # and never reaches us.
  const asks = params.get("together") ?? "";
  if (nameOf(asks)) {
    return { ids: [asks], title: `Will you help look after ${nameOf(asks)}?`, text: "It takes two of you.", to: "/together?from=" + asks, query: "together=" + asks, stay: true, postcard: nameOf(asks) };
  }
  // The rest are ordinary pages of the site. vercel.json sends only chat apps here, never people.
  const fini = params.get("fini") ?? "";
  if (nameOf(fini)) {
    return { ids: [fini], title: `This is ${nameOf(fini)}`, text: FINIS[fini]?.[1] ?? "Open a free pack and see who you get.", to: "/fini/" + fini, query: "fini=" + fini, stay: true };
  }
  const page = params.get("page") ?? "";
  if (Object.hasOwn(PAGES, page)) return { ...PAGES[page], to: "/" + page, query: "page=" + page, stay: true };
  return {
    ids: ["1077", "1207", "1034"],
    title: "Tell it what you love. It feels what happens.",
    text: "Open a free pack, pick your Finiboo and link it to your team, your weather or the Moon.",
    to: "/",
    query: "",
    image: HOME,
    stay: true,
  };
}
