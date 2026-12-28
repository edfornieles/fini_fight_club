/** Someone may be in danger. Checked before anything else in a chat: the message is never sent, never saved and never
 *  answered with a joke. The widget app has the same list (widget/web/src/chat.ts). */
const CRISIS = [
  /suicid/i, /\bkill(ing)? myself\b|\bkill me\b/i, /\bkms\b/i, /\bunalive\b/i, /\bend (it all|my life|things)\b/i, /\btak(e|ing) my (own )?life\b/i,
  /\b(want|wanna|wish|going|ready) (to |i was |i were )?(die|dead|be dead)\b/i, /\bself[- ]?harm/i, /\b(cut|cutting|hurt|hurting|harm|harming) (myself|my (arms?|wrists?|legs?))\b/i,
  /\bbetter off (dead|without me)\b/i, /\bno (reason|point) (to|in) (live|living|being alive|go on|going on)\b/i,
  /\b(don'?t|do not) (want to|wanna) (be here|be alive|live|exist|wake up)\b/i, /\boverdos/i,
  /\b(want|wanna|wish|need|going) (to |i could |i'd )?(just |all )?(disappear|vanish|stop existing|not (be here|exist|be alive|wake up))\b/i,
  /\bwish i (was|were|had) ?(n'?t|not|never) (here|alive|born|been born)\b/i,
  /\b(no one|nobody|no-one)('d| would| will)? (even )?(care|miss me|notice) if i('m| was| were)? ?(died|dead|gone|disappeared|vanished)\b/i,
  /\b(can'?t|cannot) (go on$|go on (like this|living|any ?more)|keep living)\b/i, /\bgive up on life\b/i, /\bi hate myself\b/i, /\b(can'?t|cannot) (do this|take (it|this)) any ?more\b/i, /\bno ?(one|body) would (even )?(miss|notice) me\b/i, /\b(tired of|done with|hate) (living|being alive|life)\b/i,
];
export const inCrisis = (text: string) => CRISIS.some((r) => r.test(text.replace(/[’‘]/g, "'")));
export const CARE_LINE = "I'm really glad you told me. You matter, and this is too big for just us. Please talk to a person now.";
