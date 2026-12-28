#!/bin/bash
# Uses the iPhone app on a simulated iPhone (a Mac with Xcode only) and keeps pictures in widget/shots-iphone.
# Build first: npm run widget:iphone, then xcodegen in widget/iphone. It never signs in: the accounts are the real ones.
set -uo pipefail
cd "$(dirname "$0")/../iphone"
out="$PWD/../shots-iphone"; rm -rf "$out"; mkdir -p "$out"
phone="${PHONE:-$(xcrun simctl list devices available -j | python3 -c '
import json, sys
best = max(((k.rsplit("iOS-", 1)[1].replace("-", "."), d["name"], d["udid"]) for k, v in json.load(sys.stdin)["devices"].items() if "iOS-" in k for d in v if d["name"] in ("iPhone 17", "iPhone 16")), key=lambda x: ([int(n) for n in x[0].split(".")], x[1]))
print("Using", best[1], "with iOS", best[0], file=sys.stderr); print(best[2])')}"
xcrun simctl boot "$phone" 2>/dev/null; xcrun simctl bootstatus "$phone" -b >/dev/null
xcrun simctl status_bar "$phone" override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularBars 4 || true
export TEST_RUNNER_SHOTS="$out" TEST_RUNNER_PHOTOS="${PHOTOS:-240}" TEST_RUNNER_FINI_STATE="$(cd ../.. && npx vite-node widget/scripts/iphone-state.ts)"
xcodebuild build-for-testing -project Finiboo.xcodeproj -scheme Finiboo -destination "id=$phone" -derivedDataPath build CODE_SIGN_IDENTITY=- 2>&1 | tee "$out/build.txt" | grep -E "error:|warning: .*Finiboo|BUILD|Compiling" | tail -60
grep -q "TEST BUILD SUCCEEDED" "$out/build.txt" || exit 1
(xcrun simctl spawn "$phone" log stream --style compact --predicate 'eventMessage CONTAINS "Finiboo" OR process == "FinibooWidget" OR eventMessage CONTAINS "boo.fini"' > "$out/phone-log.txt" 2>&1 &)
bad=0
for t in ${TESTS:-test1Begin test2AtHome test3Large test4Others}; do
  xcodebuild test-without-building -project Finiboo.xcodeproj -scheme Finiboo -destination "id=$phone" -derivedDataPath build -only-testing:"FinibooTests/PhoneTest/$t" > "$out/$t.txt" 2>&1 || { bad=1; echo "FAILED $t"; grep -E "error:|XCTAssert" "$out/$t.txt" | cut -c1-600 | head; }
  # Two seconds and a bit of the home screen, to see whether anybody moves.
  if [ "$t" = test3Large ]; then
    xcrun simctl io "$phone" recordVideo --codec h264 --force "$out/widget.mp4" & rec=$!; sleep 9; kill -INT $rec; wait $rec
    for i in 1 2 3 4 5 6; do xcrun simctl io "$phone" screenshot "$out/36-moving-$i.png" >/dev/null 2>&1; done
  fi
done
data=$(xcrun simctl get_app_container "$phone" boo.fini.widget group.boo.fini.widget 2>/dev/null); du -sh "$data/album" 2>/dev/null; find "$data/album" -name '*.pic' | wc -l; ls "$data"
cp "$data/readings.json" "$data/done.json" "$data/towns.json" "$out/" 2>/dev/null
exit $bad
