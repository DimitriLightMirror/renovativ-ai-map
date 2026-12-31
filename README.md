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

- **Real building locations & footprints (ODbL):** the NHS view uses 33 real
  OpenStreetMap building polygons inside hospital-campus boundaries (not schematic
  offset points). `lat`/`lng` is a geometric interior point guaranteed to lie inside
  the polygon. Building names come from OSM where tagged; addresses come from OSM
  `addr:*` tags or an explicitly labelled Nominatim reverse geocode of that point.
- **Interactive 3D satellite building view:** click a map footprint or **Open
  interactive 3D model** to see its real extruded outline on aligned satellite ground
  imagery (Esri World Imagery reference tiles) with real neighbouring OSM buildings.
  Animate Heat, Humidity, Solar and Airflow layers; change solar hour, pause,
  auto-rotate, switch ground/context layers and test mitigation effects on modelled
  temperature/RH calculations. A link opens the exact point on Google Maps satellite.
- **Blender handoff:** download a `.glb` model or a self-contained Blender `.py`
  script using local metric coordinates (1 unit = 1 m) and custom `osm_way_id` /
  risk properties. Google Maps proprietary 3D meshes are **not** extracted or
  embedded: Blender-OSM and this exporter use OpenStreetMap geometry. Run Blender-OSM
  for the surrounding bounding box if you want a larger editable city context.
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

**Important:** real London geography, named hospital campuses as approximate public
landmarks and optional London EPC context points are separated from envelope/climate assumptions on the 33 real OSM
footprints, modelled EO/LST values, modelled forecasts and synthetic ablation
benchmarks. Hospital names do **not** imply NHS Trust participation or endorsement.
Default temperature/RH triggers are user-set demonstration screening values, not
clinical guidance. See the in-app **Method & honesty** dialog.

## Verifier

Acceptance criteria and browser verification scripts live under `verifier/` (versioned
criteria in `verifier/v3/`, timestamped run logs in `verifier/runs/`). After changing
files, re-run `npm ci`, `npm run typecheck`, `npm run build` and
`xvfb-run -a python3 verifier/v3/run_browser.py` (requires Playwright and `/usr/bin/chromium`).
The verifier covers typecheck/build, core workflows, downloads, modal Escape handling,
country/NHS navigation, desktop/mobile overflow, WebGL 3D controls, valid GLB and Blender-script execution in `/usr/local/bin/3dpy`, and console/HTTP error gates (headless WebGL environments require Xvfb + `headless=False`).

## Stack

React 18 · TypeScript · Vite · Leaflet · static hosting on GitHub Pages.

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
