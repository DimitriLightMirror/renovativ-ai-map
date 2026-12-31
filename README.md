# Renovativ AI Map · with NHS Heat & Humidity Risk tab

The default experience remains the original **Renovativ AI Map** multi-country
building-stock explorer (DPE, EPC, HERS, Energielabel, Energimærke, CPE and renovation
scenarios). **NHS Heat & Humidity Risk** is an additional tab inside the header's
country selector, directly next to the country buttons. **Back to country maps** in
the NHS view returns to the unchanged country selector.

The NHS tab is a dark-themed demonstrator for **LightMirror — UAB Saulės šildymo
architektūra** and **Renovativ**, built around ITT `itt_2959` / UKSAC26_0080.

Live site: https://dimitrilightmirror.github.io/renovativ-ai-map/

See also [docs/PRD.md](docs/PRD.md).

## NHS demonstrator scope and provenance

- **33 complete hospital complexes (OpenStreetMap geometry, ODbL):** all 33 watchlist
  entries are real Greater London hospital estates bounded by OSM non-building
  `amenity=hospital` / `healthcare=hospital` estate polygons (not schematic offset
  points). Every building mass belonging to each complex — including OpenStreetMap
  multipolygon building relations with inner courtyard rings — is extruded together.
  Campus boundaries are assigned uniquely so neighbouring estates (notably
  **Whittington Hospital**, 18 building masses, and **Highgate Mental Health Centre**,
  10 building masses) never share or overlap building footprints. Polygons are snapped
  and checked to have zero pairwise overlap; courtyard holes are preserved. Named
  non-hospital commercial occupiers (banks, chain hotels, gyms) were removed.
- **Whole-complex interactive 3D satellite view:** clicking a watchlist row flies the
  map to the entire hospital complex boundary. Opening **3D view** (or clicking a
  constituent footprint) renders **all constituent building masses** on Web-Mercator
  aligned, unlit satellite ground imagery (Esri World Imagery reference tiles) with
  no grey context cubes overlapping the hospital masses. Surroundings outside the
  target complex are optional thin wireframe outlines only. A wing selector lists
  “Whole hospital complex” plus every constituent mass; selecting a wing dims the
  others and switches the metric label from complex peak to wing-estimated peak.
  Animate Heat, Humidity, Solar and Airflow layers; change solar hour, pause,
  auto-rotate, switch ground and toggle surrounding outlines and test mitigation
  effects on modelled temperature/RH calculations.
- **Whole-complex Blender / GLB handoff:** **Download complex GLB (.glb)** and
  **Download Blender complex (.py)** export **all constituent building masses of the
  complex only** (never context blocks) with courtyard holes tessellated, local metric
  coordinates (1 unit = 1 m) and custom `hospital_complex_id` and risk properties.
  Google Maps proprietary 3D meshes are **not** scraped or embedded: Blender-OSM and
  this exporter use OpenStreetMap geometry. Run Blender-OSM for the surrounding
  bounding box if you want an additional editable city context.
- **Area A — Operations:** prioritised London watchlist, satellite-enhanced vs
  baseline toggle, configurable temperature/RH screening triggers, 24/48/72h modelled
  indoor temperature and RH traces, predictive uncertainty and operational actions.
- **Area B — Investment:** mitigation-priority layer and per-site scenario testing
  (external shading, secure night purge, canopy/cool surfaces, targeted cooling/RH
  control, and a clearly labelled **LightMirror reflective-daylighting R&D hypothesis**).
- **Satellite value:** with/without-satellite ablation layout, spatial-resolution and
  revisit rationale, cloud-gap handling, missing indoor data regimes and falsifiable
  R&D uncertainty tests.
- **Delivery & UK:** 18 Jan–30 Sep 2027 continuous programme, 31 Mar 2027 interim PoC
  gate, work-package R&D shares, UK BACS and majority-UK R&D/testing constraints, UK
  benefit, background/foreground IP and non-duplication of EU GA 101070617.

**Important:** real London geography and OpenStreetMap footprints are separated from
envelope/climate assumptions, modelled EO/LST values, modelled forecasts and synthetic
ablation benchmarks. Building heights without OSM `height`/`building:levels` tags are
explicitly marked estimated. Hospital names do **not** imply NHS Trust participation
or endorsement. Default temperature/RH triggers are user-set demonstration screening
values, not clinical guidance. Esri imagery is used as a visual reference — production
deployment licensing must be confirmed. See the in-app **Method & honesty** dialog.

## Verifier

Acceptance criteria and browser verification scripts live under `verifier/` (versioned
criteria in `verifier/v4/`, timestamped run logs in `verifier/runs/`). After changing
files, re-run `npm ci`, `npm run typecheck`, `npm run build` and
`xvfb-run -a -s '-screen 0 1600x1050x24' python3 verifier/v4/run_browser.py` (requires
Playwright and Chromium; WebGL needs Xvfb + `headless=False`).

The verifier checks all 33 datasets for polygon validity and zero pairwise overlap,
renders Whittington (18 masses) and Highgate Mental Health Centre (10 masses) in WebGL,
checks wing selection, complex GLB and Blender `.py` exports (including running the
Blender script in `/usr/local/bin/3dpy` and importing the GLB back into Blender to
count mesh objects), modal close methods, Escape, backdrop, country-map round trip,
mobile overflow and console/page/HTTP error gates.

## Stack

React 18 · TypeScript · Vite · Leaflet · Three.js (runtime r128 scripts) · GitHub Pages.

## Scripts

```bash
npm install
npm run dev
npm run build
npm run preview
npm run ingest:bdnb     # regenerate public/data/fr.json from BDNB CSV
npm run fetch:denmark   # EMOData → public/data/dk.json (needs .env.local)
```

Other fetch pipelines (not wired as npm scripts): `scripts/fetch-london.mjs`,
`scripts/fetch-nyc.mjs`. After tariff changes: `node scripts/recalc-energy-costs.mjs`.

## Live regions

| Id | Coverage | Source | Certificate | Currency |
|----|----------|--------|-------------|----------|
| `fr` | Alpes-Maritimes (06), **Menton in full** | BDNB | DPE | € |
| `uk` | London | EPC register (DLUHC) | EPC | £ |
| `us` | Manhattan (NYC) | LL84 / PLUTO / DoITT | HERS / LL84 | $ |
| `nl` | Randstad | PDOK BAG | Energielabel (modelled) | € |
| `dk` | Copenhagen (demo) | EMOData | Energimærke | kr. |
| `ro` | Tulcea | MSBF + RPL2021 | CPE (modelled) | lei |

France pipeline notes:

1. BDNB geometry (Lambert-93 → WGS84), DPE, Fichiers Fonciers, BAN address.
2. **Menton (INSEE 06083) imported exhaustively** (incl. 47 Avenue de Sospel);
   other communes capped at 12 000 buildings, DPE-first.
3. Summer comfort (`dh2025/2050/2100`) is **modelled**, not measured in this export.

Denmark: default bbox is central Copenhagen. National tiling is supported via
`EMO_BBOX` but EMOData enforces ~0.60 deg² per request (auto-tiled). Do not
ship multi-million-label `dk.json` to GitHub Pages as a single file.

Energy bills and renovation savings use **fuel-aware local tariffs** (district
heat vs electricity, etc.). Field `annualEnergyCostEur` is in the region’s
currency despite the historical name.

## Deploy

`.github/workflows/deploy.yml` publishes `dist/` to GitHub Pages on every push
to `main` (project site base `/renovativ-ai-map/`).
