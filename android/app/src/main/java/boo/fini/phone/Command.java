package boo.fini.phone;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Turns a spoken sentence into something to do. Runs on the phone, so "pause" never waits for the internet. */
final class Command {
    enum Kind { PLAY, RESUME, PAUSE, NEXT, BACK, LOUDER, QUIETER, CALL, TEXT, WHATSAPP, REPLY, READ, TAXI, OPEN, TORCH_ON, TORCH_OFF, ALARM, TIMER, YES, NO, UNKNOWN }

    final Kind kind;
    /** What follows the verb, in the words that were said: a song, "Sam I'm late", an address, an app. */
    final String rest;
    /** Minutes past midnight for ALARM, -1 if am or pm wasn't said clearly enough to know. Seconds for TIMER. */
    final int number;

    private Command(Kind kind, String rest, int number) { this.kind = kind; this.rest = rest; this.number = number; }
    private static Command of(Kind k) { return new Command(k, "", 0); }
    private static Command of(Kind k, String rest) { return new Command(k, rest.trim(), 0); }

    private static Matcher m(String re, String s) { return Pattern.compile(re, Pattern.CASE_INSENSITIVE).matcher(s); }
    private static boolean is(String re, String s) { return m(re, s).matches(); }

    /** nowMinutes: minutes past midnight, to choose between 8 in the morning and 8 at night. */
    static Command parse(String said, int nowMinutes) {
        String s = said.trim().replace('\u2019', '\'').replaceAll("\\s+", " ").replaceAll("[.?!]+$", "");
        s = m("^(?:(?:hey|hi|ok|okay) )?(?:finiboos?|fini boo|finny boo|fini|finny|feeney|finnie)[, ]+", s).replaceFirst("");
        s = m("^(?:(?:please|can you|could you|would you|will you|i want you to) )+", s).replaceFirst("");
        s = m(",? please$", s).replaceFirst("").trim();

        if (is("yes|yeah|yep|yup|sure|ok|okay|send it|do it|go on|go ahead|yes send it|that's right|correct", s)) return of(Kind.YES);
        if (is("no|nope|nah|don't|cancel|never ?mind|forget it|leave it|no don't(?: send it)?", s)) return of(Kind.NO);

        if (is("(?:pause|stop)(?: (?:the |this |my )?(?:music|song|track|it|playing|spotify))?", s)) return of(Kind.PAUSE);
        if (is("(?:play|resume|unpause|carry on|keep playing)(?: (?:the |my )?music)?", s)) return of(Kind.RESUME);
        if (is("(?:next|skip)(?: (?:this|it|the|one|song|track|this one|this song|this track))*|(?:play )?(?:the )?next (?:song|track|one)", s)) return of(Kind.NEXT);
        if (is("(?:go )?(?:back|previous)(?: (?:a |one )?(?:song|track|one))?|(?:play )?(?:the )?(?:previous|last) (?:song|track|one)", s)) return of(Kind.BACK);
        if (is("(?:a bit |make it )?louder|(?:turn (?:it|the (?:music|volume|sound)) up|volume up|turn up(?: the)?(?: music| volume| sound)?)(?: a bit)?", s)) return of(Kind.LOUDER);
        if (is("(?:a bit |make it )?quieter|(?:turn (?:it|the (?:music|volume|sound)) down|volume down|turn down(?: the)?(?: music| volume| sound)?)(?: a bit)?", s)) return of(Kind.QUIETER);
        if (is("(?:turn |switch )?(?:on )?(?:the |my )?(?:torch|flashlight)(?: on)?", s)) return of(Kind.TORCH_ON);
        if (is("(?:turn |switch )?off (?:the |my )?(?:torch|flashlight)|(?:turn |switch )?(?:the |my )?(?:torch|flashlight) off", s)) return of(Kind.TORCH_OFF);

        Matcher x = m("play (?:me )?(?:some )?(.+?)(?: on spotify)?", s);
        if (x.matches()) return of(Kind.PLAY, x.group(1));

        if (is("what did (?:he|she|they|it|\\S+) say|read (?:it|that|them|(?:me )?(?:my |the )?(?:last )?messages?)(?: out)?(?: to me)?|what(?:'s| is) (?:the|my) (?:last )?message", s)) return of(Kind.READ);
        x = m("(?:reply|answer|respond|tell (?:him|her|them))(?: to (?:him|her|them|it|that))?(?: and say)?(?: (?:that|saying|with))?(?: (.+))?", s);
        if (x.matches()) return of(Kind.REPLY, x.group(1) == null ? "" : x.group(1));

        x = m("(?:whatsapp|send (?:a )?whatsapp(?: message)? to)(?: to)? (.+)", s);
        if (x.matches()) return of(Kind.WHATSAPP, x.group(1));
        x = m("send (.+?) an? (whatsapp|text|message)(?: message)?(?: (?:saying|that says|to say))?(?: (.+))?", s);
        if (x.matches()) return of(x.group(2).equalsIgnoreCase("whatsapp") ? Kind.WHATSAPP : Kind.TEXT, x.group(1) + (x.group(3) == null ? "" : " " + x.group(3)));
        x = m("(?:text|message|send (?:a )?(?:text|message)(?: message)? to)(?: to)? (.+)", s);
        if (x.matches()) return of(Kind.TEXT, x.group(1));
        x = m("(?:call|ring|phone|dial|give) (.+?)(?: a (?:call|ring))?(?: back)?", s);
        if (x.matches() && (!is("give .*", s) || is(".* a (?:call|ring)(?: back)?", s))) return of(Kind.CALL, x.group(1));

        x = m("(?:(?:get|order|call|book|find)(?: me| us)? (?:an? )?|i need (?:an? )?)?(?:taxi|uber|cab)(?: (?:(?:to|for) )?(home|(?<=to |for ).+))?|take me (?:to )?(.+)", s);
        if (x.matches()) return of(Kind.TAXI, x.group(1) != null ? x.group(1) : x.group(2) != null ? x.group(2) : "");

        x = m("(?:set (?:an? )?|start (?:an? )?)?timer (?:for )?(.+)|(?:set|start) (?:an? )?(.+?) timer", s);
        if (x.matches()) { int t = seconds(x.group(1) != null ? x.group(1) : x.group(2)); if (t > 0) return new Command(Kind.TIMER, "", t); }
        x = m("(wake me(?: up)?|set (?:an |my )?alarm|alarm)(?: (?:at|for))? (.+)", s);
        if (x.matches()) { int t = clock(x.group(2), nowMinutes, is("wake.*", x.group(1))); if (t >= 0) return new Command(Kind.ALARM, "", t); }

        x = m("(?:open|launch|start|show me|go to) (?:up )?(?:the |my )?(.+?)(?: app)?", s);
        if (x.matches()) return of(Kind.OPEN, x.group(1));
        return of(Kind.UNKNOWN, s);
    }

