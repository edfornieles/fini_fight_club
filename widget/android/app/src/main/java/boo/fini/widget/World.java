package boo.fini.widget;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.Random;

/** Paints the place a Fini lives in, for the widget: where its link puts it, the light there, and the real weather. */
final class World {
    static String place(String source) {
        switch (source) {
            case "football": return "pitch";
            case "company": case "investments": return "garden";
            case "steam": case "chess": return "den";
            case "countdown": return "party";
            default: return "meadow";
        }
    }

    /** Always returns a picture, even if the painting is missing. */
    static Bitmap paint(Context c, String source, Reading r, List<Bitmap> finds, String part, int w, int h, float corner) {
        Bitmap out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas g = new Canvas(out);
        Path round = new Path();
        round.addRoundRect(new RectF(0, 0, w, h), corner, corner, Path.Direction.CW);
        g.clipPath(round);
        String phase = Sun.painting(part);
        g.drawColor(phase.equals("night") ? 0xff33509a : phase.equals("dusk") ? 0xffeda8b4 : 0xff8fd0f4);
        try (InputStream in = c.getAssets().open("web/worlds/" + place(source) + "-" + phase + ".webp")) {
            Bitmap b = BitmapFactory.decodeStream(in);
            // Fill the widget, keep the ground at the bottom.
            float scale = Math.max(w / (float) b.getWidth(), h / (float) b.getHeight());
            int cw = Math.round(w / scale), ch = Math.round(h / scale), x = (b.getWidth() - cw) / 2, y = b.getHeight() - ch;
            g.drawBitmap(b, new Rect(x, y, x + cw, y + ch), new Rect(0, 0, w, h), new Paint(Paint.FILTER_BITMAP_FLAG));
        } catch (IOException | RuntimeException e) { /* the plain sky is fine */ }
        if (r != null && place(source).equals("garden")) garden(g, r, phase.equals("day"), w, h);
        finds(g, finds, w, h);
        if (r != null) weather(g, r.sky, w, h);
        if (r != null && r.pose.matches("win|bigwin|cake")) confetti(g, w, h);
        return out;
    }

    /** What it brought home, standing at the edges. In a wide widget the words have the right-hand half. */
    private static void finds(Canvas g, List<Bitmap> finds, int w, int h) {
        boolean wide = w > h * 1.4f;
        float size = wide ? h * 0.5f : Math.min(w, h) * 0.34f, ground = h * (wide ? 0.86f : 0.78f), right = wide ? w * 0.5f : w;
        float[][] spots = {{0.13f, 0}, {0.87f, 0}, {0.3f, 0.09f}, {0.7f, 0.09f}}; // across, and how far back
        for (int i = Math.min(spots.length, finds.size()) - 1; i >= 0; i--) {
            float s = size * (1 - spots[i][1] * 2), x = right * spots[i][0], y = ground - h * spots[i][1];
            g.drawBitmap(finds.get(i), null, new RectF(x - s / 2, y - s, x + s / 2, y), new Paint(Paint.FILTER_BITMAP_FLAG));
        }
    }

    /** The kind of day the money is having: its light, a string of lanterns for the month, and the week as flowers. Desk.tsx draws the same. */
    private static void garden(Canvas g, Reading r, boolean day, int w, int h) {
        switch (r.pose) {
            case "bigup": g.drawColor(0x2effd45c); break;
            case "down": g.drawColor(0x33506088); break;
            case "bigdown": g.drawColor(0x66354368); break;
            case "swing": weather(g, "wind", w, h); break;
            case "shut": g.drawColor(0x26705aa0); break;
            default: break;
        }
        lanterns(g, r.series, !day || r.pose.equals("shut"), w, h);
        flowers(g, r.series, r.pose, w, h);
    }

