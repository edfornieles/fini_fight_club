package boo.fini.widget;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

/** The app itself: a full-screen 3D page that ships inside the app. The only things it ever loads from a website are Finiboos that are not packed with it (Fetched.java). */
public class MainActivity extends Activity {
    private static final String HOME = "https://appassets.androidplatform.net/"; // a name Android sets aside for files inside an app
    private WebView web;
    private Bridge bridge;
    private Fetched fetched;

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().setDecorFitsSystemWindows(false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        fetched = new Fetched(new File(getCacheDir(), "finiboos"));
        web = new WebView(this);
        web.setBackgroundColor(0xff8fd0f4);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return serve(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (r.getUrl().toString().startsWith(HOME)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (RuntimeException e) { /* no browser */ }
                return true;
            }
        });
        bridge = new Bridge(this, web);
        bridge.opened(getIntent());
        web.addJavascriptInterface(bridge, "FiniNative");
        setContentView(web, new ViewGroup.LayoutParams(-1, -1));
        web.setOnApplyWindowInsetsListener((v, all) -> {
            Insets bars = all.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()), keys = all.getInsets(WindowInsets.Type.ime());
            float d = getResources().getDisplayMetrics().density;
            bridge.insets(Math.round(bars.top / d), Math.round(bars.bottom / d), Math.round(keys.bottom / d));
            return WindowInsets.CONSUMED;
        });
        // From Android 16 the phone no longer calls onBackPressed.
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        web.loadUrl(HOME + "index.html");
    }

    private WebResourceResponse serve(Uri url) {
        String path = url.getPath();
        if (url.toString().startsWith(HOME) && path != null && !path.contains("..")) {
            try {
                return found(path, path.equals("/here.json") ? new ByteArrayInputStream(here().getBytes()) : getAssets().open("web" + path));
            } catch (IOException e) { /* not in the app */ }
            if (Fetched.address(path) != null) return found(path, fetched.open(path));
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private static WebResourceResponse found(String path, InputStream in) {
        WebResourceResponse r = new WebResourceResponse(type(path), null, in);
        r.setResponseHeaders(Collections.singletonMap("Cache-Control", "no-cache"));
        return r;
    }

    /** Whose models are on this phone, packed or fetched, as a list for the page. */
    private String here() throws IOException {
        List<Integer> ids = fetched.models();
        for (String name : getAssets().list("web/characters")) ids.add(Integer.parseInt(name.replace(".glb", "")));
        return ids.toString();
    }

    private static String type(String path) {
        switch (path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "wasm": return "application/wasm";
            case "webp": return "image/webp";
            case "png": return "image/png";
            case "svg": return "image/svg+xml";
            case "woff2": return "font/woff2";
            case "json": return "application/json";
            default: return "application/octet-stream";
        }
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        bridge.opened(i);
        bridge.event("open");
    }

    @Override protected void onResume() {
        super.onResume();
        web.onResume();
        bridge.event("resume");
    }

    @Override protected void onPause() {
        super.onPause();
        web.onPause();
        FiniWidget.drawAll(this);
    }

    @SuppressLint("GestureBackNavigation")
    @Override public void onBackPressed() { back(); }

    /** Closes whatever is open in the page, or puts the app away. */
    private void back() {
        web.evaluateJavascript("window.__finiBack ? window.__finiBack() : false", used -> { if (!"true".equals(used)) moveTaskToBack(true); });
    }

    @Override protected void onDestroy() {
        bridge.close();
        web.destroy();
        super.onDestroy();
    }
}
