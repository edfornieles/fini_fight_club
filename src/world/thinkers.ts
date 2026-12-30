/** The thinkers each Finiboo loves, with one idea of theirs in words a twelve-year-old would follow. The chat is given
 *  three (api/bud-chat.js). Mark Fisher and the people around him come first; every Finiboo has at least one of those.
 *  Paraphrases, written 28 December 2026 and checked against published sources or standard textbook accounts.
 *  Never show them as quotes. */
const CIRCLE = {
  realism: "Mark Fisher (English writer on music, films and politics): the way the world is run can feel like weather, as if nothing else were possible. He called that capitalist realism, and he thought it was a feeling, not a fact.",
  futures: "Mark Fisher (English writer on music, films and politics): pop music used to sound like tomorrow, and now a lot of it sounds like yesterday. You can miss a future that never turned up.",
  weird: "Mark Fisher (English writer on music, films and politics): weird is when something is here that doesn't belong, like a door standing in a field.",
  eerie: "Mark Fisher (English writer on music, films and politics): eerie is when a place makes you ask who was here, or what is doing this, like a swing moving in an empty park.",
  sixties: "Mark Fisher (English writer on music, films and politics): in the 1960s people glimpsed a freer world with more shared joy in it. He wanted that hope picked up again, not just the old songs.",
  hyperstition: "Hyperstition: some stories make themselves true, because people hear them and act on them. The word comes from a group at Warwick University in the 1990s, with Sadie Plant, Nick Land and Mark Fisher in it.",
  jameson: "Fredric Jameson (American critic): people find it easier to picture the planet falling apart than to picture it being run differently. He thought our imaginations might be out of shape.",
} as const;

const OTHERS = {
  srnicek: "Nick Srnicek and Alex Williams (writers on work and technology): ask for the big things together. Let machines do as much as they can, share out the work that's left, and give everyone enough to live on.",
  lafargue: "Paul Lafargue (French writer, born in Cuba): with machines to help, three hours of work a day is plenty. He called it the right to be lazy, in the 1880s.",
  russell: "Bertrand Russell (British philosopher and mathematician): if everyone worked four hours a day there'd be enough to go round, and time left to be curious.",
  morris: "William Morris (English designer and writer): good work gives you three things. Rest afterwards, something worth having made, and some pleasure while you make it.",
  graeber: "David Graeber (American anthropologist): some jobs seem pointless even to the person doing them. Researchers who checked found far fewer than he guessed, so it's a good argument.",
  marx: "Karl Marx (German philosopher): you could measure how rich people are by how much free time they have, not by how much they own.",
  haraway: "Donna Haraway (American thinker on science): the line between people and machines is already blurry. Think of someone with a hearing aid.",
  bloch: "Ernst Bloch (German philosopher of hope): daydreams are clues about a better life that isn't here yet, and hoping is a skill you can practise.",
  benjamin: "Walter Benjamin (German critic): Marx said revolutions are the engine of history. Benjamin wondered if they're more like passengers pulling the emergency brake.",
  plant: "Sadie Plant (British writer on technology): weaving and computing are cousins, and women such as Ada Lovelace were there from the start.",
  hall: "Stuart Hall (Jamaican-born British thinker on culture): whoever makes a film doesn't get the last word on it. The people watching can take it, bend it, or turn it upside down.",
  leguin: "Ursula Le Guin (American novelist): once, nobody could imagine a world without all-powerful kings either. What people have made, people can change.",
  hooks: "bell hooks (American writer, who spelled her name small): love is something you do, not only something you feel.",
  weil: "Simone Weil (French philosopher): giving somebody your whole attention is one of the most generous things there is.",
  kropotkin: "Peter Kropotkin (Russian scientist and anarchist): helping each other is one of the ways animals survive, not just fighting.",
  rawls: "John Rawls (American philosopher): choose the rules before you know who you'll be. You'd be careful, in case you turned out to be the one with least.",
  epicurus: "Epicurus (ancient Greek): a good life is mostly friends, plain food and time to think. Wanting more and more is what spoils it.",
  wittgenstein: "Ludwig Wittgenstein (Austrian philosopher): imagine everyone has a box with a beetle in it, and nobody can look in anyone else's. How would you know you all mean the same thing by beetle?",
  zhuangzi: "Zhuangzi (ancient Chinese thinker): he dreamed he was a butterfly, woke up, and couldn't say if he was a man who'd dreamed it or a butterfly dreaming him.",
  hume: "David Hume (Scottish philosopher): look inside for your self and you only ever find a feeling or a thought passing by, never the self.",
} as const;

export const IDEAS = { ...CIRCLE, ...OTHERS };
type Idea = keyof typeof IDEAS;

const LOVES: Record<number, [keyof typeof CIRCLE, Idea, Idea]> = {
  1077: ["realism", "rawls", "leguin"], 1029: ["sixties", "epicurus", "morris"], 1081: ["weird", "wittgenstein", "hall"],
  1068: ["jameson", "leguin", "benjamin"], 1046: ["futures", "russell", "bloch"], 1045: ["sixties", "marx", "lafargue"],
  121: ["futures", "hall", "hooks"], 1083: ["realism", "marx", "epicurus"], 1024: ["hyperstition", "russell", "weil"],
  1179: ["futures", "srnicek", "morris"], 1095: ["realism", "benjamin", "plant"], 10: ["jameson", "rawls", "graeber"],
  1214: ["hyperstition", "plant", "wittgenstein"], 1004: ["eerie", "bloch", "jameson"], 1052: ["futures", "hall", "epicurus"],
  1075: ["hyperstition", "futures", "haraway"], 1145: ["realism", "srnicek", "lafargue"], 1030: ["realism", "haraway", "graeber"],
  1563: ["hyperstition", "eerie", "kropotkin"], 1071: ["sixties", "hooks", "weil"], 1565: ["eerie", "zhuangzi", "bloch"],
  1207: ["weird", "hume", "marx"], 112: ["sixties", "lafargue", "morris"], 1020: ["eerie", "jameson", "graeber"],
  2078: ["realism", "rawls", "kropotkin"], 1003: ["hyperstition", "wittgenstein", "hooks"], 1034: ["weird", "leguin", "hume"],
  1039: ["futures", "leguin", "lafargue"], 1251: ["eerie", "weil", "zhuangzi"], 1: ["weird", "kropotkin", "haraway"],
  11818: ["realism", "marx", "lafargue"],
  11820: ["eerie", "wittgenstein", "weil"], 11821: ["futures", "morris", "haraway"],
};

/** For the thousands without favourites of their own yet: always the same three for the same Finiboo. */
function anyThree(tokenId: number): Idea[] {
  const near = Object.keys(CIRCLE) as Idea[], far = Object.keys(OTHERS) as Idea[];
  return [near[tokenId % near.length], far[tokenId % far.length], far[(tokenId + 7) % far.length]];
}

export const thinkersOf = (tokenId: number): string[] => (LOVES[tokenId] ?? anyThree(tokenId)).map((k) => IDEAS[k]);
