export function codeOf(symbol: string): number;
export function readNorway(raw: unknown, place: { lat: number; lng: number; zone: string }, now?: number): { offset: number; hours: { at: string; code: number }[]; sun: Record<string, { rise: string; set: string }> };
export function askNorway(lat: number, lng: number, get?: typeof fetch, now?: number): Promise<{ raw: unknown; changed: string; until: number }>;
