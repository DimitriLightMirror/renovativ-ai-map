import json, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
www = Path('/tmp/nhs-tab-test-www')
www.mkdir(parents=True, exist_ok=True)
link = www / 'renovativ-ai-map'
if link.is_symlink() or link.is_file(): link.unlink()
elif link.exists():
  import shutil; shutil.rmtree(link)
link.symlink_to(root / 'dist', target_is_directory=True)
shots = Path('/tmp/nhs-tab-shots'); shots.mkdir(exist_ok=True)

proc = subprocess.Popen([sys.executable, '-m', 'http.server', '4174', '--bind', '127.0.0.1', '--directory', str(www)], stdout=open('/tmp/nhs-tab-http.log', 'w'), stderr=subprocess.STDOUT)
time.sleep(1.2)
errors, page_errors, bad_responses = [], [], []
results = {}

try:
  with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', headless=True, args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: page_errors.append(str(e)))
    page.on('response', lambda r: bad_responses.append(f'{r.status} {r.url}') if r.status >= 400 else None)
    page.goto('http://127.0.0.1:4174/renovativ-ai-map/', wait_until='domcontentloaded')
    page.wait_for_selector('.region-selector__btn--nhs', timeout=15000)
    page.wait_for_selector('.map-leaflet', timeout=15000)
    page.wait_for_timeout(2500)

    results['default_title'] = page.title()
    results['default_stock_map_visible'] = page.locator('.app .map-leaflet').is_visible()
    results['default_nhs_app_present'] = page.locator('.nhs-app').count()
    results['country_buttons'] = page.locator('.region-selector > button').count()
    tab = page.get_by_role('button', name='NHS Heat & Humidity Risk', exact=True)
    results['nhs_tab_inside_country_selector'] = tab.evaluate('(el) => el.parentElement.classList.contains("region-selector")')
    last_buttons = page.locator('.region-selector > button')
    results['nhs_tab_is_last_adjacent_button'] = last_buttons.nth(last_buttons.count()-1).inner_text() == 'NHS Heat & Humidity Risk'
    results['default_desktop_overflow_px'] = page.evaluate('document.documentElement.scrollWidth - window.innerWidth')
    assert results['default_stock_map_visible'] and results['default_nhs_app_present'] == 0
    assert results['country_buttons'] == 7 and results['nhs_tab_inside_country_selector'] and results['nhs_tab_is_last_adjacent_button']
    assert results['default_desktop_overflow_px'] <= 0
    page.screenshot(path=str(shots / 'desktop_default_country_tab.png'))

    tab.click()
    page.wait_for_selector('.nhs-app .priority-row')
    assert 'NHS Heat & Humidity Risk' in page.title()
    page.wait_for_timeout(1800)
    results['nhs_priority_rows'] = page.locator('.priority-row').count()
    page.screenshot(path=str(shots / 'nhs_opened_from_tab.png'))

    unc_before = page.locator('.site-kpis > div').nth(3).inner_text()
    page.get_by_role('button', name='Satellite ON').click()
    unc_after = page.locator('.site-kpis > div').nth(3).inner_text()
    assert unc_before != unc_after
    page.get_by_role('button', name='Satellite OFF').click()
    page.get_by_role('tab', name='Mitigations').click()
    card = page.locator('.mitigation-item').filter(has_text='LightMirror reflective daylighting package')
    card.get_by_role('button').click()
    assert 'Applied' in card.get_by_role('button').inner_text()

    with page.expect_download() as dl:
      page.get_by_role('button', name='Export CSV', exact=True).click()
    csv_path = Path('/tmp/nhs-tab-export.csv'); dl.value.save_as(str(csv_path))
    assert len(csv_path.read_text().strip().splitlines()) == 37

    page.get_by_role('button', name='Method & honesty').click()
    page.keyboard.press('Escape')
    page.wait_for_selector('[role="dialog"]', state='detached')

    page.get_by_role('button', name='Back to country maps').click()
    page.wait_for_selector('.app .map-leaflet')
    assert page.locator('.nhs-app').count() == 0
    assert page.locator('.region-selector__btn.is-active').count() >= 1
    results['back_to_countries_ok'] = True
    # Country switching still works after round trip.
    page.locator('.region-selector > button').nth(1).click()
    page.wait_for_timeout(1000)
    assert page.locator('.nhs-app').count() == 0

    mobile = browser.new_page(viewport={'width': 390, 'height': 844})
    m_errors = []
    mobile.on('console', lambda m: m_errors.append(m.text) if m.type == 'error' else None)
    mobile.on('pageerror', lambda e: m_errors.append(str(e)))
    mobile.goto('http://127.0.0.1:4174/renovativ-ai-map/', wait_until='domcontentloaded')
    mobile.wait_for_selector('.region-selector__btn--nhs', timeout=15000)
    mobile.wait_for_timeout(2000)
    results['default_mobile_overflow_px'] = mobile.evaluate('document.documentElement.scrollWidth - window.innerWidth')
    assert results['default_mobile_overflow_px'] <= 0
    mobile.screenshot(path=str(shots / 'mobile_default_country_tab.png'))
    mtab = mobile.get_by_role('button', name='NHS Heat & Humidity Risk', exact=True)
    mtab.click()
    mobile.wait_for_selector('.nhs-app .priority-row')
    mobile.wait_for_timeout(1000)
    results['mobile_nhs_overflow_px'] = mobile.evaluate('document.documentElement.scrollWidth - window.innerWidth')
    assert results['mobile_nhs_overflow_px'] <= 0
    mobile.get_by_role('button', name='Back to country maps').click()
    mobile.wait_for_selector('.app .map-leaflet')
    results['mobile_back_ok'] = True
    results['mobile_errors'] = m_errors
    assert not m_errors

    browser.close()
  results['console_errors'] = errors
  results['page_errors'] = page_errors
  results['http_4xx_5xx'] = bad_responses
  print(json.dumps(results, indent=2))
  if errors or page_errors or bad_responses: sys.exit(2)
finally:
  proc.terminate(); proc.wait(timeout=5)
