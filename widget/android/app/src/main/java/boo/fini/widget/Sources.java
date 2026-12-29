package boo.fini.widget;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Everything a Fini can be linked to. Each link turns something in the world into a {@link Reading}.
 * No Android classes in here, so all of it can be tested on a computer.
 */
final class Sources {
    interface Http { String get(String url) throws IOException; }

    /** The phone's own battery, passed in by whoever is asking. */
    static final class Phone {
        int battery = 100;
        boolean charging;
    }

    /** The weather, in the shape forecast.ts uses. See {@link Forecasts}. */
    interface Sky { JSONObject forecast(double lat, double lon, int past, int ahead, Instant now) throws IOException, JSONException; }

    private final Http http;
    private final Sky sky;
    private final Towns towns;
    private final Phone phone;
    private final LocalDateTime now;

    Sources(Http http, Sky sky, Towns towns, Phone phone, LocalDateTime now) {
        this.http = http;
        this.sky = sky;
        this.towns = towns;
        this.phone = phone;
        this.now = now;
    }

    Reading read(String source, JSONObject config) {
        Reading r;
        try {
            switch (source) {
                case "weather": r = weather(config); break;
                case "football": r = football(config); break;
                case "company": r = company(config); break;
                case "coin": r = coin(config); break;
                case "investments": r = investments(config); break;
                case "steam": r = steam(config); break;
                case "chess": r = chess(config); break;
                case "battery": r = battery(); break;
                case "countdown": r = countdown(config); break;
                default: r = daylight();
            }
        } catch (IOException | JSONException | DateTimeException e) {
            r = Reading.problem(config.optString("label"), "Couldn't check just now");
            r.say = "I can't see it from here. I'll keep trying.";
        }
        r.at = now.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
        return r;
    }

    /** What the chat asks (forecast.ts). It asks in Open-Meteo's words, which only the simulator really sends there. Here Norway's
     *  forecast and the app's own list of towns answer, and anything else is turned away. */
    JSONObject look(String url) throws IOException, JSONException {
        boolean town = url.startsWith("https://geocoding-api.open-meteo.com/v1/search?");
        if (!town && !url.startsWith("https://api.open-meteo.com/v1/forecast?")) throw new IOException("not a forecast");
        if (town) return new JSONObject().put("results", towns.search(asked(url, "name"), Integer.parseInt(asked(url, "count"))));
        return sky.forecast(Double.parseDouble(asked(url, "latitude")), Double.parseDouble(asked(url, "longitude")), 1, Integer.parseInt(asked(url, "forecast_days")), instant());
    }

    private static String asked(String url, String key) throws IOException {
        Matcher m = Pattern.compile("[?&]" + key + "=([^&]*)").matcher(url);
        if (!m.find()) throw new IOException("no " + key);
        return java.net.URLDecoder.decode(m.group(1), "UTF-8");
    }

    private Instant instant() { return now.atZone(ZoneId.systemDefault()).toInstant(); }

    /** Suggestions while typing. Each has "value" (saved), "label" (shown) and "detail". */
    JSONArray search(String source, String q) throws IOException, JSONException {
        JSONArray out = new JSONArray();
        if (q.trim().length() < 2) return out;
        if (source.equals("weather")) {
            JSONArray places = towns.search(q, 6);
            for (int i = 0; i < places.length(); i++) {
                JSONObject p = places.getJSONObject(i);
                String where = p.getString("name").equals(p.optString("country")) ? "" : join(", ", p.optString("admin1"), p.optString("country"));
                out.put(new JSONObject().put("value", p.getDouble("latitude") + "," + p.getDouble("longitude")).put("label", p.getString("name")).put("detail", where));
            }
        } else if (source.equals("football")) {
            for (Sport s : Sport.values()) {
                JSONArray teams = s.followed ? json(SPORTS + "v1/search/?limit=8&sport=" + s.path() + "&q=" + enc(q)).optJSONArray("teams") : null;
                for (int i = 0, some = 0; teams != null && i < teams.length() && some < 6; i++) {
                    JSONObject t = teams.getJSONObject(i);
                    if (REST.matcher(t.optString("name")).find()) continue;
                    some++;
                    out.put(new JSONObject().put("sport", s.name()).put("value", t.getString("slug")).put("label", clean(t.getString("name"))));
                }
            }
        } else if (source.equals("company") || source.equals("investments")) {
            JSONArray quotes = json("https://query1.finance.yahoo.com/v1/finance/search?newsCount=0&quotesCount=12&q=" + enc(q)).optJSONArray("quotes");
            for (int i = 0; quotes != null && i < quotes.length() && out.length() < 6; i++) {
                JSONObject t = quotes.getJSONObject(i);
                String name = t.optString("shortname", t.optString("longname", t.optString("symbol")));
                if (!tradable(t.optString("quoteType"), source.equals("investments"), name + " " + t.optString("longname"))) continue;
                out.put(new JSONObject().put("value", t.getString("symbol")).put("label", name).put("detail", join(" · ", t.optString("symbol"), t.optString("exchDisp"))));
            }
        }
        return out;
    }

    private static final Pattern COINS = Pattern.compile("crypto|bitcoin|ethereum|\\bether\\b|solana|dogecoin|litecoin|\\bxrp\\b|blockchain|stablecoin", Pattern.CASE_INSENSITIVE);

    /** Shares and funds only, and none that are really coins in disguise. */
    static boolean tradable(String type, boolean fundsToo, String name) {
        if (COINS.matcher(name).find()) return false;
        return type.equals("EQUITY") || (fundsToo && (type.equals("ETF") || type.equals("MUTUALFUND")));
    }

    // ---------------------------------------------------------------- weather

