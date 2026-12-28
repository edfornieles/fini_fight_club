/** What a talk has turned to. Only what it needs goes into the prompt: with everything in every time, answers came out
 *  slower and flatter. Too wide is better than too narrow here, a missed subject is one they seem not to know about. */
const TURNS = {
  news: /\bnews\w*|headlines?|(happen(ing|ed)?|going on) (today|now|lately|in the world|out there|this week)|in the world|current events|did you (hear|see) about|what'?s (new|up|on) (in|with) the\b|\b(election|war|president|prime minister|ukraine|russia|gaza|israel|iran|china|america|congress|parliament|olympics?|world cup|nobel|earthquake|hurricane|nasa)\b/i,
  sky: /\b(weather|forecast|rain\w*|snow\w*|sun(ny|shine|ner)?|storm\w*|wind(y)?|cold|warm|hot|freez\w*|ic[ey]|fog\w*|cloud\w*|thunder|umbrella|coat|jacket|gloves|wear|outside|outdoors|picnic|beach|bbq|barbecue|walk|cycl\w*|bike|run|match|trip|camping|festival|degrees?|temperature|tonight|tomorrow|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next week)\b/i,
  hope: /\b(future|jobs?|work\w*|money|rich\w*|poor|poverty|boss(es)?|billionaires?|class|fair\w*|unfair|equal\w*|capital\w*|commun\w*|social\w*|machines?|robots?|a\.?i\.?|politic\w*|govern\w*|society|the world|believe in|belie(f|fs)|exploit\w*|own(s|ed|er|ers|ership)?|free(dom|ly)?|revolution|utopia|mission|recruit\w*|philosoph\w*|think(er|ers)|marx\w*|fis(h|ch)er\w*|nick land|theory|meaning|point of|rent|wage\w*|paid|pay|tax\w*|strike|unions?|afford|climate|planet|dystopia\w*|hauntolog\w*|accelerat\w*|k-punk)\b/i,
  secret: /\b(secrets?|hiding|up to|mission|recruit\w*|what do you (really )?want|trust|suspicious|confess\w*|real reason|why are you here|agents?|sp(y|ies))\b/i,
  help: /\b(home ?work|essay|revis(e|ion|ing)|exams?|tests?|quiz(zes)?|maths?|algebra|equations?|fractions?|physics|chemistry|biology|geography|history|english|french|spanish|german|coursework|gcses?|a-?levels?|explain|help me|understand|teacher|lesson|school)\b/i,
};
export const turnedTo = (what, said) => TURNS[what].test(said);

