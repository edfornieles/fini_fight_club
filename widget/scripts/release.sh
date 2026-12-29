#!/bin/sh
# Uses the very file a store would hand out, on an emulated phone with no internet: it opens, takes an answer and rips a pack.
# No internet because the release version counts people, and this isn't one. It is taken off again before the internet comes back.
# `sh widget/scripts/release.sh app-release.apk <folder for pictures>`
say() { adb shell rm -f /sdcard/ui.xml; adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1; adb shell cat /sdcard/ui.xml 2>/dev/null | tr '>' '\n'; }
# Waits for words on the screen, then leaves where they are in $X and $Y.
wait_for() {
  for i in $(seq 40); do
    sleep 4
    AT=$(say | grep "$1" | tail -1 | sed -n 's/.*bounds="\[\([0-9]*\),\([0-9]*\)\]\[\([0-9]*\),\([0-9]*\)\]".*/\1 \2 \3 \4/p')
    if [ -n "$AT" ]; then set -- "$1" $AT; X=$((($2 + $4) / 2)); Y=$((($3 + $5) / 2)); return 0; fi
  done
  echo "FAIL never saw: $1"
  return 1
}
use() {
  adb shell am start -W -n boo.fini.widget/.MainActivity
  wait_for "14 or over" || return 1
  adb exec-out screencap -p > "$1/release-1.png"
  echo "ok   the release version opens"
  adb shell input tap $X $Y
  wait_for "Press the pack" || return 1
  sleep 15
  adb exec-out screencap -p > "$1/release-2.png"
  echo "ok   it works without the internet"
  W=$(adb shell wm size | tail -1 | sed 's/.*: //; s/x.*//'); H=$(adb shell wm size | tail -1 | sed 's/.*x//' | tr -d '\r')
  # Only again if the pack is still shut: one tap too many turns the first card over.
  for i in 1 2 3; do
    adb shell input tap $((W / 2)) $((H * 42 / 100))
    sleep 15
    say | grep -q "Press the pack" || break
  done
  adb exec-out screencap -p > "$1/release-3.png"
  wait_for "turn it over" || return 1
  echo "ok   a pack rips in the release version"
}
adb uninstall boo.fini.widget > /dev/null 2>&1
adb shell cmd connectivity airplane-mode enable
sleep 5
if adb shell ping -c 1 -W 3 8.8.8.8 > /dev/null 2>&1; then echo "FAIL still online, so the release version was not opened"; exit 1; fi
adb logcat -c
adb install "$1" || exit 1
use "$2"; BAD=$?
if adb logcat -d | grep -A 12 "FATAL EXCEPTION" | grep "boo.fini"; then BAD=1; fi
if [ $BAD != 0 ]; then adb exec-out screencap -p > "$2/release-lost.png"; adb logcat -d | grep -E "FATAL|boo.fini|chromium" | tail -40; fi
adb uninstall boo.fini.widget
adb shell cmd connectivity airplane-mode disable
exit $BAD
