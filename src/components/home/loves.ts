/** The first question: what do you love? Six answers, most of them with one more press to say which. The full ring of links is at
 *  /meet?link=. Everything here is one of those links, so there is nothing new to look up. */
import type { MoodLink } from "../../state/moodLinkStore";
import { SOULS, type Choice, type Soul } from "../soul/souls";

export type Love = {
  id: string; label: string; /** What the Finiboo says when it hears. */ says: string;
  /** No second question. */ link?: MoodLink;
  /** Which one, as on the ring, and what kind of link the answer makes. */ sourceId?: string; ask?: NonNullable<Soul["ask"]>;
};
const ring = (id: string) => SOULS.find((s) => s.id === id);
const page = (label: string, title = label): Choice => ({ label, config: { page: title } });

/** The city their clock is set to, as a first guess. They can always say another. */
export function clockTown(zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""): string {
  const at = zone.split("/");
  return at.length > 1 && at[0] !== "Etc" ? at[at.length - 1].replace(/_/g, " ") : "";
}

export function loves(zone?: string): Love[] {
  const wonder = ring("wonder")?.ask, team = ring("sports")?.ask, sky = ring("weather")?.ask, near = clockTown(zone), all: Love[] = [];
  if (team) all.push({ id: "team", label: "A team", says: "Do I get a scarf?", sourceId: "sports", ask: { ...team, popular: team.popular.filter((c) => c.label !== "Celtic" && c.label !== "Kansas City Chiefs") } });
  if (wonder) all.push(
    { id: "music", label: "Music", says: "Is it loud? I can be loud.", sourceId: "wonder", ask: { ...wonder, question: "Who do you listen to?", hint: "Any band or singer", popular: [page("Taylor Swift"), page("BTS"), page("Billie Eilish"), page("Kendrick Lamar"), page("Sabrina Carpenter")] } },
    { id: "game", label: "A game", says: "Can I be player two?", sourceId: "wonder", ask: { ...wonder, question: "Which game?", hint: "Any game at all", popular: [page("Minecraft"), page("Roblox"), page("Fortnite"), page("Mario Kart"), page("Pokémon")] } },
    { id: "animal", label: "An animal", says: "Is it bigger than me?", sourceId: "wonder", ask: { ...wonder, question: "Which animal?", hint: "Any animal", popular: [page("Cats", "Cat"), page("Dogs", "Dog"), page("Axolotls", "Axolotl"), page("Capybaras", "Capybara"), page("Red pandas", "Red panda"), page("Octopuses", "Octopus")] } },
  );
  if (sky) all.push({ id: "sky", label: "The weather", says: "Will I get wet? I don't mind.", sourceId: "weather", ask: { ...sky, question: "Whose sky?", popular: [...(near ? [sky.popular.find((c) => c.label === near) ?? { label: near, config: { city: near } }] : []), ...sky.popular.filter((c) => c.label !== near)].slice(0, 6) } });
  if (ring("moon")) all.push({ id: "moon", label: "The Moon", says: "Is it heavy?", link: { sourceId: "moon", config: {} } });
  return all;
}
