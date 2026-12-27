package boo.fini.widget;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** The towns a Finiboo watches the weather in. A weather link's config is the town it is in now, with the others it can visit under "towns" (places.ts). */
final class Places {
    /** All of them, the one it is in included. Empty for any other link. */
    static List<JSONObject> all(JSONObject link) {
        List<JSONObject> out = new ArrayList<>();
        JSONObject config = link.optJSONObject("config");
        if (config == null || !link.optString("source").equals("weather")) return out;
        JSONArray towns = config.optJSONArray("towns");
        for (int i = 0; towns != null && i < towns.length(); i++) if (towns.optJSONObject(i) != null) out.add(towns.optJSONObject(i));
        if (out.isEmpty()) out.add(config);
        return out;
    }

    /** The same link in another of its towns. If that one has been taken off the list, it stays where it is. */
    static JSONObject in(JSONObject link, String town) {
        for (JSONObject t : all(link)) if (t.optString("value").equals(town)) try {
            JSONObject there = new JSONObject(link.toString());
            there.getJSONObject("config").put("value", town).put("label", t.optString("label"));
            return there;
        } catch (JSONException e) { return link; }
        return link;
    }

    /** The town after this one, going round. Null when there is nowhere else to go. */
    static String next(JSONObject link) {
        List<JSONObject> all = all(link);
        if (all.size() < 2) return null;
        String here = here(link);
        int at = 0;
        for (int i = 0; i < all.size(); i++) if (all.get(i).optString("value").equals(here)) at = i + 1;
        return all.get(at % all.size()).optString("value");
    }

    /** Where it is, as its coordinates, or "" when it isn't watching the weather. */
    static String here(JSONObject link) {
        JSONObject config = link.optJSONObject("config");
        return config == null || !link.optString("source").equals("weather") ? "" : config.optString("value");
    }

    /** The hour where it is. Until the forecast has said how far ahead that is, the sun gives a good guess. The same as places.ts. */
    static int hour(LocalDateTime now, JSONObject link, Reading r) {
        double[] town = Sun.town(here(link));
        if (town == null) return now.getHour();
        long ahead = r != null && r.ahead != null ? r.ahead : Math.round(town[1] / 15) * 3600;
        return (int) Math.floorMod(Math.floorDiv(now.atZone(ZoneId.systemDefault()).toEpochSecond() + ahead, 3600L), 24L);
    }

    private Places() {}
}
