package boo.fini.widget;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Everything kept on the phone for the widget. Nothing in here is sent anywhere, apart from the day in totals(). */
final class Store {
    private final Context context;
    private final SharedPreferences prefs;

    Store(Context context) {
        this.context = context.getApplicationContext();
        prefs = this.context.getSharedPreferences("fini", Context.MODE_PRIVATE);
    }

    // ---- What the app saves: who you have, their names and links, your favourite.

    String state() { return prefs.getString("state", "{}"); }

    void saveState(String json) throws JSONException {
        JSONObject state = new JSONObject(json); // refuse anything that would not load again
        SharedPreferences.Editor e = prefs.edit().putString("state", json);
        // They asked not to be counted: forget the day, and never count this phone's widget as new again.
        if (state.optBoolean("uncounted")) e.putString("totals", "{\"day\":\"1970-01-01\"}");
        e.apply();
    }

    /** Nobody is counted before they say they are 14 or over. */
    boolean counted() { return stateJson().optBoolean("adult") && !stateJson().optBoolean("uncounted"); }

    /** The day a widget was first put on the home screen, and what it has been counted for. See Totals. */
    JSONObject totals() { return parse(prefs.getString("totals", "{}")); }

    void totals(JSONObject kept) { prefs.edit().putString("totals", kept.toString()).apply(); }

    private JSONObject stateJson() { return parse(state()); }

    List<Integer> finis() {
        List<Integer> out = new ArrayList<>();
        JSONArray a = stateJson().optJSONArray("finis");
        for (int i = 0; a != null && i < a.length(); i++) out.add(a.optInt(i));
        return out;
    }

    int favourite() { return stateJson().optInt("favourite"); }

    /** What it is up to on its daily outing. Only the favourite goes. */
    Trips trip(LocalDateTime now) {
        JSONObject s = stateJson();
        return Trips.now(favourite(), Trips.minute(now), finis().size() < 2 ? 0 : s.optInt("met"), s.optInt("unwrapped"));
    }

    /** Pictures of the things standing about the place, newest first. */
    List<Bitmap> finds(int most) {
        List<Bitmap> out = new ArrayList<>();
        JSONArray a = stateJson().optJSONArray("out");
        for (int i = 0; a != null && i < a.length() && out.size() < most; i++) {
            Bitmap b = BitmapFactory.decodeFile(new File(album(0, a.optString(i)), "0.webp").getPath());
            if (b != null) out.add(b);
        }
        return out;
    }

    boolean still() { return stateJson().optBoolean("still"); }

    String name(int fini) {
        JSONObject names = stateJson().optJSONObject("called");
        return names == null ? "Finiboo" : names.optString(String.valueOf(fini), "Finiboo");
    }

    /** Its own town if it watches the weather, or the town another of your Finis watches, or null. */
    double[] town(JSONObject link) {
        JSONObject links = stateJson().optJSONObject("links");
        double[] at = Sun.town(Places.here(link));
        for (java.util.Iterator<String> i = links == null ? java.util.Collections.<String>emptyIterator() : links.keys(); at == null && i.hasNext();) {
            JSONObject other = links.optJSONObject(i.next());
            if (other != null) at = Sun.town(Places.here(other));
        }
        return at;
    }

    /** {"source": "...", "config": {...}}. A Fini with no link lives by the clock. */
    JSONObject link(int fini) {
        JSONObject links = stateJson().optJSONObject("links"), link = links == null ? null : links.optJSONObject(String.valueOf(fini));
        return link == null ? parse("{\"source\":\"daylight\",\"config\":{}}") : link;
    }

    // ---- Readings, and what was done on the home screen.

    /** One for each town, so going back to one shows its weather straight away. */
    private static String readingKey(int fini, JSONObject link) {
        String town = Places.here(link);
        return "reading:" + fini + (town.isEmpty() ? "" : ":" + town);
    }

    Reading reading(int fini, JSONObject link) {
        String saved = prefs.getString(readingKey(fini, link), null);
        return saved == null ? null : Reading.from(parse(saved));
    }

    void saveReading(int fini, JSONObject link, Reading r) {
        SharedPreferences.Editor e = prefs.edit();
        for (String key : prefs.getAll().keySet()) { // towns it no longer visits
            if (!key.startsWith("reading:" + fini + ":")) continue;
            String town = key.substring(key.lastIndexOf(':') + 1);
            if (Places.all(link).stream().noneMatch((t) -> t.optString("value").equals(town))) e.remove(key);
        }
        e.putString(readingKey(fini, link), r.json().toString()).apply();
    }

