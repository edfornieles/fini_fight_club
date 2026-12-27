package boo.fini.phone;

import android.app.PendingIntent;
import android.app.SearchManager;
import android.content.ActivityNotFoundException;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.app.Activity;
import android.database.Cursor;
import android.hardware.camera2.CameraAccessException;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.location.Address;
import android.location.Geocoder;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.provider.AlarmClock;
import android.provider.ContactsContract;
import android.provider.MediaStore;
import android.telephony.PhoneNumberUtils;
import android.telephony.SmsManager;
import android.telephony.TelephonyManager;
import android.view.KeyEvent;
import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Consumer;

/** Everything Fini can do to the phone. */
final class Phone {
    static final class Person {
        final String name; String number; int rank;
        Person(String name) { this.name = name; }
    }

    private static final String SPOTIFY = "com.spotify.music";
    private final Activity a;
    Phone(Activity a) { this.a = a; }

    boolean may(String permission) { return a.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED; }

    boolean go(Intent i) {
        try { a.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return true; } catch (ActivityNotFoundException | SecurityException e) { return false; }
    }

    // ── Music ──
    boolean play(String what) {
        Intent i = new Intent(MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH)
            .putExtra(MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/*")
            .putExtra(SearchManager.QUERY, what);
        return go(new Intent(i).setPackage(SPOTIFY)) || go(i);
    }
    void key(int code) {
        AudioManager m = a.getSystemService(AudioManager.class);
        long now = SystemClock.uptimeMillis();
        m.dispatchMediaKeyEvent(new KeyEvent(now, now, KeyEvent.ACTION_DOWN, code, 0));
        m.dispatchMediaKeyEvent(new KeyEvent(now, now, KeyEvent.ACTION_UP, code, 0));
    }
    void volume(boolean up) {
        AudioManager m = a.getSystemService(AudioManager.class);
        for (int i = 0; i < 2; i++) m.adjustStreamVolume(AudioManager.STREAM_MUSIC, up ? AudioManager.ADJUST_RAISE : AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI);
    }

    // ── People ──
    /** One entry per contact, with the number most likely to be right: their chosen one, else a mobile. */
    List<Person> people() {
        Map<Long, Person> found = new LinkedHashMap<>();
        String[] want = { ContactsContract.CommonDataKinds.Phone.CONTACT_ID, ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
            ContactsContract.CommonDataKinds.Phone.NUMBER, ContactsContract.CommonDataKinds.Phone.TYPE, ContactsContract.CommonDataKinds.Phone.IS_SUPER_PRIMARY };
        try (Cursor c = a.getContentResolver().query(ContactsContract.CommonDataKinds.Phone.CONTENT_URI, want, null, null, null)) {
            while (c != null && c.moveToNext()) {
                if (c.getString(1) == null || c.getString(2) == null) continue;
                Person p = found.get(c.getLong(0));
                if (p == null) found.put(c.getLong(0), p = new Person(c.getString(1)));
                int rank = c.getInt(4) != 0 ? 3 : c.getInt(3) == ContactsContract.CommonDataKinds.Phone.TYPE_MOBILE ? 2 : 1;
                if (rank > p.rank) { p.rank = rank; p.number = c.getString(2); }
            }
        }
        return new ArrayList<>(found.values());
    }
    boolean call(Person p) { return go(new Intent(Intent.ACTION_CALL, Uri.fromParts("tel", p.number, null))); }
    /** Fills in the dialler and stops there. Used for spoken digits, which are easy to mishear. */
    boolean dial(String number) { return go(new Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", number, null))); }

    void text(Person p, String words, Consumer<Boolean> sent) {
        SmsManager sms = Build.VERSION.SDK_INT >= 31 ? a.getSystemService(SmsManager.class) : SmsManager.getDefault();
        if (sms == null || !a.getPackageManager().hasSystemFeature(PackageManager.FEATURE_TELEPHONY)) { sent.accept(false); return; }
        ArrayList<String> parts = sms.divideMessage(words);
        String action = "boo.fini.phone.SENT." + SystemClock.elapsedRealtimeNanos();
        int[] left = { parts.size() };
        boolean[] ok = { true };
        BroadcastReceiver receiver = new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) {
                ok[0] &= getResultCode() == Activity.RESULT_OK;
                if (--left[0] == 0) { c.unregisterReceiver(this); sent.accept(ok[0]); }
            }
        };
        Context app = a.getApplicationContext();
        if (Build.VERSION.SDK_INT >= 33) app.registerReceiver(receiver, new IntentFilter(action), Context.RECEIVER_NOT_EXPORTED);
        else app.registerReceiver(receiver, new IntentFilter(action));
        ArrayList<PendingIntent> tell = new ArrayList<>();
        for (int i = 0; i < parts.size(); i++) tell.add(PendingIntent.getBroadcast(app, i, new Intent(action).setPackage(app.getPackageName()), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_ONE_SHOT));
        try { sms.sendMultipartTextMessage(p.number, null, parts, tell, null); }
        catch (RuntimeException e) { app.unregisterReceiver(receiver); sent.accept(false); }
    }
    boolean whatsApp(Person p, String words) {
        String country = a.getSystemService(TelephonyManager.class).getNetworkCountryIso();
        String full = PhoneNumberUtils.formatNumberToE164(p.number, country == null || country.isEmpty() ? "GB" : country.toUpperCase(Locale.ROOT));
        if (full == null) return false;
        Uri link = Uri.parse("https://wa.me/" + full.substring(1)).buildUpon().appendQueryParameter("text", words).build();
        return go(new Intent(Intent.ACTION_VIEW, link).setPackage("com.whatsapp"));
    }

    // ── Getting about ──
    /** Looks the place up. Slow, so not on the main thread. Null if there's no such place. */
    Address place(String words) throws IOException {
        if (!Geocoder.isPresent()) throw new IOException("no geocoder");
        List<Address> found = new Geocoder(a, Locale.UK).getFromLocationName(words, 1);
        return found == null || found.isEmpty() ? null : found.get(0);
    }
    /** Opens Uber with the trip filled in. They see the price and press the button themselves. */
    boolean uber(Address to) {
        String line = to.getAddressLine(0) == null ? "" : to.getAddressLine(0);
        return go(new Intent(Intent.ACTION_VIEW, Uri.parse("https://m.uber.com/ul/").buildUpon()
            .appendQueryParameter("action", "setPickup").appendQueryParameter("pickup", "my_location")
            .appendQueryParameter("dropoff[latitude]", String.valueOf(to.getLatitude())).appendQueryParameter("dropoff[longitude]", String.valueOf(to.getLongitude()))
            .appendQueryParameter("dropoff[nickname]", line).appendQueryParameter("dropoff[formatted_address]", line).build()));
    }

    // ── Bits and pieces ──
    boolean alarm(int minutes) {
        return go(new Intent(AlarmClock.ACTION_SET_ALARM).putExtra(AlarmClock.EXTRA_HOUR, minutes / 60).putExtra(AlarmClock.EXTRA_MINUTES, minutes % 60)
            .putExtra(AlarmClock.EXTRA_MESSAGE, "Finiboo").putExtra(AlarmClock.EXTRA_SKIP_UI, true));
    }
    boolean timer(int seconds) {
        return go(new Intent(AlarmClock.ACTION_SET_TIMER).putExtra(AlarmClock.EXTRA_LENGTH, seconds).putExtra(AlarmClock.EXTRA_MESSAGE, "Finiboo").putExtra(AlarmClock.EXTRA_SKIP_UI, true));
    }
    boolean torch(boolean on) {
        CameraManager m = a.getSystemService(CameraManager.class);
        try {
            for (String id : m.getCameraIdList())
                if (Boolean.TRUE.equals(m.getCameraCharacteristics(id).get(CameraCharacteristics.FLASH_INFO_AVAILABLE))) { m.setTorchMode(id, on); return true; }
        } catch (CameraAccessException e) { /* camera is busy */ }
        return false;
    }
    List<ResolveInfo> apps() {
        PackageManager pm = a.getPackageManager();
        List<ResolveInfo> all = pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0);
        all.removeIf(r -> r.activityInfo.packageName.equals(a.getPackageName()));
        all.sort((x, y) -> x.loadLabel(pm).toString().compareToIgnoreCase(y.loadLabel(pm).toString()));
        return all;
    }
    boolean open(ResolveInfo r) {
        return go(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setClassName(r.activityInfo.packageName, r.activityInfo.name));
    }
    /** The app called that, else the only sensible one whose name contains it. */
    ResolveInfo app(String name) {
        PackageManager pm = a.getPackageManager();
        String want = Names.plain(name);
        ResolveInfo close = null;
        for (ResolveInfo r : apps()) {
            String label = Names.plain(r.loadLabel(pm).toString());
            if (label.equals(want)) return r;
            if (close == null && !want.isEmpty() && (" " + label + " ").contains(" " + want + " ")) close = r;
        }
        return close;
    }
}
