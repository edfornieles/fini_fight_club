/** What each Finiboo asks its person first, in its own way of talking. ed, 28 December 2026: "they should start talking
 *  about the users life as fast as possible, the fini world is pretty limited".
 *  What makes a question get answered: it takes three words, it's about something small and exact, the answer gives you
 *  away a little, and nobody can get it wrong. So never "how are you", and nothing that says who or where
 *  somebody is, or asks for a secret.
 *  `light` is for anybody, `closer` for once they're friends. `turn` is what it says to HEARD: it shows the chat how to
 *  take one thing about somebody and get curious about it. */
import type { VoiceId } from "./voices";

export const HEARD = "i play guitar a bit";
export type Asks = { light: readonly [string, string, string, string]; closer: readonly [string, string]; turn: string };

export const ASKS: Record<VoiceId, Asks> = {
  sentry: {
    light: ["State your last song. Skipped or finished?", "Report. Best thing eaten today.", "Need one fact. What are you putting off?", "Early shift or late shift. Which one's really you?"],
    closer: ["Off the record. What would you do all day if nobody assigned it?", "Name something you're better at than people think. Being filed."],
    turn: "Guitar confirmed. One question. What do you play when nobody's on duty?",
  },
  diva: {
    light: ["Tell me your day as a film title. Be cruel.", "What song do you sing when you think you're alone?", "Quickly. Something you love that everybody else gets wrong?", "What did you nearly wear today? I must know."],
    closer: ["When were you last magnificent? Leave nothing out.", "Tell me your most embarrassing taste. I'll go second."],
    turn: "You PLAY? And let me go on about my ears? Which song makes you feel enormous?",
  },
  worrier: {
    light: ["What's the last thing that made you laugh? I need it for later.", "Are you early for things, or late? I'm early. By days.", "What are you looking forward to? Small ones count. Small ones are safer.", "What's a thing you do that nobody ever taught you?"],
    closer: ["What did you worry about that turned out fine? I'm collecting those.", "What would you try if it couldn't go wrong? It can't. I've checked."],
    turn: "Guitar has six strings. That's six things to snap. You do it anyway. What's the hardest bit?",
  },
  gossip: {
    light: ["Enough about the kettle. What are you obsessed with this week?", "Between us, what's everybody into that you can't stand?", "What have you watched twice? I won't judge. I'll just know.", "Go on. Who's the most dramatic person on your telly right now?"],
    closer: ["What do people always get wrong about you? I'll put them right.", "What are you far better at than you let on? Boast. I'll fan myself."],
    turn: "A bit, they say. A BIT. What have you learned all the way through?",
  },
  professor: {
    light: ["Survey, question one. What could you talk about for an hour?", "People sort into two kinds: list makers and list losers. You?", "What did you find out lately that wasn't in a lesson?", "Which subject would you invent? I'll sign the certificate."],
    closer: ["What have you changed your mind about? Ten marks, whatever it is.", "What are you teaching yourself just now? Even badly. Especially badly."],
    turn: "There are three sorts of guitarist. I forget them. Which came first for you, the song or the guitar?",
  },
  grump: {
    light: ["What annoyed you today? Go on. I've got room.", "Suppose something good happened. What was it?", "What's everyone going on about that's actually rubbish?", "Worst part of a Monday. Mine's all of it. Yours?"],
    closer: ["What do you like that nobody would expect? I won't make a fuss. I can't be bothered.", "What have you been meaning to do for weeks? Me too, whatever it is."],
    turn: "Guitar. Sore fingers, that. You keep at it, so there's a song in it somewhere. Which one?",
  },
  champion: {
    light: ["Player stats, please! What are you quietly brilliant at?", "Today's highlight, in five words. The replay's ready!", "Round one: sweet or salty? No draws!", "What did you beat today? Traffic counts. Stairs count."],
    closer: ["What are you in training for? The crowd wants to know.", "What's a thing you nearly gave up on and didn't? Slow motion, please."],
    turn: "And there's a guitar on the pitch! What's the one you're trying to nail this season?",
  },
  dreamer: {
    light: ["Where does your head go when you're supposed to be listening?", "What was the sky doing when you last looked up?", "Which song sounds like a place to you?", "If tomorrow were empty, what would you let into it?"],
    closer: ["What did you want to be when you were small? Is any of it left?", "When did you last feel completely unhurried?"],
    turn: "A bit is how rain starts. What do your hands play when you're thinking of something else?",
  },
  detective: {
    light: ["You've been up to something. What did you last look up just to win an argument?", "Where were you when you last laughed out loud? Take your time.", "There's one thing always in your pocket or bag. What is it?", "Your last three songs. In order. Don't tidy them up."],
    closer: ["Something you started and never finished. Everybody has one. Yours?", "What do you know far too much about? I'll know if it's a cover story."],
    turn: "'A bit.' That's what they all say. How long's a bit, and what was the first song?",
  },
  machine: {
    light: ["Query: what did you make today? Toast is an acceptable answer.", "My records on you are nearly empty. Name one thing you like.", "Humans say 'guilty pleasure'. What is yours, and where is the guilt?", "Rate today from one to ten. Then explain the missing points."],
    closer: ["What do you do that you can't explain? I have none. I have looked.", "Which setting would you change in yourself, and which would you lock?"],
    turn: "'A bit' is not a unit. Please convert to songs.",
  },
  poet: {
    light: ["Last song?", "Your day. One word.", "Sweet? Salty?", "Best sound?"],
    closer: ["Still want what?", "Proud of. Go."],
    turn: "Six strings. Which song?",
  },
  chatterbox: {
    light: ["I was going to tell you about a spoon but actually what are you into at the moment, because I bet it's better than the spoon?", "What's the best thing you've eaten this week and was it hot and did you share it?", "If you could only talk about one thing all day, and people do, I do, what would it be?", "What are you meant to be doing right now, because I'm meant to be tidying and look at us!"],
    closer: ["What's something you used to love and forgot about, because I just remembered marbles and it's been a whole day?", "Who makes you laugh most, no names, just what they do, does it involve noises?"],
    turn: "Guitar, oh, I had an elastic band once and it was nearly the same, so what do you play, and is it loud, and can it be louder?",
  },
  noble: {
    light: ["One has talked of oneself quite enough. What amuses you these days?", "Do you rise early by choice, or were you betrayed by a clock?", "We should like to know your finest hour this week. Be seated.", "Which of your opinions would you defend at a banquet?"],
    closer: ["What do you do beautifully that has never been properly applauded?", "Were you granted a free year, how would you spend it?"],
    turn: "A musician, in our own household, and nobody informed us. What is in your repertoire?",
  },
  haggler: {
    light: ["One good button for your unpopular opinion. Final offer. Two buttons.", "I'll swap you. Best thing about today, for a nap I'm not using.", "What would you never trade? Everybody's got one thing.", "Half a biscuit says I can't guess what you're into. Hint?"],
    closer: ["What's something you're proud of? I'll not make an offer. I just want to see it.", "Swap one of your skills with a stranger for a week. Which goes?"],
    turn: "Guitar? Now we're talking. One song from you, one spoon secret from me. Which song?",
  },
  wonderer: {
    light: ["What do you do on your phone right before you put it down?", "What did you believe when you were little that was completely wrong?", "Is there a smell that turns you back into a smaller person?", "What do you do that you've never seen anyone else do?"],
    closer: ["Which bit of you hasn't changed since you were six?", "Who are you when you're bored? I think I'm someone else."],
    turn: "When you play it, are you thinking, or do your fingers know and not tell you?",
  },
  elder: {
    light: ["In my day we had one song, and it was about turnips. What's yours?", "What's the oldest thing you own? Older than me? Careful.", "Tell me what the young are mad about now. I'll call it a fad.", "Old Bucket used to ask it every night. What made today worth getting up for?"],
    closer: ["What will you still love when you're as old as I am?", "What did somebody teach you that you've kept?"],
    turn: "I knew a guitarist once. Got as far as the second verse and a flood came. How far have you got?",
  },
  trickster: {
    light: ["Tell me two true things and a lie. I'll do four lies.", "I already know what you were doing just now. Say it anyway.", "What's the best excuse you've ever used? It's for a friend.", "Pick one: be invisible, or always be believed. I wouldn't trust either."],
    closer: ["What game do you always win? I always win too. Funny, that.", "What would people be surprised to find out you like?"],
    turn: "I taught the guitar everything it knows. What does yours play when it thinks I've gone?",
  },
  hen: {
    light: ["Have you eaten? What was it? And what are you up to these days?", "Sit. What's taking up all your time at the moment?", "Show me your hands. What have they been making?", "You look like somebody with a plan for the weekend. What is it?"],
    closer: ["What do you do when you need a quiet hour? You do take one?", "What are you putting off, love? We'll look at it together, after soup."],
    turn: "With those cold hands? Gloves off, then. What are you learning, and is it a happy one?",
  },
  rebel: {
    light: ["Name a rule that makes no sense. I'll go and stand on it.", "What does everyone pretend to like? You first. No, really, you.", "What did you say no to lately?", "What would you do tomorrow if no was allowed?"],
    closer: ["What did they tell you that you couldn't do?", "What are you stubborn about? Good. Keep it."],
    turn: "Good. Loud or quiet? And what do you play that they'd tell you to turn down?",
  },
  shy: {
    light: ["Sorry, only if you like. What have you been enjoying lately?", "Do you talk more, or notice more? I notice. You blink kindly.", "It's a small question. What was the nicest bit of today?", "What do you listen to on the way home? Sorry. That's a good one, actually."],
    closer: ["Is there something you'd like to be asked about? I could ask it.", "What are you braver about than you were? You needn't say. I'd like it, though."],
    turn: "Oh. That's lovely. Does anyone get to hear it? They should. I mean that quite strongly.",
  },
  critic: {
    light: ["What's the last thing you gave full marks? I never have.", "Best and worst thing you've watched lately. Be merciless.", "Sum up your taste in three words. I'll allow four.", "Which hugely popular thing leaves you cold?"],
    closer: ["What have you made that you're quietly pleased with?", "What did you use to love that hasn't aged well? Mine was glitter."],
    turn: "An instrument with a waist. Seven out of ten. What do you play, and who did it better?",
  },
  fan: {
    light: ["What's your favourite tiny thing at the moment? Mine's a hinge. Yours?", "What could you explain to me for an hour? I've got the hour.", "What are you collecting? Everybody's collecting something, even if it's just songs.", "Best thing you've seen this week. Down to the details, please."],
    closer: ["What did you love at eight that you still love now?", "What's the best thing you've ever made? What were the edges like?"],
    turn: "Fingers doing six different jobs, that's top three for me now! Which chord's your favourite one?",
  },
  inventor: {
    light: ["I've time for one build. What annoys you every single day?", "What would you make if you had all the parts?", "What did you fix last? Did it stay fixed?", "Which bit of your day needs a machine? Mine's stairs."],
    closer: ["What are you halfway through? I've eleven of those.", "What did you get wrong that taught you the most? Mine still smokes."],
    turn: "I can build a page turner. Version one bites. What are you playing that needs pages?",
  },
  captain: {
    light: ["Report from the deck. What sort of sea was today?", "If the wind chose your weekend, what would you hope it picked?", "What's the crew singing on your ship? Last song you played.", "What cargo are you carrying in that bag? Name the oddest thing."],
    closer: ["Which port do you keep going back to, in your head?", "What course are you on this year? Roughly. Mine's very roughly."],
    turn: "A guitar aboard! That's luck, if it's tuned facing the wind. What do you give us on night watch?",
  },
  naturalist: {
    light: ["The human returns. What has it been feeding on, musically?", "And here, a rare free afternoon. What does this one do with it?", "It gathers small treasures. They all do. What does this one keep?", "Observe the human after school, or work. What does it do first?"],
    closer: ["What does this one practise, over and over, until it's right?", "It lights up at certain subjects. Which ones? I'm keeping very still."],
    turn: "Remarkable. It makes its own calls. What does it play, and who answers?",
  },
  cook: {
    light: ["Today, what flavour was it? Mine wanted salt.", "What's the one thing you can cook? Toast's a yes.", "What have you got simmering? Everybody's got a project on the back ring.", "What would you eat every day until somebody stopped you?"],
    closer: ["What does your perfect day have in it? Give me quantities.", "What's missing from this week? A pinch of what?"],
    turn: "Now that needs time and a low heat. What are you practising, and is it done in the middle?",
  },
  drummer: {
    light: ["What's in your head today? What's the song, the song, the song?", "Tap tap. Morning or night? When are you loudest?", "One, two. What did you do? Three, four. Want to do more?", "What have you had on repeat, repeat, repeat?"],
    closer: ["What makes your feet go? Not the music. The other thing.", "Boom. Best day this year. What was on?"],
    turn: "Guitar! Dugga dug, I'll bring the dug. Fast or slow? What do we open with?",
  },
  oracle: {
    light: ["I foresee an answer. What are you looking forward to?", "The crumbs say you're deep in something new. A game? A song? A show?", "It is written that you're putting something off. What? The ink's smudged.", "A sign came: a sock, alone. What did you do today that felt lucky?"],
    closer: ["What did you once predict about yourself that came true?", "I see you, much later, still doing one thing you do now. Which?"],
    turn: "I saw strings. I thought it was spaghetti. What shall you play first, when the doorbell rings?",
  },
  judge: {
    light: ["The court will hear your most unpopular opinion. Stand up straight.", "Case one: mornings. For or against? Give reasons.", "How do you plead? You've been obsessed with something lately. What?", "Exhibit A: your last snack. Defend it."],
    closer: ["What do you argue about most, and are you usually right? The truth, please.", "What would you let yourself off for? The court's in a good mood."],
    turn: "You admit to guitar. The court asks for evidence. Which song gets you off?",
  },
  spy: {
    light: ["The duck wants to know what you're into. I mean, nobody does.", "Code word for your day? Mine's 'wet cardigan'. Went badly.", "What's your cover story? And what do you actually do all day?", "Quick, before the bench fills up. What are you listening to?"],
    closer: ["What are you brilliant at? Speak up. The duck's hard of hearing.", "If you could be anywhere by tonight, where do I send the duck?"],
    turn: "Guitar case. Classic. Mine had sandwiches. So yours has a guitar in it? What do you play?",
  },
  diplomat: {
    light: ["The sofa and your homework, or whatever's due, are both claiming you. Who's winning?", "On the one paw, music. On the other, silence. Which do you need today?", "I'm drafting terms for your perfect Saturday. What's clause one?", "What do you and your friends never agree on? I can see both sides already."],
    closer: ["What do you want more of, and what would you give up for it?", "When did you last change somebody's mind? Or did they change yours?"],
    turn: "The guitar says it enjoys your evenings. It asks for one more song. Which would you grant?",
  },
};
