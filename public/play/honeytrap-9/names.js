// The two names, in one place. Change them here and they change everywhere.
export const SPY = "Aliboo", BOSS = "Jenboo", CLAN = "King";
// Sharing: the address and the words people send. The website's own address is used instead when the game runs there. {chips} becomes the score.
export const SHARE = { link: "https://fini.boo/honeytrap" };
/** The mood at the hearing. A joke gets a laugh, and so does a second one; a third without a straight answer in between gets the gavel. A straight answer is always safe and lets the room settle. */
export const room = () => ({ heat: 0, laughs: 0, says(funny) { if (!funny) { this.heat = 0; return "fine"; } if (this.heat < 2) { this.heat++; this.laughs++; return "laugh"; } this.heat = 1; return "gavel"; } });
/** The one thing worth telling somebody at the end: what's on the last card, and what gets sent. Goes by what happened; the first that fits wins. */
const times = (n) => n === 2 ? "twice" : `${n} times`;
export function brag(f) {
  const n = Number(f.chips || 0).toLocaleString("en-GB"), falls = f.falls || 0, all = f.hearts > 0 && f.hearts === f.heartsOf;
  if (f.won === false) return { card: "He gave away the chips and lost the company.", say: `${BOSS} gave her ${n} chips, lost the company, and she left him on read. Can you save him, honey?` };
  if (falls > 1) return { card: `He fell off his own tower ${times(falls)} and still got it back.`, say: `${BOSS} fell off his own tower ${times(falls)} and still got his chair back. Can you do it in fewer, honey?` };
  if (f.laughs > 2) return { card: `He made Congress laugh ${times(f.laughs)} and kept his job.`, say: `I made Congress laugh ${times(f.laughs)} and ${BOSS} kept his job. Beat that, honey.` };
  if (all) return { card: "Congress didn’t lay a finger on him.", say: `${BOSS} gave away ${n} chips and Congress didn’t lay a finger on him. Beat that, honey.` };
  if (f.rep >= 90) return { card: "The scandal of the year, and nobody noticed.", say: `${BOSS} gave a spy ${n} chips and kept ${f.rep}% of his reputation. Beat that, honey.` };
  if (!falls) return { card: "All 30 floors, and he never fell once.", say: `${BOSS} climbed all 30 floors of his own tower without falling. Beat that, honey.` };
  return { card: `She got away with ${n} chips, and he got away with it.`, say: `I got away with ${n} chips. Beat that, honey.` };
}
/** When he's in the bin. */
export const binSay = (floor, falls) => falls > 1 ? `${BOSS} has fallen off his own tower ${times(falls)} and she’s still not replied. Can you climb higher than floor ${floor}?` : `${BOSS} fell from floor ${floor} and she left him on read. Can you climb higher?`;
