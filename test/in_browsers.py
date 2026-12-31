"""The real Firefox and Chromium, with a window: select text on a page, press Alt+Shift+K, open the menu, type in the small window.
in_browsers.py firefox|chromium. The sound card is recorded by the workflow."""
import glob
import json
import os
import pathlib
import subprocess
import sys
import tempfile
import time

top = pathlib.Path(__file__).resolve().parent.parent
out = top / "out"
out.mkdir(exist_ok=True)
kind = sys.argv[1]
long_text = " ".join(f"This is sentence number {n}, and it goes on for a while." for n in range(1, 31))
page_file = pathlib.Path(tempfile.mkdtemp()) / "tea.html"
page_file.write_text(f"""<!doctype html><meta charset=utf-8><title>Tea for two</title><style>body{{font:20px/1.6 Georgia;max-width:720px;margin:60px auto;color:#222}}</style>
<h1>How to make tea for two</h1><p id=a>Your parcel is next to the plant. The kettle has finished, and the cups are warm.</p><p>Pour the water slowly and wait four minutes.</p><p id=b>{long_text}</p>""")
marks = open(out / f"{kind}.times", "w")
began = float(os.environ["BEGAN"])


def mark(what):
    print(f"{time.time() - began:.1f} {what}", file=marks, flush=True)


def shot(name):
    subprocess.run(["import", "-window", "root", str(out / f"{kind}-{name}.png")], check=True)


def keys(*k):
    subprocess.run(["xdotool", "key", "--clearmodifiers", *k], check=True)


def select(run, which):
    run(f"const r=document.createRange();r.selectNodeContents(document.getElementById('{which}'));const s=getSelection();s.removeAllRanges();s.addRange(r);document.getElementById('{which}').scrollIntoView({{block:'center'}})")


def play(run, popup):
    time.sleep(2)
    select(run, "a")
    time.sleep(1)
    mark("short")
    keys("alt+shift+k")
    time.sleep(7)
    select(run, "a")
    x, y = 520, 300
    subprocess.run(["xdotool", "mousemove", str(x), str(y), "click", "3"], check=True)
    time.sleep(1.5)
    shot("menu")
    keys("Escape")
    popup()
    select(run, "b")
    time.sleep(1)
    mark("long")
    keys("alt+shift+k")
    time.sleep(75)
    mark("end")


if kind == "firefox":
    from selenium import webdriver

    options = webdriver.FirefoxOptions()
    options.set_preference("extensions.webextensions.uuids", json.dumps({"kanti-tts@kantiai.com": "11111111-2222-4333-8444-555555555555"}))
    d = webdriver.Firefox(options=options, service=webdriver.FirefoxService(service_args=["--allow-system-access"]))
    d.set_window_position(0, 0)
    d.set_window_size(1200, 740)
    d.install_addon(glob.glob(str(top / "dist/*.xpi"))[0], temporary=True)
    d.get(page_file.as_uri())

    def popup():
        # Only Firefox itself may open an extension's page, so ask it from its own side.
        old = set(d.window_handles)
        with d.context(d.CONTEXT_CHROME):
            d.execute_script("""gBrowser.selectedTab = gBrowser.addTab(arguments[0], { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() })""",
                             "moz-extension://11111111-2222-4333-8444-555555555555/popup.html")
        time.sleep(2)
        d.switch_to.window((set(d.window_handles) - old).pop())
        d.execute_script("document.getElementById('text').value='Turn left at the next street.'")
        mark("window")
        d.find_element("id", "speak").click()
        time.sleep(4)
        print("window says:", d.find_element("id", "status").text)
        d.close()
        d.switch_to.window(d.window_handles[0])

    play(d.execute_script, popup)
    d.quit()
else:
    from playwright.sync_api import sync_playwright

    folder = tempfile.mkdtemp()
    build = str(top / "build/chrome-edge")
    with sync_playwright() as p:
        c = p.chromium.launch_persistent_context(folder, headless=False, no_viewport=True, args=[f"--load-extension={build}", f"--disable-extensions-except={build}", "--window-position=0,0", "--window-size=1200,740"])
        page = c.pages[0]
        page.goto(page_file.as_uri())
        worker = c.service_workers[0] if c.service_workers else c.wait_for_event("serviceworker")
        wrong = []
        worker.on("console", lambda m: wrong.append(m.text) if m.type == "error" else None)

        def popup():
            w = c.new_page()
            w.goto(worker.url.replace("background.js", "popup.html"))
            w.fill("#text", "Turn left at the next street.")
            mark("window")
            w.click("#speak")
            time.sleep(4)
            print("window says:", w.inner_text("#status"))
            w.close()
            page.bring_to_front()

        play(lambda js: page.evaluate("() => {" + js + "}"), popup)
        assert not wrong, wrong
        c.close()
print(kind, "ran")
