/** What a best bud says. Short and dry, never babyish: players are 14 and over. */
export type Moment = "hello" | "back" | "longGone" | "gift" | "preBattle" | "won" | "lost" | "draw" | "boss" | "fed" | "tired";
const LINES: Record<Moment, string[]> = {
  hello: ["Oh good, it's you.", "I was about to start talking to the trees.", "I had a thought earlier. It's gone, but it was a good one."],
  back: ["Back already? I'd only just sat down.", "There you are."],
  longGone: ["It's been a while. I rearranged the grass.", "You're back. I saved your spot."],
  gift: ["Found this. It felt like yours.", "Don't make it a thing, but I got you something."],
  preBattle: ["I have a plan. It's mostly running at them.", "Slightly nervous. Mostly ready."],
  won: ["We actually did it.", "I'd like that one framed."],
  lost: ["We'll get them next time.", "I'm not sulking. I'm planning.", "One more go. I've had an idea.", "Give me a minute. And possibly a snack."],
  draw: ["Nobody won. I checked twice.", "Call it practice for next time."],
  boss: ["They're bigger than I expected. Stay close.", "Right. Let's be clever about this."],
  fed: ["That was excellent.", "I'd have shared. Probably."],
  tired: ["Running low. A snack would help.", "Five minutes. Then I'm all yours."],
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