    private JSONArray waiting() {
        try { return new JSONArray(prefs.getString("done", "[]")); } catch (JSONException e) { return new JSONArray(); }
    }

    /** See Care.feed. */
    String feed(int fini) {
        synchronized (Store.class) {
            try {
                JSONArray done = waiting();
                JSONObject larder = stateJson().optJSONObject("larder");
                String treat = Care.feed(larder == null ? new JSONObject() : larder, done, fini, System.currentTimeMillis());
                prefs.edit().putString("done", done.toString()).apply();
                return treat;
            } catch (JSONException e) {
                return Care.NONE;
            }
        }
    }

    void pat(int fini) {
        synchronized (Store.class) {
            try {
                JSONArray done = waiting();
                Care.pat(done, fini, System.currentTimeMillis());
                prefs.edit().putString("done", done.toString()).apply();
            } catch (JSONException e) { /* it still enjoyed it */ }
        }
    }

    /** What was done on the home screen, once. The app counts it from here. */
    String done() {
        synchronized (Store.class) {
            String all = prefs.getString("done", "[]");
            prefs.edit().remove("done").apply();
            return all;
        }
    }

    // ---- Each widget: which Fini is on it, and whether its menu is open.

    int shown(int widget) {
        int fini = prefs.getInt("widget:" + widget, 0);
        return fini != 0 && finis().contains(fini) ? fini : favourite();
    }

    void show(int widget, int fini) {
        SharedPreferences.Editor e = prefs.edit();
        // Picking the favourite puts the widget back to following the favourite.
        if (fini == favourite()) e.remove("widget:" + widget); else e.putInt("widget:" + widget, fini);
        e.remove("town:" + widget);
        e.apply();
    }

    /** What the Finiboo on this widget is linked to, in the town this widget is looking at. Each widget can look at a different one. */
    JSONObject linkOn(int widget) { return Places.in(link(shown(widget)), prefs.getString("town:" + widget, "")); }

    void nextTown(int widget) {
        String town = Places.next(linkOn(widget));
        if (town != null) prefs.edit().putString("town:" + widget, town).apply();
    }

    /** Back to the town chosen in the app. */
    void followTown(int widget) { prefs.edit().remove("town:" + widget).apply(); }

    /** -1 when closed, otherwise the page. */
    int menu(int widget) { return prefs.getInt("menu:" + widget, -1); }

    void menu(int widget, int page) { prefs.edit().putInt("menu:" + widget, page).apply(); }

    void forget(int widget) { prefs.edit().remove("widget:" + widget).remove("menu:" + widget).remove("town:" + widget).apply(); }

    // ---- Small pictures of each Fini in each pose, taken by the app for the widget.

    private File album(int fini, String mood) { return new File(context.getFilesDir(), "album/" + fini + "/" + mood); }

    void saveFrame(int fini, String mood, int i, String base64) throws IOException {
        if (!mood.matches("[a-z]{1,20}") || i < 0 || i > 40) throw new IOException("bad frame");
        File dir = album(fini, mood);
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("no room");
        File part = new File(dir, i + ".part");
        try (FileOutputStream out = new FileOutputStream(part)) { out.write(Base64.decode(base64, Base64.DEFAULT)); }
        if (!part.renameTo(new File(dir, i + ".webp"))) throw new IOException("couldn't save");
    }

    int frameCount(int fini, String mood) {
        int n = 0;
        while (new File(album(fini, mood), n + ".webp").isFile()) n++;
        return n;
    }

    /** Falls back to an ordinary happy picture while the others are still being taken. */
    List<Bitmap> frames(int fini, String pose, int size, int most) {
        String use = !pose.isEmpty() && frameCount(fini, pose) > 0 ? pose : "happy";
        List<Bitmap> out = new ArrayList<>();
        for (int i = 0, n = Math.min(most, frameCount(fini, use)); i < n; i++) {
            Bitmap b = BitmapFactory.decodeFile(new File(album(fini, use), i + ".webp").getPath());
            if (b == null) continue;
            out.add(b.getHeight() > size ? Bitmap.createScaledBitmap(b, b.getWidth() * size / b.getHeight(), size, true) : b);
        }
        return out;
    }

    static JSONObject parse(String s) {
        try { return new JSONObject(s); } catch (JSONException e) { return new JSONObject(); }
    }
}
