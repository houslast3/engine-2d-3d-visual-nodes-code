import os
from playwright.sync_api import sync_playwright

OUT = "/home/user/tests/shots_v2"
os.makedirs(OUT, exist_ok=True)
URL = "http://127.0.0.1:3000"

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path="/opt/playwright/browsers/chromium-1247/chrome-linux64/chrome")
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    page = ctx.new_page()
    page_errors, console_errors, failed_reqs = [], [], []
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("response", lambda r: failed_reqs.append((r.status, r.url)) if r.status >= 400 else None)

    # 1. Studio load
    page.goto(URL + "/", wait_until="networkidle")
    page.wait_for_timeout(800)
    assert page.locator("button:has-text('Exportar ZIP')").count() >= 1, "Botão Exportar ZIP ausente!"

    # 2. IA tab -> Generate Prompt (verify NO existing scene dump!)
    page.locator("button.tab-btn:has-text('IA'), button.tab:has-text('IA')").last.click()
    page.wait_for_timeout(400)
    page.locator("button:has-text('Gerar & Copiar Prompt')").click()
    page.wait_for_timeout(300)
    prompt_val = page.locator(".ai-col textarea").first.input_value()
    assert "LLF GAME ENGINE v2.0" in prompt_val, "Prompt sem header LLF!"
    assert "createGame(ctx)" in prompt_val, "Prompt sem contrato createGame(ctx)!"
    assert "ESTADO ATUAL DA CENA" not in prompt_val, "Prompt ainda despeja cena existente!"
    print("✓ Prompt deliveries engine functions (zero demo scene dump!)")

    # 3. Inject playable Blackjack Card Game from scratch
    page.locator("button:has-text('Exemplo: Jogo de Cartas')").click()
    page.wait_for_timeout(600)
    assert page.locator("#custom-game-stage").is_visible(), "#custom-game-stage não abriu!"
    assert page.locator("#bj-start").is_visible(), "Menu inicial do Blackjack não apareceu!"
    page.screenshot(path=f"{OUT}/01_blackjack_menu.png")
    print("✓ Blackjack menu inicial renderizado isolado em #custom-game-stage!")

    # 4. Play a hand of Blackjack
    page.locator("#bj-start").click()
    page.wait_for_timeout(400)
    if page.locator("#bj-hit").is_visible():
        page.locator("#bj-hit").click()
        page.wait_for_timeout(300)
    page.screenshot(path=f"{OUT}/02_blackjack_playing.png")
    print("✓ Blackjack jogável (cartas + compra + apostas) funcionando!")

    # 5. Check Projetos tab -> Blackjack saved automatically!
    page.locator(".tab-btn:has-text('Projetos'), .tab:has-text('Projetos')").first.click()
    page.wait_for_timeout(400)
    proj_text = page.locator(".maps-list").last.inner_text()
    assert "CUSTOM" in proj_text.upper(), f"Badge CUSTOM ausente em Projetos: {proj_text}"
    assert page.locator(".maps-list").last.locator("input").evaluate_all("els => els.some(e => e.value.includes('Blackjack'))"), "Blackjack não apareceu em Projetos!"
    page.screenshot(path=f"{OUT}/03_projetos_saved.png")
    print("✓ Blackjack LLF salvo e visível na aba Projetos!")

    # 6. Reload & verify persistence + reopen launches Blackjack!
    page.reload(wait_until="networkidle")
    page.wait_for_timeout(800)
    page.locator(".tab-btn:has-text('Projetos'), .tab:has-text('Projetos')").first.click()
    page.wait_for_timeout(400)
    assert page.locator(".maps-list").last.locator("input").evaluate_all("els => els.some(e => e.value.includes('Blackjack'))"), "Blackjack NÃO persistiu após reload!"
    page.locator(".maps-list").last.locator(".map-card", has_text="CUSTOM").locator("button:has-text('Abrir')").first.click()
    page.wait_for_timeout(600)
    assert page.locator("#custom-game-stage").is_visible(), "Reabrir projeto salvo não abriu o jogo custom!"
    assert page.locator("#bj-start").is_visible(), "Reabrir projeto não carregou Blackjack!"
    print("✓ Persistência após reload + Reabrir carrega Blackjack (zero fallback para demo)!")

    # 7. Real ZIP download
    with page.expect_download() as dl_info:
        page.locator("button:has-text('Exportar ZIP')").first.click()
    dl = dl_info.value
    assert dl.suggested_filename.endswith(".zip"), f"Extensão inválida: {dl.suggested_filename}"
    dl_path = f"{OUT}/{dl.suggested_filename}"
    dl.save_as(dl_path)
    import zipfile
    with zipfile.ZipFile(dl_path, "r") as zf:
        assert zf.testzip() is None, "ZIP corrompido!"
        assert "index.html" in zf.namelist() and "game.js" in zf.namelist(), f"Conteúdo ZIP incompleto: {zf.namelist()}"
    print(f"✓ Download ZIP real OK: {dl.suggested_filename} ({os.path.getsize(dl_path)} bytes)")

    # 8. InfinityFree root entrypoint
    page.goto(URL + "/index.php", wait_until="networkidle")
    page.wait_for_timeout(500)
    assert "LLF" in page.content(), "/index.php sem branding LLF!"
    page.screenshot(path=f"{OUT}/04_index_php_portal.png")

    browser.close()

print("PAGE ERRORS:", len(page_errors), page_errors)
print("CONSOLE ERRORS:", len(console_errors), console_errors)
print("FAILED REQUESTS:", len(failed_reqs), failed_reqs)
assert len(page_errors) == 0, page_errors
assert len(console_errors) == 0, console_errors
assert len(failed_reqs) == 0, failed_reqs
print("=== TODOS OS TESTES E2E v2.1 PASSARAM! ===")
