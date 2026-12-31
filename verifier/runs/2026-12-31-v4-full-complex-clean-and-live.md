# v4 verification run — full hospital complexes (clean clone + live GitHub Pages)

- **Verified application commit:** `43541c9c3a0feb15a31ba9329fec5d70a63ac75e`
- **Clean-clone build asset:** `assets/index-Br9GX7MT.js` (identical to the bundle hash served by live GitHub Pages)
- **Byte-hash checks:** `nhsDemo.ts`, `building3d.css`, `NhsMap.tsx`, `NhsWorkspace.tsx`, `Complex3DModal.tsx` all matched local tested SHA-256 hashes after `git show` verification.

## 1. Clean clone of GitHub `main` (typecheck, build, Xvfb WebGL + Blender)

- Uncached `npx tsc -b --force`: passed.
- `npm run build`: passed (`dist/assets/index-Br9GX7MT.js`).
- `xvfb-run -a -s '-screen 0 1600x1050x24' python3 verifier/v4/run_browser.py` (`EXIT=0`):

```json
{
  "static": {"avgBuildingsPerHospital": 28.42, "maxOverlapM2": 0.0},
  "watchlist_hospital_rows": 33,
  "whittington_wing_buttons": 19,
  "whittington_distinct_colors": 196310,
  "highgate_wing_buttons": 11,
  "highgate_distinct_colors": 209335,
  "modal_close_methods": "Escape, button, backdrop all verified",
  "country_round_trip": true,
  "mobile_default_overflow": -15,
  "mobile_modal_overflow": -15,
  "blender_exports": {
    "whittington": {"blender_script_buildings": 18, "glb_mesh_buildings": 18, "all_height_ok": true},
    "highgate": {"blender_script_buildings": 10, "glb_mesh_buildings": 10, "all_height_ok": true}
  },
  "page_errors": [], "console_errors": [], "http_errors": [], "mobile_errors": []
}
```

Dataset total: 938 building masses across 33 hospital complexes (average 28.42, minimum 6); zero pairwise polygon overlap; context footprints do not intersect target complex union.

## 2. Live public URL verification (`https://dimitrilightmirror.github.io/renovativ-ai-map/`)

Playwright Chromium under Xvfb (`LIVE_EXIT=0`):

- Default view: original multi-country map visible (`default_country_map: true`); `NHS Heat & Humidity Risk` button adjacent in `.region-selector`.
- Watchlist rows: 33.
- Whittington Hospital: `rendered: 18`, `wing_buttons: 19` (18 wings + Whole hospital complex), panel label 18 constituent building masses verified, wing highlight and Whole complex restore verified.
- Highgate Mental Health Centre: `rendered: 10`, `wing_buttons: 11` (10 wings + Whole hospital complex), panel label verified.
- Blender execution of downloaded live `.py` scripts and `bpy.ops.import_scene.gltf` re-import of downloaded live `.glb` files: Whittington 18 script objects and 18 GLB meshes; Highgate 10 script objects and 10 GLB meshes (no context meshes exported).
- Escape close, close button, and **Back to country maps** verified.
- `page_errors: []`, `console_errors: []`, `app_http_errors: []`.
