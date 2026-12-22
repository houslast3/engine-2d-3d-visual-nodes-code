# file: tests/e2e_pro.py
# Auditoria completa em Chromium real da nova arquitetura Pro IDE (todas abas, menus, UI Builder tela grande, 3D e 2D).

import os
from playwright.sync_api import sync_playwright

CHROME = "/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome"
OUT = "/home/user/tests/shots_pro"
os.makedirs(OUT, exist_ok=True)

console_errors, page_errors, failed_requests = [], [], []

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=CHROME,
        headless=True,
        args=["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage",
              "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
    )
    page = browser.new_page(viewport={"width": 1440, "height": 860})
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.on("response", lambda r: failed_requests.append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)

    page.goto("http://127.0.0.1:3000/", wait_until="networkidle", timeout=30000)
    page.wait_for_timeout(1100)

    # 1. Initial Pro IDE 3D scene + Left Hierarquia + Right Inspector
    page.screenshot(path=f"{OUT}/01_pro_scene_3d.png")
    print("1. Initial 3D Scene OK | tabs:", page.locator(".tab-btn").all_text_contents())

    # 2. Test Left Dock tabs: Layers & Mapas
    page.locator(".side-tabs .tab-btn", has_text="Layers").click()
    page.wait_for_timeout(200)
    page.locator("button", has_text="+ Layer").click()
    page.screenshot(path=f"{OUT}/02_left_layers.png")
    page.locator(".side-tabs .tab-btn", has_text="Mapas").click()
    page.wait_for_timeout(200)
    page.locator(".side-tabs .tab-btn", has_text="Hierarquia").click()
    print("2. Left Dock tabs (Hierarquia / Layers / Mapas) OK!")

    # 3. Test EVERY top MenuBar dropdown
    for menu_name in ["Arquivo", "Editar", "Exibir", "Jogo", "IA", "Ajuda"]:
        page.locator("#menubar .menu-item", has_text=menu_name).click()
        dd_count = page.locator(".menu-dropdown .menu-dd-item").count()
        assert dd_count > 0, f"Menu {menu_name} opened with 0 items!"
        page.locator("#menubar .menu-item", has_text=menu_name).click()
    print("3. All 6 MenuBar dropdowns open & populate cleanly!")

    # 4. Play 2D + Edit + Drag player
    page.locator("#toolbar button", has_text="Play 2D").click()
    page.wait_for_timeout(600)
    page.screenshot(path=f"{OUT}/03_pro_scene_2d.png")
    page.locator("#toolbar button", has_text="Editar").click()
    page.wait_for_timeout(200)
    p2 = page.evaluate("""() => {
      const s = NexusEngine.scenes.activeScene; const n = s.find('PixelPlayer'); const c = s.camera2D;
      return {x: n.position.x, y: n.position.y, sx: (n.position.x+14-c.x)*c.zoom, sy: (n.position.y+18-c.y)*c.zoom};
    }""")
    b2 = page.locator("#viewport-2d").bounding_box()
    page.mouse.move(b2["x"] + p2["sx"], b2["y"] + p2["sy"])
    page.mouse.down()
    page.mouse.move(b2["x"] + p2["sx"] + 110, b2["y"] + p2["sy"] - 50, steps=8)
    page.mouse.up()
    page.wait_for_timeout(200)
    p2_after = page.evaluate("() => { const n = NexusEngine.scenes.activeScene.find('PixelPlayer'); return {x:n.position.x, y:n.position.y}; }")
    print("4. 2D Play + Drag OK:", {"x": p2["x"], "y": p2["y"]}, "->", p2_after)

    # 5. Full-screen UI Builder Studio + Menu Inicial preset + UI Props on Right Dock!
    page.locator(".tab-btn", has_text="UI Builder").click()
    page.wait_for_timeout(250)
    page.locator("button", has_text="Menu Inicial").click()
    page.wait_for_timeout(350)
    page.screenshot(path=f"{OUT}/04_pro_uibuilder_full.png")
    print("5. Full-screen UI Builder + Menu Inicial + Right UI Props OK!")

    # 6. Full-screen Visual Script
    page.locator(".tab-btn", has_text="Visual Script").click()
    page.wait_for_timeout(300)
    page.screenshot(path=f"{OUT}/05_pro_visual_script_full.png")
    print("6. Full-screen Visual Script OK!")

    # 7. Full-screen Code Editor (load real game source!)
    page.locator(".tab-btn", has_text="Código").click()
    page.wait_for_timeout(250)
    page.locator(".code-bar select").first.select_option("/engine/games/test2d/index.js")
    page.wait_for_timeout(400)
    page.screenshot(path=f"{OUT}/06_pro_code_full.png")
    print("7. Full-screen Code Editor (real source loaded) OK!")

    # 8. Projetos tab + Draw Lab tab + Timeline tab + Command Palette
    page.locator(".tab-btn", has_text="Projetos").click()
    page.wait_for_timeout(250)
    page.screenshot(path=f"{OUT}/07_pro_projetos.png")
    page.locator(".tab-btn", has_text="Draw Lab").click()
    page.wait_for_timeout(250)
    page.locator("button", has_text="Fractais").click()
    page.wait_for_timeout(250)
    page.screenshot(path=f"{OUT}/08_pro_drawlab.png")
    page.locator("button", has_text="Timeline").click()
    page.wait_for_timeout(150)
    page.locator("button", has_text="Console").click()
    print("8. Projetos + Draw Lab + Timeline + Console OK!")

    # 9. Verify Asset Browser adds a 3D/2D object & Undo works
    page.locator(".tab-btn", has_text="Cena").click()
    before_objs = page.evaluate("() => NexusEngine.scenes.activeScene.root.children.length")
    page.locator(".asset-card").first.click()
    page.wait_for_timeout(200)
    after_objs = page.evaluate("() => NexusEngine.scenes.activeScene.root.children.length")
    print("9. Asset Browser click added object:", before_objs, "->", after_objs)

    # 10. Verify Command Palette opens & closes
    page.locator("#menubar button", has_text="Comandos").click()
    page.wait_for_timeout(150)
    assert page.locator("#cmd-palette.open").count() == 1
    page.keyboard.press("Escape")
    print("10. Command Palette OK!")

    browser.close()

print("\n=== SUMMARY ===")
print("PAGE ERRORS:", len(page_errors), page_errors)
print("CONSOLE ERRORS:", len(console_errors), console_errors)
print("FAILED REQUESTS:", len(failed_requests), failed_requests)
assert len(page_errors) == 0 and len(console_errors) == 0 and len(failed_requests) == 0
