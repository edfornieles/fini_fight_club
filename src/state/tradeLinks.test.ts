import { describe, expect, it } from "vitest";
import { offerFromHash, offerLink, privateOffers } from "./tradeLinks";

const id = "3f0c1f5e-8a55-4c0e-9d5c-0b1f6f0f2a11";

describe("private trade links", () => {
  it("reads back the offer it was made for, and keeps it out of the server request", () => {
    const url = new URL(offerLink(id, "https://fini.boo"));
    expect(url.pathname + url.search).toBe("/trade");
    expect(offerFromHash(url.hash)).toBe(id);
  });

  it("ignores anything that isn't an offer id", () => {
    for (const hash of ["", "#", "#trade-mat", "#offer=", "#offer=123", `#offer=${id}x`]) expect(offerFromHash(hash)).toBeNull();
  });

  it("hides strangers' offers even if a server sends them", () => {
    const offers = [
      { id: "own", mine: true, give: 1, want: 2 },
      { id, mine: false, give: 3, want: 4 },
      { id: "stranger", mine: false, give: 5, want: 6 },
    ];
    expect(privateOffers(offers, null).map((o) => o.id)).toEqual(["own"]);
    expect(privateOffers(offers, id).map((o) => o.id)).toEqual(["own", id]);
  });
});
