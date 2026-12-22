# file: tests/e2e_browser.py
# Teste REAL em Chromium (Playwright): menus dropdown, Play 3D/2D, arrastar mouse em 2D E 3D, UI Builder e screenshots.

import os
from playwright.sync_api import sync_playwright

CHROME = "/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome"
OUT = "/home/user/tests/shots"
os.makedirs(OUT, exist_ok=True)

console_errors, page_errors, failed_requests = [], [], []

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=CHROME,
        headless=True,
        args=[
            "--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage",
            "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
        ],
    )
    page = browser.new_page(viewport={"width": 1400, "height": 820})
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.on("response", lambda r: failed_requests.append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)

    page.goto("http://127.0.0.1:3000/", wait_until="networkidle", timeout=30000)
    page.wait_for_timeout(1000)

    # 1. Test 3D W (Move) direct object dragging on canvas!
    p3_before = page.evaluate("() => { const n = NexusEngine.scenes.activeScene.find('VoidRunnerPlayer'); return {x:+n.position.x.toFixed(2), z:+n.position.z.toFixed(2)}; }")
    page.locator("#toolbar button", has_text="W").first.click()
    box3 = page.locator("#viewport-3d").bounding_box()
    page.mouse.move(box3["x"] + 450, box3["y"] + 160)
    page.mouse.down()
    page.mouse.move(box3["x"] + 570, box3["y"] + 120, steps=8)
    page.mouse.up()
    page.wait_for_timeout(300)
    p3_after = page.evaluate("() => { const n = NexusEngine.scenes.activeScene.find('VoidRunnerPlayer'); return {x:+n.position.x.toFixed(2), z:+n.position.z.toFixed(2)}; }")
    print("3D drag (W) player:", p3_before, "->", p3_after)
    page.screenshot(path=f"{OUT}/v2_01_3d_moved.png")

    # 2. Test real MenuBar dropdown (Jogo -> Play 2D)
    page.locator("#menubar button", has_text="Jogo").click()
    page.wait_for_timeout(200)
    page.screenshot(path=f"{OUT}/v2_02_menu_open.png")
    page.locator(".menu-dd-item", has_text="Pixel Dash").click()
    page.wait_for_timeout(800)
    print("After Menu->Jogo->Pixel Dash:", page.evaluate("() => ({mode:NexusEngine.mode, scene:NexusEngine.scenes.activeScene?.name, cam2d:NexusEngine.scenes.activeScene?.camera2D})"))
    page.screenshot(path=f"{OUT}/v2_03_play_2d_framed.png")

    # 3. Edit 2D + real mouse drag on PixelPlayer (compute screen coords from camera2D!)
    page.locator("#toolbar button", has_text="Editar").click()
    page.wait_for_timeout(250)
    p2_info = page.evaluate("""() => {
      const s = NexusEngine.scenes.activeScene;
      const n = s.find('PixelPlayer');
      const c = s.camera2D;
      return { x: n.position.x, y: n.position.y, sx: (n.position.x + 14 - c.x) * c.zoom, sy: (n.position.y + 18 - c.y) * c.zoom };
    }""")
    box2 = page.locator("#viewport-2d").bounding_box()
    page.mouse.move(box2["x"] + p2_info["sx"], box2["y"] + p2_info["sy"])
    page.mouse.down()
    page.mouse.move(box2["x"] + p2_info["sx"] + 120, box2["y"] + p2_info["sy"] - 60, steps=10)
    page.mouse.up()
    page.wait_for_timeout(300)
    p2_after = page.evaluate("() => { const n = NexusEngine.scenes.activeScene.find('PixelPlayer'); return {x:+n.position.x.toFixed(1), y:+n.position.y.toFixed(1)}; }")
    print("2D drag player:", {"x": p2_info["x"], "y": p2_info["y"]}, "->", p2_after)
    page.screenshot(path=f"{OUT}/v2_04_edit_2d_moved.png")

    # 4. UI Builder preset check
    page.locator(".tab-btn", has_text="UI Builder").click()
    page.wait_for_timeout(200)
    page.locator("button", has_text="Tela Inicial").click()
    page.wait_for_timeout(300)
    page.screenshot(path=f"{OUT}/v2_05_ui_builder_clean.png")

    browser.close()

print("PAGE ERRORS:", len(page_errors), page_errors)
print("CONSOLE ERRORS:", len(console_errors), console_errors)
print("FAILED REQUESTS:", len(failed_requests), failed_requests)
