package boo.fini.widget;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.BatteryManager;
import android.os.Handler;
import android.os.Looper;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import org.json.JSONObject;

/** Looks at the world every half hour or so, and lets the widgets know. */
public class Refresh extends JobService {
    private static final int EVERY = 1, ONCE = 2, TURN = 3;

    static void schedule(Context c) {
        JobScheduler jobs = c.getSystemService(JobScheduler.class);
        if (jobs.getPendingJob(EVERY) != null) return;
        // No network condition: the clock and battery links still work without one, and the rest say they couldn't check.
        jobs.schedule(new JobInfo.Builder(EVERY, new ComponentName(c, Refresh.class)).setPeriodic(30 * 60_000L).setPersisted(true).build());
    }

    static void now(Context c) {
        c.getSystemService(JobScheduler.class).schedule(new JobInfo.Builder(ONCE, new ComponentName(c, Refresh.class)).setOverrideDeadline(0).build());
    }

    /** Be there when the favourite sets off or comes home. */
    static void in(Context c, int minutes) {
        JobScheduler jobs = c.getSystemService(JobScheduler.class);
        if (minutes <= 0) jobs.cancel(TURN);
        else jobs.schedule(new JobInfo.Builder(TURN, new ComponentName(c, Refresh.class)).setMinimumLatency(minutes * 60_000L).setOverrideDeadline((minutes + 5) * 60_000L).setPersisted(true).build());
    }

    static void cancel(Context c) {
        c.getSystemService(JobScheduler.class).cancel(EVERY);
        c.getSystemService(JobScheduler.class).cancel(TURN);
    }

    @Override public boolean onStartJob(JobParameters params) {
        new Thread(() -> {
            Store store = new Store(this);
            // Two widgets may show the same Finiboo in two towns.
            Map<String, JSONObject> links = new LinkedHashMap<>();
            Map<String, Integer> who = new LinkedHashMap<>();
            for (int id : FiniWidget.ids(this)) {
                int fini = store.shown(id);
                JSONObject link = store.linkOn(id);
                if (fini == 0) continue;
                links.put(fini + ":" + Places.here(link), link);
                who.put(fini + ":" + Places.here(link), fini);
            }
            // Someone is looking: have its other towns ready too, so the next one shows at once.
            if (params.getJobId() == ONCE) for (int id : FiniWidget.ids(this)) for (JSONObject town : Places.all(store.linkOn(id))) {
                int fini = store.shown(id);
                JSONObject link = Places.in(store.linkOn(id), town.optString("value"));
                Reading old = store.reading(fini, link);
                String key = fini + ":" + Places.here(link);
                if (fini == 0 || links.containsKey(key) || (old != null && old.problem.isEmpty() && System.currentTimeMillis() - old.at < 30 * 60_000L)) continue;
                links.put(key, link);
                who.put(key, fini);
            }
            Sources sources = sources(this);
            for (String key : links.keySet()) {
                int fini = who.get(key);
                JSONObject link = links.get(key);
                Reading fresh = sources.read(link.optString("source"), config(link)), old = store.reading(fini, link);
                // One bad signal should not wipe out a good reading from earlier today.
                boolean keep = !fresh.problem.isEmpty() && old != null && old.problem.isEmpty() && fresh.at - old.at < 12 * 3600_000L;
                if (!keep) store.saveReading(fini, link, fresh);
                if (links.size() > 1) new Handler(Looper.getMainLooper()).post(() -> FiniWidget.drawAll(this));
            }
            new Handler(Looper.getMainLooper()).post(() -> {
                FiniWidget.drawAll(this);
            });
            if (params.getJobId() == EVERY && FiniWidget.ids(this).length > 0) Totals.widget(this, store);
            jobFinished(params, false);
        }, "fini-refresh").start();
        return true;
    }

    @Override public boolean onStopJob(JobParameters params) { return true; }

    static JSONObject config(JSONObject link) {
        JSONObject c = link.optJSONObject("config");
        return c == null ? new JSONObject() : c;
    }

    static Sources sources(Context c) {
        Sources.Phone phone = new Sources.Phone();
        Intent battery = c.getApplicationContext().registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        if (battery != null) {
            int scale = Math.max(1, battery.getIntExtra(BatteryManager.EXTRA_SCALE, 100));
            phone.battery = battery.getIntExtra(BatteryManager.EXTRA_LEVEL, 100) * 100 / scale;
            phone.charging = battery.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0;
        }
        Towns towns = new Towns(() -> c.getAssets().open("towns.bin"));
        boolean looking = c.getSystemService(android.os.PowerManager.class).isInteractive();
        return new Sources(Web::get, new Forecasts(new java.io.File(c.getFilesDir(), "sky"), Forecasts::web, looking, towns), towns, phone, LocalDateTime.now());
    }
}
