package boo.fini.phone;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.os.SystemClock;
import android.view.View;

/** The sky, and the Fini standing in it. A picture for now, moved by squash and stretch. */
final class FiniView extends View {
    enum Mood { IDLE, LISTENING, THINKING, HAPPY }

    private final Paint sky = new Paint(), shade = new Paint(Paint.ANTI_ALIAS_FLAG), ink = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG);
    private final RectF box = new RectF();
    private Bitmap fini;
    private Mood mood = Mood.IDLE;
    private long since;

    FiniView(Context c, int picture) { super(c); shade.setColor(0x33402050); show(picture); }

    void show(int picture) {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inScaled = false;
        fini = BitmapFactory.decodeResource(getResources(), picture, o);
        invalidate();
    }
    void feel(Mood m) { mood = m; since = SystemClock.uptimeMillis(); invalidate(); }

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) {
        sky.setShader(new LinearGradient(0, 0, 0, h, new int[] { 0xFFA0D7F5, 0xFFDCDCF0, 0xFFFFE1EB }, null, Shader.TileMode.CLAMP));
    }

    @Override protected void onDraw(Canvas canvas) {
        int w = getWidth(), h = getHeight();
        canvas.drawRect(0, 0, w, h, sky);
        float s = Math.min(w * 0.82f / fini.getWidth(), h * 0.42f / fini.getHeight()), fw = fini.getWidth() * s, fh = fini.getHeight() * s;
        float x = w / 2f, ground = h * 0.74f, t = (SystemClock.uptimeMillis() - since) / 1000f, squash = 0, lift = 0, lean = 0;
        boolean moving = ValueAnimator.areAnimatorsEnabled();
        if (moving) switch (mood) {
            case LISTENING: squash = 0.02f * (float) Math.sin(t * 9); lean = -5; break;
            case THINKING: lean = 4 * (float) Math.sin(t * 5); break;
            case HAPPY:
                if (t < 0.9f) { float hop = Math.abs((float) Math.sin(t / 0.9f * Math.PI * 2)); lift = hop * fh * 0.14f; squash = 0.07f * (0.5f - hop); break; }
                mood = Mood.IDLE; // fall through
            default: squash = 0.012f * (float) Math.sin(t * 2.2f);
        }
        float shrink = 1 - lift / fh;
        canvas.drawOval(x - fw * 0.24f * shrink, ground - fh * 0.035f, x + fw * 0.34f * shrink, ground + fh * 0.035f, shade);
        canvas.save();
        canvas.rotate(lean, x, ground);
        box.set(x - fw / 2 * (1 - squash), ground - lift - fh * (1 + squash), x + fw / 2 * (1 - squash), ground - lift);
        canvas.drawBitmap(fini, null, box, ink);
        canvas.restore();
        if (moving) postInvalidateOnAnimation();
    }
}
