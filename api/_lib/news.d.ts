export type Story = { day: string; section: string; topic: string; text: string };
export function readPage(wikitext: string, day: string): Story[];
export function theNews(now?: number, get?: typeof fetch): Promise<Story[]>;
export function pickNews(stories: Story[], said: string, most?: { latest?: number; about?: number; least?: number }): Story[];
export function newsLines(stories: Story[], today: string): string[];
export function isLight(story: Story): boolean;
