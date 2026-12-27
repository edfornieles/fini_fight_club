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
    private volatile String openPanel = "";

    Bridge(MainActivity activity, WebView web) {
        this.activity = activity;
        this.web = web;
        store = new Store(activity);
    }

    void opened(Intent i) {
        openFini = i == null ? 0 : i.getIntExtra("fini", 0);
        openPanel = i == null || i.getStringExtra("panel") == null ? "" : i.getStringExtra("panel");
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
        try { store.saveState(json); } catch (JSONException e) { return; }
        activity.runOnUiThread(() -> FiniWidget.drawAll(activity));
    }

    /** Which screen the widget asked for, the edges to keep clear, and what this phone can do. */
    @JavascriptInterface public String status() {
        try {
            JSONObject o = new JSONObject().put("fini", openFini).put("panel", openPanel).put("top", top).put("bottom", bottom).put("keyboard", keyboard)
                .put("widgets", FiniWidget.ids(activity).length).put("canPin", AppWidgetManager.getInstance(activity).isRequestPinAppWidgetSupported())
                .put("hearts", store.hearts()).put("chat", Chat.ready());
            openFini = 0;
            openPanel = "";
            return o.toString();
        } catch (JSONException e) {
            return "{}";
        }
    }

    @JavascriptInterface public String care(int fini, String kind, int amount) {
        try {
            int earned = kind.isEmpty() ? 0 : store.give(fini, kind, amount);
            Care c = store.care(fini);
            return new JSONObject().put("earned", earned).put("hearts", c.hearts).put("full", c.full).put("all", store.hearts()).toString();
        } catch (JSONException e) {
            return "{}";
        }
    }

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
                            store.saveReading(fini, r);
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
            String js = "window.__finiReply(" + id + "," + out + ")";
            web.post(() -> web.evaluateJavascript(js, null));
        });
    }
}
