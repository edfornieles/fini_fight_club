package boo.fini.widget;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.time.DateTimeException;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.zip.GZIPInputStream;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Every town with a couple of thousand people in it, from GeoNames (CC BY 4.0), in a file inside the app. Nobody has to be told what was typed.
 *  widget/scripts/towns.mjs makes it. The biggest come first, and a country comes before its towns. */
final class Towns {
    interface Open { InputStream open() throws IOException; }

    private final Open file;
    Towns(Open file) { this.file = file; }

    /** name, region, country's two letters, country, latitude, longitude, people, time zone, and PCLI for a whole country */
    private interface Each { boolean town(String[] t); }

    private void read(Each each) throws IOException {
        try (BufferedReader in = new BufferedReader(new InputStreamReader(new GZIPInputStream(file.open()), StandardCharsets.UTF_8), 65536)) {
            for (String line; (line = in.readLine()) != null; ) if (!each.town(line.split("\t", -1))) return;
        }
    }

    static String bald(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "").replace('ł', 'l').replace('Ł', 'L').replace('ø', 'o').replace('Ø', 'O').replace('ı', 'i').toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+", " ").trim();
    }

    /** The same answer as forecast.ts expects from a map: countries, then the biggest, with the exact name counting for more than one that only begins with it. */
    JSONArray search(String q, int count) throws IOException, JSONException {
        String[] parts = q.split(",", 2);
        String want = bald(parts[0]), where = parts.length > 1 ? bald(parts[1]) : "";
        List<String[]> found = new ArrayList<>();
        char first = want.isEmpty() ? 0 : want.charAt(0);
        if (first != 0) read((t) -> {
            // Most lines can be passed over without taking the accents off.
            char c = Character.toLowerCase(t[0].charAt(0));
            if (c < 128 && c != first) return true;
            String name = bald(t[0]);
            if (!name.startsWith(want) || (!where.isEmpty() && !(bald(t[1]) + " " + bald(t[3]) + " " + t[2].toLowerCase(Locale.ROOT)).contains(where))) return true;
            if (t[8].isEmpty() || name.equals(want)) found.add(t);
            return true;
        });
        found.sort(Comparator.comparingLong((t) -> !t[8].isEmpty() ? Long.MIN_VALUE : -Long.parseLong(t[6]) * (bald(t[0]).equals(want) ? 8 : 1)));
        JSONArray out = new JSONArray();
        for (String[] t : found) if (out.length() < count) out.put(new JSONObject().put("name", t[0]).put("admin1", t[1]).put("country_code", t[2]).put("country", t[3])
            .put("latitude", Double.parseDouble(t[4])).put("longitude", Double.parseDouble(t[5])).put("population", Long.parseLong(t[6])).put("feature_code", t[8]));
        return out;
    }

    /** The clock of the nearest town. In the middle of an ocean, the sun's. */
    ZoneId zone(double lat, double lon) {
        double[] best = {9}; // squared degrees
        String[] zone = {""};
        double narrow = Math.pow(Math.cos(Math.toRadians(lat)), 2);
        try {
            read((t) -> {
                double y = Double.parseDouble(t[4]) - lat, x = Math.abs(Double.parseDouble(t[5]) - lon);
                if (x > 180) x = 360 - x;
                double d = y * y + x * x * narrow;
                if (d < best[0] && t[8].isEmpty()) { best[0] = d; zone[0] = t[7]; }
                return best[0] > 1e-6;
            });
            if (!zone[0].isEmpty()) return ZoneId.of(zone[0]);
        } catch (IOException | DateTimeException e) { /* the sun will do */ }
        return ZoneOffset.ofHours((int) Math.round(lon / 15));
    }
}
