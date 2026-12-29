/** Nothing but a hello. What it opened with is then kept from it, because shown the words, it says them again. */
const HELLO = /^\W*(hey+|hi+|hiya|hello+|helo|yo+|sup|wass?up|heya|morning|evening|good (morning|afternoon|evening))( (there|you|again|mate|friend|fini|finiboo))?\W*$/i;
export const onlyHello = (text: string, name = "") => HELLO.test(name && text.toLowerCase().endsWith(name.toLowerCase()) ? text.slice(0, -name.length) : text);
