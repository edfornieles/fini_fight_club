import type { ComponentType } from "react";
import FightClubArt from "../components/fight-club/FightClubArt";

/** Every game there is. A new one only needs a line here, and a cut-out picture, to get its button in My Guys. */
export type Game = { to: string; name: string; line: string; picture: string; /** The same picture, moving. Shown while the game can be played. */ Moving?: ComponentType; /** The rays behind the picture. */ colours: [string, string]; /** Needs all three awake. The others need one. */ all?: boolean };
export const GAMES: Game[] = [
  { to: "/run", name: "Battle", line: "Your three against theirs.", picture: "/fight-club.webp", Moving: FightClubArt, colours: ["#5b3fe0", "#7257f2"], all: true },
  { to: "/race", name: "Race", line: "Mostly sideways.", picture: "/rally.webp", colours: ["#ffcb2e", "#ffdc63"] },
  { to: "/sulk", name: "Sulk", line: "Cheer it up, together.", picture: "/sulk.webp", colours: ["#2f8fe6", "#5aabf2"] },
];
