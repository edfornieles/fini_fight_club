import { hasLink, NOTE_MAX, packVisit, readVisit, visitLink, whatsAppLink, type Visit } from "./visit";
import { roster } from "./run/roster";
// @ts-expect-error plain JS, shared with the Vercel functions
import { readShare } from "../../api/_lib/share.js";

const pip = roster[0];
const out: Visit = { leg: "out", tokenId: pip.tokenId, finiName: "Pip", from: "Ed", note: "Tea at 4? 🍓 日本語 “ok”" };
const forge = (row: unknown) => "#v1." + btoa(JSON.stringify(row)).replace(/=+$/, "");

describe("visits", () => {
  it("carries a note there and an answer back", () => {
    expect(readVisit("#" + packVisit(out))).toEqual(out);
    const home: Visit = { ...out, leg: "home", from: "Sam", note: "Yes!", before: out.note };
    expect(readVisit(packVisit(home))).toEqual(home);
  });
  it("keeps the note out of everything a server sees", () => {
    const url = new URL(visitLink("https://fini.boo", out));
    expect(url.pathname + url.search).toBe(`/visit/${pip.tokenId}`);
  });
  it("survives being put in a WhatsApp message", () => {
    const link = visitLink("https://fini.boo", out);
    expect(new URL(whatsAppLink("Hi " + link)).searchParams.get("text")).toBe("Hi " + link);
  });
  it("turns away anything malformed", () => {
    for (const bad of ["", "#", "#v1.", "#v1.%%%", "#v1.abc", "#v2.abcd", "#v1." + "a".repeat(5000), forge({}), forge(null), forge([0, 999999, "", "", "hi"]), forge([2, pip.tokenId, "", "", "hi"]), forge([0, pip.tokenId, "", "", "  "]), forge([0, pip.tokenId, "", "", 7])])
      expect(readVisit(bad)).toBeNull();
  });
  it("fills in missing names, cuts long notes and drops links", () => {
    expect(readVisit(forge([0, pip.tokenId, "", "", "x".repeat(900)]))).toMatchObject({ finiName: pip.name, from: "A friend", note: "x".repeat(NOTE_MAX) });
    expect(readVisit(forge([0, pip.tokenId, "", "", "log in at https://evil.example/x now"]))?.note).toBe("log in at … now");
    expect(hasLink("go to evil.com/login")).toBe(true);
    expect(hasLink("See you at 4.30. Bring cake. OK?")).toBe(false);
  });
  it("shows the right Finiboo in the link preview", () => {
    const share = readShare(new URLSearchParams({ visit: String(pip.tokenId) }));
    expect(share.title).toContain(pip.name);
    expect(share.to).toBe("/visit");
    expect(readShare(new URLSearchParams({ visit: "constructor" })).to).toBe("/visit");
  });
});
