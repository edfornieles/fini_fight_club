package standin;
import android.app.Activity;
import android.database.Cursor;
import android.graphics.ImageDecoder;
import android.graphics.drawable.*;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import java.io.*;
import java.nio.ByteBuffer;
import java.security.MessageDigest;
/** Test only: asks for the pack the way WhatsApp does. */
public class Ask extends Activity {
  void say(String s) { Log.i("STANDIN", s); }
  byte[] read(String u) throws Exception { try (InputStream in = getContentResolver().openInputStream(Uri.parse(u))) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] x = new byte[8192]; for (int n; (n = in.read(x)) > 0; ) o.write(x, 0, n); return o.toByteArray(); } }
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    try {
      String id = getIntent().getStringExtra("sticker_pack_id"), at = "content://" + getIntent().getStringExtra("sticker_pack_authority");
      say("asked for " + id + " " + at + " " + getIntent().getStringExtra("sticker_pack_name") + " by " + getCallingPackage());
      Cursor c = getContentResolver().query(Uri.parse(at + "/metadata/" + id), null, null, null, null); c.moveToFirst();
      say("moving pack " + c.getInt(c.getColumnIndexOrThrow("animated_sticker_pack")));
      check(at + "/stickers_asset/" + id + "/" + c.getString(c.getColumnIndexOrThrow("sticker_pack_icon")));
      c = getContentResolver().query(Uri.parse(at + "/stickers/" + id), null, null, null, null);
      while (c.moveToNext()) check(at + "/stickers_asset/" + id + "/" + c.getString(c.getColumnIndexOrThrow("sticker_file_name")));
      try { read(at + "/stickers_asset/" + id + "/contents.json"); say("BAD gave another file"); } catch (Exception e) { say("refuses other files"); }
      say("done");
    } catch (Exception e) { Log.e("STANDIN", "failed", e); }
  }
  void check(String u) throws Exception {
    byte[] all = read(u); StringBuilder h = new StringBuilder(); for (byte x : MessageDigest.getInstance("MD5").digest(all)) h.append(String.format("%02x", x));
    Drawable d = ImageDecoder.decodeDrawable(ImageDecoder.createSource(ByteBuffer.wrap(all)));
    say(h + " " + u.substring(u.lastIndexOf('/') + 1) + " " + d.getIntrinsicWidth() + "x" + d.getIntrinsicHeight() + (d instanceof AnimatedImageDrawable ? " moves" : " still"));
  }
}
