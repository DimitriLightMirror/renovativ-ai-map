import json, os, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
www = Path('/tmp/nhs-test-www')
(www / 'renovativ-ai-map').parent.mkdir(parents=True, exist_ok=True)
link = www / 'renovativ-ai-map'
if link.exists() or link.is_symlink(): link.unlink()
link.symlink_to(root / 'dist', target_is_directory=True)
shots = Path('/tmp/nhs-verification-shots'); shots.mkdir(exist_ok=True)

proc = subprocess.Popen([sys.executable, '-m', 'http.server', '4173', '--bind', '127.0.0.1', '--directory', str(www)], stdout=open('/tmp/nhs-http.log', 'w'), stderr=subprocess.STDOUT)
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
    page.goto('http://127.0.0.1:4173/renovativ-ai-map/', wait_until='domcontentloaded')
    page.wait_for_selector('.priority-row', timeout=15000)
    page.wait_for_timeout(3500)
    results['title'] = page.title()
    results['priority_rows_initial'] = page.locator('.priority-row').count()
    results['map_visible'] = page.locator('.nhs-map').is_visible()
    results['canvas_count'] = page.locator('.nhs-map canvas').count()
    assert results['priority_rows_initial'] == 36
    assert results['map_visible'] and results['canvas_count'] >= 1
    results['desktop_overflow_px'] = page.evaluate('document.documentElement.scrollWidth - window.innerWidth')
    page.screenshot(path=str(shots / 'desktop_operations.png'))

    unc_before = page.locator('.site-kpis > div').nth(3).inner_text()
    page.get_by_role('button', name='Satellite ON').click()
    page.wait_for_timeout(250)
    assert page.get_by_role('button', name='Satellite OFF').is_visible()
    unc_after = page.locator('.site-kpis > div').nth(3).inner_text()
    results['uncertainty_before_after_eo_off'] = [unc_before, unc_after]
    assert unc_before != unc_after
    page.get_by_role('button', name='Satellite OFF').click()

    page.get_by_role('button', name='Satellite LST anomaly', exact=True).click()
    page.wait_for_selector('.cloud-chip')
    page.get_by_role('checkbox', name='Canopy influence buffers').check()
    page.wait_for_timeout(400)
    page.screenshot(path=str(shots / 'desktop_thermal_layer.png'))
    page.get_by_role('button', name='Overheating risk', exact=True).click()
    page.get_by_role('checkbox', name='Canopy influence buffers').uncheck()

    page.get_by_role('tab', name='Mitigations').click()
    lightmirror_card = page.locator('.mitigation-item').filter(has_text='LightMirror reflective daylighting package')
    lightmirror_card.get_by_role('button').click()
    page.wait_for_timeout(200)
    assert 'Applied' in lightmirror_card.get_by_role('button').inner_text()
    page.get_by_role('tab', name='Decision brief').click()
    assert 'LightMirror reflective daylighting package' in page.locator('.intervention-strip').inner_text()

    page.get_by_role('button', name='Relative humidity', exact=True).click()
    page.get_by_role('button', name='Temperature', exact=True).click()

    with page.expect_download() as dl:
      page.get_by_role('button', name='Export CSV', exact=True).click()
    csv_path = Path('/tmp/exported-portfolio.csv'); dl.value.save_as(str(csv_path))
    csv_text = csv_path.read_text()
    results['csv_lines'] = len(csv_text.strip().splitlines())
    assert results['csv_lines'] == 37 and 'SYNTHETIC DEMONSTRATOR' in csv_text

    page.get_by_role('button', name='Close site panel').click()
    page.wait_for_selector('.site-panel--empty')
    page.get_by_role('button', name='Open site decision panel').click()
    page.wait_for_selector('.site-panel:not(.site-panel--empty)')

    page.get_by_role('button', name='Method & honesty').click()
    page.wait_for_selector('[role="dialog"]')
    page.keyboard.press('Escape')
    page.wait_for_selector('[role="dialog"]', state='detached')
    results['modal_escape_closed'] = True

    page.locator('.nhs-nav button').filter(has_text='Satellite value').click()
    page.wait_for_selector('.analysis-board')
    assert 'synthetic protocol dry run' in page.locator('.honesty-banner').inner_text()
    page.get_by_role('button', name='Map model: EO inputs included').click()
    page.get_by_role('button', name='Map model: EO inputs excluded').click()
    with page.expect_download() as dl2:
      page.get_by_role('button', name='Export validation protocol (.json)').click()
    json_path = Path('/tmp/exported-validation.json'); dl2.value.save_as(str(json_path))
    parsed = json.loads(json_path.read_text())
    results['validation_json_uncertainties'] = len(parsed['uncertainties'])
    page.screenshot(path=str(shots / 'desktop_evidence.png'))

    page.locator('.nhs-nav button').filter(has_text='Delivery & UK').click()
    page.locator('.timeline-steps button').nth(4).click()
    assert 'Final working prototype' in page.locator('.milestone-detail').inner_text()
    with page.expect_download() as dl3:
      page.get_by_role('button', name='Export UK checklist (.csv)').click()
    dl3.value.save_as('/tmp/exported-uk-checklist.csv')
    page.screenshot(path=str(shots / 'desktop_delivery.png'))

    page.get_by_role('button', name='Renovativ stock map').click()
    page.wait_for_selector('.region-selector')
    results['legacy_map_loaded'] = True
    page.get_by_role('button', name='NHS Heat & Humidity').click()
    page.wait_for_selector('.nhs-app')
    results['return_to_nhs_ok'] = True

    mobile = browser.new_page(viewport={'width': 390, 'height': 844})
    m_errors = []
    mobile.on('console', lambda m: m_errors.append(m.text) if m.type == 'error' else None)
    mobile.on('pageerror', lambda e: m_errors.append(str(e)))
    mobile.goto('http://127.0.0.1:4173/renovativ-ai-map/', wait_until='domcontentloaded')
    mobile.wait_for_selector('.priority-row', timeout=15000)
    mobile.wait_for_timeout(2500)
    results['mobile_overflow_px'] = mobile.evaluate('document.documentElement.scrollWidth - window.innerWidth')
    assert results['mobile_overflow_px'] <= 0
    mobile.screenshot(path=str(shots / 'mobile_top.png'))
    mobile.locator('.nhs-nav button').filter(has_text='Investment').click()
    mobile.locator('.map-with-reopen').scroll_into_view_if_needed()
    mobile.wait_for_timeout(600)
    mobile.screenshot(path=str(shots / 'mobile_map_investment.png'))
    results['mobile_console_errors'] = m_errors
    assert not m_errors

    browser.close()
  results['console_errors'] = errors
  results['page_errors'] = page_errors
  results['http_4xx_5xx'] = bad_responses
  # Tile hosts can fail independently of app code; fail on app-origin 404/500 or JS/console errors.
  app_http_failures = [x for x in bad_responses if '127.0.0.1:4173' in x]
  results['app_http_failures'] = app_http_failures
  if errors or page_errors or app_http_failures:
    print(json.dumps(results, indent=2)); sys.exit(2)
  print(json.dumps(results, indent=2))
finally:
  proc.terminate(); proc.wait(timeout=5)
