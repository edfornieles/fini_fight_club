/** What a best bud says. Lines are short so the babble stays cute, and shown as a small caption. */
export type Moment = "hello" | "back" | "longGone" | "gift" | "preBattle" | "won" | "lost" | "boss" | "fed" | "tired";
const LINES: Record<Moment, string[]> = {
  hello: ["Hi hi! I'm so glad you're here!", "Yay, it's you!", "Ooh, what shall we do today?"],
  back: ["You came back! I knew you would!", "I was just thinking about you!"],
  longGone: ["You were gone ages! I missed you so much!", "I kept your spot warm. Welcome back!"],
  gift: ["I found this for you! 🎁", "Look look, a present!", "I saved this just for you!"],
  preBattle: ["We can do this! Together!", "I'm a little nervous… but ready!", "Let's be brave!"],
  won: ["We did it!! Best team ever!", "Did you see me? Did you see?!", "Hooray! Snacks to celebrate?"],
  lost: ["Oof… we'll get them next time.", "That's okay. I still like us best.", "Let's try a different order?"],
  boss: ["That's a really big one… hold my paw?", "Ooh, a wizard! Let's be extra clever."],
  fed: ["Mmm! Thank you!", "Yummy! I feel all sparkly!", "Nom nom nom!"],
  tired: ["I'm so sleepy… a snack would help?", "Could we rest a little?"],
};
export function line(m: Moment, seed = Date.now()): string {
  const l = LINES[m];
  return l[Math.abs(Math.floor(seed / 1000)) % l.length];
}
/** The greeting depends on how long you've been away. */
export function greetingMoment(lastSeen: number | null, now = Date.now()): Moment {
  if (!lastSeen) return "hello";
  const hours = (now - lastSeen) / 36e5;
  return hours > 48 ? "longGone" : hours > 3 ? "back" : "hello";
}
