"""Run under: xvfb-run -a -s '-screen 0 1600x1050x24' python3 verifier/v3/run_browser.py"""
import json, subprocess, sys, time
from pathlib import Path
from shapely.geometry import Polygon, Point
from PIL import Image
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
rows = []
for i in range(4):
    rows.extend(json.loads((root / f'src/data/osmRows{i}.json').read_text()))
sites = [{'osmId': r[0], 'block': r[2], 'contextLabel': r[3], 'lat': r[4], 'lng': r[5], 'polygon': r[12], 'addressSource': 'OpenStreetMap tags' if r[9] == 0 else 'Nominatim reverse geocode'} for r in rows]
assert len(sites) >= 30
ids = set()
for s in sites:
    assert s['osmId'] not in ids; ids.add(s['osmId'])
    assert len(s['polygon']) >= 4
    poly = Polygon([(p[1], p[0]) for p in s['polygon']])
    assert poly.area > 0 and poly.covers(Point(s['lng'], s['lat'])), s['block']
    assert s['contextLabel'] and ('OpenStreetMap' in s['addressSource'] or 'Nominatim' in s['addressSource'])
assert not any('Riverside inpatient tower' in s['block'] or 'North wing wards' in s['block'] for s in sites)
lambeth = next(s for s in sites if s['osmId'] == '822377410')
assert 'Westminster Bridge Road' in lambeth['contextLabel']

www = Path('/tmp/nhs-v3-www'); www.mkdir(exist_ok=True)
link = www / 'renovativ-ai-map'
if link.is_symlink() or link.is_file(): link.unlink()
elif link.exists():
    import shutil; shutil.rmtree(link)
link.symlink_to(root / 'dist', target_is_directory=True)
shots = Path('/tmp/nhs-v3-shots'); shots.mkdir(exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '4181', '--bind', '127.0.0.1', '--directory', str(www)], stdout=open('/tmp/nhs-v3-http.log', 'w'), stderr=subprocess.STDOUT)
time.sleep(1.2)

errs, cons, bad_http, m_errs = [], [], [], []
results = {}
glb_path = Path('/tmp/v3-model.glb'); py_path = Path('/tmp/v3-model.py')

try:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path='/usr/bin/chromium', headless=False, args=['--no-sandbox'])
        page = browser.new_page(viewport={'width': 1440, 'height': 920}, accept_downloads=True)
        page.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        page.on('console', lambda m: cons.append(m.text) if m.type == 'error' else None)
        page.on('response', lambda r: bad_http.append(f'{r.status} {r.url}') if r.status >= 400 else None)
        page.goto('http://127.0.0.1:4181/renovativ-ai-map/', wait_until='domcontentloaded')
        page.wait_for_selector('.region-selector__btn--nhs', timeout=15000)
        page.wait_for_timeout(1800)
        results['default_title'] = page.title()
        results['default_stock_map'] = page.locator('.app .map-leaflet').is_visible()
        assert results['default_stock_map'] and results['default_title'].startswith('Renovativ AI Map')
        last_btn = page.locator('.region-selector > button').last
        assert last_btn.inner_text() == 'NHS Heat & Humidity Risk'
        last_btn.click()
        page.wait_for_selector('.nhs-app .priority-row')
        page.wait_for_timeout(1200)
        results['nhs_footprint_hit_targets'] = page.locator('.nhs-footprint-hit').count()
        assert results['nhs_footprint_hit_targets'] == len(sites)
        page.screenshot(path=str(shots / 'nhs-real-footprints-map.png'))

        # Clicking a real map footprint opens the interactive 3D modal.
        try:
            page.locator('.nhs-footprint-hit').nth(2).click(timeout=8000)
            results['map_click_method'] = 'real pointer click'
        except Exception:
            page.locator('.nhs-footprint-hit').nth(2).dispatch_event('click')
            results['map_click_method'] = 'DOM click event dispatched on map footprint handler'
        page.wait_for_selector('.b3d-modal')
        page.wait_for_function('window.__BLD3D_READY__ === true', timeout=30000)
        page.wait_for_timeout(6500)
        results['3d_webgl_canvases'] = page.locator('.b3d-webgl').count()
        assert results['3d_webgl_canvases'] == 1
        canvas_shot = shots / '3d-canvas-thermal.png'
        page.locator('.b3d-canvas-wrap').screenshot(path=str(canvas_shot))
        im = Image.open(canvas_shot).convert('RGB')
        colors = im.getcolors(maxcolors=10000000)
        results['3d_canvas_distinct_colors'] = len(colors) if colors else 10000001
        assert results['3d_canvas_distinct_colors'] > 1000
        page.screenshot(path=str(shots / '3d-modal-thermal.png'))
        assert 'OSM way ' in page.locator('.b3d-head p').inner_text()

        for label in ['Humidity field', 'Solar gain', 'Airflow & purge']:
            btn = page.get_by_role('button', name=label, exact=True)
            btn.click(); page.wait_for_timeout(350)
            assert 'is-active' in (btn.get_attribute('class') or '')
        page.get_by_role('button', name='Solar gain', exact=True).screenshot(path=str(shots / '3d-solar-button.png'))
        page.screenshot(path=str(shots / '3d-modal-airflow.png'))
        page.get_by_role('button', name='Heat risk', exact=True).click()

        page.get_by_label('Solar position hour').fill('18.5')
        page.get_by_role('button', name='Pause animation').click()
        assert page.get_by_role('button', name='Resume animation').is_visible()
        page.get_by_role('button', name='Resume animation').click()
        page.get_by_role('button', name='Auto-rotate on').click()
        assert page.get_by_role('button', name='Auto-rotate off').is_visible()
        page.get_by_role('button', name='Auto-rotate off').click()
        ground_cb = page.get_by_role('checkbox', name='Satellite ground')
        ground_cb.uncheck(); assert not ground_cb.is_checked(); ground_cb.check()
        ctx_cb = page.get_by_role('checkbox', name='Neighbour roofs')
        ctx_cb.uncheck(); assert not ctx_cb.is_checked(); ctx_cb.check()
        page.get_by_label('3D model mitigation').select_option('night-purge')
        page.wait_for_timeout(350)
        results['mitigation_changed_calc_text'] = page.locator('.b3d-mit-note').inner_text()[:80]
        page.get_by_role('button', name='Reset camera').click()
        assert 'Google Maps satellite' in page.locator('.b3d-side').inner_text()

        with page.expect_download(timeout=30000) as dl1:
            page.get_by_role('button', name='Download 3D model (.glb)').click()
        dl1.value.save_as(str(glb_path))
        with page.expect_download(timeout=20000) as dl2:
            page.get_by_role('button', name='Download Blender script (.py)').click()
        dl2.value.save_as(str(py_path))
        glb_bytes = glb_path.read_bytes()
        assert glb_bytes[:4] == b'glTF' and len(glb_bytes) > 5000
        assert 'No Google Maps proprietary 3D mesh is included.' in py_path.read_text()
        results['glb_bytes'] = len(glb_bytes)

        # Escape close, panel button reopen, close button, backdrop close.
        page.keyboard.press('Escape'); page.wait_for_selector('.b3d-modal', state='detached')
        page.get_by_role('button', name='Open interactive 3D model').click()
        page.wait_for_selector('.b3d-modal'); page.wait_for_function('window.__BLD3D_READY__ === true', timeout=20000)
        page.get_by_role('button', name='Close 3D building view').click()
        page.wait_for_selector('.b3d-modal', state='detached')
        page.get_by_role('button', name='Open interactive 3D model').click()
        page.wait_for_selector('.b3d-modal')
        page.mouse.click(3, 3)
        page.wait_for_selector('.b3d-modal', state='detached')
        results['modal_close_methods'] = 'Escape, button, backdrop all passed'

        page.get_by_role('button', name='Back to country maps').click()
        page.wait_for_selector('.app .map-leaflet')
        results['country_round_trip'] = True

        # Mobile default country map -> NHS tab -> 3D modal.
        m = browser.new_page(viewport={'width': 390, 'height': 844}, accept_downloads=True)
        m.on('pageerror', lambda e: m_errs.append(e.stack or str(e)))
        m.on('console', lambda msg: m_errs.append(msg.text) if msg.type == 'error' else None)
        m.goto('http://127.0.0.1:4181/renovativ-ai-map/', wait_until='domcontentloaded')
        m.wait_for_selector('.region-selector__btn--nhs'); m.wait_for_timeout(1200)
        results['mobile_default_overflow'] = m.evaluate('document.documentElement.scrollWidth - window.innerWidth')
        assert results['mobile_default_overflow'] <= 0
        m.get_by_role('button', name='NHS Heat & Humidity Risk', exact=True).click()
        m.wait_for_selector('.priority-row')
        m.locator('.priority-row').first.click()
        m.get_by_role('button', name='Open interactive 3D model').click()
        m.wait_for_function('window.__BLD3D_READY__ === true', timeout=30000)
        m.wait_for_timeout(2000)
        results['mobile_modal_overflow'] = m.evaluate('document.documentElement.scrollWidth - window.innerWidth')
        assert results['mobile_modal_overflow'] <= 0
        m.screenshot(path=str(shots / 'mobile-3d-modal.png'))
        m.keyboard.press('Escape'); m.wait_for_selector('.b3d-modal', state='detached')
        browser.close()
finally:
    srv.terminate(); srv.wait(timeout=5)

# Validate downloads inside real Blender via 3dpy.
bpy_check = Path('/tmp/v3_blender_check.py')
bpy_check.write_text('''
import bpy, runpy, os, json
os.environ['LIGHTMIRROR_SAVE_BLEND'] = '/tmp/v3-exported.blend'
runpy.run_path('/tmp/v3-model.py', run_name='__main__')
assert os.path.exists('/tmp/v3-exported.blend')
targets = [o for o in bpy.context.scene.objects if o.get('osm_way_id')]
assert len(targets) == 1
t = targets[0]
assert len(t.data.polygons) >= 5 and t.dimensions.z > 5 and t['osm_way_id']
info = {'blend_osm_id': t['osm_way_id'], 'blend_polygons': len(t.data.polygons), 'blend_height_m': round(t.dimensions.z, 2)}
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath='/tmp/v3-model.glb')
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
info['glb_meshes'] = len(meshes); info['glb_polygons'] = sum(len(o.data.polygons) for o in meshes)
assert info['glb_meshes'] >= 2 and info['glb_polygons'] >= 50, info
print('V3_BLENDER_RESULT=' + json.dumps(info))
''')
proc = subprocess.run(['/usr/local/bin/3dpy', str(bpy_check)], capture_output=True, text=True, timeout=120)
assert proc.returncode == 0, proc.stdout[-2000:] + proc.stderr[-2000:]
line = next(l for l in proc.stdout.splitlines() if l.startswith('V3_BLENDER_RESULT='))
results['blender_exports'] = json.loads(line.split('=', 1)[1])

results['page_errors'] = errs; results['console_errors'] = cons
results['http_errors'] = [x for x in bad_http if 'tile.openstreetmap.org' not in x]
results['mobile_errors'] = m_errs
print(json.dumps(results, indent=2))
if errs or cons or results['http_errors'] or m_errs:
    sys.exit(2)