    private Reading weather(JSONObject c) throws IOException, JSONException {
        String place = c.optString("label");
        double[] spot = Sun.town(c.optString("value"));
        if (spot == null) return Reading.problem(place, "Pick a town or city");
        JSONObject w = sky.forecast(spot[0], spot[1], Spell.PAST, 7, instant());
        JSONObject current = w.getJSONObject("current"), daily = w.getJSONObject("daily");
        int temp = (int) Math.round(current.getDouble("temperature_2m"));
        Reading r = new Reading();
        r.subject = place;
        if (w.has("utc_offset_seconds")) r.ahead = w.getLong("utc_offset_seconds");
        r.sky = windy(sky(current.getInt("weather_code")), current.optDouble("wind_speed_10m", 0), current.optDouble("wind_gusts_10m", 0));
        int today = Math.max(0, daily.getJSONArray("weather_code").length() - 7);
        boolean dark = Sun.dark(Sun.part(now, Sun.town(c.optString("value"))));
        String word;
        switch (r.sky) {
            case "storm": word = "Stormy"; r.pose = "storm"; r.mood = Reading.POORLY; r.say = "There's a storm. Hold my paw."; break;
            case "snow": word = "Snowing"; r.pose = "snow"; r.mood = Reading.THRILLED; r.say = "SNOW! Put your boots on!"; break;
            case "rain": word = "Raining"; r.pose = "rain"; r.mood = Reading.HAPPY; r.say = "It's raining! I found a leaf AND a puddle!"; break;
            case "fog": word = "Foggy"; r.pose = "fog"; r.mood = Reading.CALM; r.say = "Hello? Is that you, or a bush?"; break;
            case "wind": word = "Windy"; r.pose = "wind"; r.mood = Reading.HAPPY; r.say = "Hold on to your hat! And your sandwiches!"; break;
            case "cloud": word = "Cloudy"; r.pose = "toast"; r.mood = Reading.CALM; r.say = "I found a cloud shaped like toast."; break;
            default: word = "Clear"; r.pose = dark ? "evening" : "sun"; r.mood = Reading.HAPPY; r.say = "What a sky! Everybody out!";
        }
        if (temp <= 0 && !r.sky.equals("snow")) { r.mood = Reading.CALM; r.pose = "cold"; r.say = "It's freezing. Can I live in your sleeve?"; }
        else if (temp >= 30) { r.mood = Reading.CALM; r.pose = "hot"; r.say = "Too hot. I am mostly soup."; }
        else if (!dark || !r.sky.equals("clear")) remember(r, Spell.of(daily, today, r.sky)); // nobody is tired of the sun at midnight
        r.sky = felt(r.sky, temp, dark);
        r.headline = word + ", " + temp + "°C";
        JSONArray highs = daily.getJSONArray("temperature_2m_max"), codes = daily.getJSONArray("weather_code");
        r.series = java.util.Arrays.copyOfRange(numbers(highs), Math.min(today, numbers(highs).length), numbers(highs).length);
        if (highs.length() > today + 1) r.detail = "Tomorrow: " + skyWord(sky(codes.getInt(today + 1))) + ", " + Math.round(highs.getDouble(today + 1)) + "°C";
        warn(r, spot[0], spot[1], w.optString("timezone"), current.optDouble("wind_gusts_10m", 0), current.optBoolean("gusts_guessed") ? current.optDouble("wind_speed_10m", 0) : 0);
        return r;
    }

    /** Serious weather takes over from the rest of the news. Official warnings where there are any, and very strong wind everywhere. */
    private void warn(Reading r, double lat, double lon, String zone, double gusts, double wind) {
        Instant now = this.now.atZone(ZoneId.systemDefault()).toInstant();
        Warning w = null;
        if (Warning.covers(lat, lon)) try {
            w = Warning.worst(json(Warning.url(lat, lon)), now);
        } catch (IOException | JSONException e) { /* the ordinary weather is still worth having */ }
        if (w == null && gusts < DANGEROUS) return;
        r.warn = true;
        r.spell = "";
        r.mood = Reading.POORLY;
        r.pose = "storm";
        if (w != null) {
            if (w.tornado()) r.sky = "tornado";
            r.headline = w.what;
            r.detail = w.until(now, zone) + ". Follow the National Weather Service.";
            r.say = "This one's real. Please listen to the weather service, not to me.";
        } else {
            r.sky = r.sky.equals("storm") ? "storm" : r.sky.equals("rain") || r.sky.equals("snow") ? r.sky : "wind";
            if (!r.sky.equals("storm")) r.pose = r.sky.equals("wind") ? "wind" : r.sky;
            r.headline = "Very strong wind";
            r.detail = (wind > 0 ? "Wind of " + Math.round(wind) : "Gusts of " + Math.round(gusts)) + " km/h. Check your local weather warnings.";
            r.say = "That's a LOT of wind. Please check the warnings.";
        }
    }
    /** Gusts in km/h that bring down branches and slates. */
    private static final double DANGEROUS = 90;

    /** How it feels about today depends on the days before. Fed up is funny, never miserable. */
    private static void remember(Reading r, Spell s) {
        r.spell = s.kind;
        boolean wet = r.sky.equals("rain"), snow = r.sky.equals("snow");
        switch (s.kind) {
            case "long":
                r.mood = Reading.CALM;
                r.say = wet ? "Rain, day " + s.days + ". Even my ears are wrinkly." : snow ? "Snow, day " + s.days + ". My boots need boots." : "Sun, day " + s.days + ". I am mostly toast.";
                break;
            case "rainbow": r.mood = Reading.THRILLED; r.say = "SUN! After " + s.days + " days of rain! EVERYBODY OUT!"; break;
            case "over": r.mood = Reading.THRILLED; r.say = wet ? "RAIN! At last! The flowers are cheering!" : "Is that... the SUN? I'd forgotten its face!"; break;
            case "first": r.mood = Reading.THRILLED; r.say = "The first snow! It's here! Boots! BOOTS!"; break;
            default:
        }
    }

