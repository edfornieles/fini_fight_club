/** The flat colour each clan was painted on in the original artwork. */
import CLAN_COLORS from "../clanColors.json";

export const clanColor = (clan?: string, fallback = "#d9d4e3") =>
  (CLAN_COLORS as Record<string, string>)[(clan ?? "").toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "_")] ?? fallback;
