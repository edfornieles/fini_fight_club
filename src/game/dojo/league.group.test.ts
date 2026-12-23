import { GROUP, finalPlace, freshLeague, readGroup, rollover, seatName, standings, weekEnds } from "./league";

const known = new Set([1077, 1029, 1081]);
const finis = [1077, 1029, 1081];
const you = { name: "My Guys", finis };

describe("real league rivals", () => {
  it("replaces practice teams seat by seat and always fills the group", () => {
    const s = { ...freshLeague(), points: 20, battles: 5, group: { seat: 2, rivals: [{ seat: 0, points: 50, finis }, { seat: 1, points: 7, finis }] } };
    const rows = standings(s, finis, you);
    expect(rows).toHaveLength(GROUP);
    expect(rows.filter((r) => r.real)).toHaveLength(2);
    expect(rows.find((r) => r.name === seatName(s.week, 0))).toMatchObject({ points: 50, real: true });
    expect(rows.some((r) => r.name === seatName(s.week, 2))).toBe(false);
    expect(new Set(rows.map((r) => r.name)).size).toBe(GROUP);
  });
  it("judges the final place against real teams, then clears the group", () => {
    const s = { ...freshLeague(), points: 9999, battles: 5, group: { seat: 1, rivals: [{ seat: 0, points: 10000, finis }] } };
    expect(finalPlace(s)).toBe(2);
    const next = rollover(s, weekEnds(s.week).getTime() + 1000, finalPlace);
    expect(next.last?.place).toBe(2);
    expect(next.group).toBeUndefined();
  });
  it("ignores malformed replies", () => {
    expect(readGroup(null, known)).toBeNull();
    expect(readGroup({ seat: 99, rivals: [] }, known)).toBeNull();
    expect(readGroup({ seat: 0, rivals: [{ seat: 0, points: 1, finis }, { seat: 3, points: -1, finis }, { seat: 4, points: 1, finis: [5, 6, 7] }, { seat: 5, points: 8, finis }] }, known))
      .toEqual({ seat: 0, rivals: [{ seat: 5, points: 8, finis }] });
  });
});
