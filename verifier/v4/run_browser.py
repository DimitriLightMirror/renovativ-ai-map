"""Run: xvfb-run -a -s '-screen 0 1600x1050x24' python3 verifier/v4/run_browser.py"""
import json, subprocess, sys, time
from pathlib import Path
from shapely.geometry import Polygon
from shapely.ops import unary_union
from PIL import Image
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
complexes = [json.loads((root / f'src/data/hospitalComplexes/h{i:02d}.json').read_text()) for i in range(33)]
assert len(complexes) == 33
by_name = {c['name']: c for c in complexes}
assert 'Whittington Hospital' in by_name and 'Highgate Mental Health Centre' in by_name
avg_b = sum(c['buildingCount'] for c in complexes) / 33
assert avg_b >= 20 and by_name['Whittington Hospital']['buildingCount'] >= 15 and by_name['Highgate Mental Health Centre']['buildingCount'] >= 8
max_overlap = 0.0
for c in complexes:
    ps = [Polygon(b[5], b[6] if len(b) > 6 else []) for b in c['buildings']]
    assert len(ps) == c['buildingCount']
    for p in ps: assert p.is_valid and p.area >= 15
    for i in range(len(ps)):
        for j in range(i + 1, len(ps)):
            max_overlap = max(max_overlap, ps[i].intersection(ps[j]).area)
    tu = unary_union(ps)
    for ctx in c['context']:
        cp = Polygon(ctx[1]); assert cp.intersection(tu).area < 0.01
assert max_overlap < 0.001, max_overlap

www = Path('/tmp/nhs-v4-www'); www.mkdir(exist_ok=True)
link = www / 'renovativ-ai-map'
if link.is_symlink() or link.is_file(): link.unlink()
elif link.exists():
    import shutil; shutil.rmtree(link)
link.symlink_to(root / 'dist', target_is_directory=True)
shots = Path('/tmp/nhs-v4-shots'); shots.mkdir(exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '4184', '--bind', '127.0.0.1', '--directory', str(www)], stdout=open('/tmp/nhs-v4-http.log', 'w'), stderr=subprocess.STDOUT)
time.sleep(1.2)

errs, cons, bad_http, m_errs = [], [], [], []
results = {'static': {'avgBuildingsPerHospital': round(avg_b, 2), 'maxOverlapM2': max_overlap}}
exports = {}

def check_complex_export(page, hospital_name, tag):
    search = page.get_by_label('Search modelled NHS sites')
    search.fill(hospital_name)
    page.wait_for_timeout(200)
    row = page.locator('.priority-row').first
    assert hospital_name in row.inner_text(), row.inner_text()
    row.click(); page.wait_for_timeout(1400)
    panel_text = page.locator('.site-panel').inner_text()
    c_expected = next(c for c in complexes if hospital_name in c['name'] and (c['name'] == hospital_name or hospital_name in ('Whittington Hospital', 'Highgate Mental Health Centre')))
    page.get_by_role('button', name='Open interactive 3D model').click()
    page.wait_for_selector('.b3d-modal'); page.wait_for_function('window.__BLD3D_READY__ === true', timeout=30000)
    page.wait_for_timeout(5500)
    rendered = page.evaluate('window.__COMPLEX_BUILDINGS_RENDERED__')
    n_wings = c_expected['buildingCount']
    assert rendered == n_wings, (rendered, n_wings)
    results[f'{tag}_wing_buttons'] = page.locator('.wing-select-btn').count()
    assert results[f'{tag}_wing_buttons'] == n_wings + 1
    # Whole complex screenshot and colour richness.
    canvas_shot = shots / f'{tag}-whole-complex-canvas.png'
    page.locator('.b3d-canvas-wrap').screenshot(path=str(canvas_shot))
    im = Image.open(canvas_shot).convert('RGB'); colors = im.getcolors(maxcolors=20000000)
    results[f'{tag}_distinct_colors'] = len(colors) if colors else 20000001
    assert results[f'{tag}_distinct_colors'] > 5000
    page.screenshot(path=str(shots / f'{tag}-whole-complex-modal.png'))
    # Highlight an individual wing, then restore Whole hospital complex.
    page.locator('.wing-select-btn').nth(2).click(); page.wait_for_timeout(300)
    assert 'Wing est. peak' in page.locator('.b3d-metrics').inner_text()
    page.get_by_role('button', name=lambda n: n and 'Whole hospital complex' in n).click() if False else page.locator('.wing-select-btn').first.click()
    assert 'Complex peak' in page.locator('.b3d-metrics').inner_text()
    page.get_by_label('3D model mitigation').select_option('night-purge'); page.wait_for_timeout(250)
    assert 'night air' in page.locator('.b3d-mit-note').inner_text().lower()
    with page.expect_download(timeout=30000) as d1:
        page.get_by_role('button', name='Download complex GLB (.glb)').click()
    glb = Path(f'/tmp/v4-{tag}.glb'); d1.value.save_as(str(glb))
    with page.expect_download(timeout=20000) as d2:
        page.get_by_role('button', name='Download Blender complex (.py)').click()
    py = Path(f'/tmp/v4-{tag}.py'); d2.value.save_as(str(py))
    assert glb.read_bytes()[:4] == b'glTF'
    exports[tag] = {'glb': str(glb), 'py': str(py), 'count': n_wings}
    page.keyboard.press('Escape'); page.wait_for_selector('.b3d-modal', state='detached')

try:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path='/usr/bin/chromium', headless=False, args=['--no-sandbox'])
        page = browser.new_page(viewport={'width': 1440, 'height': 920}, accept_downloads=True)
        page.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        page.on('console', lambda m: cons.append(m.text) if m.type == 'error' else None)
        page.on('response', lambda r: bad_http.append(f'{r.status} {r.url}') if r.status >= 400 else None)
        page.goto('http://127.0.0.1:4184/renovativ-ai-map/', wait_until='domcontentloaded')
        page.wait_for_selector('.region-selector__btn--nhs', timeout=15000); page.wait_for_timeout(1500)
        assert page.locator('.app .map-leaflet').is_visible()
        page.get_by_role('button', name='NHS Heat & Humidity Risk', exact=True).click()
        page.wait_for_selector('.nhs-app .priority-row')
        assert page.locator('.priority-row').count() == 33
        results['watchlist_hospital_rows'] = 33

        check_complex_export(page, 'Whittington Hospital', 'whittington')
        # Close via close button, reopen Highgate.
        check_complex_export(page, 'Highgate Mental Health Centre', 'highgate')

        # Modal close button and backdrop checks (reopen via row panel button).
        page.get_by_role('button', name='Open interactive 3D model').click()
        page.wait_for_selector('.b3d-modal')
        page.get_by_role('button', name='Close 3D building view').click()
        page.wait_for_selector('.b3d-modal', state='detached')
        page.get_by_role('button', name='Open interactive 3D model').click()
        page.wait_for_selector('.b3d-modal')
        page.mouse.click(3, 3); page.wait_for_selector('.b3d-modal', state='detached')
        results['modal_close_methods'] = 'Escape, button, backdrop all verified'

        page.get_by_role('button', name='Back to country maps').click(); page.wait_for_selector('.app .map-leaflet')
        results['country_round_trip'] = True

        m = browser.new_page(viewport={'width': 390, 'height': 844})
        m.on('pageerror', lambda e: m_errs.append(e.stack or str(e)))
        m.on('console', lambda msg: m_errs.append(msg.text) if msg.type == 'error' else None)
        m.goto('http://127.0.0.1:4184/renovativ-ai-map/', wait_until='domcontentloaded')
        m.wait_for_selector('.region-selector__btn--nhs'); m.wait_for_timeout(1000)
        results['mobile_default_overflow'] = m.evaluate('document.documentElement.scrollWidth - window.innerWidth')
        m.get_by_role('button', name='NHS Heat & Humidity Risk', exact=True).click()
        m.wait_for_selector('.priority-row')
        m.locator('.priority-row').first.click()
        m.get_by_role('button', name='Open interactive 3D model').click()
        m.wait_for_function('window.__BLD3D_READY__ === true', timeout=30000)
        results['mobile_modal_overflow'] = m.evaluate('document.documentElement.scrollWidth - window.innerWidth')
        assert results['mobile_default_overflow'] <= 0 and results['mobile_modal_overflow'] <= 0
        m.screenshot(path=str(shots / 'mobile-complex-modal.png'))
        m.keyboard.press('Escape')
        browser.close()
finally:
    srv.terminate(); srv.wait(timeout=5)

# Blender validation for both hospitals: exact building counts in .py and GLB, no context cubes.
bpy_script = Path('/tmp/v4_blender_validate.py')
script_map = {tag: info for tag, info in exports.items()}
bpy_script.write_text('''
import bpy, runpy, os, json
DATA = %r
out = {}
for tag, info in DATA.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.environ['LIGHTMIRROR_SAVE_BLEND'] = '/tmp/v4-' + tag + '.blend'
    runpy.run_path(info['py'], run_name='__main__')
    obs = [o for o in bpy.context.scene.objects if o.get('hospital_complex_id')]
    assert len(obs) == info['count'], (tag, 'py count', len(obs), info['count'])
    assert all(len(o.data.polygons) >= 4 and o.dimensions.z > 3 for o in obs)
    py_ok = len(obs)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=info['glb'])
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    assert len(meshes) == info['count'], (tag, 'glb meshes', len(meshes), info['count'])
    assert all(len(o.data.polygons) >= 4 for o in meshes)
    out[tag] = {'blender_script_buildings': py_ok, 'glb_mesh_buildings': len(meshes), 'all_height_ok': True}
print('V4_BLENDER_JSON=' + json.dumps(out))
''' % script_map)
proc = subprocess.run(['/usr/local/bin/3dpy', str(bpy_script)], capture_output=True, text=True, timeout=180)
if proc.returncode != 0:
    print(proc.stdout[-3000:]); print(proc.stderr[-3000:]); sys.exit(3)
line = next(l for l in proc.stdout.splitlines() if l.startswith('V4_BLENDER_JSON='))
results['blender_exports'] = json.loads(line.split('=', 1)[1])

results['page_errors'] = errs; results['console_errors'] = cons
results['http_errors'] = [x for x in bad_http if 'tile.openstreetmap.org' not in x]
results['mobile_errors'] = m_errs
print(json.dumps(results, indent=2))
if errs or cons or results['http_errors'] or m_errs:
    sys.exit(2)