    /** WMO weather codes, https://open-meteo.com/en/docs */
    static String sky(int code) {
        if (code >= 95) return "storm";
        if ((code >= 71 && code <= 77) || code == 85 || code == 86) return "snow";
        if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
        if (code == 45 || code == 48) return "fog";
        if (code == 2 || code == 3) return "cloud";
        return "clear";
    }

    /** Rain, snow and fog come first; otherwise a fresh wind (umbrellas are hard work, 38 km/h) or strong gusts are what you'd notice. */
    static String windy(String sky, double wind, double gusts) {
        return (sky.equals("clear") || sky.equals("cloud")) && (wind >= 38 || gusts >= 60) ? "wind" : sky;
    }

    /** Under a clear sky, great heat and hard frost are weathers of their own. On a hot night there are only stars. */
    static String felt(String sky, int temp, boolean dark) {
        return !sky.equals("clear") ? sky : temp <= 0 ? "frost" : temp >= 30 && !dark ? "hot" : sky;
    }

    private static String skyWord(String sky) {
        switch (sky) {
            case "storm": return "storms";
            case "snow": return "snow";
            case "rain": return "rain";
            case "fog": return "fog";
            case "cloud": return "cloud";
            default: return "clear";
        }
    }

    // ----------------------------------------------------------------- a team

    /** SportScore. Free for a small app that shows "Data by SportScore" wherever the scores are: https://sportscore.com/developers/terms/ */
    private static final String SPORTS = "https://sportscore.com/api/";
    /** Youth sides and second teams, when all that was typed is the club's name. */
    private static final Pattern REST = Pattern.compile("\\bU\\d\\d\\b|\\(R\\)|\\b(XI|Reserves?|Youth|II|B)$", Pattern.CASE_INSENSITIVE);

    /** The ones with a ground of their own in the app. The names are sports.ts's, and so are the numbers and words. */
    enum Sport {
        soccer("Soccer", 3, 120, "Full time", "Kick-off"), gridiron("American Football", 17, 210, "Final", "Kickoff"), basketball("Basketball", 20, 165, "Final", "Tip-off"),
        baseball("Baseball", 6, 210, "Final", "First pitch"), hockey("Ice Hockey", 4, 180, "Final", "Puck drop");
        /** Whether there are scores for it. The other three have a ground, and wait for a feed we may use. */
        final boolean followed = name().equals("soccer") || name().equals("basketball");
        String path() { return this == soccer ? "football" : name(); }
        /** What it is called, what it says at the end, and what the start is. */
        final String called, over, begins;
        /** Won or lost by this many is a big one. How long a game is on for, in minutes, breaks and all. */
        final int big, minutes;
        Sport(String called, int big, int minutes, String over, String begins) { this.called = called; this.big = big; this.minutes = minutes; this.over = over; this.begins = begins; }
        /** Football, for teams picked before there were others. */
        static Sport of(String name) {
            for (Sport s : values()) if (s.name().equals(name)) return s;
            return soccer;
        }
    }
    /** What is being read just now. */
    private Sport sport = Sport.soccer;