    private static void lanterns(Canvas g, double[] v, boolean lit, int w, int h) {
        int n = Math.min(22, v.length);
        if (n < 8) return;
        double lo = Double.MAX_VALUE, hi = -Double.MAX_VALUE;
        for (int i = v.length - n; i < v.length; i++) { lo = Math.min(lo, v[i]); hi = Math.max(hi, v[i]); }
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float unit = Math.min(w, h) / 100f, wasX = 0, wasY = 0;
        int[] paper = {0xffff99a8, 0xffffe09e, 0xffb8a8ff};
        for (int pass = 0; pass < 2; pass++) for (int i = 0; i < n; i++) { // the string first, then what hangs on it
            double t = hi == lo ? 0.5 : (v[v.length - n + i] - lo) / (hi - lo);
            float x = w * (-0.01f + 1.02f * i / (n - 1)), y = h * (0.17f - 0.11f * (float) t);
            if (pass == 0) {
                p.setColor(0x995a4a48);
                p.setStrokeWidth(0.5f * unit);
                if (i > 0) g.drawLine(wasX, wasY, x, y, p);
            } else {
                float s = (i == n - 1 ? 2.6f : 1.7f) * unit;
                if (lit || i == n - 1) { p.setColor(0x40ffd27a); g.drawCircle(x, y + s, s * 2.2f, p); }
                p.setColor(lit ? 0xffffecb0 : paper[i % 3]);
                g.drawCircle(x, y + s, s, p);
            }
            wasX = x;
            wasY = y;
        }
    }

    /** The last few prices, grown as flowers. They hang their heads on a bad day. */
    private static void flowers(Canvas g, double[] v, String pose, int w, int h) {
        float hang = pose.equals("bigdown") ? 1 : pose.equals("down") ? 0.6f : 0;
        int n = Math.min(7, v.length);
        if (n < 2) return;
        double lo = Double.MAX_VALUE, hi = -Double.MAX_VALUE;
        for (int i = v.length - n; i < v.length; i++) { lo = Math.min(lo, v[i]); hi = Math.max(hi, v[i]); }
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        int[] petals = {0xffff7eb6, 0xffffc94d, 0xffa98bff};
        float unit = Math.min(w, h) / 100f;
        for (int i = 0; i < n; i++) {
            double t = hi == lo ? 0.5 : (v[v.length - n + i] - lo) / (hi - lo);
            float x = w * (0.06f + 0.88f * i / (n - 1)), ground = h * 0.88f, top = ground - h * (0.12f + 0.34f * (float) t);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(2.2f * unit);
            p.setColor(0xff4c9a55);
            float bend = hang * 7 * unit;
            if (bend > 0) { // over the top and down the other side
                Path stem = new Path();
                stem.moveTo(x, ground);
                stem.lineTo(x, top + bend);
                stem.quadTo(x, top - bend * 0.4f, x + bend, top + bend * 0.5f);
                g.drawPath(stem, p);
                x += bend;
                top += bend * 0.9f;
            } else g.drawLine(x, ground, x, top, p);
            p.setStyle(Paint.Style.FILL);
            p.setColor(petals[i % petals.length]);
            for (int k = 0; k < 6; k++) g.drawCircle(x + (float) Math.cos(k * Math.PI / 3) * 4.2f * unit, top + (float) Math.sin(k * Math.PI / 3) * 4.2f * unit, 3.4f * unit, p);
            p.setColor(0xfffff3c4);
            g.drawCircle(x, top, 3.2f * unit, p);
        }
    }

    private static void confetti(Canvas g, int w, int h) {
        Random rnd = new Random(11);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float unit = Math.min(w, h) / 100f;
        int[] colours = {0xffff7eb6, 0xffffd84d, 0xff6fd3ff, 0xff8be08b, 0xffb79bff};
        for (int i = 0; i < 60; i++) {
            float x = rnd.nextFloat() * w, y = rnd.nextFloat() * h * 0.85f;
            g.save();
            g.rotate(rnd.nextFloat() * 180, x, y);
            p.setColor(colours[i % colours.length]);
            g.drawRoundRect(x, y, x + 3.4f * unit, y + 1.7f * unit, 0.5f * unit, 0.5f * unit, p);
            g.restore();
        }
    }

