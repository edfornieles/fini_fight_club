package boo.fini.widget;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** What a Fini's link says right now, and how the Fini feels about it. The app and the widget both show this. */
final class Reading {
    static final String THRILLED = "thrilled", HAPPY = "happy", CALM = "calm", SAD = "sad", POORLY = "poorly", SLEEPY = "sleepy";

    String mood = CALM;
    /** What the Fini does about it, by its name in props.ts: "rain", "win", "asleep". Empty when there is nothing to do. */
    String pose = "";
    /** What it is about: "Arsenal", "Leeds". */
    String subject = "";
    /** The fact, short enough for a widget: "Beat Chelsea 2-1". */
    String headline = "";
    /** One more line of fact, for bigger spaces. */
    String detail = "";
    /** What the Fini says about it. */
    String say = "";
    /** There is something dangerous about, and the headline says what. Nobody sleeps through it, and nobody is funny about it. */
    boolean warn;
    /** clear, cloud, rain, snow, storm, fog, wind, hot, frost or tornado. Only the weather link sets it. */
    String sky = "";
    /** How long the weather has lasted: see {@link Spell}. */
    String spell = "";
    /** Recent values, oldest first, for the flowers that grow as a chart. */
    double[] series = {};
    /** Football only: the game this is about, for the scoreboard. See Game in days.ts. */
    JSONObject game;
    /** How many seconds ahead of Greenwich the clocks are there. Only the weather link knows. */
    Long ahead;
    long at;
    /** Set when the link could not be read. The mood is then calm, never sad. */
    String problem = "";

    static Reading problem(String subject, String why) {
        Reading r = new Reading();
        r.subject = subject;
        r.problem = why;
        r.headline = why;
        r.say = "I looked everywhere.";
        return r;
    }

    JSONObject json() {
        try {
            JSONArray s = new JSONArray();
            for (double v : series) s.put(v);
            return new JSONObject().put("mood", mood).put("pose", pose).put("subject", subject).put("headline", headline).put("detail", detail)
                .put("say", say).put("sky", sky).put("spell", spell).put("warn", warn).put("series", s).put("at", at).put("problem", problem).putOpt("game", game).putOpt("ahead", ahead);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    static Reading from(JSONObject o) {
        Reading r = new Reading();
        r.mood = o.optString("mood", CALM);
        r.pose = o.optString("pose");
        r.subject = o.optString("subject");
        r.headline = o.optString("headline");
        r.detail = o.optString("detail");
        r.say = o.optString("say");
        r.sky = o.optString("sky");
        r.spell = o.optString("spell");
        r.warn = o.optBoolean("warn");
        r.at = o.optLong("at");
        if (o.has("ahead")) r.ahead = o.optLong("ahead");
        r.problem = o.optString("problem");
        r.game = o.optJSONObject("game");
        JSONArray s = o.optJSONArray("series");
        if (s != null) {
            r.series = new double[s.length()];
            for (int i = 0; i < r.series.length; i++) r.series[i] = s.optDouble(i);
        }
        return r;
    }
}
