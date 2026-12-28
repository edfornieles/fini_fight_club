package boo.fini.widget;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.ColorMatrix;
import android.graphics.ColorMatrixColorFilter;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * The place a Fini lives in, for the widget: photographs of the app's own scenes with nobody in them (scripts/worlds.mjs),
 * so the light and the weather are the same as inside. Desk.tsx draws the same, for the page that shows a whole phone.
 */
final class World {
    /** The photographs, and where in them a Fini stands: a third of the way across. */
    private static final int WIDE = 1200, HIGH = 800, STAND = 400, FEET = 696;

    static String place(String source) {
        switch (source) {
            case "football": return "pitch";
            case "company": case "investments": return "garden";
            case "steam": case "chess": return "den";
            case "countdown": return "party";
            default: return "meadow";
        }
    }

    /** Which photograph: the place, and what the weather or the money is doing there. */
    static String scene(String source, Reading r) {
        String place = place(source), sky = r == null ? "" : r.sky, pose = r == null ? "" : r.pose;
        if (place.equals("meadow") && sky.matches("clear|cloud|fog|rain|storm|tornado|snow|wind|hot|frost")) return place + "-" + sky;
        if (place.equals("garden") && pose.equals("tears")) return place + "-bigdown"; // the same garden, with somebody crying in it
        if (place.equals("garden") && pose.matches("bigup|up|level|down|bigdown|rebound|swing|shut")) return place + "-" + pose;
        if (place.equals("pitch") && pose.matches("matchday|playing|bigwin|win|draw|loss|bigloss|match|rest")) {
            Sources.Sport sport = Sources.Sport.of(r.game == null ? "" : r.game.optString("sport"));
            if (sport == Sources.Sport.soccer) return place + "-" + pose; // only football has a photograph for every kind of day
            return sport + "-" + (pose.contains("loss") ? "loss" : pose.matches("bigwin|win|playing") ? "win" : "match");
        }
        return place;
    }

    /** What is moving in the air, or nothing. */
    static String air(String scene, String phase) {
        if (scene.endsWith("-rain") || scene.endsWith("-storm")) return "rain";
        if (scene.endsWith("-snow")) return "snow";
        return phase.equals("day") || scene.matches(".*-(cloud|fog|tornado|wind)") ? "" : "glow";
    }

    /** How much red, green and blue there is in the light, so whoever stands there belongs there. */
    static float[] light(String scene, String phase) {
        float[] l = phase.equals("night") ? new float[] {0.7f, 0.74f, 0.96f} : phase.equals("dusk") ? new float[] {1, 0.9f, 0.86f} : new float[] {1, 1, 1};
        float[] by = scene.endsWith("-rain") ? new float[] {0.88f, 0.94f, 0.96f} : scene.endsWith("-storm") || scene.endsWith("-tornado") ? new float[] {0.96f, 0.84f, 0.74f} // lamplight
            : scene.endsWith("-bigdown") ? new float[] {0.8f, 0.78f, 0.88f} : scene.endsWith("-down") ? new float[] {0.92f, 0.92f, 0.95f} : new float[] {1, 1, 1};
        if (phase.equals("night") && scene.matches("pitch-(playing|bigwin|win|draw|loss|bigloss)|(gridiron|basketball|baseball|hockey)-(win|loss)")) by = new float[] {1.2f, 1.18f, 1.02f}; // floodlights
        for (int i = 0; i < 3; i++) l[i] *= by[i];
        return l;
    }

    private static Paint lit(float[] l) {
        Paint p = new Paint(Paint.FILTER_BITMAP_FLAG);
        if (l[0] + l[1] + l[2] < 3) {
            ColorMatrix m = new ColorMatrix();
            m.setScale(l[0], l[1], l[2], 1);
            p.setColorFilter(new ColorMatrixColorFilter(m));
        }
        return p;
    }

    /** The same pictures, in this light. */
    static List<Bitmap> lit(List<Bitmap> all, float[] light) {
        if (light[0] + light[1] + light[2] >= 3) return all;
        List<Bitmap> out = new ArrayList<>();
        Paint p = lit(light);
        for (Bitmap b : all) {
            Bitmap to = Bitmap.createBitmap(b.getWidth(), b.getHeight(), Bitmap.Config.ARGB_8888);
            new Canvas(to).drawBitmap(b, 0, 0, p);
            out.add(to);
        }
        return out;
    }

    /** Which part of the photograph fits a widget this shape. In a long one the Fini stands on the left and the words have the right. */
    private static Rect part(int w, int h) {
        float shape = w / (float) h, high = shape > 1.4f ? 590 : shape > 0.95f ? 680 : HIGH, wide = high * shape;
        if (wide > WIDE) { wide = WIDE; high = wide / shape; }
        float x = Math.max(0, Math.min(WIDE - wide, STAND - wide * (shape > 1.4f ? 0.26f : 0.5f))), y = Math.max(0, Math.min(HIGH - high, FEET - high * 0.88f));
        return new Rect(Math.round(x), Math.round(y), Math.round(x + wide), Math.round(y + high));
    }

