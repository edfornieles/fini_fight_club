/** What your Fini says back. Small, warm, kid-safe replies picked by simple keywords, no AI server needed. */
type Rule = { match: RegExp; replies: string[] };
const RULES: Rule[] = [
  { match: /\b(hi|hello|hey|hiya|yo|morning)\b/i, replies: ["Hiii! I missed you!", "Hello hello! You're here!", "Yay, it's you!"] },
  { match: /how are you|you ok|how do you feel|feeling/i, replies: ["I feel all fizzy and happy!", "Bit sleepy, but better now you're here.", "Super good! Want to play?"] },
  { match: /hungry|food|eat|snack|treat|strawberr|cookie|cake/i, replies: ["Ooh, did someone say snack? Strawberries are my favourite!", "My tummy is rumbling… a treat would be lovely.", "Honey cake? For me? You're the best!"] },
  { match: /battle|fight|cup|win|race/i, replies: ["Let's go win a cup together! I'll be brave.", "I've been practising my moves! Watch!", "Battle? Yes! But snacks after, okay?"] },
  { match: /love|like you|best friend|bestie|cute/i, replies: ["I love you lots and lots!", "You're my favourite person ever!", "*happy wiggle* Best friends forever!"] },
  { match: /sad|tired|bad day|upset|lonely/i, replies: ["Aww. Come here, I'll give you a big hug.", "It's okay. I'm right here with you.", "Want to just sit together for a bit?"] },
  { match: /name|who are you/i, replies: ["I'm your best bud! You can give me a nickname too!", "I'm me! And you're you! Perfect team."] },
  { match: /play|game|fun|bored/i, replies: ["Throw me the ball! I'll catch it!", "Tickle me! Hehe!", "Let's go on an adventure!"] },
  { match: /bye|goodnight|night|see you/i, replies: ["Bye bye! Come back soon, okay?", "Night night! Sweet dreams!", "I'll be right here waiting!"] },
  { match: /\?$/, replies: ["Hmm… I think yes!", "Ooh, good question! Let me think… maybe!", "I don't know, but let's find out together!"] },
];
const FALLBACK = ["Hehe, tell me more!", "Really? Wow!", "Ooh! I like when you talk to me.", "*nods very seriously*"];

export function replyTo(text: string, seed = Date.now()): string {
  const rule = RULES.find((r) => r.match.test(text.trim()));
  const pool = rule ? rule.replies : FALLBACK;
  return pool[seed % pool.length];
}