    private Reading football(JSONObject c) throws IOException, JSONException {
        String id = c.optString("value"), team = c.optString("label");
        if (id.isEmpty()) return Reading.problem(team, "Pick a team");
        sport = Sport.of(c.optString("sport"));
        if (!sport.followed) return Reading.problem(team, "No " + sport.called.toLowerCase(Locale.ROOT) + " scores just now");
        if (id.matches("\\d+")) id = slug(team); // picked by its number, from our own list or an older app
        List<JSONObject> all = new ArrayList<>();
        games(all, id, json(SPORTS + "widget/team/?limit=20&sport=" + sport.path() + "&slug=" + enc(id)).optJSONArray("matches"));
        all.sort((a, b) -> starts(a).compareTo(starts(b)));

        // Where we are among them: the last one with a score, one going on now, one that has ended without a score yet, and the next.
        JSONObject last = null, live = null, waiting = null, next = null;
        StringBuilder form = new StringBuilder();
        for (JSONObject g : all) {
            if (over(g) && scored(g)) {
                last = g;
                int by = goals(g, id, true) - goals(g, id, false);
                form.append(by > 0 ? 'W' : by < 0 ? 'L' : 'D');
            } else if (on(g)) live = g;
            else if (over(g)) waiting = g;
            else if (next == null) next = g;
        }
        if (waiting != null && (age(waiting) > 1 || (last != null && starts(last).isAfter(starts(waiting))))) waiting = null;
        long nights = next == null ? -1 : -age(next), since = last == null ? Long.MAX_VALUE : age(last);
        boolean today = nights == 0 && since != 0;

        Reading r = new Reading();
        r.subject = team;
        if (next != null) r.detail = "Next: " + foe(next, id) + day(", ", starts(next).toLocalDate());
        JSONObject board = next;
        if (live != null) {
            board = live;
            r.pose = "playing";
            r.mood = Reading.HAPPY;
            r.headline = "Playing " + foe(live, id) + " now";
            r.detail = sport == Sport.soccer ? "Score at full time" : "Score when it's over";
            r.say = "I can't look. Tell me. No, don't.";
            if (told(live)) { // it is about a minute behind, and a widget looks again only every half hour: so say when it was
                int us = goals(live, id, true), them = goals(live, id, false);
                String minute = live.optString("live_minute");
                r.headline = us + "-" + them + (us > them ? " up against " : us < them ? " down to " : " with ") + foe(live, id);
                r.detail = minute.matches("[1-9]\\d{0,2}") && sport == Sport.soccer ? "After " + minute + (minute.equals("1") ? " minute" : " minutes") : "Still playing";
                if (us != them) r.mood = us > them ? Reading.HAPPY : Reading.SAD;
                if (us != them) r.say = us > them ? "We're WINNING! Shh. Don't scare it off." : "We can still do this. I'm wearing both scarves.";
            }
        } else if (waiting != null) {
            board = waiting;
            r.pose = "match";
            r.headline = sport.over;
            r.detail = "Waiting for the score against " + foe(waiting, id);
            r.say = "It's finished! Has anyone got the score?";
        } else if (today) {
            r.pose = "matchday";
            r.mood = Reading.THRILLED;
            r.headline = foe(next, id) + " today";
            r.detail = sport.begins + " " + starts(next).format(DateTimeFormatter.ofPattern("HH:mm"));
            r.say = "IT'S TODAY! I've got my scarf on. Both ends.";
        } else if (last == null || since >= 14) { // nothing worth remembering: it is about the next one, if there is one
            boolean soon = nights >= 0 && nights <= 21;
            if (soon) r.pose = "match"; else r.pose = "rest";
            r.headline = next == null ? "No games just now" : "Next: " + foe(next, id);
            r.detail = next == null ? "" : day("", starts(next).toLocalDate()) + starts(next).format(DateTimeFormatter.ofPattern(", HH:mm"));
            r.say = soon ? "I'm knitting a scarf while we wait." : "Just me and the ball. It's a good listener.";
            if (next == null) board = null;
        } else {
            board = last;
            int us = goals(last, id, true), them = goals(last, id, false);
            r.headline = result(last, id);
            if (us > them) {
                boolean big = us - them >= sport.big;
                r.mood = big ? Reading.THRILLED : Reading.HAPPY;
                r.pose = big ? "bigwin" : "win";
                r.say = big ? (sport == Sport.soccer || sport == Sport.hockey ? us + " goals!" : "By " + (us - them) + "!") + " I've lost my voice!" : "We WON! I'm doing a lap of the garden!";
            } else if (us < them) {
                boolean big = them - us >= sport.big;
                r.mood = big ? Reading.POORLY : Reading.SAD;
                r.pose = big ? "bigloss" : "loss";
                r.say = big ? "Let's never speak of it." : "We lost. I need a minute. And a snack.";
            } else {
                r.pose = "draw";
                r.say = "A draw. I don't know what to do with my face.";
            }
            if (since >= 4) { // An old result should not keep a Fini sad for a week.
                r.mood = Reading.CALM;
                r.pose = "match";
                r.say = next == null ? "I'm knitting a scarf while we wait." : "Practising my chants for " + foe(next, id) + ".";
                if (next != null) board = next;
            }
        }
        r.game = new JSONObject().put("kind", r.pose).put("us", team).put("foe", board == null ? "" : foe(board, id)).put("home", board == null || id.equals(board.optString("home_slug")))
            .put("score", board != null && (board == last || (board == live && told(live))) ? new JSONArray().put(goals(board, id, true)).put(goals(board, id, false)) : JSONObject.NULL)
            .put("kick", millis(board)).put("next", millis(next)).put("sleeps", nights).put("form", form.substring(Math.max(0, form.length() - 5)))
            .put("colours", colours(c.optString("colours"))).put("sport", sport.name());
        return r;
    }

    /** The team's name in its address there. The first club by that name is the men's first team, unless they typed something else. */
    private String slug(String team) throws IOException, JSONException {
        JSONArray found = search("football", team);
        String first = "";
        for (int i = 0; i < found.length(); i++) {
            JSONObject t = found.getJSONObject(i);
            if (!t.getString("sport").equals(sport.name())) continue;
            if (Towns.bald(t.getString("label")).equals(Towns.bald(team))) return t.getString("value");
            if (first.isEmpty()) first = t.getString("value");
        }
        if (first.isEmpty()) throw new IOException("no such team");
        return first;
    }

    /** Adds the ones that are really happening, once each. */
    private static void games(List<JSONObject> all, String id, JSONArray some) {
        for (int i = 0; some != null && i < some.length(); i++) {
            JSONObject g = some.optJSONObject(i);
            if (g == null || !(id.equals(g.optString("home_slug")) || id.equals(g.optString("away_slug"))) || starts(g) == LocalDateTime.MIN || status(g).matches("postponed|cancelled|abandoned|interrupted")) continue;
            boolean known = false;
            for (JSONObject x : all) if (!g.optString("url").isEmpty() && g.optString("url").equals(x.optString("url"))) known = true;
            if (!known) all.add(g);
        }
    }

    private static String status(JSONObject g) { return g.optString("status").trim().toLowerCase(Locale.ROOT); }

    /** When it starts on this phone's clock, or MIN when nobody has said. */
    private static LocalDateTime starts(JSONObject g) {
        try { return java.time.OffsetDateTime.parse(g.optString("time")).atZoneSameInstant(ZoneId.systemDefault()).toLocalDateTime(); } catch (DateTimeException e) { return LocalDateTime.MIN; }
    }

    private static long millis(JSONObject g) { return g == null ? 0 : starts(g).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli(); }

    private static boolean scored(JSONObject g) { return isGoals(g, "home_score") && isGoals(g, "away_score"); }

    private static boolean isGoals(JSONObject g, String key) { return !g.isNull(key) && g.optString(key).matches("\\d+"); }

    private static int goals(JSONObject g, String id, boolean ours) { return g.optInt(id.equals(g.optString("home_slug")) == ours ? "home_score" : "away_score"); }

    private static boolean ended(JSONObject g) { return status(g).equals("finished"); }

    private static boolean told(JSONObject g) { return status(g).equals("live") && scored(g); }

    /** Going on now, as far as the clock can tell. Extra time and penalties can take another hour, when they say it is still live. */
    private boolean on(JSONObject g) { return !ended(g) && !now.isBefore(starts(g)) && now.isBefore(starts(g).plusMinutes(sport.minutes + (status(g).equals("live") ? 60 : 0))); }

