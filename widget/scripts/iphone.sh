#!/bin/bash
# Uses the iPhone app on a simulated iPhone (a Mac with Xcode only) and keeps pictures in widget/shots-iphone.
# Build first: npm run widget:iphone, then xcodegen in widget/iphone. `iphone.sh build` stops once it's built, `iphone.sh try` starts from there, and then `iphone.sh store` makes the pictures for the App Store (or only those named: `store 4-pack 6-play`, with `clean` first for an empty home screen). It never signs in: the accounts are the real ones.
set -uo pipefail
cd "$(dirname "$0")/../iphone"
out="$PWD/../shots-iphone"; mkdir -p "$out"
# A simulated phone can hang for good, so nothing gets for ever: `within 60 something`.
within() { perl -e 'alarm shift; exec @ARGV or exit 127' "$@"; }
say() { echo "$(date +%H:%M:%S) $*"; }
phone="${PHONE:-$(xcrun simctl list devices available -j | python3 -c '
import json, sys
best = max(((k.rsplit("iOS-", 1)[1].replace("-", "."), d["name"], d["udid"]) for k, v in json.load(sys.stdin)["devices"].items() if "iOS-" in k for d in v if d["name"] in ("iPhone 17", "iPhone 16")), key=lambda x: ([int(n) for n in x[0].split(".")], x[1]))
print("Using", best[1], "with iOS", best[0], file=sys.stderr); print(best[2])')}"
if [ "${1:-}" != try ] && [ "${1:-}" != store ]; then
xcodebuild build-for-testing -project Finiboo.xcodeproj -scheme Finiboo -destination "generic/platform=iOS Simulator" -derivedDataPath build ARCHS=arm64 CODE_SIGN_IDENTITY=- 2>&1 | tee "$out/build.txt" | grep -E "error:|warning: .*Finiboo|BUILD" | sort -u | head -60
grep -q "TEST BUILD SUCCEEDED" "$out/build.txt" || exit 1
[ "${1:-}" = build ] && exit
fi
# The store's pictures want an empty home screen.
if [ "${1:-}" = store ] && { [ -z "${2:-}" ] || [ "$2" = clean ]; }; then within 60 xcrun simctl shutdown "$phone"; within 120 xcrun simctl erase "$phone"; fi
say "Starting the phone"
within 60 xcrun simctl boot "$phone"; within 420 xcrun simctl bootstatus "$phone" -b | tail -3; say "Started"
within 30 xcrun simctl status_bar "$phone" override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularBars 4 || true
export TEST_RUNNER_SHOTS="$out" TEST_RUNNER_PHOTOS="${PHOTOS:-150}" TEST_RUNNER_FINI_STATE="$(cd ../.. && npx vite-node widget/scripts/iphone-state.ts)"
(xcrun simctl spawn "$phone" log stream --style compact --predicate 'eventMessage CONTAINS "Finiboo" OR process == "FinibooWidget" OR eventMessage CONTAINS "boo.fini"' > "$out/phone-log.txt" 2>&1 &)
bad=0
[ "${1:-}" = store ] && { export PHONE="$phone"; cd ../..; shift; exec npx vite-node widget/scripts/iphone-store.ts "$@"; }
for t in ${TESTS:-test1Begin test2AtHome test3Large test4Touch test5Others}; do
  say "$t"
  within 540 xcodebuild test-without-building -project Finiboo.xcodeproj -scheme Finiboo -destination "id=$phone" -derivedDataPath build -only-testing:"FinibooTests/PhoneTest/$t" > "$out/$t.txt" 2>&1 || { bad=1; echo "FAILED $t"; grep -E "error:|XCTAssert" "$out/$t.txt" | cut -c1-600 | head; }
  # Two seconds and a bit of the home screen, to see whether anybody moves.
  if [ "$t" = test3Large ]; then
    xcrun simctl io "$phone" recordVideo --codec h264 --force "$out/widget.mp4" & rec=$!; sleep 9; kill -INT $rec; sleep 5; kill -9 $rec 2>/dev/null
    for i in 1 2 3 4 5 6; do within 30 xcrun simctl io "$phone" screenshot "$out/36-moving-$i.png" >/dev/null 2>&1; done
  fi
done
say "Done"; data=$(within 30 xcrun simctl get_app_container "$phone" boo.fini.widget group.boo.fini.widget 2>/dev/null); du -sh "$data/album" 2>/dev/null; find "$data/album" -name '*.pic' | wc -l; ls "$data"
cp "$data/readings.json" "$data/done.json" "$data/towns.json" "$out/" 2>/dev/null
exit $bad
