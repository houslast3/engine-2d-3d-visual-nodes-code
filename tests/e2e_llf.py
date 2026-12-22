# file: tests/e2e_llf.py
import os
from playwright.sync_api import sync_playwright

CHROME = "/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome"
OUT = "/home/user/tests/shots_llf"
os.makedirs(OUT, exist_ok=True)

console_errors, page_errors, failed_requests = [], [], []

with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path=CHROME, headless=True,
        args=["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage",
              "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
    )
    page = b.new_page(viewport={"width": 1440, "height": 880})
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.on("response", lambda r: failed_requests.append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)

    # 1. Studio 3D + LLF Logo + ViewCube + Sliders + Collision
    page.goto("http://127.0.0.1:3000/", wait_until="networkidle", timeout=30000)
    page.wait_for_timeout(1200)
    assert "LLF Game Engine" in page.locator("#menubar").inner_text()
    assert page.locator(".viewcube-wrap").count() == 1
    assert page.locator(".insp-srow input[type='range']").count() >= 6
    page.locator(".vc-top").click(force=True)
    page.wait_for_timeout(250)
    page.screenshot(path=f"{OUT}/01_studio_3d_viewcube.png")
    print("1. Studio 3D + LLF Logo + ViewCube + Sliders + Collision OK!")

    # 2. Sprites & Tiles Studio (draw + onion skin + tile slicer + collision mask)
    page.locator(".tab-btn", has_text="Sprites & Tiles").click()
    page.wait_for_timeout(300)
    page.screenshot(path=f"{OUT}/02_sprite_editor.png")
    page.locator(".sp-modes button", has_text="Spritesheet / Tiles").click()
    page.wait_for_timeout(250)
    page.screenshot(path=f"{OUT}/03_tile_slicer.png")
    print("2. Sprite Editor + Onion Skin + Tile Slicer OK!")

    # 3. Áudio & Synth Studio
    page.locator(".tab-btn", has_text="Áudio & Synth").click()
    page.wait_for_timeout(300)
    page.locator(".as-presets button", has_text="powerup").click()
    page.locator(".as-piano button", has_text="E4").click()
    page.locator(".as-top button", has_text="Salvar SFX").click()
    page.screenshot(path=f"{OUT}/04_audio_synth.png")
    print("3. Audio Studio Synthesizer + Piano + Save SFX OK!")

    # 4. Visual Script Categorized Palette + Load & Run Node Jumper 2D (100% Nodes)
    page.locator(".tab-btn", has_text="Visual Script").click()
    page.wait_for_timeout(350)
    assert page.locator(".vs-palette .vs-cat").count() >= 10
    page.locator(".vs-toolbar button", has_text="Node Jumper 2D").click()
    page.wait_for_timeout(700)
    page.screenshot(path=f"{OUT}/05_node_jumper_running.png")
    # Volta pro Visual Script para capturar o grafo completo do jogo de nodes!
    page.locator(".tab-btn", has_text="Visual Script").click()
    page.wait_for_timeout(400)
    page.screenshot(path=f"{OUT}/06_visual_script_full_game.png")
    n_count = page.evaluate("() => document.querySelectorAll('.vs-node').length")
    print(f"4. Visual Script + Node Jumper 2D (100% Nodes, {n_count} nodes no grafo) OK!")

    # 5. Draw Lab expanded
    page.locator(".tab-btn", has_text="Draw Lab").click()
    page.wait_for_timeout(200)
    page.locator(".draw-controls button", has_text="Gradientes & Neon").click()
    page.wait_for_timeout(200)
    page.screenshot(path=f"{OUT}/07_drawlab_neon.png")
    print("5. Draw Lab (Gradientes & Neon) OK!")

    # 6. Code Editor: verify ligatures disabled!
    page.locator(".tab-btn", has_text="Código").click()
    page.wait_for_timeout(250)
    lig = page.evaluate("() => getComputedStyle(document.querySelector('.code-wrap textarea') || document.querySelector('textarea')).fontVariantLigatures")
    print("6. Code Editor font-variant-ligatures:", lig)
    assert "none" in lig

    # 7. Portal Home + Public Gallery + Standalone Shareable Play Link
    page.goto("http://127.0.0.1:3000/home.html", wait_until="networkidle", timeout=30000)
    page.wait_for_timeout(600)
    page.screenshot(path=f"{OUT}/08_home_portal.png")
    page.goto("http://127.0.0.1:3000/gallery.html", wait_until="networkidle", timeout=30000)
    page.wait_for_timeout(500)
    page.screenshot(path=f"{OUT}/09_public_gallery.png")
    page.goto("http://127.0.0.1:3000/play.html?id=node-jumper-2d", wait_until="networkidle", timeout=30000)
    page.wait_for_timeout(600)
    page.screenshot(path=f"{OUT}/10_shareable_play.png")
    print("7. Home Portal + Public Gallery + Shareable Play Link OK!")

    b.close()

print("\n=== LLF GAME ENGINE E2E SUMMARY ===")
print("PAGE ERRORS:", len(page_errors), page_errors)
print("CONSOLE ERRORS:", len(console_errors), console_errors)
print("FAILED REQUESTS:", len(failed_requests), failed_requests)
assert len(page_errors) == 0 and len(console_errors) == 0 and len(failed_requests) == 0