    private boolean over(JSONObject g) { return ended(g) || (!on(g) && !now.isBefore(starts(g).plusMinutes(sport.minutes))); }

    private static String result(JSONObject g, String id) {
        int us = goals(g, id, true), them = goals(g, id, false);
        return (us > them ? "Beat " : us < them ? "Lost to " : "Drew with ") + foe(g, id) + " " + us + "-" + them;
    }

    /** Two colours to paint a ground in, from "#ef0107,#ffffff". Ours when there are none, and never two that look the same. */
    static JSONArray colours(String two) {
        String[] c = two.split(",");
        String a = c.length > 0 && c[0].matches("#[0-9a-fA-F]{6}") ? c[0].toLowerCase(Locale.ROOT) : "#e5395c", b = c.length > 1 && c[1].matches("#[0-9a-fA-F]{6}") ? c[1].toLowerCase(Locale.ROOT) : "#ffffff";
        int apart = 0;
        for (int i = 1; i < 7; i += 2) apart += Math.abs(Integer.parseInt(a.substring(i, i + 2), 16) - Integer.parseInt(b.substring(i, i + 2), 16));
        if (apart < 120) {
            int light = 0;
            for (int i = 1; i < 7; i += 2) light += Integer.parseInt(a.substring(i, i + 2), 16);
            b = light > 480 ? "#33415c" : "#ffffff";
        }
        return new JSONArray().put(a).put(b);
    }

    private static String foe(JSONObject game, String id) {
        return clean(game.optString(id.equals(game.optString("home_slug")) ? "away" : "home", "someone"));
    }

    /** Days since it was played. Below 0: days until it is. */
    private long age(JSONObject game) { return ChronoUnit.DAYS.between(starts(game).toLocalDate(), now.toLocalDate()); }

    private static String day(String before, LocalDate date) { return before + date.format(DateTimeFormatter.ofPattern("EEE d MMM", Locale.UK)); }

    // ------------------------------------------------- companies, investments

    private static final class Quote {
        double price, before;
        String currency = "";
        double[] closes = {};
        /** The day this price is from, when that isn't today where it is traded: a weekend, or before the doors open. */
        LocalDate old;
        double change() { return before == 0 ? 0 : (price / before - 1) * 100; }
    }

    private Quote quote(String symbol) throws IOException, JSONException {
        JSONObject q = json("https://query1.finance.yahoo.com/v8/finance/chart/" + enc(symbol) + "?interval=1d&range=1mo")
            .getJSONObject("chart").getJSONArray("result").getJSONObject(0);
        JSONObject meta = q.getJSONObject("meta");
        Quote out = new Quote();
        out.price = meta.getDouble("regularMarketPrice");
        out.currency = meta.optString("currency");
        out.closes = numbers(q.getJSONObject("indicators").getJSONArray("quote").getJSONObject(0).getJSONArray("close"));
        // The last close in the list is today's (or the latest day's), so the one before it is what "today" is measured from.
        out.before = out.closes.length > 1 ? out.closes[out.closes.length - 2] : meta.optDouble("chartPreviousClose", out.price);
        if (meta.has("regularMarketTime")) {
            long there = meta.optLong("gmtoffset");
            LocalDate from = day(meta.getLong("regularMarketTime") + there), today = day(now.atZone(ZoneId.systemDefault()).toEpochSecond() + there);
            if (from.isBefore(today)) out.old = from;
        }
        if (out.currency.equals("GBp")) { // London prices are in pence
            out.currency = "GBP";
            out.price /= 100;
            out.before /= 100;
        }
        return out;
    }

    private static LocalDate day(long seconds) { return LocalDate.ofEpochDay(Math.floorDiv(seconds, 86400L)); }

    /** "today", or the day the price is really from. */
    private static String when(LocalDate old) { return old == null ? " today" : old.format(DateTimeFormatter.ofPattern(" 'on' EEEE", Locale.UK)); }

    private Reading company(JSONObject c) throws IOException, JSONException {
        String symbol = c.optString("value"), name = shortName(c.optString("label"));
        if (symbol.isEmpty()) return Reading.problem(name, "Pick a company");
        Quote q = quote(symbol);
        Reading r = new Reading();
        r.subject = name;
        r.series = q.closes;
        r.headline = move(q.change()) + when(q.old);
        r.detail = money(q.price, q.currency) + " a share";
        feel(r, q.change(), 1, q.old != null);
        return r;
    }

    /** How a coin has been, from our own website, which asks CoinLore (https://www.coinlore.com/cryptocurrency-data-api): every phone shares one answer, and it can find another source without a new app. */
    private Reading coin(JSONObject c) throws IOException, JSONException {
        String name = c.optString("label");
        if (c.optString("value").isEmpty()) return Reading.problem(name, "Pick a coin");
        JSONObject q = json("https://fini.boo/api/coin?coin=" + enc(c.getString("value")));
        double[] closes = numbers(q.getJSONArray("closes")); // oldest first, and the last one is now
        if (closes.length < 2) throw new IOException("no prices");
        JSONArray at = q.getJSONArray("at");
        double price = closes[closes.length - 1], change = (price / closes[closes.length - 2] - 1) * 100;
        Instant from = Instant.ofEpochMilli(at.getLong(at.length() - 1));
        Reading r = new Reading();
        r.subject = name;
        r.series = closes;
        r.headline = move(change) + when(ChronoUnit.HOURS.between(from, instant()) < 12 ? null : from.atZone(ZoneId.systemDefault()).toLocalDate());
        r.detail = "One costs " + (price < 1 ? "$" + String.format(Locale.UK, "%.4f", price) : money(price, "USD"));
        feel(r, change, 2, false); // coins jump about more, so it takes more to move a flower, and their market never shuts
        return r;
    }

