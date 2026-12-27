package boo.fini.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** The Fini on the home screen. */
public class FiniWidget extends AppWidgetProvider {
    private static final String STROKE = "boo.fini.widget.STROKE", FEED = "boo.fini.widget.FEED", MENU = "boo.fini.widget.MENU", SHOW = "boo.fini.widget.SHOW";
    private static final int REACT_MS = 2600;

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) draw(c, m, id, null, null);
        Refresh.schedule(c);
        Refresh.now(c);
    }

    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle options) { draw(c, m, id, null, null); }

    @Override public void onDeleted(Context c, int[] ids) {
        Store store = new Store(c);
        for (int id : ids) store.forget(id);
    }

    @Override public void onDisabled(Context c) { Refresh.cancel(c); }

    @Override public void onReceive(Context c, Intent intent) {
        String action = intent.getAction() == null ? "" : intent.getAction();
        int id = intent.getIntExtra("widget", 0), arg = intent.getIntExtra("arg", 0);
        Store store = new Store(c);
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        switch (action) {
            case STROKE:
                store.pat(store.present(id, LocalDateTime.now()));
                react(c, m, id, "love", "Ooh. Left a bit.");
                break;
            case FEED:
                String treat = store.feed(store.present(id, LocalDateTime.now()));
                boolean ate = treat != null && !treat.equals(Care.NONE);
                react(c, m, id, ate ? "eat" : "happy", ate ? "Nom nom nom!" : treat == null ? "I'm full! Save it for later." : "The cupboard's empty! Come and see me.");
                break;
            case MENU:
                store.menu(id, arg);
                draw(c, m, id, null, null);
                break;
            case SHOW:
                store.show(id, arg);
                store.menu(id, -1);
                draw(c, m, id, null, null);
                Refresh.now(c);
                break;
            default:
                super.onReceive(c, intent);
        }
    }

    /** Shows a happy face and a line for a moment, then goes back to how things were. */
    private void react(Context c, AppWidgetManager m, int id, String pose, String line) {
        draw(c, m, id, pose, line);
        PendingResult hold = goAsync();
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            draw(c, m, id, null, null);
            hold.finish();
        }, REACT_MS);
    }

    static int[] ids(Context c) { return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, FiniWidget.class)); }

    static void drawAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int id : ids(c)) draw(c, m, id, null, null);
        LocalDateTime now = LocalDateTime.now();
        Refresh.in(c, new Store(c).trip(now).next(Trips.minute(now)));
    }

    /** `doing` and `line` are how it reacts to being touched. Without them it shows its news. */
    static void draw(Context c, AppWidgetManager m, int id, String doing, String line) {
        try {
            m.updateAppWidget(id, views(c, m, id, doing, line));
        } catch (RuntimeException e) {
            Log.e("Fini", "widget " + id, e); // keep the last good picture instead of a blank square
        }
    }

    private static RemoteViews views(Context c, AppWidgetManager m, int id, String doing, String line) {
        Store store = new Store(c);
        Bundle o = m.getAppWidgetOptions(id);
        // Upright phones use the smallest width and the largest height.
        int wdp = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0), hdp = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        if (wdp <= 0) wdp = 320;
        if (hdp <= 0) hdp = 180;
        boolean large = wdp >= 250 && hdp >= 260, wide = !large && wdp >= 230;
        RemoteViews v = new RemoteViews(c.getPackageName(), large ? R.layout.widget_large : wide ? R.layout.widget_wide : R.layout.widget_small);

        float density = c.getResources().getDisplayMetrics().density, shrink = Math.min(1f, 900f / (Math.max(wdp, hdp) * density));
        int w = Math.max(1, Math.round(wdp * density * shrink)), h = Math.max(1, Math.round(hdp * density * shrink));
        float corner = (Build.VERSION.SDK_INT >= 31 ? c.getResources().getDimension(android.R.dimen.system_app_widget_background_radius) : 24 * density) * shrink;
        LocalDateTime now = LocalDateTime.now();
        int hour = now.getHour(), fini = store.shown(id);

        if (fini == 0) { // no pack opened yet
            v.setImageViewBitmap(R.id.world, World.paint(c, "daylight", null, new ArrayList<>(), Sun.part(now, null), w, h, corner));
            v.setTextViewText(R.id.name, "Finiboo");
            v.setTextViewText(R.id.headline, "Tap to open your pack");
            v.setTextViewText(R.id.say, "Is it time?");
            v.setTextViewText(R.id.detail, "");
            v.setViewVisibility(R.id.feed, View.GONE);
            v.setViewVisibility(R.id.menu, View.GONE);
            v.setOnClickPendingIntent(android.R.id.background, open(c, id, 0, ""));
            return v;
        }

        String source = store.link(fini).optString("source", "daylight"), name = store.name(fini);
        Reading r = store.reading(fini);
        v.setImageViewBitmap(R.id.world, World.paint(c, source, r, store.finds(large ? 4 : 2), Sun.part(now, store.town(fini)), w, h, corner));
        // Out on its daily adventure, about to go, or just back with something.
        Trips trip = fini == store.favourite() ? store.trip(now) : null;
        int minute = Trips.minute(now), here = store.present(id, now);
        boolean away = here != fini, packing = trip != null && trip.state == Trips.PACKING, parcel = trip != null && trip.state == Trips.BACK && minute < trip.back + Trips.SHOW;
        boolean warn = r != null && r.warn; // that comes before any adventure
        String told = warn ? null : away ? "Off exploring! Back about " + Trips.clock(trip.back) + "." : packing ? "I'm off on an adventure! Got my socks." : parcel ? "I'm home! I found something. Come and see!" : null;
        v.setTextViewText(R.id.name, away ? name + " is out" : r == null || r.subject.isEmpty() ? name : name + " · " + r.subject);
        v.setTextViewText(R.id.headline, r == null ? "Having a look" : r.headline);
        v.setTextViewText(R.id.detail, r == null ? "" : r.detail);

        String pose = doing != null ? doing : warn ? pose(r, hour) : away ? "happy" : packing ? "packed" : parcel ? "parcel" : r == null ? "calm" : pose(r, hour);
        int guest = large || wide ? pose.equals("asleep") || warn ? 0 : Visits.guest(here, store.finis(), now) : 0;
        if (away && guest == fini) guest = 0;
        int bond = guest == 0 ? 0 : Visits.bond(here, guest, store.sameFamily(here, guest));
        v.setTextViewText(R.id.say, line != null ? line : told != null ? told : r == null ? "Ooh. Let me look." : guest != 0 ? Visits.line(bond, store.name(guest), Visits.slot(now)) : r.say);

        List<Bitmap> frames = store.frames(here, pose, frameSize(c, w, h, guest != 0, large ? 420 : 340), 8);
        if (guest != 0) frames = together(frames, store.frames(guest, doing != null && bond != Visits.RIVALS ? "love" : Visits.pose(bond), frames.isEmpty() ? 300 : frames.get(0).getHeight() * 3 / 4, 8), wide);
        v.removeAllViews(R.id.fini);
        int n = frames.size();
        for (int i = 0; i < Math.max(n, 2 * n - 2); i++) { // forwards, then back, so the loop never jumps
            RemoteViews f = new RemoteViews(c.getPackageName(), wide ? R.layout.widget_frame_low : R.layout.widget_frame);
            f.setImageViewBitmap(R.id.frame, frames.get(i < n ? i : 2 * n - 2 - i));
            v.addView(R.id.fini, f);
        }
        v.setInt(R.id.fini, "setFlipInterval", store.still() && doing == null ? 24 * 3600_000 : doing != null ? 90 : 150);
        v.setContentDescription(R.id.fini, store.name(here) + (guest == 0 ? "" : " and " + store.name(guest)) + ". " + (r == null ? "" : r.headline));

        v.setOnClickPendingIntent(R.id.fini, send(c, STROKE, id, 0));
        v.setOnClickPendingIntent(R.id.feed, send(c, FEED, id, 0));
        v.setOnClickPendingIntent(R.id.menu, send(c, MENU, id, 0));
        v.setOnClickPendingIntent(R.id.words, open(c, id, fini, ""));
        if (large) {
            v.setOnClickPendingIntent(R.id.play, open(c, id, fini, "play"));
            v.setOnClickPendingIntent(R.id.chat, open(c, id, fini, "chat"));
        }
        menu(c, v, store, id, large ? 3 : wide ? 4 : 2, wide ? 1 : 2);
        return v;
    }

    /** A Fini linked to anything still goes to sleep at night, unless something exciting is on. Weather can wait till morning. */
    private static String pose(Reading r, int hour) {
        boolean night = (hour >= 23 || hour < 6) && !r.warn;
        return night && (!r.mood.equals(Reading.THRILLED) || !r.sky.isEmpty()) ? "asleep" : r.pose.isEmpty() ? "calm" : r.pose;
    }

    /** A widget may only hold so many pixels, 1.5 screens' worth. Take less than that, whatever the phone. */
    private static int frameSize(Context c, int w, int h, boolean two, int most) {
        android.util.DisplayMetrics d = c.getResources().getDisplayMetrics();
        double left = 1.5 * d.widthPixels * d.heightPixels * 0.75 - w * (double) h;
        return (int) Math.max(140, Math.min(most, Math.sqrt(left / 8 / (two ? DUO : 1))));
    }

    private static final double DUO = 1.45;

    /** Puts a visitor beside the one who lives here: a little smaller and a little behind. */
    private static List<Bitmap> together(List<Bitmap> host, List<Bitmap> guest, boolean wide) {
        if (guest.isEmpty() || host.isEmpty()) return host;
        List<Bitmap> out = new ArrayList<>();
        Paint soft = new Paint(Paint.FILTER_BITMAP_FLAG);
        for (int i = 0; i < host.size(); i++) {
            Bitmap a = host.get(i), b = guest.get((i + 3) % guest.size()); // not in step
            int w = (int) (a.getWidth() * (wide ? 1.3 : DUO)), h = a.getHeight();
            Bitmap both = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            Canvas g = new Canvas(both);
            g.drawBitmap(b, w - b.getWidth(), h * 0.95f - b.getHeight(), soft);
            g.drawBitmap(a, 0, 0, soft);
            out.add(both);
        }
        return out;
    }

    private static void menu(Context c, RemoteViews v, Store store, int id, int across, int down) {
        int page = store.menu(id);
        v.setViewVisibility(R.id.picker, page < 0 ? View.GONE : View.VISIBLE);
        v.removeAllViews(R.id.row1);
        v.removeAllViews(R.id.row2);
        if (page < 0) return;
        List<Integer> all = store.finis();
        int per = across * down, pages = Math.max(1, (all.size() + per - 1) / per), from = Math.min(page, pages - 1) * per, current = store.shown(id);
        for (int i = 0; i < per; i++) {
            RemoteViews cell = new RemoteViews(c.getPackageName(), R.layout.widget_cell);
            if (from + i < all.size()) {
                int fini = all.get(from + i);
                List<Bitmap> face = store.frames(fini, "happy", 150, 1);
                if (!face.isEmpty()) cell.setImageViewBitmap(R.id.face, face.get(0));
                cell.setTextViewText(R.id.who, store.name(fini));
                cell.setInt(R.id.cell, "setBackgroundResource", fini == current ? R.drawable.cell_on : R.drawable.cell);
                cell.setOnClickPendingIntent(R.id.cell, send(c, SHOW, id, fini));
            } else cell.setViewVisibility(R.id.cell, View.INVISIBLE);
            v.addView(i < across ? R.id.row1 : R.id.row2, cell);
        }
        v.setViewVisibility(R.id.row2, down > 1 ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.more, pages > 1 ? View.VISIBLE : View.GONE);
        v.setOnClickPendingIntent(R.id.more, send(c, MENU, id, (page + 1) % pages));
        v.setOnClickPendingIntent(R.id.close, send(c, MENU, id, -1));
    }

    private static PendingIntent send(Context c, String action, int id, int arg) {
        Intent i = new Intent(c, FiniWidget.class).setAction(action).putExtra("widget", id).putExtra("arg", arg)
            .setData(Uri.parse("fini://" + action + "/" + id + "/" + arg)); // different data keeps the taps apart
        return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent open(Context c, int id, int fini, String panel) {
        Intent i = new Intent(c, MainActivity.class).putExtra("fini", fini).putExtra("panel", panel)
            .setData(Uri.parse("fini://open/" + id + "/" + fini + "/" + panel)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
