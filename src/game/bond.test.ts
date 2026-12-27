import { cleanBond, mergeBond, mergeNames, sameBond } from "./bond";
const e = (at: number, text: string) => ({ at, text, icon: "🌱" });

test("two devices both keep their news, and merging twice changes nothing", () => {
  const a = cleanBond({ care: { care: { 1077: 5 }, visited: { 1077: "2026-12-22" }, lastSeen: 10 }, diary: [e(1, "a"), e(3, "c")], names: {} });
  const b = cleanBond({ care: { care: { 1077: 3, 10: 2 }, visited: { 1077: "2026-12-23" }, lastSeen: 20 }, diary: [e(1, "a"), e(2, "b")], names: {} });
  const m = mergeBond(a, b, null, []);
  expect(m.care).toEqual({ care: { 1077: 5, 10: 2 }, visited: { 1077: "2026-12-23" }, lastSeen: 20 });
  expect(m.diary.map((x) => x.text)).toEqual(["c", "b", "a"]);
  expect(sameBond(mergeBond(m, m, null, []), m)).toBe(true);
  expect(sameBond(mergeBond(b, a, null, []), m)).toBe(true);
});
test("a new phone takes the account's names", () => {
  expect(mergeNames({}, { 1077: "Biscuit" }, null, ["1077"])).toEqual({ 1077: "Biscuit" });
  expect(mergeNames({ 1077: "Pip2" }, { 1077: "Biscuit" }, null, ["1077"])).toEqual({ 1077: "Biscuit" });
});
test("a rename wins on the device where it happened, then travels", () => {
  const base = { 1077: "Biscuit" };
  expect(mergeNames({ 1077: "Crumb" }, base, base, ["1077"])).toEqual({ 1077: "Crumb" });
  expect(mergeNames({ 1077: "Biscuit" }, { 1077: "Crumb" }, base, ["1077"])).toEqual({ 1077: "Crumb" });
  expect(mergeNames({}, base, base, ["1077"])).toEqual({});
});
test("someone else's Finiboo names on a shared device stay out of this account", () => {
  expect(mergeNames({ 999: "Not mine" }, {}, null, ["1077"])).toEqual({});
});
test("damaged data is dropped, not trusted", () => {
  expect(cleanBond({ care: { care: { x: 1, 5: -2, 6: 1.5 }, lastSeen: "no" }, diary: [null, { at: "x" }, e(1, "ok")], names: { 5: 7, 6: "  " } }))
    .toEqual({ care: { care: {}, visited: {}, lastSeen: null }, diary: [e(1, "ok")], names: {} });
  expect(cleanBond(null).diary).toEqual([]);
});