    private Reading investments(JSONObject c) throws IOException, JSONException {
        JSONArray list = c.optJSONArray("holdings");
        if (list == null || list.length() == 0) return Reading.problem("Your investments", "Add something you own");
        String home = null, best = "";
        double now = 0, before = 0, bestMove = 0;
        double[] series = {};
        List<Quote> quotes = new ArrayList<>();
        List<Double> worth = new ArrayList<>();
        List<String> names = new ArrayList<>();
        LocalDate old = LocalDate.MIN;
        int missing = 0;
        for (int i = 0; i < list.length(); i++) {
            JSONObject h = list.getJSONObject(i);
            Quote q;
            double shares = Math.max(0, h.optDouble("shares", 1)), rate = 1;
            try {
                q = quote(h.getString("value"));
                if (home == null) home = q.currency;
                if (!q.currency.equals(home)) rate = quote(q.currency + home + "=X").price;
            } catch (IOException | JSONException e) {
                missing++;
                continue;
            }
            quotes.add(q);
            worth.add(shares * rate);
            names.add(shortName(h.optString("label")));
            old = q.old == null ? null : old == null || old.isAfter(q.old) ? old : q.old;
            double scale = q.closes.length == 0 ? 0 : q.price * shares * rate / q.closes[q.closes.length - 1];
            series = add(series, q.closes, scale);
        }
        if (home == null) throw new IOException("no prices");
        for (int i = 0; i < quotes.size(); i++) {
            Quote q = quotes.get(i);
            boolean asleep = q.old != null && !q.old.equals(old); // its market hasn't opened yet: yesterday's move is not part of today's
            double move = asleep ? 0 : q.change();
            now += q.price * worth.get(i);
            before += (asleep ? q.price : q.before) * worth.get(i);
            if (Math.abs(move) >= Math.abs(bestMove)) { bestMove = move; best = names.get(i); }
        }
        double change = before == 0 ? 0 : (now / before - 1) * 100;
        Reading r = new Reading();
        r.subject = "Your investments";
        r.series = series;
        r.headline = move(change) + when(old);
        r.detail = missing > 0 ? "Couldn't check " + missing + " of " + list.length() : "Biggest move: " + best + ", " + move(bestMove).toLowerCase(Locale.UK);
        feel(r, change, 0.7, old != null);
        return r;
    }

    /** Which of the garden's eight kinds of day it is. `scale` makes a whole portfolio count for more: it moves less than one company does. */
    private static void feel(Reading r, double change, double scale, boolean shut) {
        double c = change / scale;
        if (shut) { r.pose = "shut"; r.mood = Reading.CALM; r.say = "The market's shut. The flowers are having a lie-in."; }
        else if (c >= 3) { r.pose = "bigup"; r.mood = Reading.THRILLED; r.say = "Look at it GO! It's taller than me!"; }
        else if (c <= -7) { r.pose = "tears"; r.mood = Reading.POORLY; r.say = "That was a big one. I had a little cry. Sit with me a minute?"; } // rare, and never anybody's fault
        else if (c <= -3) { r.pose = "bigdown"; r.mood = Reading.POORLY; r.say = "It's all blowing about. I'm holding on to our flower."; }
        else if (c >= 0.3 && falls(r.series) >= 3) { r.pose = "rebound"; r.mood = Reading.HAPPY; r.say = "It's UP again! After " + falls(r.series) + " days of down!"; }
        else if (wobbly(r.series, scale)) { r.pose = "swing"; r.mood = Reading.CALM; r.say = "Up, down, up, down. I feel a bit seasick."; }
        else if (c >= 0.3) { r.pose = "up"; r.mood = Reading.HAPPY; r.say = "It's growing! I've been watering it."; }
        else if (c > -0.3) { r.pose = "level"; r.mood = Reading.CALM; r.say = "Nothing's happening. I quite like that."; }
        else { r.pose = "down"; r.mood = Reading.SAD; r.say = "It went down a bit. I'm holding its head up."; }
    }

    /** How many days running it fell before the latest one. */
    private static int falls(double[] v) {
        int n = 0;
        for (int i = v.length - 2; i > 0 && v[i] < v[i - 1]; i--) n++;
        return n;
    }

    /** Five big days in different directions that go nowhere much. */
    private static boolean wobbly(double[] v, double scale) {
        int days = 5, turns = 0;
        if (v.length <= days) return false;
        double far = 0, last = 0;
        for (int i = v.length - days; i < v.length; i++) {
            double step = v[i] / v[i - 1] - 1;
            far += Math.abs(step);
            if (step * last < 0) turns++;
            last = step;
        }
        return turns >= 3 && far * 100 / days >= 2 * scale && Math.abs(v[v.length - 1] / v[v.length - 1 - days] - 1) < far / 3;
    }

    static String move(double pct) {
        if (Math.abs(pct) < 0.05) return "Flat";
        return (pct > 0 ? "Up " : "Down ") + String.format(Locale.UK, "%.1f%%", Math.abs(pct));
    }

    static String money(double v, String currency) {
        String sign = currency.equals("GBP") ? "£" : currency.equals("USD") ? "$" : currency.equals("EUR") ? "€" : currency + " ";
        return sign + String.format(Locale.UK, "%,.2f", v);
    }

    /** "Apple Inc." reads better on a small card as "Apple". */
    static String shortName(String s) {
        String out = s.replaceAll("(?i)[, ]+(inc|incorporated|corp|corporation|plc|ltd|limited|n\\.v|s\\.a|ag|se|holdings?|group|co|company|&)\\.?(?=$|[, ])", "").trim();
        return out.isEmpty() ? s : out;
    }

    /** Adds two lists of prices, lined up at their latest day. */
    private static double[] add(double[] a, double[] b, double scale) {
        int n = a.length == 0 ? b.length : Math.min(a.length, b.length);
        double[] out = new double[n];
        for (int i = 0; i < n; i++) out[i] = (a.length == 0 ? 0 : a[a.length - n + i]) + b[b.length - n + i] * scale;
        return out;
    }

