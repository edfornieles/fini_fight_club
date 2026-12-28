package boo.fini.widget;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/** What the page can ask the phone to do. Slow things answer later through window.__finiReply. */
final class Bridge {
    private final MainActivity activity;
    private final WebView web;
    private final Store store;
    private final ExecutorService net = Executors.newFixedThreadPool(3), files = Executors.newSingleThreadExecutor();
    private volatile int openFini, top, bottom, keyboard;
    private volatile String openPanel = "", openTown = "", back = "";

    Bridge(MainActivity activity, WebView web) {
        this.activity = activity;
        this.web = web;
        store = new Store(activity);
    }

    void opened(Intent i) {
        openFini = i == null ? 0 : i.getIntExtra("fini", 0);
        if (i != null && i.getData() != null && "finiboo".equals(i.getData().getScheme())) back = i.getDataString();
        openPanel = i == null || i.getStringExtra("panel") == null ? "" : i.getStringExtra("panel");
        openTown = i == null || i.getStringExtra("town") == null ? "" : i.getStringExtra("town");
    }

    void insets(int top, int bottom, int keyboard) {
        this.top = top;
        this.bottom = bottom;
        this.keyboard = keyboard;
        event("insets");
    }

    void event(String name) { web.post(() -> web.evaluateJavascript("window.__finiEvent&&window.__finiEvent('" + name + "')", null)); }

    void close() {
        net.shutdownNow();
        files.shutdown();
    }

    @JavascriptInterface public String load() { return store.state(); }

    @JavascriptInterface public void save(String json) {
        int[] ids = FiniWidget.ids(activity);
        String was = ids.length == 1 ? Places.here(store.link(store.shown(ids[0]))) : "";
        try { store.saveState(json); } catch (JSONException e) { return; }
        // With one widget, choosing a town in the app takes the widget there too. With several, each keeps the town it was put on.
        if (ids.length == 1 && !was.equals(Places.here(store.link(store.shown(ids[0]))))) store.followTown(ids[0]);
        activity.runOnUiThread(() -> FiniWidget.drawAll(activity));
    }

    /** Which screen the widget asked for, the edges to keep clear, and what this phone can do. */
    @JavascriptInterface public String status() {
        try {
            int[] ids = FiniWidget.ids(activity);
            if (openTown.isEmpty() && ids.length == 1) openTown = Places.here(store.linkOn(ids[0])); // opened from its icon: still what the widget shows
            JSONObject o = new JSONObject().put("fini", openFini).put("about", ids.length == 1 ? store.shown(ids[0]) : 0).put("panel", openPanel).put("town", openTown).put("top", top).put("bottom", bottom).put("keyboard", keyboard)
                .put("widgets", ids.length).put("canPin", AppWidgetManager.getInstance(activity).isRequestPinAppWidgetSupported())
                .put("chat", Chat.ready()).put("back", back).put("stickers", Stickers.canAdd(activity)).put("counts", Totals.on(activity)).put("platform", "android");
            openFini = 0;
            openPanel = openTown = back = "";
            return o.toString();
        } catch (JSONException e) {
            return "{}";
        }
    }

    /** Pats and snacks from the home screen, for the app to count. */
    @JavascriptInterface public String done() { return store.done(); }

    @JavascriptInterface public void haptic(String kind) {
        Vibrator v = activity.getSystemService(Vibrator.class);
        if (v == null || !v.hasVibrator()) return;
        int effect = kind.equals("heavy") ? VibrationEffect.EFFECT_HEAVY_CLICK : kind.equals("double") ? VibrationEffect.EFFECT_DOUBLE_CLICK
            : kind.equals("tick") ? VibrationEffect.EFFECT_TICK : VibrationEffect.EFFECT_CLICK;
        v.vibrate(VibrationEffect.createPredefined(effect));
    }

    @JavascriptInterface public int frames(int fini, String mood) { return store.frameCount(fini, mood); }

    @JavascriptInterface public void pin() {
        activity.runOnUiThread(() -> AppWidgetManager.getInstance(activity).requestPinAppWidget(new ComponentName(activity, FiniWidget.class), null, null));
    }

    /** WhatsApp asks the person before it takes them. */
    @JavascriptInterface public void stickers() { activity.runOnUiThread(() -> Stickers.add(activity)); }

    @JavascriptInterface public void call(int id, String method, String json) {
        (method.equals("frame") ? files : net).execute(() -> {
            String out;
            try {
                JSONObject a = new JSONObject(json);
                switch (method) {
                    case "read": {
                        int fini = a.optInt("fini");
                        Reading r = Refresh.sources(activity).read(a.getString("source"), Refresh.config(a));
                        if (fini != 0) {
                            store.saveReading(fini, a, r);
                            activity.runOnUiThread(() -> FiniWidget.drawAll(activity));
                        }
                        out = r.json().toString();
                        break;
                    }
                    case "search": out = Refresh.sources(activity).search(a.getString("source"), a.getString("q")).toString(); break;
                    case "look": out = new JSONObject(Refresh.sources(activity).look(a.getString("url"))).toString(); break;
                    case "frame": store.saveFrame(a.getInt("fini"), a.getString("mood"), a.getInt("i"), a.getString("data")); out = "true"; break;
                    case "chat": out = JSONObject.quote(Chat.say(activity, a)); break;
                    default: throw new JSONException("unknown: " + method);
                }
            } catch (Exception e) {
                out = "{\"error\":" + JSONObject.quote(String.valueOf(e.getMessage())) + "}";
            }
            // The page may have just started again, and not be listening yet.
            String js = "window.__finiReply?.(" + id + "," + out + ")";
            web.post(() -> web.evaluateJavascript(js, null));
        });
    }
}
