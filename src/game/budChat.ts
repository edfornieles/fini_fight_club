/** What your Finiboo says when the chat can't be reached: picked by simple keywords. Same voice as budTalk.ts, for 14 and over. */
type Rule = { match: RegExp; replies: string[] };
const RULES: Rule[] = [
  { match: /\b(hi|hello|hey|hiya|yo|morning)\b/i, replies: ["Hello, you.", "There you are.", "Hey. Good timing."] },
  { match: /\b(sad|tired|bad day|upset|lonely|stressed|anxious|rubbish|awful)\b/i, replies: ["That sounds hard. I'm here.", "Sit with me for a bit. No need to talk.", "I'm sorry. Do you want to tell me about it?"] },
  { match: /how are you|you ok|how do you feel|feeling/i, replies: ["Better now you're here.", "Not bad. I found a good patch of sun.", "Honestly? A bit sleepy."] },
  { match: /hungry|food|eat|snack|treat|strawberr|cookie|cake/i, replies: ["You have my full attention.", "I could eat. I can always eat.", "Is this an offer, or are we just talking?"] },
  { match: /battle|fight|cup|win|race/i, replies: ["I'm ready when you are.", "Let me go first this time.", "I have a plan. It's mostly running at them."] },
  { match: /love|like you|best friend|bestie|cute/i, replies: ["Same. Don't tell the others.", "You're all right, you know.", "I'd pick you too."] },
  { match: /name|who are you/i, replies: ["I'm your Finiboo. You picked me, remember?", "Just me. Small, loyal, slightly odd."] },
  { match: /play|game|fun|bored/i, replies: ["Throw me something. I'll bring it back.", "We could race. I'll drive.", "Bored is fine. Bored is how plans start."] },
  { match: /bye|goodnight|night|see you/i, replies: ["See you later.", "Sleep well.", "I'll be here."] },
  { match: /\?$/, replies: ["I'd say yes, but I say that a lot.", "Good question. No idea.", "Let me think about that one."] },
];
const FALLBACK = ["Go on.", "I'm listening.", "Huh. I hadn't thought of it like that.", "Noted."];

export function replyTo(text: string, seed = Date.now()): string {
  const rule = RULES.find((r) => r.match.test(text.trim()));
  const pool = rule ? rule.replies : FALLBACK;
  return pool[seed % pool.length];
}