    /** Always returns a picture, even if the photograph is missing. */
    static Bitmap paint(Context c, String source, Reading r, List<Bitmap> finds, String part, int w, int h, float corner) {
        Bitmap out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas g = new Canvas(out);
        Path round = new Path();
        round.addRoundRect(new RectF(0, 0, w, h), corner, corner, Path.Direction.CW);
        g.clipPath(round);
        String phase = Sun.painting(part), scene = scene(source, r);
        float[] light = light(scene, phase);
        g.drawColor(phase.equals("night") ? 0xff33509a : phase.equals("dusk") ? 0xffeda8b4 : 0xff8fd0f4);
        Rect from = part(w, h);
        float k = w / (float) from.width();
        g.save();
        g.scale(k, k);
        g.translate(-from.left, -from.top); // from here on, everything is where it is in the photograph
        Bitmap b = picture(c, scene + "-" + phase);
        if (b == null) b = picture(c, place(source) + "-" + phase);
        if (b != null) g.drawBitmap(b, null, new Rect(0, 0, WIDE, HIGH), new Paint(Paint.FILTER_BITMAP_FLAG));
        if (r != null && place(source).equals("garden")) {
            lanterns(g, r.series, !phase.equals("day") || r.pose.equals("shut"), from);
            flowers(c, g, r.series, lit(light));
        }
        if (!place(source).matches("garden|pitch") && Sun.lightsUp(LocalDate.now())) lights(g, !phase.equals("day"), from);
        if (!scene.endsWith("-storm") && !scene.endsWith("-tornado")) finds(g, finds, lit(light)); // brought in, out of the weather
        g.restore();
        if (r != null && r.pose.matches("win|bigwin|cake")) confetti(g, w, h);
        if (phase.equals("dusk")) sunset(g, h, scene);
        shade(g, w, h, phase, scene);
        return out;
    }

    private static Bitmap picture(Context c, String name) {
        try (InputStream in = c.getAssets().open("web/worlds/" + name + ".webp")) {
            return BitmapFactory.decodeStream(in);
        } catch (IOException | RuntimeException e) { return null; }
    }

    /** Low sun on everything, so the grass is gold and not brown. Not when it is raining or blowing. */
    private static void sunset(Canvas g, int h, String scene) {
        if (scene.matches(".*-(rain|storm|tornado|fog|bigdown)")) return;
        Paint p = new Paint();
        p.setShader(new LinearGradient(0, 0, 0, h, new int[] {0x00ff9a5c, 0x52ffa860, 0x2effb45c}, new float[] {0.1f, 0.5f, 1}, Shader.TileMode.CLAMP));
        g.drawRect(0, 0, 10000, h, p);
    }

    /** White words can be read over anything, even snow. The sky only gets deeper, never grey, and a pale one more than a blue one. */
    private static void shade(Canvas g, int w, int h, String phase, String scene) {
        boolean wide = w > h * 1.4f, pale = scene.matches(".*-(snow|fog|cloud|frost|tornado)");
        int to = (phase.equals("dusk") ? 0x4a2a6e : phase.equals("night") ? 0x182444 : 0x1f5490) | (pale || wide ? 0x94 : 0x68) << 24, from = to & 0xffffff;
        Paint p = new Paint();
        p.setShader(wide ? new LinearGradient(w * 0.36f, 0, w * 0.72f, 0, from, to, Shader.TileMode.CLAMP) : new LinearGradient(0, 0, 0, h * 0.44f, to, from, Shader.TileMode.CLAMP));
        g.drawRect(0, 0, w, h, p);
    }

    /** What it brought home, standing either side of it and a little behind. */
    private static void finds(Canvas g, List<Bitmap> finds, Paint light) {
        float[][] spots = {{168, 660, 250}, {640, 655, 250}, {282, 600, 190}, {530, 596, 190}}; // across, down to its feet, and how big
        for (int i = Math.min(spots.length, finds.size()) - 1; i >= 0; i--) {
            float[] s = spots[i];
            g.drawBitmap(finds.get(i), null, new RectF(s[0] - s[2] / 2, s[1] - s[2], s[0] + s[2] / 2, s[1]), light);
        }
    }

