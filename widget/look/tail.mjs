try {
  sh(`am start -W -n ${APP}/.MainActivity`);
  await attach();
  dpr = await page("devicePixelRatio");
  await until("document.documentElement.dataset.ready==='1'", 90000);
  await page(`FiniNative.save(JSON.stringify({...JSON.parse(FiniNative.load()||"{}"),adult:true,finis:[1068,1077,1095],favourite:1068,names:{},links:{1068:{source:"weather",config:{value:"51.5,-0.12",label:"London"}}},still:false,met:1}))`);
  await page("setTimeout(()=>location.reload(),50)");
  await wait(4000);
  await until("document.documentElement.dataset.ready==='1'", 90000);
  await until("FiniNative.frames(1068,'happy')===8", 120000);
  note("state " + (await page("FiniNative.load()")).slice(0, 300));
  await page("FiniNative.pin()");
  await wait(3500);
  await tapScreen("Android offers to add it", /text="(Add automatically|Add to home screen|Add)"/i);
  await wait(2500);
  note("status " + (await page("FiniNative.status()")));
  const look = async (n) => {
    sh("input keyevent KEYCODE_HOME");
    await wait(5000);
    shot(n);
    try { note(sh("uiautomator dump /sdcard/ui.xml 2>&1")); } catch (e) { note("dump: " + String(e.message).slice(0, 300)); }
    note([...sh("cat /sdcard/ui.xml").matchAll(/(?:text|resource-id|content-desc)="([^"]+)"/g)].map((m) => m[1]).join(" | ").slice(0, 1800));
  };
  await look("q-moving");
  await page(`FiniNative.save(JSON.stringify({...JSON.parse(FiniNative.load()),still:true}))`);
  await look("q-still");
} catch (e) { note("STOP " + e.message); }
note(sh("logcat -d -v brief").split("\n").filter((l) => /appwidget|remoteviews|InflateException|Fini\b|boo\.fini|ViewFlipper/i.test(l) && !/ActivityManager|PackageManager|dex2oat|chromium/.test(l)).slice(-60).map((l) => l.slice(0, 260)).join("\n"));
process.exit(0);