    private static void weather(Canvas g, String sky, int w, int h) {
        Random rnd = new Random(7);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float unit = Math.min(w, h) / 100f;
        if (sky.equals("rain") || sky.equals("storm")) {
            g.drawColor(sky.equals("storm") ? 0x66354368 : 0x40476a92);
            p.setColor(0xb3e6f4ff);
            p.setStrokeWidth(1.1f * unit);
            p.setStrokeCap(Paint.Cap.ROUND);
            Paint pool = new Paint(Paint.ANTI_ALIAS_FLAG);
            for (float[] a : new float[][] {{0.18f, 0.93f, 0.15f}, {0.8f, 0.95f, 0.2f}}) { // puddles
                pool.setColor(0x8cd3ecfb);
                g.drawOval(w * (a[0] - a[2]), h * a[1] - a[2] * w * 0.2f, w * (a[0] + a[2]), h * a[1] + a[2] * w * 0.2f, pool);
            }
            for (int i = 0; i < 70; i++) {
                float x = rnd.nextFloat() * w * 1.1f, y = rnd.nextFloat() * h, l = (5 + rnd.nextFloat() * 6) * unit;
                g.drawLine(x, y, x - l * 0.25f, y + l, p);
            }
        } else if (sky.equals("tornado")) { // a long way off, over the hills
            g.drawColor(0x73465262);
            for (int i = 0; i <= 80; i++) {
                float u = i / 80f, half = w * (0.022f + 0.09f * u * u + 0.2f * (float) Math.pow(u, 6)), x = w * (0.17f + 0.025f * (float) Math.sin(u * 5) + 0.07f * u * u), y = h * (0.6f - 0.6f * u);
                p.setColor(0xff4a5666);
                g.drawOval(x - half, y - h * 0.012f, x + half, y + h * 0.012f, p);
                p.setColor(0x38aeb7ad); // lit down one side
                g.drawOval(x - half * 0.85f, y - h * 0.008f, x - half * 0.1f, y + h * 0.008f, p);
            }
            p.setColor(0x99b9c0ac);
            for (int i = 0; i < 7; i++) g.drawCircle(w * (0.08f + 0.03f * i), h * 0.6f, (2.5f + rnd.nextFloat() * 2.5f) * unit, p);
        } else if (sky.equals("snow")) {
            g.drawColor(0x30ffffff);
            p.setColor(0xf2ffffff);
            for (int i = 0; i < 80; i++) g.drawCircle(rnd.nextFloat() * w, rnd.nextFloat() * h, (0.7f + rnd.nextFloat() * 1.5f) * unit, p);
        } else if (sky.equals("wind")) {
            p.setColor(0xccffffff);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeCap(Paint.Cap.ROUND);
            p.setStrokeWidth(1.1f * unit);
            for (float[] a : new float[][] {{0.06f, 0.3f, 0.34f}, {0.52f, 0.2f, 0.3f}, {0.6f, 0.62f, 0.32f}, {0.02f, 0.74f, 0.24f}}) { // a line with a curl at its end
                float x = w * a[0], y = h * a[1], l = w * a[2], c = 5 * unit;
                g.drawLine(x, y, x + l, y, p);
                g.drawArc(x + l - c, y - 2 * c, x + l + c, y, 90, -250, false, p);
            }
        } else if (sky.equals("hot")) {
            g.drawColor(0x2effc046);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(1.3f * unit);
            for (int i = 0; i < 5; i++) { // the air wobbles
                p.setColor(0x66fff6d6);
                Path wave = new Path();
                float y = h * (0.5f + i * 0.05f);
                wave.moveTo(0, y);
                for (int x = 0; x < 8; x++) wave.quadTo(w * (x + 0.5f) / 8, y + (x % 2 == 0 ? 2.2f : -2.2f) * unit, w * (x + 1f) / 8, y);
                g.drawPath(wave, p);
            }
        } else if (sky.equals("frost")) {
            g.drawColor(0x59e6f2ff);
            p.setColor(0xf2ffffff);
            p.setStrokeWidth(0.5f * unit);
            for (int i = 0; i < 26; i++) { // ice dust, winking
                float x = rnd.nextFloat() * w, y = rnd.nextFloat() * h, l = (0.8f + rnd.nextFloat() * 2f) * unit;
                g.drawLine(x - l, y, x + l, y, p);
                g.drawLine(x, y - l, x, y + l, p);
            }
        } else if (sky.equals("cloud")) g.drawColor(0x26708096);
        else if (sky.equals("fog")) g.drawColor(0x80e8eef2);
    }
}