    // ------------------------------------------------------------------ steam

    private Reading steam(JSONObject c) throws IOException {
        String who = steamPath(c.optString("value"));
        if (who.isEmpty()) return Reading.problem("Steam", "Type your Steam name");
        String profile = http.get("https://steamcommunity.com/" + who + "/?xml=1");
        if (!profile.contains("<profile>")) return Reading.problem("Steam", "Couldn't find that Steam profile");
        Reading r = new Reading();
        r.subject = tag(profile, "steamID");
        if (!tag(profile, "privacyState").equals("public")) {
            r.problem = r.headline = "That Steam profile is private";
            r.detail = "Steam's privacy settings can make it public";
            r.say = "The curtains are shut. I can't see in.";
            return r;
        }
        r.pose = "game";
        String playing = tag(tag(profile, "inGameInfo"), "gameName");
        String games = tag(profile, "mostPlayedGames"), first = tag(games, "mostPlayedGame");
        String game = tag(first, "gameName");
        double hours = 0;
        Matcher m = Pattern.compile("<hoursPlayed>([\\d.,]+)</hoursPlayed>").matcher(games);
        while (m.find()) hours += Double.parseDouble(m.group(1).replace(",", ""));
        if (!playing.isEmpty()) {
            r.mood = Reading.THRILLED;
            r.headline = "Playing " + playing + " now";
            r.say = "Go on! Left! LEFT!";
        } else if (hours > 0) {
            r.mood = hours > 60 ? Reading.SLEEPY : Reading.HAPPY;
            r.headline = hoursWord(hours) + " in two weeks";
            r.say = hours > 60 ? "My thumbs hurt and I don't have thumbs." : "One more go. Then bed. Then one more go.";
        } else {
            r.headline = "Nothing played in two weeks";
            r.say = "I've been keeping the controller warm.";
        }
        if (!game.isEmpty()) r.detail = trophies(first, game);
        return r;
    }

    /** "Hades: 31 of 49 achievements", or how long it has been played when the game has none. */
    private String trophies(String game, String name) {
        String stats = tag(game, "statsLink");
        if (stats.startsWith("https://steamcommunity.com/") || stats.startsWith("http://steamcommunity.com/")) {
            try {
                String xml = http.get(stats.replace("http:", "https:") + "/?xml=1");
                int all = count(xml, "<achievement "), got = count(xml, "closed=\"1\"");
                if (all > 0) return name + ": " + got + " of " + all + " achievements";
            } catch (IOException e) { /* the hours will do */ }
        }
        String total = tag(game, "hoursOnRecord");
        return total.isEmpty() ? name : name + ": " + total + " hours in all";
    }

    /** Takes a Steam name, a 17-digit number or a whole profile link. */
    static String steamPath(String typed) {
        String s = typed.trim();
        Matcher link = Pattern.compile("steamcommunity\\.com/(id|profiles)/([^/?#\\s]+)").matcher(s);
        if (link.find()) return link.group(1) + "/" + enc(link.group(2));
        if (s.isEmpty()) return "";
        return (s.matches("\\d{17}") ? "profiles/" : "id/") + enc(s);
    }

    private static String hoursWord(double h) {
        long n = Math.round(h);
        return n < 1 ? "Under an hour" : n == 1 ? "1 hour" : n + " hours";
    }

    /** Text of the first <name> in some XML, with any CDATA wrapper taken off. */
    static String tag(String xml, String name) {
        int a = xml.indexOf("<" + name + ">"), b = a < 0 ? -1 : xml.indexOf("</" + name + ">", a);
        if (b < 0) return "";
        String s = xml.substring(a + name.length() + 2, b).trim();
        if (s.startsWith("<![CDATA[") && s.endsWith("]]>") && s.indexOf("]]>") == s.length() - 3) s = s.substring(9, s.length() - 3);
        return clean(s);
    }

    private static int count(String s, String what) {
        int n = 0;
        for (int i = s.indexOf(what); i >= 0; i = s.indexOf(what, i + what.length())) n++;
        return n;
    }

    // ------------------------------------------------------------------ chess

    private Reading chess(JSONObject c) throws IOException, JSONException {
        String who = c.optString("value").trim().toLowerCase(Locale.ROOT);
        if (who.isEmpty()) return Reading.problem("Chess", "Type your Chess.com name");
        String base = "https://api.chess.com/pub/player/" + enc(who);
        JSONArray months = json(base + "/games/archives").getJSONArray("archives");
        Reading r = new Reading();
        r.subject = c.optString("value").trim();
        r.pose = "chess";
        if (months.length() == 0) {
            r.headline = "No games yet";
            r.say = "I've set out the little horses.";
            return r;
        }
        JSONArray games = json(months.getString(months.length() - 1)).getJSONArray("games");
        List<Double> ratings = new ArrayList<>();
        int won = 0, lost = 0, drawn = 0;
        String kind = games.length() == 0 ? "" : games.getJSONObject(games.length() - 1).optString("time_class");
        long lastPlayed = 0;
        for (int i = games.length() - 1; i >= 0 && ratings.size() < 10; i--) {
            JSONObject g = games.getJSONObject(i);
            if (!g.optString("time_class").equals(kind)) continue;
            JSONObject white = g.getJSONObject("white"), black = g.getJSONObject("black");
            JSONObject me = white.optString("username").equalsIgnoreCase(who) ? white : black;
            String result = me.optString("result");
            if (result.equals("win")) won++;
            else if (result.matches("agreed|repetition|stalemate|insufficient|50move|timevsinsufficient")) drawn++;
            else lost++;
            ratings.add(0, me.optDouble("rating", 0));
            lastPlayed = Math.max(lastPlayed, g.optLong("end_time"));
        }
        if (ratings.isEmpty()) {
            r.headline = "No games lately";
            r.say = "I've set out the little horses.";
            return r;
        }
        r.series = ratings.stream().mapToDouble(d -> d).toArray();
        r.headline = "Won " + won + ", lost " + lost + (drawn > 0 ? ", drew " + drawn : "");
        r.detail = kind.substring(0, 1).toUpperCase(Locale.UK) + kind.substring(1) + " rating " + Math.round(r.series[r.series.length - 1]);
        boolean stale = lastPlayed > 0 && ChronoUnit.DAYS.between(Instant.ofEpochSecond(lastPlayed), now.atZone(ZoneId.systemDefault())) >= 7;
        if (stale) r.say = "I've set out the little horses. Fancy a game?";
        else if (won >= lost * 2 && won >= 3) { r.pose = "checkmate"; r.mood = Reading.THRILLED; r.say = "They never see your horses coming!"; }
        else if (won > lost) { r.pose = "checkmate"; r.mood = Reading.HAPPY; r.say = "Checkmate! I love that word."; }
        else if (lost > won) { r.mood = Reading.SAD; r.say = "The bishops let us down. Again."; }
        else r.say = "Even. Very tense. I ate a pawn.";
        return r;
    }

