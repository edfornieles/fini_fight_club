package boo.fini.phone;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.role.RoleManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.location.Address;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.provider.Settings;
import android.net.Uri;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.widget.BaseAdapter;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.GridView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextClock;
import android.widget.TextView;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** The home screen. Hold Fini and talk; swipe up for apps. */
public final class HomeActivity extends Activity implements Voice.Ears {
    private static final int INK = 0xFF3A1F33, MIC = 1, OTHER = 2;
    private static final String[] NAMES = { "Pip", "Floss" };
    private static final int[] PICTURES = { R.drawable.pip, R.drawable.floss };

    private final ExecutorService background = Executors.newSingleThreadExecutor();
    private SharedPreferences saved;
    private Phone phone;
    private Voice voice;
    private FiniView fini;
    private TextView bubble;
    private LinearLayout choices;
    private GridView drawer;
    private List<ResolveInfo> apps = new ArrayList<>();

    /** What a "yes" would do. Anything else that's said drops it. */
    private Runnable onYes;
    /** Names on the buttons, when Fini has asked "which one?". */
    private final Map<String, Runnable> options = new LinkedHashMap<>();
    /** A sentence waiting for a permission. */
    private String retry;
    /** Set when Fini asked an open question, so the next words answer it. */
    private String asking = "";
    private int turn;

    // ── Building the screen ──

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        saved = getSharedPreferences("fini", MODE_PRIVATE);
        phone = new Phone(this);
        voice = new Voice(this, this);
        FrameLayout root = new FrameLayout(this);
        fini = new FiniView(this, PICTURES[who()]);
        fini.setContentDescription("Your Finiboo. Hold and talk, or double tap.");
        fini.setOnTouchListener(this::touched);
        fini.setOnClickListener(v -> startListening());
        root.addView(fini);

        LinearLayout top = column();
        TextClock clock = new TextClock(this), date = new TextClock(this);
        clock.setFormat12Hour("h:mm"); clock.setFormat24Hour("H:mm");
        date.setFormat12Hour("EEEE d MMMM"); date.setFormat24Hour("EEEE d MMMM");
        style(clock, 64); style(date, 18);
        bubble = new TextView(this);
        style(bubble, 22);
        bubble.setPadding(dp(24), dp(16), dp(24), dp(16));
        bubble.setBackground(pill(0xFFFFFFFF));
        bubble.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        choices = column();
        top.addView(clock); top.addView(date);
        top.addView(bubble, spaced(14)); top.addView(choices, spaced(8));
        root.addView(top, new FrameLayout.LayoutParams(-1, -2, Gravity.TOP));

