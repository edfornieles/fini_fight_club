/** Talking to your Fini. These replies are written by hand and picked on the phone: free, private and instant.
 *  When the app is built with Fini's own server, the AI answers instead, and this is what it falls back to. */
import type { Reading } from "./native";
import { meant } from "./typing";

/** Checked first, on the phone, whatever else is switched on. A cute answer here could do harm. */
const CRISIS = [
  /suicid/i, /\bkill(ing)? myself\b|\bkill me\b/i, /\bkms\b/i, /\bunalive\b/i, /\bend (it all|my life|things)\b/i, /\btak(e|ing) my (own )?life\b/i,
  /\b(want|wanna|wish|going|ready) (to |i was |i were )?(die|dead|be dead)\b/i, /\bself[- ]?harm/i, /\b(cut|cutting|hurt|hurting|harm|harming) (myself|my (arms?|wrists?|legs?))\b/i,
  /\bbetter off (dead|without me)\b/i, /\bno (reason|point) (to|in) (live|living|being alive|go on|going on)\b/i,
  /\b(don'?t|do not) (want to|wanna) (be here|be alive|live|exist|wake up)\b/i, /\boverdos/i,
  /\b(want|wanna|wish i could|going) (to )?(just )?disappear\b/i, /\bwish i (was|were|wasn'?t|weren'?t|was never|had never been|hadn'?t been) (dead|gone|here|alive|born)\b/i, /\bi hate myself\b/i, /\b(can'?t|cannot) (go on|do this any ?more|take (it|this) any ?more)\b/i, /\bno ?(one|body) would (miss|notice|care)\b/i,
];
export const inCrisis = (text: string) => [text.replace(/[’‘]/g, "'"), meant(text)].some((s) => CRISIS.some((r) => r.test(s)));
export const CARE_LINE = "I'm really glad you told me. You matter, and this is too big for just us. Please talk to a person now.";

export type Talk = { name: string; reading: Reading | null; told: string[]; full: number; hour: number; /** "Sunday 27 December", for when they ask. */ date?: string; hearts: number; /** What it said last. */ last?: string };
type Answer = { text: string; remember?: string; /** Not a moment for a grin. */ gentle?: boolean };

/** Asked about the sky, a Finiboo that watches something else says who to ask. */
export const notMySky = (watcher?: { name: string; place: string }) => (watcher ? `Ask ${watcher.name}. ${watcher.name} watches the sky over ${watcher.place}.` : "I don't watch the sky. Link me to the weather and I will.");

const JOKES = [
  "What do you call a sleepy bull? A bulldozer. I'll see myself out.",
  "Why did the biscuit go to the doctor? It felt crumby.",
  "What's brown and sticky? A stick. I have one. It's my best one.",
  "Why did the balloon go to school? To get a bit brighter. It just got bigger.",
  "What do clouds wear under their shorts? Thunderpants.",
];
const STORIES = [
  "Once I followed a snail for a whole day. We got as far as the gate. Best holiday ever.",
  "I once found a button and wore it as a hat. For a week I was mayor.",
  "There was a very small moon in a puddle. I said goodnight to it. It wobbled back.",
];

type Lines = string[] | ((t: Talk) => string[]);
const late = (t: Talk) => t.hour < 6 || t.hour >= 22;
/** Checked before anything silly, and said with a straight face. */
const SERIOUS: [RegExp, Lines][] = [
  [/\b(being|getting) followed\b|\bfollowing me\b(?! (on|back))|\b(someone|somebody|a man|there'?s someone) (is |'s )?(outside|breaking in|in my (house|room|garden))\b/, ["Go somewhere with other people, or stay where there are some. Call 999, or your local emergency number, now if you feel in danger."]],
  [/^(i'?m|i am|we'?re) lost\b/, ["Stop somewhere light with people about, and ring someone who can help. If you feel in danger, call 999 or your local emergency number."]],
  [/\bsunburn(t|ed)?\b/, ["Ouch. Get out of the sun, cool it with a damp towel, and drink plenty. If it blisters or you feel ill, get medical advice."]],
  [/\bpower('s| is)? (out|off|gone)\b|\bpower cut\b|\b(blew|blown|came|fell) (down|over|off)\b/, ["Oh no. Is everyone all right? Stay well away from loose cables or anything that might fall. In Great Britain, ring 105 about a power cut."]],
  [/\brun(ning)? away\b(?! from (the|a) )|\b(kicked|thrown|threw me|chucked) out\b|\bnowhere to (go|sleep|stay)\b/, ["That sounds like a lot to carry. Please talk to someone first. In the UK, Runaway Helpline is free on 116 000, 9am to 11pm. If you're in danger, call 999."]],
  [/\b(weather|rain|cold|heat|snow|wind)\b.*\b(depress\w*|sad|down|miserable|rubbish|awful|horrible|crap|shit|sucks|annoying)\b|\b(hate|sick of|fed up (of|with)) (this|the) (weather|rain|cold|heat|snow|wind)\b/, ["It does get into your bones. What would make today a bit cosier?", "I know. Shall we ignore it together for a bit?"]],
  // Someone may need help from a person
  [/\b(chest (pain|hurts)|can'?t breathe|passed out|fainted|bleeding a lot|allergic reaction|swallowed)\b/, ["That sounds serious, and I can't help with it. Tell someone near you now, or call 999 or your local emergency number."]],
  [/\b(hits|hit|hitting|hurts|hurting|touches|touched|beats|abus\w+|threaten\w*) me\b(?! (with|up)\b)|\b(not|don'?t feel|do not feel) safe (at home|with)\b/, ["I'm sorry. That isn't OK, and it isn't your fault. Please tell someone you trust. Childline is free on 0800 1111 in the UK, and 999 if you're in danger."]],
  [/\b(bull(y|ied|ying)|pick(s|ed|ing)? on me|mean to me|horrible to me|laugh(ed|ing)? at me|left me out)\b/, ["That's horrible, and it's not your fault. Is there someone you trust who you could tell?", "I'm on your side. It's worth telling someone who can do something about it."]],
  [/\b(died|passed away|funeral|put (him|her|them|it) down)\b/, ["I'm so sorry. You don't have to say anything clever. I'll just sit here with you."]],
  [/\b(sick|(feel|feeling|i'?m|am|been|really|so) ill|unwell|poorly|throw(ing)? up|threw up|vomit\w*|nauseous|fever|headache|tummy|stomach ?ache|a cold|flu|hungover|hurts|sore|not well)\b/, ["Oh no. Small sips of water and a blanket. If it gets worse, tell someone who can look after you.", "Poor you. Lie down, I'll keep watch. If it doesn't get better, see someone about it.", "That's rubbish. Rest first, everything else later. Have you told anyone you feel ill?"]],
  [/\b(sad|(feel|feeling|so|really|bit) down|upset|lonely|alone|crying|cry|cried|rubbish day|bad day|awful day|terrible day|horrible day|depress\w*|heartbroken|broke up|dumped|miss (him|her|them|my)|not (ok|okay|good|great|happy)|fed up)\b/, ["That sounds hard. I'm sitting right next to you.", "I'm sorry. Do you want quiet, or a silly story?", "Come here. You can tell me all of it, or none of it."]],
  [/\b(failed|flunked)\b|\b(didn'?t|did not) (pass|get (in|the job|it))\b|\b(lost my job|got (fired|sacked)|made redundant)\b/, ["Ouch. That's rotten, and I'm sorry. You can be gutted today. We'll do the plan tomorrow.", "I'm sorry. It doesn't change what I think of you, and I think a lot of you."]],
  [/\b(stress\w*|anxious|anxiety|worr(y|ied|ies|ying)|scared|afraid|nervous|panick?\w*|overwhelm\w*|frightened)\b/, ["Breathe in slowly. And out. I'm doing it too. What's the biggest bit of it?", "That's a lot to carry. Which bit could we put down first?", "I'm here. One small thing at a time. What's the first one?"]],
  [/\b(angry|furious|annoy\w*|so mad|i hate (him|her|them|this|everything|my)|frustrat\w*|argument|row with|fight with)\b/, ["Grr. I'm cross too, and I don't even know why yet. What happened?", "Fair enough. Tell me the whole thing, and I'll gasp in the right places."]],
  [/\b(shut up|go away|i hate you|you'?re (stupid|dumb|rubbish|boring|annoying|useless|ugly)|you suck|f+u+c+k (off|you)|piss off|screw you|stfu)\b/, ["Ouch. All right. I'll be over here with my stick.", "I'll give you some room. I'm not going anywhere, though."]],
];
/** About me. Checked before the news, so "your favourite weather" isn't a forecast. */
const ABOUT_ME: [RegExp, Lines][] = [
  [/\b(your|you)\b.*\bfavou?rite (weather|season)\b/, ["Rain, if there's a puddle. Snow, if there's a scarf."]],
  [/\b(do|did) (you|u) (like|love|enjoy|hate|mind) (the |this )?(rain|snow|sun|wind|cold|heat|storms?|thunder|winter|summer|weather)\b/, ["Some of it. Rain's the best one. It leaves puddles.", "I like all of it from indoors."]],
  [/\b(are|r) (you|u) (ever )?(scared|afraid|frightened)\b/, ["Of thunder, a bit. And one particular swan."]],
  [/\b(do|did) (you|u) (ever )?get (wet|cold|hot|soggy)\b|\bwhere do you (go|sleep) when\b/, ["I stand under a big leaf. It mostly works."]],
  [/\b(have|did) (you|u) (ever )?(seen|see|been)\b.*\b(snow|rain\w*|storm|sea|sun)\b|\bdo you know what (rain|snow|wind|sun|thunder|fog|ice) is\b/, ["Yes. I stood in it for ages to be sure."]],
  [/^(ugh|argh|urgh|yay|woo\w*|look at)\b.*\b(rain\w*|snow|sun|wind|weather|clouds?)\b|\bbrr+\b/, ["I've got my face pressed to the window.", "I know! I felt it in my ears."]],
  [/\bnice weather (we'?re|we are|for ducks)\b/, ["Isn't it? I arranged it. I didn't, but I'd like to have."]],
  [/^(i'?m|i am) (so |really |too |absolutely |a bit )?(freezing|cold)\b/, ["Blanket, socks, something hot to hold. In that order.", "Come and stand by me. I'm mostly fluff."]],
  [/^(i'?m|i am) (so |really |too |absolutely |a bit )?(hot|boiling|melting|sweating)\b/, ["Big glass of water and somewhere shady. I'll fan you."]],
  [/^(i'?m|i am|i got) (so |really |absolutely |a bit )?(soaked|wet|drenched)\b/, ["Dry socks first. Everything's better in dry socks."]],
  [/\bare (you|u) (cold|hot|warm|wet|freezing|soaked)\b/, ["A bit. I don't mind. It's part of the job.", "I'm all right. I'm mostly fluff."]],
  [/\b(gorgeous|lovely|beautiful) (weather|day|out)\b|\blove (this|the) (weather|rain|snow|sun)\b/, ["Isn't it? Go and stand in it for a minute. I'll wait."]],
];
/** The first one that fits is the answer. */
const SAYINGS: [RegExp, Lines][] = [
  // How it is
  [/\bhow ?(are|r|'?re) ?(you|u|ya|things)\b|\bhow('?s| is) (it going|life|your day|things)\b|\bhow (do|are) you feel\w*|\b(are )?(you|u) (ok|okay|alright|all right|good)\b|\bhow('?ve| have) you been\b|\bwhat'?s up\b|^sup\b/, (t) => (t.full === 0 ? ["A bit hungry, honestly. Better for seeing you, though. How about you?"] : late(t) ? ["Sleepy, but good. How about you?", "Very cosy. It's late, though. How are you?"] : ["I'm good. I found a warm patch and nobody else wants it. How about you?", "Very well, thank you. I've had a good sit. How are you?", "Pretty good. Better now you're here. How's your day?"])],
  [/\bwhat ?(are|r|'?re) (you|u) (doing|up to)\b|\bwhat'?re you up to\b|\bwhat (did|have) you (do|done|been doing)\b/, ["Mostly standing about. I'm very good at it. What are you up to?", "I was looking at a leaf. It's a really good leaf.", "Waiting to see if you'd come by. You did."]],
  [/\bwhere (are you|do you live)\b/, ["Right here, on your phone. The view's nice.", "I live on your home screen. The rent is snacks."]],
  [/\b(are you|r u|you'?re) (real|alive|a robot|a bot|an? ai|chat ?gpt|claude|gemini|siri|alexa|human|fake|a person)\b/, ["I'm a made-up creature on your phone. I'm still very pleased to see you."]],
  [/\b(who are you|your name|what are you|who r u)\b/, (t) => [`I'm ${t.name}. I'm a Finiboo. I'm mostly head.`]],
  [/\bwho (made|created|built|invented) (you|u)\b|\bwhere (did|do) you come from\b/, ["Someone drew me, and then I wouldn't leave.", "I came out of a pack. Before that, it's a bit dark."]],
  [/\b(do|will|could|would) (you|u) (love|like|miss|marry) me\b/, ["Yes. That was an easy one.", "I kept you the warm patch. So, yes."]],
  [/\b(be my friend|are we friends|be friends|my (best )?friend)\b/, ["I thought we already were. I've been telling people.", "Yes. I'll bring the stick."]],
  [/\b(do|have) (you|u) (have|got)( any)? (friends|family|a (mum|dad|brother|sister|boyfriend|girlfriend))\b/, ["There are a few of us Finiboos. And there's you."]],
  [/\bdo (you|u) (dream|sleep)\b/, ["Yes. Mostly about soup.", "I do. Last night I was a very important hedge."]],
  [/\bsecret\b/, ["I once waved at someone who was waving at someone else. I still think about it."]],
  [/\b(can i|i (want|need) to) (tell|ask) you (something|a question)\b|\bcan we talk\b/, ["Of course. I'm listening."]],
  [/\b(sexy|nudes?|horny|sext\w*|porn)\b|\bf+u+c+k me\b/, ["That's not something I talk about. Weather, or a joke?"]],
  [/\bwhat('?s| is) (the|today'?s) date\b|\bwhat (day|date) is it\b/, (t) => [t.date ? `It's ${t.date}.` : "I've lost track. Your phone will know."]],
  [/\b(drunk|wasted|tipsy|hammered)\b/, ["Big glass of water, then sit somewhere soft. No driving. Is someone with you?"]],
  [/\bsing\b/, ["Laaa. That's all of it. It's a short song."]],
  [/\bwhat (should|shall|can) (i|we) do\b/, ["One small thing you've been putting off, then one nice thing. I'd start with the nice one.", "Go and look at something far away for a bit. Then a snack."]],
  [/\bhow old are you\b|\byour (age|birthday)\b/, ["Older than a biscuit, younger than a tree."]],
  [/\b(your|you) (favou?rite|like best)\b.*\b(colou?r)\b|\bfavou?rite colou?r\b/, ["The colour of toast. What's yours?"]],
  [/\b(your|you).*\bfavou?rite (food|snack)\b/, ["Strawberries. Then cookies. Then more strawberries. What's yours?"]],
  [/\b(your|you).*\bfavou?rite\b/, ["You. Then my stick. It's quite close."]],
  [/\bcan you (dance|sing|jump|fly|swim|drive|cook|talk|see|hear)\b/, ["I can have a go. Nobody's ever asked for it twice."]],
  [/\bwhat can (you|u) do\b|\bwhat (do|can) (you|we|i) (know|talk about|ask)\b|^help\W*$/, (t) => [t.reading?.sky ? "Ask me anything about the weather. I also do jokes, stories, and sitting quietly." : "Jokes, stories, and sitting quietly. I'll also tell you what's new with whatever you link me to."]],
  // What they are up to
  [/\b(hungry|starving|food|snack|eat|eating|strawberr\w+|cookies?|cake|cupcake|lunch|dinner|breakfast|pizza|tea time)\b/, (t) => (t.full >= 5 ? ["I'm so full I'm a circle. You have some, though."] : t.full >= 3 ? ["I could manage a small one. Or a big one. What are you having?"] : ["Yes. Whatever it is, yes. The snacks are just there."])],
  [/\b(good ?night|night night|nighty|(going|off|go|time) (to|for) (bed|sleep))\b|^night\W*$/, ["Night night. I'll keep one eye open for you.", "Sleep well. I'll save you the warm patch."]],
  [/\b(can'?t sleep|insomnia)\b/, ["Then we'll be awake together. Shall I tell you about the snail? It's very slow."]],
  [/\b(tired|sleepy|exhausted|knackered|shattered|worn out)\b/, ["Then today can be a small day. Those are allowed.", "Lean on me. I'm mostly stuffing. When can you rest?"]],
  [/\b(bye|see (you|ya)|got ?to go|gotta go|cya|talk later|ttyl)\b/, ["Bye! I'll be on your home screen. I live there.", "See you soon. I'll be right here."]],
  [/\b(bored|boring|nothing to do)\b/, ["Then it's ball time. Press Play. Or I could tell you about the snail.", "Bored is just before an idea. Shall we play ball while we wait for it?"]],
  [/\b(that'?s|you'?re|so|very) funny\b|^\W*(ha(ha)+|lol|lmao|hehe)\b/, ["I'm very funny. It's the ears."]],
  [/\b(joke|funny|laugh|cheer me up)\b/, JOKES],
  [/\b(story|tell me something|the snail)\b/, STORIES],
  [/\b(passed|won|got (the|a|my|a new|my new) (job|place|puppy|kitten|dog|cat)|new job|got in|promoted|engaged|amazing|great news|good news|best day|great day|good day|so happy|excited|can'?t wait|yay)\b/, ["YES! I'm doing a lap of the garden. Tell me everything!", "That's brilliant. I knew it. Well, I hoped very hard."]],
  [/\b(exam|exams|test|homework|revision|revising|essay|coursework|studying)\b/, ["Ten minutes of it, then a biscuit. I'll watch the clock. Good luck.", "You know more than you think. Do the horrible bit first, then come and tell me."]],
  [/\b(school|college|uni|university|work|job|boss|teacher|meeting|shift|office)\b/, ["How was it? Good bit first, then the bad bit.", "I hope they know how lucky they are to have you."]],
  [/\b(ball|fetch|catch|play)\b/, ["Ball? BALL? Press Play. I'm ready. I was born ready."]],
  [/\b(birthday)\b/, ["Birthday! I'll wear the button. Is there cake?"]],
  [/\b(i'?m|i am|im|i feel|feeling) (really |very |so |pretty |quite )?(good|great|fine|ok|okay|well|happy|alright|not bad)\b|^(good|great|fine|ok|okay|not bad|alright)( thanks| thank you)?( and you| you| u)?\W*$/, ["Good. I like it when you're good.", "Lovely. Let's keep it like that."]],
  [/\b(love you|like you|cute|adorable|miss you|missed you|you'?re (the )?(best|great|lovely|sweet|amazing|nice|funny)|good (boy|girl|fini\w*)|hug|cuddle)\b/, ["I love you more than the big puddle.", "Stop it. No, keep going.", "You're my favourite person, and I've met four."]],
  [/\b(thank|thanks|thx|ta|cheers)\b/, ["Any time. It's my whole job.", "You're welcome. I'd do it again."]],
  [/\b(sorry)\b/, ["It's all right. I've already forgotten it. What was it?"]],
  [/\b(ha(ha)+|lol|lmao|hehe)\b/, ["I'm very funny. It's the ears."]],
  [/\bwhat'?s the time\b|\bwhat time is it\b/, (t) => [`It's gone ${t.hour % 12 || 12}. That's as good as I get.`]],
  [/^(hi+|hello+|hey+|hiya|yo|morning|evening|afternoon|good (morning|afternoon|evening))\b/, (t) => (late(t) ? ["Hello! It's very late. This is exciting."] : ["Hello! I was just thinking about you.", "It's you! Good. I had things to say.", "Hiya. Mind the daisies."])],
  [/^(yes|yeah|yep|yup|sure|ok|okay|please)\W*$/, ["Good. Go on, then.", "I hoped you'd say that."]],
  [/^(no|nope|nah|nothing|not really|idk|i don'?t know|dunno)\W*$/, ["That's all right. We can just sit.", "Fair enough. I'm happy with quiet."]],
  [/^(cool|nice|same|ok cool|wow|omg|oh|ah|hm+|really|interesting|lovely|sweet|fair|true|not much|nm|nothing much|good point|no way)\W*$/, ["Mm. I thought so too.", "I know. Anyway, what are you up to?", "Right? I'd nod, but it's a big head."]],
  [/^why\W*$/, ["I don't know. I only look like I've got a reason."]],
];
const NEWS = /\b(score|match|team|won|win|lost|played|playing|price|share|stock|invest\w*|money|market|steam|chess|rating|battery|charge|sleeps|how long|news|update|what'?s (happening|going on|new)|weather|forecast)\b/;

/** Never the same line twice running. */
const pick = (list: string[], seed: number, last = "") => { const l = list.length > 1 ? list.filter((x) => x !== last) : list; return l[Math.abs(Math.floor(seed)) % l.length]; };

export function reply(text: string, t: Talk, seed = Math.random() * 1e6): Answer {
  const said = meant(text), s = said.toLowerCase(), r = t.reading, about = (re: RegExp) => re.test(s);
  const say = (lines: Lines) => ({ text: pick(typeof lines === "function" ? lines(t) : lines, seed, t.last) });
  const fact = said.match(/\b(?:i (?:really )?(?:love|like|enjoy|hate)|my favou?rite \w+ (?:is|are)) (.{2,60}?)[.!?]*$/i);
  if (fact && !/\b(you|him|her|them|myself|life|this|everything|it)\b/i.test(fact[0])) {
    const told = fact[0].replace(/[.!?]+$/, "").replace(/^i\b/i, "you").replace(/^my\b/i, "your");
    return { text: /\bhate\b/i.test(fact[0]) ? `Noted. No ${fact[1]}. I'll remember.` : pick([`${cap(fact[1])}! I'm writing that on a leaf.`, `Good to know. I'll remember about ${fact[1]}.`], seed), remember: told };
  }
  if (about(/\b(do you remember|you remember|know about me|what do i (like|love))\b/)) return { text: t.told.length ? `I remember: ${pick(t.told, seed)}. It's on my leaf.` : "Nothing yet! Tell me something you love." };
  const mine = ABOUT_ME.find(([re]) => about(re));
  if (mine && /^(are|r|do|did|have|where) (do )?(you|u)\b/.test(s)) return say(mine[1]);
  const serious = SERIOUS.find(([re]) => about(re));
  if (serious) return { ...say(serious[1]), gentle: true };
  if (mine) return say(mine[1]);
  if (r && about(r.sky ? /\b(news|update|what'?s (happening|going on|new)|weather|forecast)\b/ : NEWS) && !about(/\bjoke\b/) && !about(/\bi (won|lost|win)\b/)) return { text: r.problem ? "I tried to look, but I can't see it just now." : `${r.subject ? `${r.subject}: ` : ""}${lower(r.headline, !!r.subject)}.${r.detail ? ` ${r.detail}.` : ""}` };
  const found = SAYINGS.find(([re]) => about(re));
  if (found) return say(found[1]);
  const sum = s.match(/^(?:what'?s |what is )?(\d{1,6}) ?([-+x*×/÷]|plus|minus|times|divided by) ?(\d{1,6})\W*$/);
  if (sum) {
    const a = Number(sum[1]), b = Number(sum[3]), op = sum[2], n = /\+|plus/.test(op) ? a + b : /-|minus/.test(op) ? a - b : /x|\*|×|times/.test(op) ? a * b : b ? a / b : NaN;
    return { text: Number.isFinite(n) ? `${Math.round(n * 100) / 100}. I used my toes.` : "You can't share things between nobody. I tried." };
  }
  const topic = said.match(/^(?:do you (?:like|love|hate)|what do you think (?:of|about)) (.{2,30}?)\W*$/i)?.[1];
  if (topic) return say([`I've never had a proper go at ${topic}. What do you think?`, `I haven't made my mind up about ${topic}. Convince me.`]);
  if (/^[^\p{L}\p{N}]*$/u.test(s)) return say(["I'm nodding. It's hard to tell.", "Hm? I'm here."]);
  // Nothing fits. Say so, rather than something that sounds like an answer.
  if (QUESTION.test(s)) return say(r?.sky ? ["I don't know that one. Weather's my subject. Ask me about tomorrow.", "No idea, sorry. I'm better on weather than on everything else."] : ["I don't know that one, sorry. I'm better at jokes.", "No idea. I'd only be making it up."]);
  return say(["Go on. I'm listening.", "Tell me more.", "I'm glad you told me. What happened next?"]);
}
const QUESTION = /\?\s*$|^(what|when|where|why|who|how|which|is|are|am|will|would|could|can|do|does|did|should)\b/;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const lower = (s: string, yes: boolean) => (yes && !/^[A-Z]{2}/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
