export type Written = { do: "drop"; n: number } | { do: "keep"; kind: "fact" | "now" | "day"; text: string; day?: string; ask?: string };
export function mayKeep(text: unknown): boolean;
export function notesIn(raw: string, about?: { today?: string; cut?: boolean }): { said: string; notes: Written[]; confessed: boolean };