    // ----------------------------------------------------- things on the phone

    private Reading battery() {
        Reading r = new Reading();
        int b = phone.battery;
        r.subject = "Your phone";
        r.headline = b + "% battery";
        r.detail = phone.charging ? "Plugged in" : b <= 20 ? "Needs a charge" : "Running on its own";
        r.pose = phone.charging ? "plugged" : b > 60 ? "charged" : b > 30 ? "halfway" : "flat";
        if (phone.charging) { r.mood = b >= 95 ? Reading.THRILLED : Reading.HAPPY; r.say = b >= 95 ? "I'm FULL. I could run to France." : "Mmm. Electricity."; }
        else if (b > 60) { r.mood = Reading.HAPPY; r.say = "Plenty of beans in me."; }
        else if (b > 30) { r.mood = Reading.CALM; r.say = "Ticking along nicely."; }
        else if (b > 12) { r.mood = Reading.SLEEPY; r.say = "Getting sleepy. Got a cable?"; }
        else { r.mood = Reading.POORLY; r.say = "Tell the charger I loved it."; }
        return r;
    }

    private Reading countdown(JSONObject c) {
        String what = c.optString("label").trim();
        LocalDate day;
        try { day = LocalDate.parse(c.optString("value")); } catch (DateTimeException e) { return Reading.problem(what, "Pick a day to look forward to"); }
        long days = ChronoUnit.DAYS.between(now.toLocalDate(), day);
        Reading r = new Reading();
        r.pose = days == 0 ? "cake" : days > 0 && days <= 3 ? "packed" : "balloon";
        r.subject = what.isEmpty() ? "The big day" : what;
        r.detail = day.format(DateTimeFormatter.ofPattern("EEEE d MMMM", Locale.UK));
        if (days < 0) { r.headline = days == -1 ? "That was yesterday" : (-days) + " days ago"; r.say = "That was lovely. What's next?"; }
        else if (days == 0) { r.headline = "It's today!"; r.mood = Reading.THRILLED; r.say = "IT'S TODAY! IT'S TODAY! IT'S TODAY!"; }
        else {
            r.headline = days == 1 ? "1 sleep to go" : days + " sleeps to go";
            r.mood = days <= 3 ? Reading.THRILLED : days <= 30 ? Reading.HAPPY : Reading.CALM;
            r.say = days == 1 ? "TOMORROW! I can't feel my ears!" : days <= 3 ? "I've packed. I packed snacks. Only snacks." : days <= 30 ? "I'm counting on my toes. I ran out." : "Ages yet. I've started a chart.";
        }
        return r;
    }

    private Reading daylight() {
        int h = now.getHour();
        Reading r = new Reading();
        r.subject = "Day and night";
        if (h >= 6 && h < 11) { r.pose = "morning"; r.mood = Reading.HAPPY; r.headline = "Good morning"; r.say = "You're up! I'm up! Let's do something!"; }
        else if (h >= 11 && h < 17) { r.pose = "sun"; r.mood = Reading.HAPPY; r.headline = "Good afternoon"; r.say = "I found a warm patch. Come and sit."; }
        else if (h >= 17 && h < 21) { r.pose = "evening"; r.mood = Reading.CALM; r.headline = "Good evening"; r.say = "Evening. My favourite bit."; }
        else { r.pose = "asleep"; r.mood = Reading.SLEEPY; r.headline = "Sleepy time"; r.say = h >= 21 ? "I'm not tired. You're ti... zzz" : "Why are we awake?"; }
        return r;
    }

    // ---------------------------------------------------------------- helpers

    private JSONObject json(String url) throws IOException, JSONException { return new JSONObject(http.get(url)); }

    /** Skips the gaps a price list has on days with no trading. */
    private static double[] numbers(JSONArray a) {
        List<Double> out = new ArrayList<>();
        for (int i = 0; i < a.length(); i++) if (!a.isNull(i)) out.add(a.optDouble(i));
        return out.stream().mapToDouble(d -> d).toArray();
    }

    static String enc(String s) {
        try { return URLEncoder.encode(s.trim(), StandardCharsets.UTF_8.name()).replace("+", "%20"); } catch (java.io.UnsupportedEncodingException e) { throw new IllegalStateException(e); }
    }

    private static String clean(String s) {
        return s.replace("&amp;", "&").replace("&#39;", "'").replace("&apos;", "'").replace("&quot;", "\"").replace("&lt;", "<").replace("&gt;", ">").trim();
    }

    private static String join(String by, String a, String b) { return a.isEmpty() ? b : b.isEmpty() ? a : a + by + b; }
}
