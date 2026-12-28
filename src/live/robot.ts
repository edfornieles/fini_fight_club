/** The other side of the table when no friend is there: three Finiboos who play by themselves, by the same rules. */
import { freshParty, PARTY, Player } from "../game/party/party";
import { roster } from "../game/run/roster";
import { rarityForFini } from "../lib/packRarity";
import { rate, statsOf } from "../world/cards";
import { newCode, Room, type OpenLine } from "./room";
import { emptyTable, follow, heardOf, isTable, kindOf, moveOn, onward, setOver, settle, type Table } from "./table";

/** Two ends of a line inside this page. */
export function pair(): [OpenLine, OpenLine] {
  const ends: (((msg: unknown) => void) | undefined)[] = [];
  const end = (i: number): OpenLine => (_code, { hear, up }) => {
    ends[i] = hear;
    const t = setTimeout(() => up(true));
    return {
      send: (msg) => void setTimeout(() => ends[1 - i]?.(msg)),
      close: () => {
        clearTimeout(t);
        ends[i] = undefined;
      },
    };
  };
  return [end(0), end(1)];
}

const BEAT = 100;
export class Robot {
  /** For the player's own room. */
  readonly line: OpenLine;
  readonly room: Room<Table>;
  private timer: ReturnType<typeof setInterval>;
  private player?: Player;
  private at = 0;

  constructor(private code: string, yours: number[], line?: OpenLine) {
    const [a, b] = pair();
    this.line = a;
    const others = roster.map((f) => f.tokenId).filter((id) => id !== 1020 && !yours.includes(id));
    const faces = [0, 1, 2].map(() => others.splice(Math.floor(Math.random() * others.length), 1)[0]);
    this.room = new Room<Table>(code, line ?? b, { who: newCode(), play: emptyTable(faces) }, isTable);
    this.timer = setInterval(() => this.step(), BEAT);
  }
  close() {
    clearInterval(this.timer);
    this.room.close();
  }
  private step() {
    const { mine, theirs, here, first } = this.room.view;
    if (!here || !theirs) return;
    const over = setOver(mine);
    if (!mine.round || over) {
      const next = follow(mine, theirs);
      if (next) this.room.say(moveOn(mine, next));
      return;
    }
    const kind = kindOf(this.code, mine.plan!, mine.round);
    if (mine.settled === mine.round) {
      if (theirs.round > mine.round) this.room.say(moveOn(mine, onward(mine)));
      return;
    }
    if (kind === "battle" || kind === "race") return;
    if (this.at !== mine.round) {
      this.at = mine.round;
      const good = (id: number) => {
        const f = roster.find((x) => x.tokenId === id)!;
        return rate(statsOf(f, rarityForFini(f).id), PARTY[kind].asks);
      };
      const who = [...mine.faces].sort((x, y) => good(y) - good(x))[0];
      this.player = new Player(kind, this.code, mine.round, first, { ...freshParty(who), auto: true, ready: true });
      this.room.say({ party: this.player.mine });
      return;
    }
    const p = this.player!;
    if (p.tick(performance.now() / 1000, heardOf(theirs, mine.round)?.party, here, { hold: false, tap: false })) this.room.say({ party: p.mine });
    if (p.winner) this.room.say(settle(this.room.view.mine, p.winner));
  }
}
