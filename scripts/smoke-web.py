"""Optional UI smoke test. Requires Python 3, Playwright and Chromium."""
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]


def check(browser, file, width):
    page = browser.new_page(viewport={"width": width, "height": 900})
    errors = []
    requests = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: requests.append(r.url) if r.url.startswith("http") else None)
    page.goto(file.as_uri())
    source = page.locator("#input")
    output = page.locator("#result")
    assert "中值滤波" in page.locator(".choice.active").inner_text()
    source.press("Space")
    assert output.input_value() == "中值滤波"
    source.press_sequentially("gaussianlvbo")
    source.press("1")
    assert output.input_value() == "中值滤波高斯滤波"
    page.locator("#reset").click()
    source.fill("filter")
    source.press("ArrowDown")
    source.press("Space")
    assert output.input_value() == "滤波器"
    source.fill("Anything123")
    source.press("Enter")
    assert output.input_value() == "滤波器Anything123"
    page.locator("#reset").click()
    page.locator("#examples").get_by_text("电脑をtsukau").click()
    assert page.locator("#parts .part").count() == 3
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    # A key pressed while a system IME is composing must stay with that IME.
    source.dispatch_event("compositionstart")
    source.press("Enter")
    assert output.input_value() == ""
    source.dispatch_event("compositionend")
    page.locator(".choice.active").click()
    assert output.input_value() == "パソコンを使う"
    source.fill("学校にiku")
    page.locator("[data-target=zh]").click()
    source.press("Space")
    assert output.input_value() == "パソコンを使う去学校"
    source.fill("clear")
    source.press("Escape")
    assert source.input_value() == ""
    page.locator("#help").click()
    page.locator("dialog button").click()

    # Stub only the optional translator. Never download a model during tests.
    page.evaluate("Object.defineProperty(window, 'Translator', {configurable:true, value:undefined})")
    page.locator("#sentence").click()
    assert "未提供" in page.locator("#candidates").inner_text()
    page.evaluate("""Object.defineProperty(window, 'Translator', {value:{
        create: async ({targetLanguage}) => ({
            translate: async text => {
                await new Promise(r => setTimeout(r, text === 'old' ? 700 : 10));
                return targetLanguage + '-' + text;
            }
        })
    }})""")
    source.fill("old")
    page.locator("#candidates .primary").click()
    page.wait_for_timeout(350)
    source.fill("new")
    page.wait_for_timeout(800)
    assert page.locator(".choice.active").inner_text() == "zh-new"
    # A second language pack can invalidate the first Chrome session.
    page.evaluate("""() => {
        window.attempts = 0;
        Translator.availability = async () => 'available';
        Translator.create = async () => {
            const attempt = ++window.attempts;
            return { translate: async text => {
                if (attempt === 1) throw new Error('invalidated session');
                return 'ja-' + text;
            }};
        };
    }""")
    page.locator("[data-target=ja]").click()
    page.locator("#candidates .primary").click()
    page.locator(".choice.active").wait_for(timeout=4000)
    assert page.locator(".choice.active").inner_text() == "ja-new"
    assert page.evaluate("window.attempts") == 2
    assert not requests, requests
    assert not errors, errors
    print(file.name, width, "OK")
    page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    check(browser, root / "index.html", 1280)
    check(browser, root / "dist" / "TransInput.html", 375)
    browser.close()
