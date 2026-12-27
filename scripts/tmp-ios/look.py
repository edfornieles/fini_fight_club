"""Opens pages in Safari on a simulated iPhone, before and after a real finger scroll, and says where the bottom menu is."""
import json, os, subprocess, time, urllib.request
out = "scripts/tmp-ios/out"; os.makedirs(out, exist_ok=True)
sh = lambda c: subprocess.run(c, shell=True, capture_output=True, text=True).stdout.strip()
log = open(f"{out}/log.txt", "w")
def say(*a): print(*a, flush=True); print(*a, file=log, flush=True)
devs = json.loads(sh("xcrun simctl list devices available -j"))["devices"]
runtime = sorted(k for k in devs if "iOS" in k and any("iPhone" in d["name"] for d in devs[k]))[-1]
phone = next((d for d in devs[runtime] if d["name"].endswith(" Pro")), next(d for d in devs[runtime] if "iPhone" in d["name"]))
say(runtime, phone["name"]); udid = phone["udid"]
sh(f"xcrun simctl boot {udid}"); sh(f"xcrun simctl bootstatus {udid} -b")
sh("sudo safaridriver --enable"); subprocess.Popen(["safaridriver", "-p", "4455"]); time.sleep(3)
def call(path, body=None, method=None):
    r = urllib.request.Request("http://localhost:4455" + path, data=None if body is None else json.dumps(body).encode(), headers={"Content-Type": "application/json"}, method=method or ("GET" if body is None else "POST"))
    return json.loads(urllib.request.urlopen(r, timeout=180).read())["value"]
s = "/session/" + call("/session", {"capabilities": {"alwaysMatch": {"browserName": "safari", "platformName": "iOS", "safari:useSimulator": True, "safari:deviceUDID": udid}}})["sessionId"]
WHERE = """const n=document.querySelector('.site-nav-links');if(!n)return 'NO MENU';const r=n.getBoundingClientRect(),v=visualViewport,e=document.elementFromPoint(innerWidth/2,Math.min(r.top+20,innerHeight-2));
return JSON.stringify({top:Math.round(r.top),bottom:Math.round(r.bottom),inner:innerHeight,vv:Math.round(v.height),wide:innerWidth,page:document.documentElement.scrollWidth,y:Math.round(scrollY),onTop:n.contains(e)||String(e&&e.className)})"""
js = lambda c: call(s + "/execute/sync", {"script": c, "args": []})
def swipe(a, b):
    call(s + "/actions", {"actions": [{"type": "pointer", "id": "f", "parameters": {"pointerType": "touch"}, "actions": [{"type": "pointerMove", "duration": 0, "x": 200, "y": a}, {"type": "pointerDown", "button": 0}, {"type": "pointerMove", "duration": 250, "x": 200, "y": b}, {"type": "pointerUp", "button": 0}]}]})
base = os.environ.get("SITE", "https://fini.boo")
for name, path in [("home", "/"), ("collection", "/collection"), ("start", "/start"), ("play", "/play"), ("run", "/run")]:
    try:
        call(s + "/url", {"url": base + path}); time.sleep(6)
        say(name, "opened", js(WHERE)); sh(f"xcrun simctl io {udid} screenshot --type=jpeg {out}/{name}-1.jpg")
        for i, (a, b) in enumerate([(560, 160), (560, 160), (200, 450)]):
            swipe(a, b); time.sleep(1.5); say(name, "swipe", i, js(WHERE))
            if i: sh(f"xcrun simctl io {udid} screenshot --type=jpeg {out}/{name}-{i+1}.jpg")
    except Exception as e: say(name, "failed", e, getattr(e, "read", lambda: b"")()[:300])
