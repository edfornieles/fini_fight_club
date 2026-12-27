/** Every game there is. A new one only needs a line here to be on the list in My Guys. */
export type Game = { to: string; name: string; line: string; picture: string; /** What is behind the picture. */ colour: string };
export const GAMES: Game[] = [
  { to: "/run", name: "Fight Club", line: "Your three against theirs.", picture: "/fight-club.webp", colour: "#fce8e8" },
  { to: "/race", name: "Rally", line: "Acornwood, mostly sideways.", picture: "/rally.webp", colour: "#ff725a" },
];