    /** The last month of prices, hung up as paper lanterns. */
    private static void lanterns(Canvas g, double[] v, boolean lit, Rect in) {
        int n = Math.min(22, v.length);
        if (n < 8) return;
        double lo = Double.MAX_VALUE, hi = -Double.MAX_VALUE;
        for (int i = v.length - n; i < v.length; i++) { lo = Math.min(lo, v[i]); hi = Math.max(hi, v[i]); }
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float wasX = 0, wasY = 0, top = in.top + in.height() * (in.width() > in.height() * 1.4f ? 0.04f : 0.25f);
        int[] paper = {0xffff99a8, 0xffffe09e, 0xffb8a8ff}, edge = {0xffe0708a, 0xffeab95c, 0xff8f7be0};
        for (int pass = 0; pass < 2; pass++) for (int i = 0; i < n; i++) { // the string first, then what hangs on it
            double t = hi == lo ? 0.5 : (v[v.length - n + i] - lo) / (hi - lo);
            float x = in.left + in.width() * (-0.01f + 1.02f * i / (n - 1)), y = top + in.height() * 0.11f * (1 - (float) t);
            if (pass == 0) {
                p.setColor(0xcc5a4a48);
                p.setStrokeWidth(2.5f);
                if (i > 0) g.drawLine(wasX, wasY, x, y, p);
            } else {
                boolean last = i == n - 1, on = lit || last;
                float s = last ? 17 : 11, cy = y + 5 + s;
                if (on) {
                    p.setShader(new RadialGradient(x, cy, s * 3, 0x70ffc46a, 0x00ffc46a, Shader.TileMode.CLAMP));
                    g.drawCircle(x, cy, s * 3, p);
                }
                p.setShader(new RadialGradient(x - s * 0.25f, cy - s * 0.3f, s * 1.3f, on ? 0xfffff6cf : paper[i % 3], on ? 0xffffb65c : edge[i % 3], Shader.TileMode.CLAMP));
                g.drawOval(x - s, cy - s * 0.92f, x + s, cy + s * 0.92f, p);
                p.setShader(null);
                p.setColor(0xff5a4450);
                g.drawRoundRect(x - s * 0.36f, y + 2, x + s * 0.36f, y + 7, 2, 2, p);
            }
            wasX = x;
            wasY = y;
        }
    }

    /** The coloured lights, strung across whatever part can be seen. */
    private static void lights(Canvas g, boolean dark, Rect in) {
        int[] bulbs = {0xffffd36b, 0xffff8f8f, 0xff8fe0ff, 0xffa8f0a0, 0xffffb0e0};
        boolean wide = in.width() > in.height() * 1.4f;
        int spans = wide ? 4 : 3;
        float top = in.top + in.height() * (wide ? 0.03f : 0.25f), across = in.width() * 1.04f / spans, sag = in.height() * 0.075f;
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        for (int pass = 0; pass < 2; pass++) for (int i = 0; i <= spans * 20; i++) { // the wire first, then what hangs on it
            float u = i % 20 / 20f, x = in.left - in.width() * 0.02f + across * i / 20, y = top + sag * 4 * u * (1 - u);
            if (pass == 0) {
                float v = (i + 1) % 20 / 20f;
                p.setColor(0xff3f4a45);
                p.setStrokeWidth(3);
                if (i < spans * 20) g.drawLine(x, y, x + across / 20, top + sag * 4 * v * (1 - v), p);
            } else if (i % 4 == 2) {
                int colour = bulbs[i / 4 % 5];
                if (dark) {
                    p.setShader(new RadialGradient(x, y + 11, 40, colour & 0xffffff | 0x90000000, colour & 0xffffff, Shader.TileMode.CLAMP));
                    g.drawCircle(x, y + 11, 40, p);
                    p.setShader(null);
                }
                p.setColor(colour);
                g.drawOval(x - 9, y, x + 9, y + 22, p);
            }
        }
    }

    /** Where the six days before today grow: across, down, and how big a metre is there. Oldest on the left; today's flower is the one it is holding. */
    private static final int[][] BEDS = {{112, 722, 276}, {84, 668, 243}, {222, 622, 214}, {176, 590, 194}, {578, 590, 192}, {598, 656, 223}};
    /** The ones at the back first. */
    private static final int[] BACK_FIRST = {3, 4, 2, 5, 1, 0};

    private static void flowers(Context c, Canvas g, double[] v, Paint light) {
        int n = Math.min(7, v.length);
        if (n < 2) return;
        double lo = Double.MAX_VALUE, hi = -Double.MAX_VALUE;
        for (int i = v.length - n; i < v.length; i++) { lo = Math.min(lo, v[i]); hi = Math.max(hi, v[i]); }
        for (int bed : BACK_FIRST) {
            int at = v.length - 7 + bed;
            if (bed < 7 - n) continue;
            Bitmap b = picture(c, "flower-" + bed + (at > 0 && v[at] < v[at - 1] ? "-sad" : ""));
            if (b == null) continue;
            float k = BEDS[bed][2] / 250f * (0.75f + 0.75f * (hi == lo ? 0.5f : (float) ((v[at] - lo) / (hi - lo)))), x = BEDS[bed][0], y = BEDS[bed][1];
            g.drawBitmap(b, null, new RectF(x - 120 * k, y - 320 * k, x + 120 * k, y + 80 * k), light);
        }
    }

    private static void confetti(Canvas g, int w, int h) {
        Random rnd = new Random(11);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float unit = Math.min(w, h) / 100f;
        int[] colours = {0xffff7eb6, 0xffffd84d, 0xff6fd3ff, 0xff8be08b, 0xffb79bff};
        for (int i = 0; i < 44; i++) {
            float x = rnd.nextFloat() * w, y = rnd.nextFloat() * h * 0.85f, far = 0.5f + rnd.nextFloat() * 0.6f;
            g.save();
            g.rotate(rnd.nextFloat() * 180, x, y);
            p.setColor(colours[i % colours.length]);
            g.drawRoundRect(x, y, x + 2.6f * far * unit, y + 1.4f * far * unit, 0.5f * unit, 0.5f * unit, p);
            g.restore();
        }
    }

    private World() {}
}
