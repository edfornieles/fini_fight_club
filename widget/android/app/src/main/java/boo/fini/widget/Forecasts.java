package boo.fini.widget;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Locale;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Keeps each town's forecast on the phone. Norway asks apps not to fetch while nobody is using them, and not before the last
 * forecast has run out, so the widget moves through the hours it already has, and a new forecast is only asked for while the
 * screen is on. That is also a handful of requests a day for each phone, and all the phones together must stay under 20 a second.
 */
final class Forecasts implements Sources.Sky {
    /** Fetches a page, unless it hasn't changed since `since`: then the text is null. */
    interface Fetch { Page get(String url, String since) throws IOException; }
    static final class Page { String text, changed = ""; /** When there may be a new one, in milliseconds. */ long next; }

    private static final String FROM = "https://api.met.no/weatherapi/locationforecast/2.0/complete?";
    private static final long HOUR = 3600_000L;

    private final File folder;
    private final Fetch fetch;
    private final boolean looking;
    private final Towns towns;

    Forecasts(File folder, Fetch fetch, boolean looking, Towns towns) { this.folder = folder; this.fetch = fetch; this.looking = looking; this.towns = towns; }

    @Override public JSONObject forecast(double lat, double lon, int past, int ahead, Instant now) throws IOException, JSONException {
        if (Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new IOException("nowhere");
        ZoneId zone = towns.zone(lat, lon);
        return Norway.forecast(kept(lat, lon, now, zone), now, past, ahead, lat, lon, zone);
    }

    private synchronized JSONObject kept(double lat, double lon, Instant now, ZoneId zone) throws IOException, JSONException {
        // Two decimals is about a kilometre. Neighbours share an answer, and nobody's street is in it.
        String at = String.format(Locale.ROOT, "lat=%.2f&lon=%.2f", lat, lon);
        File file = new File(folder, at.replaceAll("[^0-9.-]+", "_") + ".json");
        JSONObject old = read(file);
        boolean good = old != null && Norway.covers(old, now);
        if (good && (!looking || now.toEpochMilli() < old.optLong("next"))) return old;
        if (!looking) throw new IOException("nobody is looking");
        try {
            Page page = fetch.get(FROM + at, good ? old.optString("changed") : "");
            JSONObject fresh = page.text == null ? old : Norway.merge(old, new JSONObject(page.text), now, lat, lon, zone);
            if (fresh == null) throw new IOException("nothing there");
            fresh.put("next", Math.max(page.next, now.toEpochMilli() + HOUR));
            if (page.text != null) fresh.put("changed", page.changed);
            write(file, fresh);
            return fresh;
        } catch (IOException | JSONException | DateTimeException e) {
            if (good) return old; // an older forecast for now is still a forecast for now
            throw e;
        }
    }

    private static JSONObject read(File file) {
        if (!file.isFile()) return null;
        try (InputStream in = new FileInputStream(file)) { return new JSONObject(all(in)); } catch (IOException | JSONException e) { return null; }
    }

    private void write(File file, JSONObject o) throws IOException {
        if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("no room");
        File part = new File(folder, file.getName() + ".part");
        try (FileOutputStream out = new FileOutputStream(part)) { out.write(o.toString().getBytes(StandardCharsets.UTF_8)); }
        if (!part.renameTo(file)) throw new IOException("couldn't save");
    }

    private static String all(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        for (int n; (n = in.read(buf)) > 0; ) {
            out.write(buf, 0, n);
            if (out.size() > 4_000_000) throw new IOException("too long");
        }
        return out.toString(StandardCharsets.UTF_8.name());
    }

    /** The real thing. It says which app is asking, because Norway wants to know, and nothing about who. */
    static Page web(String url, String since) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(8000);
        c.setReadTimeout(12000);
        c.setRequestProperty("User-Agent", BuildConfig.SAYS);
        if (!since.isEmpty()) c.setRequestProperty("If-Modified-Since", since);
        try {
            int code = c.getResponseCode();
            if (code != 200 && code != 203 && !(code == 304 && !since.isEmpty())) throw new IOException("HTTP " + code);
            Page p = new Page();
            p.next = c.getHeaderFieldDate("Expires", 0);
            String changed = c.getHeaderField("Last-Modified");
            p.changed = changed == null ? "" : changed;
            if (code != 304) try (InputStream in = c.getInputStream()) { p.text = all(in); }
            return p;
        } finally {
            c.disconnect();
        }
    }
}