        LinearLayout bottom = new LinearLayout(this);
        bottom.setGravity(Gravity.CENTER);
        for (Intent i : new Intent[] { new Intent(Intent.ACTION_DIAL), new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:")),
                new Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA), new Intent(Intent.ACTION_VIEW, Uri.parse("https://fini.boo")) }) dock(bottom, i);
        root.addView(bottom, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));

        Button more = button("•••", this::menu);
        more.setContentDescription("Finiboo settings");
        root.addView(more, new FrameLayout.LayoutParams(dp(64), dp(48), Gravity.TOP | Gravity.END));

        drawer = new GridView(this);
        drawer.setNumColumns(4);
        drawer.setClipToPadding(false);
        drawer.setBackgroundColor(0xF7FFFFFF);
        drawer.setVisibility(View.GONE);
        drawer.setAdapter(new Apps());
        drawer.setOnItemClickListener((p, v, i, id) -> { if (!phone.open(apps.get(i))) tell("That one won't open."); });
        root.addView(drawer);

        root.setOnApplyWindowInsetsListener((v, all) -> {
            Insets in = all.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            top.setPadding(dp(20), in.top + dp(28), dp(20), 0);
            bottom.setPadding(dp(12), 0, dp(12), in.bottom + dp(16));
            more.setTranslationY(in.top);
            drawer.setPadding(dp(8), in.top + dp(16), dp(8), in.bottom + dp(16));
            return all;
        });
        setContentView(root);
        getWindow().setDecorFitsSystemWindows(false);

        tell(home() ? "Hold me and talk." : "Hi, I'm " + NAMES[who()] + "! Can I live here?");
        if (!home()) option("Make " + NAMES[who()] + " my home screen", this::moveIn);
        if (Owner.is(this) && !saved.getBoolean("settled", false)) { Owner.settleIn(this); saved.edit().putBoolean("settled", true).apply(); }
        if (Intent.ACTION_ASSIST.equals(getIntent().getAction())) root.post(this::startListening);
    }

    private int who() { return Math.min(saved.getInt("fini", 0), NAMES.length - 1); }
    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    private void style(TextView t, int size) { t.setTextSize(size); t.setTextColor(INK); t.setGravity(Gravity.CENTER); t.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL)); }
    private LinearLayout column() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); l.setGravity(Gravity.CENTER_HORIZONTAL); return l; }
    private LinearLayout.LayoutParams spaced(int above) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.topMargin = dp(above); return p; }
    private GradientDrawable pill(int colour) { GradientDrawable g = new GradientDrawable(); g.setColor(colour); g.setCornerRadius(dp(28)); return g; }
    private Button button(String label, Runnable tap) {
        Button b = new Button(this);
        b.setText(label); b.setAllCaps(false); b.setStateListAnimator(null);
        style(b, 17);
        b.setBackground(pill(0xB3FFFFFF)); b.setMinHeight(dp(52)); b.setPadding(dp(20), 0, dp(20), 0);
        b.setOnClickListener(v -> tap.run());
        return b;
    }
    private void dock(LinearLayout row, Intent what) {
        ResolveInfo r = getPackageManager().resolveActivity(what, PackageManager.MATCH_DEFAULT_ONLY);
        if (r == null) return;
        ImageView icon = new ImageView(this);
        icon.setImageDrawable(r.loadIcon(getPackageManager()));
        icon.setContentDescription(r.loadLabel(getPackageManager()));
        icon.setPadding(dp(8), dp(8), dp(8), dp(8));
        Intent open = getPackageManager().getLaunchIntentForPackage(r.activityInfo.packageName);
        icon.setOnClickListener(v -> phone.go(new Intent(open != null ? open : what)));
        row.addView(icon, new LinearLayout.LayoutParams(0, dp(68), 1));
    }

    private final class Apps extends BaseAdapter {
        private final Map<String, Drawable> icons = new LinkedHashMap<>();
        @Override public int getCount() { return apps.size(); }
        @Override public Object getItem(int i) { return apps.get(i); }
        @Override public long getItemId(int i) { return i; }
        @Override public View getView(int i, View old, ViewGroup parent) {
            TextView t = old != null ? (TextView) old : new TextView(HomeActivity.this);
            ResolveInfo r = apps.get(i);
            if (old == null) { style(t, 12); t.setMaxLines(1); t.setPadding(dp(4), dp(12), dp(4), dp(12)); t.setCompoundDrawablePadding(dp(6)); }
            t.setText(r.loadLabel(getPackageManager()));
            Drawable d = icons.computeIfAbsent(r.activityInfo.packageName + "/" + r.activityInfo.name, k -> r.loadIcon(getPackageManager()));
            d.setBounds(0, 0, dp(52), dp(52));
            t.setCompoundDrawables(null, d, null, null);
            return t;
        }
    }
    private void showApps() {
        background.execute(() -> {
            List<ResolveInfo> all = phone.apps();
            runOnUiThread(() -> { apps = all; ((BaseAdapter) drawer.getAdapter()).notifyDataSetChanged(); drawer.setSelection(0); drawer.setVisibility(View.VISIBLE); });
        });
    }

    // ── Touch: hold to talk, swipe up for apps ──

    private float downX, downY;
    private long downAt;
    private boolean holding;
    private final Runnable hold = () -> { holding = true; startListening(); };

    private boolean touched(View v, MotionEvent e) {
        int slop = ViewConfiguration.get(this).getScaledTouchSlop();
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                downX = e.getX(); downY = e.getY(); downAt = SystemClock.uptimeMillis(); holding = false;
                v.postDelayed(hold, 180);
                return true;
            case MotionEvent.ACTION_MOVE:
                if (!holding && Math.hypot(e.getX() - downX, e.getY() - downY) > slop) v.removeCallbacks(hold);
                return true;
            case MotionEvent.ACTION_UP:
                v.removeCallbacks(hold);
                if (holding) { if (SystemClock.uptimeMillis() - downAt > 700) voice.enough(); } // a short press keeps listening until they stop
                else if (downY - e.getY() > dp(60)) showApps();
                else if (Math.hypot(e.getX() - downX, e.getY() - downY) <= slop) v.performClick();
                return true;
            case MotionEvent.ACTION_CANCEL:
                v.removeCallbacks(hold);
                if (holding) voice.stop();
                return true;
            default: return true;
        }
    }

    // ── Talking ──

    /** Show it, without a sound. */
    private void tell(String words) { bubble.setText(words); }
    private void say(String words) { say(words, null); }
    private void say(String words, Runnable then) { tell(words); voice.say(words, then); }
    /** Say it and listen for the answer. */
    private void ask(String words) { fini.feel(FiniView.Mood.IDLE); int t = turn; say(words, () -> { if (t == turn && hasWindowFocus()) { fini.feel(FiniView.Mood.LISTENING); voice.listen(); } }); }
    private void done(String words) { fini.feel(FiniView.Mood.HAPPY); say(words); }
    private void sorry(String words) { fini.feel(FiniView.Mood.IDLE); say(words); }

    private void option(String label, Runnable pick) { options.put(label, pick); choices.addView(button(label, () -> { voice.hush(); pick.run(); }), spaced(8)); }
    private void clear() { onYes = null; options.clear(); choices.removeAllViews(); asking = ""; turn++; }
    private void yesOrNo(String question, Runnable yes) {
        clear();
        onYes = yes;
        option("Yes", () -> { clear(); yes.run(); });
        option("No", () -> { clear(); sorry("OK, I won't."); });
        ask(question);
    }

    private void startListening() {
        if (!phone.may(Manifest.permission.RECORD_AUDIO)) { requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, MIC); return; }
        tell("I'm listening…");
        fini.feel(FiniView.Mood.LISTENING);
        voice.listen();
    }
    @Override public void hearing(String soFar) { tell(soFar + "…"); }
    @Override public void missed(String say) { fini.feel(FiniView.Mood.IDLE); tell(say == null ? "Hold me and talk." : say); }

    @Override public void heard(String said) {
        tell(said);
        Calendar now = Calendar.getInstance();
        Command c = Command.parse(said, now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE));
        if (onYes != null && c.kind == Command.Kind.YES) { Runnable yes = onYes; clear(); yes.run(); return; }
        if (c.kind == Command.Kind.NO) { clear(); sorry("OK."); return; }
        if (onYes == null && !options.isEmpty()) { // "which Sam?"
            String want = Names.plain(said);
            Runnable only = null;
            int hits = 0;
            for (Map.Entry<String, Runnable> o : options.entrySet()) if ((" " + Names.plain(o.getKey()) + " ").contains(" " + want + " ")) { only = o.getValue(); hits++; }
            if (hits == 1) { only.run(); return; }
        }
        String question = asking;
        clear();
        if (!question.isEmpty() && c.kind == Command.Kind.UNKNOWN) c = Command.parse(question + said, 0);
        run(c, said);
    }

    /** True if allowed. If not, asks, and tries the sentence again after. */
    private boolean need(String permission, String said) {
        if (phone.may(permission)) return true;
        retry = said;
        requestPermissions(new String[] { permission }, OTHER);
        return false;
    }
    @Override public void onRequestPermissionsResult(int code, String[] asked, int[] got) {
        boolean yes = got.length > 0 && got[0] == PackageManager.PERMISSION_GRANTED;
        String again = retry;
        retry = null;
        if (code == MIC) { if (yes) startListening(); else tell("I can't hear you without the microphone."); }
        else if (yes && again != null) heard(again);
        else sorry("OK. I can't do that one without your permission.");
    }

    // ── Doing ──

    private void run(Command c, String said) {
        switch (c.kind) {
            case PLAY: if (phone.play(c.rest)) done("Playing " + c.rest + "."); else sorry("I can't find a music app."); break;
            case RESUME: quietly(KeyEvent.KEYCODE_MEDIA_PLAY); break;
            case PAUSE: quietly(KeyEvent.KEYCODE_MEDIA_PAUSE); break;
            case NEXT: quietly(KeyEvent.KEYCODE_MEDIA_NEXT); break;
            case BACK: quietly(KeyEvent.KEYCODE_MEDIA_PREVIOUS); break;
            case LOUDER: case QUIETER: phone.volume(c.kind == Command.Kind.LOUDER); fini.feel(FiniView.Mood.HAPPY); tell("OK."); break;
            case CALL: call(c.rest, said); break;
            case TEXT: case WHATSAPP: write(c, said); break;
            case READ: read(); break;
            case REPLY: reply(c.rest); break;
            case TAXI: taxi(c.rest); break;
            case ALARM: if (phone.alarm(c.number)) done("Alarm set for " + clock(c.number) + "."); else sorry("I can't find a clock app."); break;
            case TIMER: if (phone.timer(c.number)) done("Timer started."); else sorry("I can't find a clock app."); break;
            case TORCH_ON: case TORCH_OFF: if (phone.torch(c.kind == Command.Kind.TORCH_ON)) { fini.feel(FiniView.Mood.HAPPY); tell("OK."); } else sorry("I can't reach the torch."); break;
            case OPEN: {
                ResolveInfo r = phone.app(c.rest);
                if (r == null || !phone.open(r)) sorry("I can't find an app called " + c.rest + ".");
                break;
            }
            default: sorry("I don't know how to do that yet.");
        }
    }
    private void quietly(int key) { phone.key(key); fini.feel(FiniView.Mood.HAPPY); tell("OK."); }
    static String clock(int m) {
        int h = m / 60, min = m % 60;
        if (m == 0) return "midnight";
        if (m == 720) return "noon";
        return (h % 12 == 0 ? 12 : h % 12) + (min == 0 ? "" : String.format(Locale.UK, ":%02d", min)) + (h < 12 ? " in the morning" : h < 18 ? " in the afternoon" : " in the evening");
    }

    private interface Then { void with(Phone.Person p, String words); }

    /** Finds who was meant, asking if there's more than one. */
    private void find(String rest, boolean nameOnly, Then then) {
        fini.feel(FiniView.Mood.THINKING);
        int t = turn;
        background.execute(() -> {
            List<Phone.Person> people = phone.people();
            List<String> names = new ArrayList<>();
            for (Phone.Person p : people) names.add(p.name);
            Names n = Names.find(rest, names);
            runOnUiThread(() -> {
                if (t != turn || isDestroyed()) return;
                if (n.who.isEmpty() || nameOnly && !n.message.isEmpty()) { sorry("I can't find " + (nameOnly ? rest : "that person") + " in your contacts."); return; }
                if (n.who.size() == 1) { then.with(people.get(n.who.get(0)), n.message); return; }
                for (int i : n.who.subList(0, Math.min(5, n.who.size()))) {
                    Phone.Person p = people.get(i);
                    option(options.containsKey(p.name) ? p.name + " " + p.number : p.name, () -> { clear(); then.with(p, n.message); });
                }
                ask("Which one?");
            });
        });
    }
    private void call(String who, String said) {
        if (who.matches("[\\d +()-]{3,}")) { if (phone.dial(who)) tell("Check the number, then press call."); else sorry("This phone can't make calls."); return; }
        if (!need(Manifest.permission.READ_CONTACTS, said) || !need(Manifest.permission.CALL_PHONE, said)) return;
        find(who, true, (p, x) -> {
            int t = turn;
            say("Calling " + p.name + ".", () -> { if (t == turn && !phone.call(p)) sorry("The call didn't go through."); });
            option("Stop", () -> { clear(); sorry("OK."); });
        });
    }
    private void write(Command c, String said) {
        boolean app = c.kind == Command.Kind.WHATSAPP;
        if (!need(Manifest.permission.READ_CONTACTS, said) || !app && !need(Manifest.permission.SEND_SMS, said)) return;
        find(c.rest, false, (p, words) -> {
            if (words.isEmpty()) { asking = (app ? "whatsapp " : "text ") + p.name + " "; ask("What shall I tell " + p.name + "?"); return; }
            if (app) { if (phone.whatsApp(p, words)) tell("Press send when you're happy."); else sorry("I can't open WhatsApp for " + p.name + "."); return; }
            yesOrNo("Text " + p.name + ": " + words + ". Send it?", () -> {
                fini.feel(FiniView.Mood.THINKING);
                tell("Sending…");
                phone.text(p, words, ok -> { if (isDestroyed()) return; if (ok) done("Sent."); else sorry("It didn't send."); });
            });
        });
    }

    private boolean seesMessages() {
        if (Messages.on) return true;
        option("Let me see messages", () -> { clear(); phone.go(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)); });
        sorry("I can't see your messages. You can let me.");
        return false;
    }
    private void read() {
        if (!seesMessages()) return;
        Messages.Message m = Messages.latest;
        if (m == null) sorry("There's nothing new."); else say(m.from + " said: " + m.text);
    }
    private void reply(String words) {
        if (!seesMessages()) return;
        Messages.Message m = Messages.latest; // held on to, so a newer message can't swap who this goes to
        if (m == null) { sorry("There's nothing to reply to."); return; }
        if (words.isEmpty()) { asking = "reply that "; ask("What shall I tell " + m.from + "?"); return; }
        String neat = words.substring(0, 1).toUpperCase(Locale.ROOT) + words.substring(1);
        yesOrNo("Reply to " + m.from + ": " + neat + ". Send it?", () -> { if (m.reply(this, neat)) done("Sent."); else sorry("It's too late to reply from here."); });
    }

    private void taxi(String where) {
        if (where.isEmpty()) { asking = "take me to "; ask("Where to?"); return; }
        if (where.matches("(?i)(?:my )?home")) { asking = "take me to "; ask("What's the address?"); return; }
        fini.feel(FiniView.Mood.THINKING);
        int t = turn;
        background.execute(() -> {
            Address found = null;
            boolean broken = false;
            try { found = phone.place(where); } catch (IOException | IllegalArgumentException e) { broken = true; }
            Address to = found;
            String problem = broken ? "I couldn't look that up. Are we online?" : to == null ? "I can't find " + where + ". Try the full address." : null;
            runOnUiThread(() -> {
                if (t != turn || isDestroyed()) return;
                if (problem != null) { sorry(problem); return; }
                yesOrNo("To " + to.getAddressLine(0) + "?", () -> { if (phone.uber(to)) tell("Check the price, then confirm in Uber."); else sorry("I can't open Uber."); });
            });
        });
    }

    // ── Living here ──

    private boolean home() { return getSystemService(RoleManager.class).isRoleHeld(RoleManager.ROLE_HOME); }
    private void moveIn() {
        clear();
        RoleManager r = getSystemService(RoleManager.class);
        if (r.isRoleAvailable(RoleManager.ROLE_HOME)) startActivityForResult(r.createRequestRoleIntent(RoleManager.ROLE_HOME), 1);
        else phone.go(new Intent(Settings.ACTION_HOME_SETTINGS));
    }
    @Override protected void onActivityResult(int code, int result, Intent data) { if (home()) done("I live here now! Hold me and talk."); else tell("Maybe later. Hold me and talk."); }

    private void menu() {
        Map<String, Runnable> m = new LinkedHashMap<>();
        int other = (who() + 1) % NAMES.length;
        m.put("Swap to " + NAMES[other], () -> { saved.edit().putInt("fini", other).apply(); fini.show(PICTURES[other]); done("Hi, I'm " + NAMES[other] + "!"); });
        m.put("Hold the power button to talk", () -> phone.go(new Intent(Settings.ACTION_VOICE_INPUT_SETTINGS)));
        m.put("Let Finiboo read out messages", () -> phone.go(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)));
        if (!home()) m.put("Make Finiboo my home screen", this::moveIn);
        else if (!Owner.is(this)) m.put("Give me my old home screen back", () -> phone.go(new Intent(Settings.ACTION_HOME_SETTINGS)));
        if (Owner.is(this)) m.put("Stop this being a Finiboo phone", () -> new AlertDialog.Builder(this).setMessage("This hands the whole phone back. To undo it you'd have to wipe the phone and use a computer.")
            .setPositiveButton("Hand it back", (d, w) -> { Owner.letGo(this); saved.edit().remove("settled").apply(); sorry("It's all yours again."); }).setNegativeButton("Stay", null).show());
        String[] labels = m.keySet().toArray(new String[0]);
        new AlertDialog.Builder(this).setItems(labels, (d, i) -> m.get(labels[i]).run()).show();
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        drawer.setVisibility(View.GONE);
        if (Intent.ACTION_ASSIST.equals(i.getAction())) fini.post(this::startListening);
    }
    @Override protected void onStart() {
        super.onStart();
        Messages.watcher = m -> { if (onYes == null && options.isEmpty() && asking.isEmpty()) { fini.feel(FiniView.Mood.HAPPY); tell(m.from + " sent a message. Ask me what they said."); } };
    }
    @Override protected void onStop() { super.onStop(); Messages.watcher = null; voice.stop(); clear(); fini.feel(FiniView.Mood.IDLE); }
    @Override protected void onDestroy() { super.onDestroy(); voice.close(); background.shutdown(); }
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { drawer.setVisibility(View.GONE); } // a home screen has nowhere to go back to
}
