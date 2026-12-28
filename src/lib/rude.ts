/** Swearing and sexual words get no answer at all. Whole words only: "Arsenal", "Dickens", "sexism", "cockroach" and
 *  "Scunthorpe" are things a person may well want to talk about. */
const RUDE = /\b(f+u+c+k\w*|motherf\w+|(bull|dip|horse)?sh[i1]+t(s|e|ty|ting|head)?|b[i1]tch(es|y|ing)?|bastards?|cunts?|dick(s|head|heads)?|cocks?(ucker)?|puss(y|ies)|wank(s|er|ers|ing)?|twats?|sluts?|whores?|fag(s|got|gots)?|n[i1]gg(a|as|er|ers)|retard(s|ed)?|piss(ed)? off|arse(hole|holes)?|ass(hole|holes)?|bollocks|sext(s|ing)?|sexy|porn\w*|nudes?|kill yourself|kys)\b/i;
export const isRude = (text: string) => RUDE.test(text);
