export type Written = { do: "drop"; n: number } | { do: "keep"; kind: "fact" | "now" | "day"; text: string; day?: string; ask?: string };
export function mayKeep(text: unknown): boolean;
export function answerShape(mayWrite: boolean, talks?: string): object;
export function readAnswer(raw: string, today: string): { said: string; notes: Written[]; dropped: number; confessed: boolean } | null;
export function honest(said: string, about: { kept: boolean; dropped: number; mayWrite: boolean; asked: string; hasNotes: boolean }): string;
/** The start of the reply, from a form that is still being written. */
export function firstWords(raw: string): string;