    /** "8", "7:30", "7.30 am", "8 p.m." to minutes past midnight, or -1. */
    static int clock(String s, int now, boolean waking) {
        if (is("(?:12 )?noon|midday", s)) return 720;
        if (is("(?:12 )?midnight", s)) return 0;
        Matcher x = m("(\\d{1,2})(?:[:. ](\\d{2}))?(?: ?o'?clock)? ?(a\\.? ?m\\.?|p\\.? ?m\\.?|in the morning|in the (?:afternoon|evening)|at night|tonight)?", s);
        if (!x.matches()) return -1;
        int h = Integer.parseInt(x.group(1)), min = x.group(2) == null ? 0 : Integer.parseInt(x.group(2));
        if (h > 23 || min > 59) return -1;
        String half = x.group(3) == null ? "" : x.group(3).toLowerCase();
        if (!half.isEmpty()) {
            if (h > 12 || h == 0) return h * 60 + min;
            boolean am = half.startsWith("a") && !half.startsWith("at") || half.contains("morning") || half.startsWith("at") && h == 12;
            return (h % 12 + (am ? 0 : 12)) * 60 + min;
        }
        if (h > 12 || h == 0 || x.group(1).startsWith("0")) return h * 60 + min;
        int am = h % 12 * 60 + min, pm = am + 720;
        if (waking) return am;
        return now < am ? am : now < pm ? pm : am; // whichever comes round next
    }

    static int seconds(String s) {
        s = m("\\b(?:an?|one)\\b", s).replaceAll("1");
        if (is("half (?:1 )?hour", s)) return 1800;
        Matcher x = m("(\\d{1,4}) ?(hour|hr|minute|min|second|sec)s?", s);
        int total = 0, at = 0;
        while (x.find()) {
            if (!is("(?: ?and ?| ?,? ?)", s.substring(at, x.start()))) return 0;
            char u = Character.toLowerCase(x.group(2).charAt(0));
            total += Integer.parseInt(x.group(1)) * (u == 'h' ? 3600 : u == 'm' ? 60 : 1);
            at = x.end();
        }
        return at == s.length() && total <= 86400 ? total : 0;
    }
}
