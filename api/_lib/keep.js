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
const neat = (s) => tidy(s).replace(/ (on|for) \d{4}-\d\d-\d\d/, "").replace(/[.;,\s]+$/, "").replace(/^\p{Ll}/u, (c) => c.toUpperCase());

/** A dated note has its day beside it, and "on Thursday" would be wrong a week later. "On Thursdays" may stay. */
const undated = (s) => s.replace(/,? ((on|this|next|coming) )+(mon|tues|wednes|thurs|fri|satur|sun)day( (morning|afternoon|evening|night))?\b/iu, "").replace(/,? (today|tomorrow|tonight|next week)\b(?! \p{L})/iu, "");

/** What the model must fill in with every reply (structured outputs). Asked for as extra lines under the reply, it left
 *  the notes out on the live site, and still said it would remember. The reply comes first, so it can be shown while the
 *  notes are still being written; a promise to remember waits for them (PROMISE below). */
export const answerShape = (mayWrite, talks = "") => {
  const text = (description) => ({ type: "string", description });
  const notes = {
    notes: {
      type: "array",
      description: "What the newest message tells you about your friend or their life that a good friend would still know next week: plans, tests, hobbies, tastes, pets, projects, people by first name. Also a joke the two of you keep coming back to. One thing in each, two at most. Empty if it tells you nothing new, or only things you must never write down.",
      items: {
        type: "object", additionalProperties: false, required: ["kind", "text", "day", "ask"],
        properties: {
          kind: { type: "string", enum: ["stays", "lately", "day"], description: "stays: likely true for years. lately: going on now, will change. day: happens on a day you can work out." },
          text: text("Third person, starting with a verb, under 15 words, clear on its own in a month's time. No date, no weekday, no 'today'."),
          day: { type: ["string", "null"], description: "Only for kind day: the date, as YYYY-MM-DD. Otherwise null." },
          ask: { type: ["string", "null"], description: "What you'll open with some other day to bring this back: for kind day, how it went; otherwise how it's going, or a new turn on the joke. One short question or remark, in your own way of talking, that makes sense by itself. Null if there's nothing good." },
        },
      },
    },
    forget: { type: "array", items: { type: "integer" }, description: "Numbers of your old notes that are wrong now, finished, or that they want gone. Usually empty." },
  };
  const properties = {
    reply: text(`What you say out loud, and nothing else. ${talks ? `Built the way only you talk: ${String(talks).slice(0, 400)} ` : ""}Short: chat and play, two to 20 words. A real question: two or three short sentences, 35 words at most in all, unless your instructions allow more. More about your friend than about you. Never starts by saying back their words, their score or their news. At most one question.`),
    confessed: { type: "boolean", description: "True only if this reply told them your secret for the first time." },
    ...(mayWrite ? notes : {}),
  };
  return { type: "object", additionalProperties: false, required: Object.keys(properties), properties };
};

/** The model's answer, taken apart. `dropped` counts notes that may not be kept. Null when there is no reply in it. */
export function readAnswer(raw, today) {
  let a;
  try { a = JSON.parse(raw); } catch { return /^\s*[{[]/.test(raw) ? null : { said: raw.trim(), notes: [], dropped: 0, confessed: false }; }
  if (!a || typeof a.reply !== "string") return null;
  const notes = (Array.isArray(a.forget) ? a.forget : []).filter((n) => Number.isInteger(n) && n > 0).slice(0, 5).map((n) => ({ do: "drop", n }));
  let dropped = 0;
  for (const n of (Array.isArray(a.notes) ? a.notes : []).slice(0, 3)) {
    if (!mayKeep(n?.text)) { dropped++; continue; }
    const text = neat(n.text), ask = tidy(n.ask, 90), later = /[.?!]$/.test(ask) && mayKeep(ask) ? { ask } : {}, days = /^\d{4}-\d\d-\d\d$/.test(n.day ?? "") ? (Date.parse(n.day) - Date.parse(today)) / 864e5 : NaN;
    if (n.kind !== "day" || !(days >= 0 && days <= 370)) { notes.push({ do: "keep", kind: n.kind === "stays" ? "fact" : "now", text, ...later }); continue; }
    notes.push({ do: "keep", kind: "day", day: n.day, text: neat(undated(text)), ...later });
  }
  return { said: a.reply.trim(), notes, dropped, confessed: a.confessed === true };
}

const PROMISE = /\b(I'll|I will|I'm going to) (always |definitely )?(remember|keep that in mind)|\bI (won't|will not) forget|\b(noted|made a note|making a note|wr(ote|itten) (it|that|this) down|writing (it|that|this) down|(it's|that's) in my notes)\b/i;
const ASKED = /\b(remember|don'?t forget|note (it|that|this)|write (it|that|this) down|make a note)\b/i;
/** Never lets it say it will remember something when nothing was noted: that sentence goes, and the truth is told. */
export function honest(said, { kept, dropped, mayWrite, asked, hasNotes }) {
  const says = said.replace(/[\u2018\u2019]/g, "'");
  if (kept || !PROMISE.test(says) || (hasNotes && !ASKED.test(asked))) return said;
  const rest = said.split(/(?<=[.!?\u2026]) +/).filter((s) => !PROMISE.test(s.replace(/[\u2018\u2019]/g, "'"))).join(" ");
  const truth = !mayWrite ? "My memory is switched off, so I won't keep that. You can switch it on from my page."
    : dropped ? "That's one to keep for yourself, so I haven't written it down."
    : "I haven't managed to write that down. Can you tell me once more?";
  return `${rest} ${truth}`.trim();
}

/** The start of the reply, out of a form that's still being written: whole sentences, enough to fill a small bubble, or ""
 *  while there aren't any, or when they promise to remember, because the notes aren't there yet to check that against. */
export function firstWords(raw) {
  const at = /^\s*\{\s*"reply"\s*:\s*"((?:[^"\\]|\\.)*)("?)/.exec(raw);
  if (!at) return "";
  let said; try { said = JSON.parse(`"${at[1].replace(/\\u[\da-f]{0,3}$/i, "")}"`); } catch { return ""; }
  let end = 0;
  for (const m of said.matchAll(/[.!?\u2026]+["'\u201d\u2019)]*(?=\s+\S)/g)) {
    end = m.index + m[0].length;
    // "St. Pauli" and "9 a.m. today" haven't finished a sentence.
    if (end >= 18 && !/(?:^|\s)(?:St|Mr|Mrs|Ms|Dr|vs|v|No|[A-Z]|[ap]\.m|e\.g|i\.e)\.$/.test(said.slice(0, end))) break;
    end = 0;
  }
  const first = at[2] && !end ? said : said.slice(0, end);
  return PROMISE.test(first.replace(/[\u2018\u2019]/g, "'")) ? "" : first.trim();
}
