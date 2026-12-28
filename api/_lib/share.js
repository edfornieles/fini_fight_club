/**
 * Shared by the link-preview functions. Plain JS with no imports from src/, because
 * Vercel does not bundle these. src/game/dojo/shareLinks.test.ts keeps the
 * list in step with the game's roster.
 */

/** tokenId → [name, a line for Fini of the day] */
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

const TEAM =
  /^v1(?:[.~]\d{1,4}\.[1-9]\d?\.[1-9]\d?\.[a-z_]{1,24}\.[123]\.(?:-|[a-z_]{1,24})){3}$/;

/** Three different Finis we have pictures of, or null. */
export function trio(ids) {
  return ids.length === 3 && new Set(ids).size === 3 && ids.every((id) => Object.hasOwn(FINIS, id))
    ? ids
    : null;
}

/** "v1.1077.3.4.cheer.1.-~…" → ["1077", …], or null if it isn't a real team link. */
export function teamIds(code) {
  if (!code || code.length > 240 || !TEAM.test(code)) return null;
  return trio(code.slice(3).split("~").map((row) => row.split(".")[0]));
}

/** What an invitation to play live says, by game. The same words as DARES in src/live/table.ts. */
export const DARES = {
  set: "First to three wins?",
  battle: "Battle me.",
  race: "Race me.",
  statues: "Play Statues with me.",
  chestnut: "Play Hot chestnut with me.",
  berries: "Play Bluff berries with me.",
};

/** What a shared link is about. Anything unexpected falls back to the general card. */
export function readShare(params) {
  const code = params.get("code") ?? "";
  if (params.has("live")) {
    const room = params.get("live") ?? "", team = teamIds(code);
    const names = team?.map((id) => FINIS[id][0]);
    const asked = params.get("game") ?? "", game = Object.hasOwn(DARES, asked) ? asked : "set";
    return {
      ids: team ?? ["1077", "1207", "1034"],
      title: DARES[game],
      text: names ? `${names[0]}, ${names[1]} and ${names[2]} are waiting. Play live, free.` : "Two of you, live. It's free.",
      to: /^[a-z2-9]{10}$/.test(room) ? `/versus#${room}${team ? "/" + code + (game === "set" ? "" : "/" + game) : ""}` : "/versus",
      query: `live=1&game=${game}${team ? "&code=" + encodeURIComponent(code) : ""}`,
    };
  }
  const team = teamIds(code);
  if (team) {
    const names = team.map((id) => FINIS[id][0]);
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
    const known = Object.hasOwn(FINIS, id);
    return {
      ids: ["1077", "1207", "1034"],
      title: known ? `${FINIS[id][0]} is at your door` : "A Finiboo is at your door",
      text: "They've brought you a note.",
      to: "/visit",
      query: "",
      image: known ? `/og/${id}.jpg` : "/og/home.png",
      keepHash: true,
    };
  }
  return {
    ids: ["1077", "1207", "1034"],
    title: "Open a pack. Pick your three.",
    text: "Then take them to Fight Club.",
    to: "/",
    query: "",
  };
}
