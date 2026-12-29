package boo.fini.widget;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.UriMatcher;
import android.content.pm.PackageManager;
import android.content.res.AssetFileDescriptor;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Hands our stickers to WhatsApp, which reads them from here whenever it likes. Only WhatsApp can add them, and only after the person
 *  says yes there. The names and columns are WhatsApp's own: github.com/WhatsApp/stickers. The pack is made by widget/scripts/pack_stickers.py. */
public final class Stickers extends ContentProvider {
    private static final String AUTHORITY = BuildConfig.APPLICATION_ID + ".stickers", FOLDER = "stickers/";
    private static final String[] WHATSAPPS = {"com.whatsapp", "com.whatsapp.w4b"};
    private static final int ALL = 1, ONE = 2, PICTURES = 3, FILE = 4;
    private static final UriMatcher PATHS = new UriMatcher(UriMatcher.NO_MATCH);
    static {
        PATHS.addURI(AUTHORITY, "metadata", ALL);
        PATHS.addURI(AUTHORITY, "metadata/*", ONE);
        PATHS.addURI(AUTHORITY, "stickers/*", PICTURES);
        PATHS.addURI(AUTHORITY, "stickers_asset/*/*", FILE);
    }

    private static JSONObject pack(Context c) throws IOException, JSONException {
        try (InputStream in = c.getAssets().open(FOLDER + "contents.json")) {
            ByteArrayOutputStream all = new ByteArrayOutputStream(); // readAllBytes needs a newer Android than some phones have
            byte[] some = new byte[8192];
            for (int n; (n = in.read(some)) > 0; ) all.write(some, 0, n);
            return new JSONObject(new String(all.toByteArray(), StandardCharsets.UTF_8));
        }
    }

    /** Is there a WhatsApp on this phone to add them to? */
    static boolean canAdd(Context c) {
        for (String app : WHATSAPPS) {
            try {
                c.getPackageManager().getPackageInfo(app, 0);
                return true;
            } catch (PackageManager.NameNotFoundException e) { /* try the other one */ }
        }
        return false;
    }

    /** Opens WhatsApp's own "add these stickers?" question. */
    static void add(Activity a) {
        try {
            JSONObject p = pack(a);
            a.startActivityForResult(new Intent("com.whatsapp.intent.action.ENABLE_STICKER_PACK")
                .putExtra("sticker_pack_id", p.getString("identifier")).putExtra("sticker_pack_authority", AUTHORITY).putExtra("sticker_pack_name", p.getString("name")), 200);
        } catch (ActivityNotFoundException | IOException | JSONException e) { /* an old WhatsApp, or none */ }
    }

    @Override public boolean onCreate() { return true; }

    @Override public Cursor query(Uri uri, String[] columns, String where, String[] args, String order) {
        int what = PATHS.match(uri);
        try {
            JSONObject p = pack(getContext());
            boolean ours = what == ALL || p.getString("identifier").equals(uri.getLastPathSegment());
            if (what == ALL || what == ONE) {
                MatrixCursor c = new MatrixCursor(new String[] {"sticker_pack_identifier", "sticker_pack_name", "sticker_pack_publisher", "sticker_pack_icon", "android_play_store_link", "ios_app_download_link",
                    "sticker_pack_publisher_email", "sticker_pack_publisher_website", "sticker_pack_privacy_policy_website", "sticker_pack_license_agreement_website", "image_data_version",
                    "whatsapp_will_not_cache_stickers", "animated_sticker_pack"});
                if (ours) c.addRow(new Object[] {p.getString("identifier"), p.getString("name"), p.getString("publisher"), p.getString("tray_image_file"), "", "", p.optString("publisher_email"), p.optString("publisher_website"),
                    p.optString("privacy_policy_website"), p.optString("license_agreement_website"), p.getString("image_data_version"), p.optBoolean("avoid_cache") ? 1 : 0, p.optBoolean("animated_sticker_pack") ? 1 : 0});
                c.setNotificationUri(getContext().getContentResolver(), uri);
                return c;
            }
            if (what == PICTURES) {
                MatrixCursor c = new MatrixCursor(new String[] {"sticker_file_name", "sticker_emoji", "sticker_accessibility_text"});
                JSONArray all = p.getJSONArray("stickers");
                for (int i = 0; ours && i < all.length(); i++) {
                    JSONObject s = all.getJSONObject(i);
                    c.addRow(new Object[] {s.getString("image_file"), s.getJSONArray("emojis").join(",").replace("\"", ""), s.optString("accessibility_text")});
                }
                c.setNotificationUri(getContext().getContentResolver(), uri);
                return c;
            }
        } catch (IOException | JSONException e) {
            throw new IllegalStateException("The stickers are missing from this build", e);
        }
        throw new IllegalArgumentException("Unknown: " + uri);
    }

    /** A sticker or the tray picture, by the name the pack gives it and no other. */
    @Override public AssetFileDescriptor openAssetFile(Uri uri, String mode) {
        if (PATHS.match(uri) != FILE) return null;
        List<String> path = uri.getPathSegments();
        String name = path.get(path.size() - 1);
        try {
            JSONObject p = pack(getContext());
            boolean known = name.equals(p.getString("tray_image_file"));
            JSONArray all = p.getJSONArray("stickers");
            for (int i = 0; !known && i < all.length(); i++) known = name.equals(all.getJSONObject(i).getString("image_file"));
            return known && p.getString("identifier").equals(path.get(1)) ? getContext().getAssets().openFd(FOLDER + name) : null;
        } catch (IOException | JSONException e) {
            return null;
        }
    }

    @Override public String getType(Uri uri) {
        switch (PATHS.match(uri)) {
            case ALL: return "vnd.android.cursor.dir/vnd." + AUTHORITY + ".metadata";
            case ONE: return "vnd.android.cursor.item/vnd." + AUTHORITY + ".metadata";
            case PICTURES: return "vnd.android.cursor.dir/vnd." + AUTHORITY + ".stickers";
            case FILE: return uri.toString().endsWith(".png") ? "image/png" : "image/webp";
            default: throw new IllegalArgumentException("Unknown: " + uri);
        }
    }

    // Nobody changes them from outside.
    @Override public Uri insert(Uri uri, ContentValues v) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri, String where, String[] args) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri, ContentValues v, String where, String[] args) { throw new UnsupportedOperationException(); }
}
