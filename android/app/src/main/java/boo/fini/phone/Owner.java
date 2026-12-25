package boo.fini.phone;

import android.Manifest;
import android.app.admin.DeviceAdminReceiver;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.provider.Settings;

/** A phone that is all Fini. Does nothing unless a computer has handed a freshly wiped phone over to it (android/README.md). */
public final class Owner extends DeviceAdminReceiver {
    private static final String[] TRUST = { Manifest.permission.RECORD_AUDIO, Manifest.permission.READ_CONTACTS, Manifest.permission.CALL_PHONE, Manifest.permission.SEND_SMS };

    static boolean is(Context c) { return c.getSystemService(DevicePolicyManager.class).isDeviceOwnerApp(c.getPackageName()); }

    /** Run once by the home screen. Always the home screen, awake while plugged in, no lock screen in the way. */
    static void settleIn(Context c) {
        DevicePolicyManager d = c.getSystemService(DevicePolicyManager.class);
        ComponentName me = new ComponentName(c, Owner.class);
        IntentFilter home = new IntentFilter(Intent.ACTION_MAIN);
        home.addCategory(Intent.CATEGORY_HOME);
        home.addCategory(Intent.CATEGORY_DEFAULT);
        d.addPersistentPreferredActivity(me, home, new ComponentName(c, HomeActivity.class));
        for (String p : TRUST) d.setPermissionGrantState(me, c.getPackageName(), p, DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED);
        d.setGlobalSetting(me, Settings.Global.STAY_ON_WHILE_PLUGGED_IN, "7");
        d.setKeyguardDisabled(me, true);
    }

    /** Hands the phone back, completely. */
    @SuppressWarnings("deprecation")
    static void letGo(Context c) {
        DevicePolicyManager d = c.getSystemService(DevicePolicyManager.class);
        ComponentName me = new ComponentName(c, Owner.class);
        d.clearPackagePersistentPreferredActivities(me, c.getPackageName());
        for (String p : TRUST) d.setPermissionGrantState(me, c.getPackageName(), p, DevicePolicyManager.PERMISSION_GRANT_STATE_DEFAULT);
        d.setGlobalSetting(me, Settings.Global.STAY_ON_WHILE_PLUGGED_IN, "0");
        d.setKeyguardDisabled(me, false);
        d.clearDeviceOwnerApp(c.getPackageName());
    }
}
