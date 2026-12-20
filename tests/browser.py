"""Optional Chromium smoke test. Uses a clean context and never contacts a helpline."""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:4037/'
with sync_playwright() as runner:
    browser = runner.chromium.launch()
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url, wait_until='networkidle', timeout=90000)
    page.set_default_timeout(12000)
    for width in (1440, 390, 320):
        page.set_viewport_size({'width':width,'height':920})
        assert page.evaluate('document.documentElement.scrollWidth')==width
    page.set_viewport_size({'width':1360,'height':900})
    page.locator('input').fill('Sarai Kale Khan')
    total = page.locator('.result').count()
    assert total>=2
    with page.expect_download() as task:
        page.locator('.subline button').click()
    assert len(task.value.path().read_text(encoding='utf-8-sig').splitlines())>2
    for index in (0,1):
        page.locator('.results button.add').nth(index).click()
    page.locator('.float .primary').click()
    assert page.locator('.compare').count()==2
    page.get_by_text('Ask DUSIB about this shortlist').click()
    assert page.locator('dialog .request').inner_text().count('NS ')==2
    assert page.locator('dialog a[href^="https://wa.me"]').count()==1
    page.keyboard.press('Escape')
    page.locator('.results .save').first.click()
    page.locator('.detail .primary').click()
    page.locator('dialog .link').last.click()
    page.locator('dialog .choice').first.click()
    page.locator('dialog .primary').click()
    page.locator('nav button').last.click()
    assert page.locator('.log').count()==1
    page.locator('nav button').nth(2).click()
    assert page.locator('.tiles b').count()==4
    page.locator('.language').click()
    page.locator('nav button').first.click()
    page.locator('input').fill('सराय काले खान')
    assert page.locator('.result').count()==total
    page.reload(wait_until='networkidle')
    page.locator('nav button').nth(1).click()
    assert page.locator('.result').count()==1
    page.wait_for_function('navigator.serviceWorker.controller?.state === "activated"',timeout=60000)
    page.context.set_offline(True)
    page.reload(wait_until='domcontentloaded')
    assert 'ऑफ़लाइन' in page.locator('.alert').inner_text()
    assert not errors, errors
    browser.close()
    print('Desktop, mobile, CSV, comparison, request, field log, Hindi and offline checks passed.')
