import { roster } from "../game/run/roster";
import { pair, Robot } from "./robot";
import { begin, setOver } from "./table";

it("two sides who play by themselves get through a whole set and agree on it", () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "setInterval", "clearTimeout", "clearInterval", "Date", "performance"] });
  const [a, b] = pair(), faces = roster.slice(0, 3).map((f) => f.tokenId);
  const one = new Robot("abcdefghjk", [], a), two = new Robot("abcdefghjk", faces, b);
  vi.advanceTimersByTime(500);
  one.room.say(begin({ to: 3, small: true }, 1));
  let pushed = 0;
  for (let s = 0; s < 900 && !(setOver(one.room.view.mine) && setOver(two.room.view.mine)); s++) {
    vi.advanceTimersByTime(1000);
    // Somebody has to press Next.
    const t = one.room.view.mine;
    if (t.settled === t.round && !setOver(t) && two.room.view.mine.settled === t.round && ++pushed) one.room.say({ round: t.round + 1, party: undefined, was: { round: t.round, party: t.party } });
  }
  const [x, y] = [one.room.view.mine, two.room.view.mine];
  expect(Math.max(...x.score)).toBe(3);
  expect(y.score).toEqual([...x.score].reverse());
  expect(pushed).toBeGreaterThan(1);
  one.close();
  two.close();
  vi.useRealTimers();
});
