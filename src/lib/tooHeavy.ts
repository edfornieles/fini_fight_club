/** Things on Wikipedia that a Finiboo, who jokes about everything it cares about, shouldn't be given to care about. For players of 14 and up. */
const HEAVY = [
  /\bporn|\bsex(?!tet|ton)|\berotic|\bnud(e|ity|ist)|\bgenital|\bpenis|\bvagina|\bfetish|\borgasm|\bmasturbat|\bprostitut|\bhentai|\bonlyfans|\bbdsm|\bplayboy\b/i,
  /\bsuicid|\bself[- ]?harm|\banorexi|\bbulimi|\beuthanasia/i,
  /\bmurder|\bmassacre|\bgenocid|\bholocaust|\bterroris|\brap(e|ist)\b|\btortur|\bkilling of|\bdeath of|\bshooting\b|\bbombing|\bserial killer|\bchild abuse|\bslave|\bslavery|\bexecution of|\bconcentration camp|\bwar crime|\bassassinat|\bstabbing|\bkidnapp|\blynch/i,
  /\bnazi|\bhitler|\bku klux|\bisis\b|\bal-qaeda|\bincel\b|\bneo-nazi|\bwhite suprem/i,
  /\bcocaine|\bheroin\b|\bmethamphet|\bfentanyl|\bmdma\b|\bcannabis|\bketamine|\bvap(e|ing)\b|\bcigarette|\bgambling|\bcasino|\bbetting\b/i,
  /\bpornographic|\badult (film|model|actress|actor)/i,
];
export const tooHeavy = (...words: (string | undefined)[]) => words.some((w) => w && HEAVY.some((r) => r.test(w)));
