/** The time. On a phone it is just the time. In a browser there is a button to jump ahead, to see what happens later. */
let ahead = 0;
export const clock = () => new Date(Date.now() + ahead * 60_000);
export const jump = (minutes: number) => { ahead += minutes; };
