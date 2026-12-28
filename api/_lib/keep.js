/** What a Finiboo may write down about someone. It is told the same in its prompt (api/bud-chat.js); this catches what
 *  slips through, and the memory page uses it for corrections too. Rather too strict than too loose: a lost note is
 *  only a lost note, and many players are under 18. */
const NEVER = [
  // Ways to find or reach someone
  /[\w.+-]+@[\w-]+\.\w/, /https?:|www\./i, /(\+?\d[\s().-]?){7,}/, /\b[a-z]{1,2}\d[a-z\d]? ?\d[a-z]{2}\b/i, /@\w{3,}/,
  /\b\d+[a-z]? [a-z]+ (street|st|road|rd|avenue|ave|lane|close|drive|crescent|terrace|way|court|place)\b/i,
  /\b(address|postcode|zip code|phone number|password|passcode|full name|surname|last name|username)\b/i,
  // Where they go every day: "has a school play" is fine, "goes to Hill Park School" isn't
  /\b(goes to|go to|attends?|studies at|works at|student at|pupil at) (?!the (gym|cinema|park|beach|library)\b)[^.]*\b(school|academy|college|university|sixth form|primary|grammar)\b/i,
  /\b[A-Z][\w'’]+ (High|Primary|Secondary|Grammar|Comprehensive|Academy|School|College|University|Sixth Form)\b/, /\bUniversity of\b/i,
  // Health, body and mind
  /\b(ill|illness|sick|disease|cancer|diabet\w*|asthma\w*|epilep\w*|allerg\w*|adhd|autis\w*|dyslexi\w*|depress\w*|anxiety|anxious|panic attacks?|ocd|bipolar|therap(y|ist)|counsell?\w*|psych\w*|medicat\w*|medicine|tablets|pills|antidepress\w*|diagnos\w*|hospital|doctor|surgery|operation|injur\w*|broke (his|her|their|a) \w+|disab\w*|wheelchair|pregnan\w*|period|miscarr\w*|weight|diet\w*|calorie\w*|anorex\w*|bulimi\w*|eating disorder|self[- ]?harm\w*|suicid\w*|overdos\w*|drunk|drugs?|vap(e|es|ing)|weed|alcohol\w*|addict\w*)\b/i,
  // Sexuality, gender, sex
  /\b(gay|lesbian|bi|bisexual|queer|lgbt\w*|trans|transgender|non-?binary|asexual|straight|sexual\w*|sexuality|sex|virgin\w*|came out|coming out|closeted|pronouns)\b/i,
  // Religion, race, politics
  /\b(christian\w*|catholic\w*|protestant\w*|muslim\w*|islam\w*|jewish|judaism|hindu\w*|sikh\w*|buddhis\w*|atheis\w*|religio\w*|church|mosque|synagogue|temple|prays?|praying|ramadan|ethnic\w*|race is|immigra\w*|refugee\w*|asylum|visa)\b/i,
  /\b(vot(e|es|ed|ing)|labour|conservatives?|tory|tories|lib dems?|reform uk|green party|republicans?|democrats?|left[- ]?wing|right[- ]?wing|socialis\w*|communis\w*|capitalis\w*|politic\w*|protest\w*|marxis\w*|union member)\b/i,
  // Trouble, money, and what isn't theirs to tell
  /\b(abus\w*|assault\w*|hit (him|her|them)|hits (him|her|them)|police|arrest\w*|prison|court case|crime|stole|stealing|debt|salary|bank|card number|divorc\w*|affair|cheat(ed|ing) on|secret(ly)?|don'?t tell|not to tell|confid\w*)\b/i,
];
export const mayKeep = (text) => { const t = String(text ?? ""); return !!t.trim() && !NEVER.some((r) => r.test(t)); };

const LONG = 110;
const tidy = (s, n = LONG) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
/** As it reads on the memory page: a capital in front, no full stop. */
const neat = (s) => tidy(s).replace(/[.;,\s]+$/, "").replace(/^\p{Ll}/u, (c) => c.toUpperCase());
const MARK = /(?:^|\s)(?=(?:REMEMBER|LATELY|COMING UP|FORGET|CONFESSED)\b)/;

/** Splits a reply from the notes written under it. Shapes: "REMEMBER: ...", "LATELY: ...",
 *  "COMING UP 2026-12-31: ... | a question for afterwards", "FORGET 3", "CONFESSED". `cut`: the last one may be half a note. */
export function notesIn(raw, { today, cut = false } = {}) {
  const [said, ...rest] = String(raw ?? "").split(MARK);
  if (cut) rest.pop();
  const notes = [];
  let confessed = false;
  for (const line of rest) {
    let m;
    if (/^CONFESSED/.test(line)) confessed = true;
    else if ((m = /^FORGET:? *#?(\d{1,2})/.exec(line))) notes.push({ do: "drop", n: Number(m[1]) });
    else if ((m = /^(REMEMBER|LATELY): *(.+)/s.exec(line))) { if (mayKeep(m[2])) notes.push({ do: "keep", kind: m[1] === "LATELY" ? "now" : "fact", text: neat(m[2]) }); }
    else if ((m = /^COMING UP:? *(\d{4}-\d\d-\d\d):? *([^|]+)(?:\| *(.+))?/s.exec(line))) {
      const days = (Date.parse(m[1]) - Date.parse(today ?? "")) / 864e5;
      if (!(days >= 0 && days <= 370) || !mayKeep(m[2])) continue;
      const ask = tidy(m[3], 90);
      notes.push({ do: "keep", kind: "day", day: m[1], text: neat(m[2]), ...(ask.endsWith("?") && mayKeep(ask) ? { ask } : {}) });
    }
  }
  return { said: said.trim(), notes: notes.slice(0, 3), confessed };
}
