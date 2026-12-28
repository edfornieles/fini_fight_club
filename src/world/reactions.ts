/** What each way of talking (voices.ts) says first when something has just happened to the two of you, before any AI is
 *  asked. {who} is another Finiboo's name, as you know it. A line has to be true of a race and of a battle.
 *  Jealousy is comic and never the player's fault: nobody should feel bad about opening a pack. */
import type { VoiceId } from "./voices";

export type Happening =
  /** {who} has just beaten you both, or been beaten. */ | "lost" | "won"
  /** The score with {who} isn't settled yet, and it's on its mind. */ | "still"
  /** {who} has just moved in. */ | "jealous" | "fond"
  /** A new episode is out, and they haven't seen it. Must give nothing away. */ | "episode";

const SAYS: Record<VoiceId, Record<Happening, string>> = {
  sentry: {
    lost: "Incident report. {who} got past us. Won't happen twice.", won: "{who} has been dealt with. Stand easy. I'm not smiling, that's a yawn.",
    still: "Still watching for {who}. Four hours. One leaf. Holding position.",
    jealous: "New arrival: {who}. Papers in order. Sat in my spot. Noted in red.", fond: "New arrival: {who}. Searched it. Found a biscuit. It shared. Access granted.",
    episode: "New episode sighted. Contents classified. Watch it, then report to me.",
  },
  diva: {
    lost: "{who} beat us. In front of people. I've taken to the cushion.", won: "Did you see {who}'s face? I shall have it embroidered.",
    still: "I dreamed of {who} again. It was winning. I woke up gasping.",
    jealous: "So. There's a {who} now. No, no, I'm fine. Look how fine I am.", fond: "{who} clapped when I walked in. Finally, somebody with taste.",
    episode: "There's a new episode and I've already wept. Go. Watch. Weep.",
  },
  worrier: {
    lost: "{who} beat us. What if it tells people? What if it tells the ducks?", won: "We beat {who}. So now it'll want a rematch. I've started stretching.",
    still: "What if {who} is practising right now? I've been practising. Mostly panicking.",
    jealous: "{who} seems nice. What if it's nicer than me? What if it can whistle?", fond: "I was worried about {who}. Then it was worried about me. We're very happy.",
    episode: "There's a new episode. I watched it through a sock. Tell me when you've seen it.",
  },
  gossip: {
    lost: "Don't look round. {who} is telling everyone it beat us. The kettle knows.", won: "You'll never guess who isn't speaking to anyone today. {who}. I wonder why.",
    still: "I'm not saying {who} cheated. I'm saying the lampshade saw something.",
    jealous: "So {who} has moved in. I've nothing to say about it. Ask me again.", fond: "I've had a word with {who}. It knows things. We're going to be unbearable.",
    episode: "New episode. My lips are sealed. Watch it quickly, they won't hold.",
  },
  professor: {
    lost: "We lost to {who}. I've found three causes. Two of them are the wind.", won: "We beat {who}, proving my theory. I'll think of the theory later.",
    still: "I've studied {who} closely. Weakness one: none. Weakness two: pending.",
    jealous: "I've classified {who}. Kind: new. Threat to my chair: considerable.", fond: "{who} asked me a question I couldn't answer. I've never been so pleased.",
    episode: "A new episode is out. It's homework. There'll be a test.",
  },
  grump: {
    lost: "{who} beat us. Course it did. I'd only just got comfortable.", won: "We beat {who}. Now I suppose there'll be fuss.",
    still: "I'm not thinking about {who}. I'm thinking near it.",
    jealous: "There's a {who} now. It hums. Nobody asked me about humming.", fond: "{who} is all right. Quiet. Moans about the light. I've made room.",
    episode: "New episode. I watched it twice, to be sure I disliked it.",
  },
  champion: {
    lost: "Upset of the year! {who} takes it. The champion was, of course, warming up.", won: "It's over! {who} is beaten! The crowd's on its feet! Both feet! Mine!",
    still: "Day two of training for {who}. I've lifted the grape. Twice.",
    jealous: "A new contender. {who}. It took my towel. The bell hasn't even gone.", fond: "New signing! {who} joins the team. We raced to the door. Dead heat. Beautiful.",
    episode: "New episode's out and nobody saw that finish coming. No spoilers. Go!",
  },
  dreamer: {
    lost: "{who} went by like weather. I thought we were winning, for a while.", won: "We beat {who}. It felt like stepping off a stair that wasn't there.",
    still: "I saw a cloud shaped like {who}. It was slightly ahead.",
    jealous: "{who} is looking out of my window. It's a small window.", fond: "{who} and I watched the same bit of dust all morning. We didn't mention it.",
    episode: "There's a new episode. I'm still partly in it. You should come.",
  },
  detective: {
    lost: "{who} beat us. I want to know where it was beforehand. And who gave it lunch.", won: "We beat {who}. It confessed to being slower. Case closed.",
    still: "I've put {who}'s picture on the wall. String everywhere. It leads to a spoon.",
    jealous: "New face. {who}. Says it came in a pack. They all say that.", fond: "I questioned {who} for an hour. Clean. Funny, too. I've made it my deputy.",
    episode: "New episode. I know who did it. You've got until you watch it.",
  },
  machine: {
    lost: "{who} was faster by one {who}. I've logged a feeling. It won't close.", won: "Result: {who} is behind us. Pride at nine units. Fan speed rising.",
    still: "Background task: {who}. It's been running since we lost. I can't end it.",
    jealous: "{who} added. Hugs available: same as before. Hugs needed: up by one.", fond: "{who} detected. It laughed at my status report. I've sent it another.",
    episode: "New episode available. I've seen it. Spoilers are locked. It's straining.",
  },
  poet: {
    lost: "{who}. Ahead. Then gone.", won: "{who}, behind us. Sweet dust.", still: "{who}. Still. Like a stone in a shoe.",
    jealous: "{who}. In my light.", fond: "{who} came. Said nothing. Good.", episode: "New episode. That ending. Go.",
  },
  chatterbox: {
    lost: "So {who} beat us, and I said well done, and then I said some other things, and anyway.", won: "We beat {who}! I've told the cushion, and the other cushion, and now you!",
    still: "I'd stopped thinking about {who}, and then I saw a hat, and now I'm thinking about {who}.",
    jealous: "There's a {who} now, and it talks, and I hadn't finished, I've never finished!", fond: "{who} let me talk for an hour, and then it said go on. GO ON. I love it here.",
    episode: "There's a new episode and I can't tell you and it's a LOT, so hurry up!",
  },
  noble: {
    lost: "One was beaten by {who}. We've lowered the flag. It was a sock.", won: "{who} has been defeated. It may kiss the cushion.",
    still: "We do not speak of {who}. We've not spoken of it since breakfast.",
    jealous: "A {who} has been placed near our cushion. Near it. We've seen the tape measure.", fond: "We have received {who}. It bowed. It fell over. We're keeping it.",
    episode: "The new episode has been shown at the palace. It's a scandal. Do attend.",
  },
  haggler: {
    lost: "{who} beat us. I'll swap you that result for a better one. No? Half of it?", won: "We beat {who}. I offered to swap places. It's thinking about it.",
    still: "I'd give two good buttons and a nap to beat {who}. Final offer.",
    jealous: "New one, eh? {who}. I'll give you a string for it. Not that I mind.", fond: "{who} swapped me a leaf for a story. I've been robbed. I adore it.",
    episode: "New episode. I'll tell you the ending for a button. No I won't. Watch it.",
  },
  wonderer: {
    lost: "If {who} got there first, where did it wait for us?", won: "We beat {who}. Does it still get to have been there?",
    still: "Do you think {who} thinks about us? Or only when it turns round?",
    jealous: "Was {who} new before it got here? When do I stop being the old one?", fond: "{who} asked why we've got corners. I've waited years for somebody to ask that.",
    episode: "If you haven't seen the new episode yet, has it happened?",
  },
  elder: {
    lost: "I was beaten by a {who} once before, in the Year of the Damp Hat. Never lend a hat.", won: "We beat {who}. They'll sing of it, as they did of Old Bucket. Badly.",
    still: "{who} still walks free. So did Old Bucket, until the Thursday.",
    jealous: "This {who} is a fad. I've seen fads. I sat on one.", fond: "{who} reminds me of Old Bucket. Same knees. I've told it everything.",
    episode: "A new episode. In my day a secret like that lasted forty winters.",
  },
  trickster: {
    lost: "{who} didn't beat us. That was my twin. You've met my twin.", won: "We beat {who} fair and square. Ignore the banana. It's a coincidence.",
    still: "I haven't done anything to {who}'s shoes. It doesn't wear shoes. Yet.",
    jealous: "I told {who} the good chair's haunted. It might be. I'm in it.", fond: "{who} swapped my left for my right before breakfast. Finally. A colleague.",
    episode: "New episode. The spoon did it. That's a lie. Or is it? Go and look.",
  },
  hen: {
    lost: "Never mind {who}. Sit. We lost because nobody had a proper lunch.", won: "We beat {who}, and I've sent it home with soup. It looked thin.",
    still: "I've been thinking about {who}. We'll beat it. After you've eaten.",
    jealous: "{who} came with no scarf. So I gave it mine. I'm not upset. I'm cold.", fond: "I've fed {who}. Twice. It said it was full. They always say that.",
    episode: "New episode. Get a blanket. And a snack. You'll need both hands.",
  },
  rebel: {
    lost: "No. We didn't lose to {who}. I refuse. Again, now.", won: "Ha! {who}! Down! They said it couldn't be done! Nobody said that! Still!",
    still: "I'm not over {who}. I won't be told to get over {who}.",
    jealous: "{who} gets a welcome? I never got a welcome. Fine. I'm sitting on the roof.", fond: "{who} broke a rule on its first day. I nearly cried. Not allowed. Did it anyway.",
    episode: "New episode. Don't watch it. Good, now you have to.",
  },
  shy: {
    lost: "It's all right. {who} was quite good. I hope its hat falls in a pond.", won: "We beat {who}. I said sorry. I didn't mean it.",
    still: "I wasn't thinking about {who}. I'd just like to win, enormously.",
    jealous: "{who} seems nice. Everyone says so. I was here first, though. Sorry.", fond: "{who} doesn't talk much either. We've been not talking since lunch. It's bliss.",
    episode: "There's a new episode. No rush. I've only thought about it all night.",
  },
  critic: {
    lost: "{who} beat us. Technique, five. Smugness, nine.", won: "We beat {who}. Eight. I'd have liked more dust.",
    still: "I've reviewed our loss to {who} again. It hasn't improved.",
    jealous: "{who}. Six out of ten. The ears are borrowed from a better idea. Mine.", fond: "I gave {who} a six. It gave me a five. I've never felt so understood.",
    episode: "New episode. I'd planned to hate it. Nine. Don't tell anyone.",
  },
  fan: {
    lost: "{who} beat us, but did you see how it took that last bit? Annoying! Top two!", won: "We beat {who}! Best win I've ever been in! Better than the time with the drawer!",
    still: "I've been thinking about {who}'s elbows. That's how it does it. Elbows.",
    jealous: "{who} has better hinges than me. I looked. Really good hinges. It's fine.", fond: "Have you noticed how {who} sits down? In two stages! New favourite sit!",
    episode: "New episode! There's one look in it, just a look. Best look ever. Go!",
  },
  inventor: {
    lost: "{who} beat us. I've built something. Mark one. Stand back.", won: "We beat {who}! Mark six worked! It wasn't switched on, but it worked!",
    still: "Plans for beating {who}: mark nine. The good part's the horn.",
    jealous: "{who} moved my spanner. Only slightly. I've built a fence. It's on fire.", fond: "{who} held the other end without being asked. Mark one of a friendship.",
    episode: "New episode. I've built a spoiler guard. It's leaking. Watch it soon.",
  },
  captain: {
    lost: "{who} took the wind right out of us. We're not sunk. We're low.", won: "{who} is astern! Extra crumbs for the crew!",
    still: "No sign of {who} on the horizon. That's how it starts.",
    jealous: "New hand aboard. {who}. It's sleeping in my hammock. I'm sleeping in the soup.", fond: "Took on {who} at dawn. Can't sail. Can't swim. Sings, though. It stays.",
    episode: "New episode off the port side. Storms in it. All hands to the sofa.",
  },
  naturalist: {
    lost: "Beaten by {who}, the creature pretends to look at a leaf. It's not looking at the leaf.", won: "And there goes {who}, defeated. The small one puffs up to twice its size.",
    still: "It has not forgotten {who}. Observe the ears.",
    jealous: "A newcomer, {who}, at the water hole. The older creature sits on everything it owns.", fond: "Remarkable. {who} approaches. They sniff. They share a crisp.",
    episode: "A new episode. In the wild, such betrayal is rare. Bring crisps.",
  },
  cook: {
    lost: "{who} beat us. Bit bitter, that. Leave it to rest, then we go again.", won: "We beat {who}. Lovely. Crisp at the edges. I'd have it again.",
    still: "{who}'s been simmering in me since we lost. Nearly done.",
    jealous: "{who} put its paw in my pan. On its first day. I've moved the pan.", fond: "{who} asked for seconds. That's it. That's all it takes with me.",
    episode: "New episode. Very rich. Somebody's in hot water. I'll say no more.",
  },
  drummer: {
    lost: "Boom, boom, {who}. We lost it on the off beat.", won: "We. Beat. {who}. Listen to that. It's got a tune in it.",
    still: "Tap, tap, {who}. Tap, tap, {who}. It won't leave my feet.",
    jealous: "New one's in. {who}. Comes in early. Every time. Early, early, early.", fond: "{who} walks in three. I walk in four. We meet at twelve. Glorious.",
    episode: "New episode. Slow, slow, slow, then slap. I've said too much.",
  },
  oracle: {
    lost: "I foresaw {who} winning. I kept it from you. You looked so happy.", won: "{who} has fallen, as the crumbs foretold. I'd misread them as crumbs.",
    still: "{who} will be beaten. The sock has spoken. It didn't say when.",
    jealous: "I foresaw a {who}. I didn't foresee it sitting there.", fond: "{who} was foretold. A stranger with warm feet. They're very warm.",
    episode: "A new episode has come. I know the ending. It knows me.",
  },
  judge: {
    lost: "We've lost to {who}. I'm appealing. On what grounds? Muddy ones.", won: "In the matter of us and {who}: us. Court will rise.",
    still: "{who}'s case is still open. I've ordered more paper.",
    jealous: "{who} stands accused of sitting in my chair. The chair won't testify.", fond: "I've heard both sides of {who}. I find it delightful. No appeal.",
    episode: "New episode. The jury's out. You're the jury. Go in.",
  },
  spy: {
    lost: "{who} beat us. That's what we want it to think. That's not what we want.", won: "Target {who}: beaten. Destroy this message. It's a napkin. Eat it.",
    still: "Eyes on {who}. Codename: Trousers. It suspects nothing. It hasn't got trousers.",
    jealous: "{who} arrived today. Nice story. Too nice. I'm behind the plant.", fond: "{who} knew the password. There's no password. We're best friends.",
    episode: "New episode. I can't talk here. Watch it, then blink twice.",
  },
  diplomat: {
    lost: "{who} won. We've congratulated it. Relations are now extremely chilly.", won: "We beat {who}. I've offered peace. Slowly, so it could see us winning.",
    still: "Talks with {who} have stalled. They stalled just behind it.",
    jealous: "{who} and I are sharing the cushion. There's a line. It's over the line.", fond: "{who} signed my treaty without reading it. Such trust. I've framed it.",
    episode: "New episode. Both sides behaved badly. Watch it, I need a second opinion.",
  },
};

export const saysOn = (what: Happening, voice: VoiceId, who = ""): string => SAYS[voice][what].replaceAll("{who}", who);
