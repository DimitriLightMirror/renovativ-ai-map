/**
 * Renovativ AI Map — Romania (judetul Tulcea) building dataset pipeline.
 * Owned by the Romania worker. Produces public/data/ro.json ONLY.
 *
 * Usage:
 *   node scripts/fetch-romania.mjs        (no API keys needed)
 *
 * Resumability: downloads are cached in scripts/.ro-cache.local/
 *   (the "*.local" gitignore rule covers the directory). Re-runs reuse
 *   cached boundary polygons, the MSBF links CSV and cached tile .gz files,
 *   so a re-run after a network failure continues offline from cache.
 *
 * DATA SOURCES
 * ============
 *   GEOMETRY — REAL. Microsoft Global Building Footprints (MSBF), Romania,
 *     release 2026-02-03. Links CSV:
 *     https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv
 *     Each row is a quadkey (level 9) tile of gzipped GeoJSON-lines
 *     (one Feature per line, WGS84 Polygon, properties {height, confidence};
 *     -1.0 = not available for that tile). Tiles are STREAMED line by line
 *     (fetch -> gunzip -> readline); whole files are never loaded into memory.
 *     nationalDbId carries the REAL MSBF reference: MSBF-RO-<quadkey>-<row>.
 *
 *   LOCALITY BOUNDARIES — REAL. OpenStreetMap via Overpass API
 *     (https://overpass-api.de/api/interpreter), no key. Relation IDs were
 *     resolved interactively on 2026-09-09 and are hardcoded below with the
 *     bbox fallbacks observed at that date:
 *       - Municipiul Tulcea : relation 9883781  (admin_level 8, city)
 *       - Orasul Babadag    : relation 10366920 (admin_level 8, town)
 *       - Comuna Baia       : relation 10366924 (admin_level 8, commune)
 *       - Camena (village, inside Baia commune): node 463187487,
 *         place=village, lat 44.8099878 lon 28.6079229, postal_code 827006
 *         (SIRUTA 159801). No administrative polygon exists for the village,
 *         so a 1.5 km radius circle around the node is used (documented
 *         approximation).
 *     At runtime the script fetches the relation geometries from Overpass,
 *     assembles the outer ways into a ring and caches the result. If Overpass
 *     is unreachable, the cached polygons are used; if no cache exists, the
 *     script falls back to the hardcoded bboxes and warns loudly.
 *
 *   POSTAL CODES — REAL at locality level only (no street-level invention):
 *       Tulcea 820100, Babadag 825100, Baia 827005, Camena 827006.
 *       (820100 per project brief; Babadag/Baia/Camena verified on the OSM
 *       place nodes 267346054 / 282304445 / 463187487, postal_code tag,
 *       source INSSE-SIRUTA.)
 *
 *   ATTRIBUTES — MODELLED (everything except geometry/locality is modelled;
 *     every registryId is prefixed "MODEL-RO-" to mark this). Calibration
 *     references:
 *       - RPL2021 (Recensamantul Populatiei si Locuintelor 2021),
 *         https://www.recensamantromania.ro/ — county-level building stock
 *         structure (the interactive RPL2021 county tables are not
 *         machine-downloadable; the distributions below follow the published
 *         national/county patterns for a Dobrogea county: urban stock
 *         dominated by 1950-1990 collective blocks, rural stock older houses
 *         plus post-2000 self-build, wood-stove heating dominant in rural
 *         areas).
 *       - Municipiul Tulcea climate action plan (SECAP), Primaria Tulcea 2024:
 *         https://www.primariatulcea.ro/wp-content/uploads/2024/02/Plan-Atenuare-si-adaptare-la-schimbari-climatice.pdf
 *         "Majoritatea cladirilor rezidentiale ... blocuri de locuinte
 *          construite in anii 1950-1980"; ~10% of Tulcea households still heat
 *          mainly with wood; gas is the main heating fuel (>36%); district
 *          heating (termoficare) present but limited.
 *       - Ministerul Mediului / CJ Tulcea studies: termoficare essentially
 *         limited to Tulcea and Macin; rural heating overwhelmingly wood.
 *       - RPL2011 (2011 census, cited in the same studies): ~33% of Tulcea
 *         dwellings thermally rehabilitated, 39.5% wood / 60.2% thermopan
 *         windows — used for the retrofit (ITE) and glazing probabilities.
 *
 *   ENERGY CLASSES — MC 001/2022 (Metodologia de calcul al performantei
 *     energetice a cladirilor, in force in full since July 2023). The current
 *     scale classifies buildings on SPECIFIC PRIMARY ENERGY in kWh/m2/yr with
 *     an A+..G scale:
 *       A+ <= 56, A 56.1-78, B 78.1-154, C 154.1-238, D 238.1-323,
 *       E 323.1-404, F 404.1-484, G > 484
 *     The engine folds A+ into A (same convention as dk folding A20xx into A),
 *     so the bands used here are [78, 154, 238, 323, 404, 484] on primary
 *     energy. These MUST match the 'ro' profile in src/engine/dpe.ts.
 *     Sources: https://avest.ro (MC 001/2022 class table),
 *     https://proidea.ro (entry into force March/July 2023).
 *     The superseded MC 001/2006 scale classified on FINAL energy
 *     (A <= 125 ... G > 820, Oeko-Institut ENFORCE report Table 40,
 *     https://www.oeko.de/oekodoc/1854/2014-002-en.pdf); it is kept here only
 *     as provenance for the archetype calibration below.
 *     certificate.label is assigned from modelled PRIMARY energy;
 *     certificate.ep stores the same modelled primary energy.
 *
 *   COMFORT — same parametric summer discomfort degree-hours model as
 *     scripts/comfort-model.mjs (inertia x glazing x protection x era x UHI x
 *     height + deterministic FNV-1a noise), replicated here with an 'ro'
 *     region config because comfort-model.mjs only ships fr/uk/us/dk.
 *     Tulcea has hot Dobrogea summers: base calibrated to the stock median
 *     starting from 1700 dh (slightly above the French Riviera base 1600),
 *     horizons dh2050 = 1.45 x, dh2100 = 2.05 x (same warming factors as
 *     fr/us, the Mediterranean-like regimes).
 *
 *   PRICES — RON/kWh final energy (the annualEnergyCostEur field keeps its
 *     historical name but holds RON, same convention as uk/us/dk holding
 *     GBP/USD/DKK). Kept in sync with src/engine/energyPrice.ts 'ro' entry:
 *     electricity 1.3 (the 0.68 lei/kWh cap expired 30 June 2025; 2026
 *     market offers run 1.06-1.63 lei/kWh), gas 0.32 (cap 0.31 until
 *     31 March 2026, post-cap offers 0.30-0.38), district heat 0.30
 *     (~350 lei/Gcal), wood/pellets 0.35, fioul 0.75 (pump-price proxy;
 *     Romania has effectively no heating-oil market).
 *     Cost = 85% heating/DHW at fuel tariff + 15% electric uses.
 *
 * Determinism: a seeded mulberry32 PRNG drives sampling and ALL modelled
 * attributes (per-building streams keyed on the nationalDbId hash), so
 * re-runs with the same caches produce identical output.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import readline from 'node:readline';
import { Readable } from 'node:stream';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const OUT_FILE = path.resolve('public/data/ro.json');
const CACHE_DIR = path.resolve('scripts/.ro-cache.local');
const BOUNDARIES_CACHE = path.join(CACHE_DIR, 'boundaries.json');
const LINKS_CACHE = path.join(CACHE_DIR, 'dataset-links.csv');
const LINKS_URL = 'https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv';
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const SEED = 20260909;

const MIN_FOOTPRINT_M2 = 25;   // drop sheds/garages
const MAX_FOOTPRINT_M2 = 2500; // drop industrial/agricultural halls

// County sanity bounds (validation gate): judetul Tulcea, target area only.
const COUNTY = { latMin: 44.59, latMax: 45.26, lngMin: 28.52, lngMax: 28.96 };

/**
 * Localities (judetul Tulcea). Relation IDs resolved via Overpass on
 * 2026-09-09; bbox = observed bounds at that date, used as fallback polygon.
 * profile: 'urban_big' (Tulcea), 'urban_small' (Babadag), 'rural'.
 */
const LOCALITIES = [
  {
    key: 'tulcea', city: 'Tulcea', kind: 'relation', relId: 9883781,
    bbox: { s: 45.0531, w: 28.6871, n: 45.2498, e: 28.9130 },
    postcode: '820100', target: 4500, profile: 'urban_big',
  },
  {
    key: 'babadag', city: 'Babadag', kind: 'relation', relId: 10366920,
    bbox: { s: 44.8120, w: 28.6232, n: 44.9456, e: 28.8273 },
    postcode: '825100', target: 1200, profile: 'urban_small',
  },
  {
    key: 'baia', city: 'Baia', kind: 'relation', relId: 10366924,
    bbox: { s: 44.6468, w: 28.5295, n: 44.8516, e: 28.7791 },
    postcode: '827005', target: 800, profile: 'rural',
  },
  {
    key: 'camena', city: 'Camena', kind: 'node_circle', nodeId: 463187487,
    center: [44.8099878, 28.6079229], radiusM: 1500,
    bbox: { s: 44.7965, w: 28.5869, n: 44.8235, e: 28.6290 }, // ~1.5 km box
    postcode: '827006', target: 500, profile: 'rural',
  },
];

// ---------------------------------------------------------------------------
// Seeded PRNG + deterministic hash (same helpers as fetch-london.mjs)
// ---------------------------------------------------------------------------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const hash01 = (s) => hashString(s) / 4294967296;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// MC 001/2022 energy class bands on PRIMARY energy (see header for sources).
// Upper bounds, kWhEP/m2/yr. MUST match src/engine/dpe.ts 'ro' profile.
// ---------------------------------------------------------------------------
const MC001_BANDS = [78, 154, 238, 323, 404, 484]; // A..F (A+ folded into A); beyond => G
const LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
function mc001Label(primaryKwhM2) {
  for (let i = 0; i < MC001_BANDS.length; i++) {
    if (primaryKwhM2 <= MC001_BANDS[i]) return LABELS[i];
  }
  return 'G';
}

/** GES label bands — the project's shared (French) GES thresholds. */
function labelFromGes(ges) {
  if (ges <= 6) return 'A';
  if (ges <= 11) return 'B';
  if (ges <= 30) return 'C';
  if (ges <= 50) return 'D';
  if (ges <= 70) return 'E';
  if (ges <= 100) return 'F';
  return 'G';
}

// ---------------------------------------------------------------------------
// Summer comfort model — parametric replica of scripts/comfort-model.mjs
// with an 'ro' region config (Tulcea, hot Dobrogea summers).
// ---------------------------------------------------------------------------
const RO_COMFORT = { center: [45.1715, 28.787], m2050: 1.45, m2100: 2.05, defaultBase: 1700 };
const COMFORT_MIN = 150, COMFORT_MAX = 6000;
let comfortBase = RO_COMFORT.defaultBase;

function haversineM(lat1, lng1, lat2, lng2) {
  const R = 6371000, toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1), dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}
const inertiaFactor = (i) => (i === 'lourde' ? 0.7 : i === 'legere' ? 1.25 : 1.0);
const glazingFactor = (g) => 1 + Math.max(0, (Number(g) || 0) - 0.2) * 1.2;
const protectionFactor = (p) => (p ? 0.72 : 1.0);
function eraFactor(year) {
  const y = Number(year) || 1975;
  if (y < 1945) return 0.95;
  if (y < 1975) return 1.1;
  if (y <= 2005) return 1.05;
  if (y <= 2015) return 0.85;
  return 0.7;
}
function uhiFactor(lat, lng) {
  const d = haversineM(lat, lng, RO_COMFORT.center[0], RO_COMFORT.center[1]);
  return 1 + 0.35 * Math.exp(-d / 8000);
}
const heightFactor = (f) => (f >= 8 ? 1.2 : f >= 4 ? 1.1 : 1.0);

function computeComfortRo(b) {
  const raw = comfortBase *
    inertiaFactor(b.envelope.inertia) *
    glazingFactor(b.envelope.glazingRatio) *
    protectionFactor(b.envelope.solarProtection) *
    eraFactor(b.constructionYear) *
    uhiFactor(b.lat, b.lng) *
    heightFactor(b.floors);
  const noise = (hash01(String(b.id)) * 2 - 1) * 0.15 * raw;
  const dh2025 = Math.round(Math.min(COMFORT_MAX, Math.max(COMFORT_MIN, raw + noise)));
  return {
    dh2025,
    dh2050: Math.round(dh2025 * RO_COMFORT.m2050),
    dh2100: Math.round(dh2025 * RO_COMFORT.m2100),
  };
}
const medianOf = (values) => {
  const v = [...values].sort((a, b) => a - b);
  const n = v.length;
  return n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2;
};

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

/** Ring assembly: stitch Overpass outer ways (arrays of {lat,lon}) into one
 *  closed ring. Ways connect head-to-tail in either direction. */
function assembleRing(ways) {
  const pts = ways.map((w) => w.map((p) => [p.lon, p.lat])); // [lng, lat]
  if (pts.length === 0) return [];
  let ring = pts.shift();
  let guard = 0;
  while (pts.length > 0 && guard++ < 10000) {
    const end = ring[ring.length - 1];
    const start = ring[0];
    let merged = false;
    for (let i = 0; i < pts.length; i++) {
      const w = pts[i];
      const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
      if (same(end, w[0])) { ring = ring.concat(w.slice(1)); pts.splice(i, 1); merged = true; break; }
      if (same(end, w[w.length - 1])) { ring = ring.concat(w.slice(0, -1).reverse()); pts.splice(i, 1); merged = true; break; }
      if (same(start, w[w.length - 1])) { ring = w.slice(0, -1).concat(ring); pts.splice(i, 1); merged = true; break; }
      if (same(start, w[0])) { ring = w.slice(1).reverse().concat(ring); pts.splice(i, 1); merged = true; break; }
    }
    if (!merged) {
      // Disconnected outer way — keep the largest connected component.
      console.warn(`  WARN: ${pts.length} outer way(s) could not be stitched; dropping them.`);
      break;
    }
  }
  return ring;
}

/** Ray-casting point-in-polygon; ring is [[lng,lat], ...]. */
function pointInPolygon(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) &&
        lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** Approximate spherical footprint area (m2) via equirectangular shoelace. */
function ringAreaM2(ring) {
  const lat0 = ring.reduce((s, p) => s + p[1], 0) / ring.length;
  const mPerDegLng = 111320 * Math.cos((lat0 * Math.PI) / 180);
  const mPerDegLat = 110574;
  let area = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0] * mPerDegLng, yi = ring[i][1] * mPerDegLat;
    const xj = ring[j][0] * mPerDegLng, yj = ring[j][1] * mPerDegLat;
    area += xj * yi - xi * yj;
  }
  return Math.abs(area) / 2;
}

function ringCentroid(ring) {
  let sx = 0, sy = 0;
  for (const p of ring) { sx += p[0]; sy += p[1]; }
  return [sx / ring.length, sy / ring.length]; // [lng, lat]
}

/** Quadkey (Bing tile scheme) -> tile bbox. */
function quadkeyToBBox(qk) {
  let tx = 0, ty = 0;
  const z = qk.length;
  for (let i = 0; i < z; i++) {
    const d = qk.charCodeAt(i) - 48;
    const mask = 1 << (z - i - 1);
    if (d & 1) tx |= mask;
    if (d & 2) ty |= mask;
  }
  const n = 2 ** z;
  return {
    lngW: (tx / n) * 360 - 180,
    lngE: ((tx + 1) / n) * 360 - 180,
    latN: (Math.atan(Math.sinh(Math.PI * (1 - (2 * ty) / n))) * 180) / Math.PI,
    latS: (Math.atan(Math.sinh(Math.PI * (1 - (2 * (ty + 1)) / n))) * 180) / Math.PI,
  };
}

// ---------------------------------------------------------------------------
// Stage 1: locality boundaries (Overpass runtime fetch, cache, bbox fallback)
// ---------------------------------------------------------------------------
async function fetchOverpass(query) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(OVERPASS, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(120000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json.elements) return json;
      throw new Error('unexpected Overpass payload');
    } catch (err) {
      console.warn(`  Overpass attempt ${attempt}/4 failed: ${err.message}`);
      if (attempt < 4) await sleep(5000 * attempt);
    }
  }
  return null;
}

async function loadBoundaries() {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  let elements = null;

  const relIds = LOCALITIES.filter((l) => l.kind === 'relation').map((l) => l.relId);
  const q = `[out:json][timeout:120];(${relIds.map((id) => `rel(${id});`).join('')});out geom;`;
  if (!fs.existsSync(BOUNDARIES_CACHE)) {
    console.log('Fetching locality boundaries from Overpass...');
    const json = await fetchOverpass(q);
    if (json) {
      fs.writeFileSync(BOUNDARIES_CACHE, JSON.stringify(json));
      elements = json.elements;
      console.log(`  cached -> ${BOUNDARIES_CACHE}`);
    } else {
      console.warn('  WARN: Overpass unreachable and no boundary cache — using bbox fallbacks.');
    }
  } else {
    elements = JSON.parse(fs.readFileSync(BOUNDARIES_CACHE, 'utf8')).elements;
    console.log(`Boundaries loaded from cache (${BOUNDARIES_CACHE})`);
  }

  const byRelId = new Map();
  for (const e of elements ?? []) {
    if (e.type === 'relation') byRelId.set(e.id, e);
  }

  for (const loc of LOCALITIES) {
    if (loc.kind === 'node_circle') continue; // Camena: circle, no polygon
    const rel = byRelId.get(loc.relId);
    if (rel) {
      const outers = (rel.members ?? [])
        .filter((m) => m.type === 'way' && m.role === 'outer' && Array.isArray(m.geometry))
        .map((m) => m.geometry);
      const ring = assembleRing(outers);
      if (ring.length >= 4) {
        loc.ring = ring;
        console.log(`  ${loc.city}: relation ${loc.relId}, ${outers.length} outer ways -> ring of ${ring.length} pts`);
        continue;
      }
      console.warn(`  WARN: ${loc.city} relation ${loc.relId} ring assembly failed; bbox fallback.`);
    }
    // Fallback: rectangle ring from the hardcoded bbox.
    const b = loc.bbox;
    loc.ring = [[b.w, b.s], [b.e, b.s], [b.e, b.n], [b.w, b.n], [b.w, b.s]];
    console.warn(`  ${loc.city}: USING BBOX FALLBACK (${b.s},${b.w})-(${b.n},${b.e})`);
  }
}

// ---------------------------------------------------------------------------
// Stage 2: MSBF tile selection (links CSV -> Romania rows -> bbox intersect)
// ---------------------------------------------------------------------------
async function loadTiles() {
  if (!fs.existsSync(LINKS_CACHE)) {
    console.log('Downloading MSBF dataset-links.csv...');
    const res = await fetch(LINKS_URL, { signal: AbortSignal.timeout(300000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} for links CSV`);
    fs.writeFileSync(LINKS_CACHE, Buffer.from(await res.arrayBuffer()));
  }
  const lines = fs.readFileSync(LINKS_CACHE, 'utf8').split(/\r?\n/).slice(1);
  const tiles = [];
  for (const line of lines) {
    if (!line.startsWith('Romania,')) continue;
    const comma1 = line.indexOf(',');
    const comma2 = line.indexOf(',', comma1 + 1);
    const qk = line.slice(comma1 + 1, comma2);
    const rest = line.slice(comma2 + 1).split(',');
    const url = rest[0], size = rest[1];
    const b = quadkeyToBBox(qk);
    const hit = LOCALITIES.some((l) =>
      !(b.latN < l.bbox.s || b.latS > l.bbox.n || b.lngE < l.bbox.w || b.lngW > l.bbox.e));
    if (hit) tiles.push({ qk, url, size, bbox: b });
  }
  console.log(`MSBF Romania tiles intersecting localities: ${tiles.length}`);
  for (const t of tiles) console.log(`  ${t.qk}  ${t.size}  lat ${t.bbox.latS.toFixed(3)}-${t.bbox.latN.toFixed(3)}  lng ${t.bbox.lngW.toFixed(3)}-${t.bbox.lngE.toFixed(3)}`);
  return tiles;
}

// ---------------------------------------------------------------------------
// Stage 3: stream tiles, clip footprints to localities
// ---------------------------------------------------------------------------

/** Classify a point into a locality. Camena circle is tested BEFORE the Baia
 *  commune polygon (Camena sits inside Baia) so the two city labels stay
 *  separate. Order in LOCALITIES is tulcea, babadag, baia, camena — we test
 *  camena explicitly first. */
function classify(lng, lat) {
  const camena = LOCALITIES[3];
  if (haversineM(lat, lng, camena.center[0], camena.center[1]) <= camena.radiusM) return camena;
  for (const loc of [LOCALITIES[0], LOCALITIES[1], LOCALITIES[2]]) {
    const b = loc.bbox;
    if (lat < b.s || lat > b.n || lng < b.w || lng > b.e) continue;
    if (pointInPolygon(lng, lat, loc.ring)) return loc;
  }
  return null;
}

async function streamTile(tile, candidates) {
  const gzPath = path.join(CACHE_DIR, `msbf-${tile.qk}.csv.gz`);
  let src;
  if (fs.existsSync(gzPath)) {
    src = fs.createReadStream(gzPath);
  } else {
    const res = await fetch(tile.url, { signal: AbortSignal.timeout(600000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} for tile ${tile.qk}`);
    // Tee to cache file while streaming.
    const web = Readable.fromWeb(res.body);
    const cacheWrite = fs.createWriteStream(gzPath);
    web.on('data', (chunk) => cacheWrite.write(chunk));
    web.on('end', () => cacheWrite.end());
    src = web;
  }
  const rl = readline.createInterface({
    input: src.pipe(zlib.createGunzip()),
    crlfDelay: Infinity,
  });
  let row = 0, kept = 0;
  for await (const line of rl) {
    if (!line || line[0] !== '{') continue;
    row++;
    let f;
    try { f = JSON.parse(line); } catch { continue; }
    const g = f.geometry;
    if (!g || (g.type !== 'Polygon' && g.type !== 'MultiPolygon')) continue;
    const conf = Number(f.properties?.confidence);
    if (Number.isFinite(conf) && conf >= 0 && conf < 0.5) continue; // low-confidence footprints
    const outer = g.type === 'Polygon' ? g.coordinates[0] : g.coordinates[0][0];
    if (!outer || outer.length < 4) continue;
    const [lng, lat] = ringCentroid(outer);
    // County gate first (cheap), then locality polygon.
    if (lat < COUNTY.latMin || lat > COUNTY.latMax || lng < COUNTY.lngMin || lng > COUNTY.lngMax) continue;
    const area = ringAreaM2(outer);
    if (area < MIN_FOOTPRINT_M2 || area > MAX_FOOTPRINT_M2) continue;
    const loc = classify(lng, lat);
    if (!loc) continue;
    candidates.get(loc.key).push({
      lat: Math.round(lat * 1e6) / 1e6,
      lng: Math.round(lng * 1e6) / 1e6,
      area: Math.round(area),
      ref: `${tile.qk}-${String(row).padStart(6, '0')}`,
    });
    kept++;
    if (row % 100000 === 0) process.stdout.write(`\r  ${tile.qk}: ${row} lines, kept ${kept}`);
  }
  console.log(`  tile ${tile.qk}: ${row} footprints scanned, ${kept} inside target localities`);
}

// ---------------------------------------------------------------------------
// Stage 4: modelled attributes (calibrated distributions — see header)
// ---------------------------------------------------------------------------

/** Construction-year bands [min, max] and sampling weights per profile.
 *  Urban stock dominated by 1950-1990 blocks (Tulcea SECAP); rural = older
 *  houses + post-2000 self-build (RPL2021 Dobrogea pattern). */
const YEAR_BANDS = [
  { min: 1880, max: 1945 }, { min: 1946, max: 1960 }, { min: 1961, max: 1980 },
  { min: 1981, max: 1990 }, { min: 1991, max: 2000 }, { min: 2001, max: 2011 },
  { min: 2012, max: 2021 },
];
const YEAR_WEIGHTS = {
  urban_big: [7, 13, 34, 21, 8, 12, 5],
  urban_small: [12, 18, 30, 15, 9, 11, 5],
  rural: [16, 24, 24, 10, 9, 12, 5],
};
const YEAR_WEIGHTS_COLLECTIVE = [1, 10, 42, 28, 9, 9, 1]; // blocks: 1950-2010

function pickWeighted(rnd, weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  let x = rnd() * total;
  for (let i = 0; i < weights.length; i++) {
    x -= weights[i];
    if (x <= 0) return i;
  }
  return weights.length - 1;
}

function sampleYear(rnd, profile, collective) {
  const w = collective ? YEAR_WEIGHTS_COLLECTIVE : YEAR_WEIGHTS[profile];
  const band = YEAR_BANDS[pickWeighted(rnd, w)];
  return band.min + Math.floor(rnd() * (band.max - band.min + 1));
}

/** Era U-values (W/m2K) — Romanian C107 requirement progression, modelled. */
function eraU(year) {
  if (year < 1946) return { uWall: 1.6, uRoof: 1.6, uFloor: 1.2 };
  if (year < 1961) return { uWall: 1.5, uRoof: 1.4, uFloor: 1.1 };
  if (year < 1981) return { uWall: 1.4, uRoof: 1.2, uFloor: 1.0 };
  if (year < 1991) return { uWall: 1.2, uRoof: 1.0, uFloor: 0.9 };
  if (year < 2007) return { uWall: 0.9, uRoof: 0.7, uFloor: 0.7 };
  if (year < 2017) return { uWall: 0.56, uRoof: 0.35, uFloor: 0.45 };
  return { uWall: 0.35, uRoof: 0.2, uFloor: 0.3 };
}

/** Heating fuel mix per profile/archetype (RPL2021 Tulcea pattern + SECAP:
 *  rural wood-dominant; Tulcea gas + limited district heating; ~10% wood in
 *  the city). */
function sampleHeating(rnd, profile, collective) {
  const r = rnd();
  if (profile === 'rural') {
    if (r < 0.80) return 'bois';
    if (r < 0.88) return 'gaz_naturel';
    if (r < 0.98) return 'electricite';
    return 'pac';
  }
  if (profile === 'urban_small') {
    if (r < 0.55) return 'bois';
    if (r < 0.85) return 'gaz_naturel';
    if (r < 0.97) return 'electricite';
    return 'pac';
  }
  // urban_big (Tulcea)
  if (collective) {
    if (r < 0.55) return 'gaz_naturel';
    if (r < 0.85) return 'reseau_chaleur';
    if (r < 0.97) return 'electricite';
    return 'bois';
  }
  if (r < 0.55) return 'gaz_naturel';
  if (r < 0.75) return 'bois';
  if (r < 0.95) return 'electricite';
  return 'pac';
}

const HEATING_KIND = {
  gaz_naturel: 'chaudiere_gaz',
  bois: 'poele_bois',
  reseau_chaleur: 'reseau_chaleur',
  electricite: 'radiateurs_electriques',
  pac: 'pac_air_eau',
  fioul: 'chaudiere_fioul',
};

/** Base modelled specific FINAL energy (heating+DHW+lighting) kWh/m2/yr per
 *  age band — Romanian residential archetypes. The unrenovated stock is heavy
 *  (official evaluations: most Romanian buildings certify C-D, with concerns
 *  that the real stock sits closer to E — BUILD UP nZEB Romania study,
 *  https://build-up.ec.europa.eu/sites/default/files/nZEB%20-%20Full%20study%20-%20Romania_0.pdf;
 *  BPIE iBROAD factsheet: median Romanian EPC is C <259 kWh/m2/yr). */
function baseFinalEnergy(year) {
  if (year < 1946) return 400;
  if (year < 1961) return 370;
  if (year < 1981) return 340;
  if (year < 1991) return 310;
  if (year < 2001) return 265;
  if (year < 2012) return 195;
  return 130;
}
/** System efficiency multiplier on final energy (poor stoves burn more;
 *  heat pumps divide final kWh by roughly their seasonal COP). */
const FUEL_FINAL_MULT = { bois: 1.3, gaz_naturel: 1.0, reseau_chaleur: 1.05, electricite: 0.95, pac: 0.35 };
/** Primary-energy factors (documented approximations, EPBD-style). */
const PRIMARY_FACTOR = { gaz_naturel: 1.17, reseau_chaleur: 1.3, electricite: 2.5, bois: 0.4, fioul: 1.1, pac: 2.5 };
/** CO2 emission factors kgCO2/kWh final (documented approximations; RO grid
 *  ~0.30, gas 0.202, Tulcea CET gas-fired ~0.24, biomass near-zero). */
const CO2_FACTOR = { gaz_naturel: 0.202, reseau_chaleur: 0.24, electricite: 0.299, bois: 0.025, fioul: 0.267, pac: 0.299 };
/** RON/kWh final (see header; synced with src/engine/energyPrice.ts 'ro'). */
const TARIFF_RON = { gaz_naturel: 0.32, reseau_chaleur: 0.3, electricite: 1.3, bois: 0.35, fioul: 0.75, pac: 1.15 };

function modelBuilding(cand, loc, id) {
  const rnd = mulberry32(hashString(cand.ref) ^ SEED);
  const footprint = cand.area;

  // Archetype from footprint + locality profile.
  const collective =
    (loc.profile === 'urban_big' && footprint >= 350) ||
    (loc.profile === 'urban_small' && footprint >= 500);
  let floors;
  if (collective) {
    floors = [4, 4, 5, 5, 5, 6, 7, 8, 8, 9, 10][Math.floor(rnd() * 11)];
  } else {
    floors = rnd() < 0.88 ? 1 : 2;
  }
  const year = sampleYear(rnd, loc.profile, collective);
  const usage = collective ? 'residential_collective' : 'residential_individual';
  const heightM = Math.round(floors * (collective ? 2.9 : 3.1) * 10) / 10;
  const livingAreaM2 = collective
    ? Math.round(footprint * floors * 0.8)
    : Math.min(250, Math.round(footprint * floors * 0.85));
  const housingUnits = collective
    ? Math.max(2, Math.round((footprint / 75) * floors))
    : footprint > 180 && rnd() < 0.3 ? 2 : 1;

  // Envelope.
  const wallMaterial = collective
    ? 'beton'
    : year < 1946 && rnd() < 0.35 ? 'pierre' : 'brique';
  let wallInsulation = 'aucune';
  const retro =
    year < 1991 &&
    rnd() < (collective && loc.profile === 'urban_big' ? 0.25 : loc.profile === 'rural' ? 0.08 : 0.12);
  if (year >= 2017) wallInsulation = 'ite';
  else if (year >= 2007) wallInsulation = rnd() < 0.6 ? 'ite' : 'repartie';
  else if (year >= 1991) wallInsulation = rnd() < 0.4 ? 'iti' : 'aucune';
  else if (retro) wallInsulation = 'ite';
  const u = eraU(year);
  let uWall = u.uWall;
  if (retro || (year < 2007 && wallInsulation !== 'aucune')) {
    uWall = Math.min(uWall, Math.round((0.45 + rnd() * 0.2) * 100) / 100);
  }
  const glazingType =
    year >= 2017 ? (rnd() < 0.3 ? 'triple' : 'double_renouvele')
    : year >= 2007 ? 'double_renouvele'
    : year >= 1991 ? 'double'
    : rnd() < 0.45 ? 'double_renouvele' : 'simple'; // termopan retrofits
  const envelope = {
    wallMaterial,
    wallInsulation,
    uWall,
    roofType: collective ? 'terrasse' : 'inclinee',
    uRoof: retro ? Math.round(u.uRoof * 0.4 * 100) / 100 : u.uRoof,
    uFloor: u.uFloor,
    glazingRatio: Math.round((0.13 + rnd() * 0.15) * 100) / 100,
    glazingType,
    solarProtection: rnd() < (loc.profile === 'rural' ? 0.4 : 0.25),
    inertia: wallMaterial === 'beton' ? 'lourde' : 'moyenne',
  };

  // Systems.
  const heatEnergy = sampleHeating(rnd, loc.profile, collective);
  const sysAge = 5 + Math.floor(rnd() * 20);
  const heating = { kind: HEATING_KIND[heatEnergy], energy: heatEnergy, ageYears: sysAge };
  const heatingSecondary =
    heatEnergy === 'bois' && rnd() < 0.25
      ? { kind: 'radiateurs_electriques', energy: 'electricite', ageYears: 8 }
      : null;
  const dhwEnergy =
    heatEnergy === 'gaz_naturel' || heatEnergy === 'reseau_chaleur' ? heatEnergy : 'electricite';
  const dhw = {
    kind: dhwEnergy === 'reseau_chaleur' ? 'reseau_chaleur'
      : dhwEnergy === 'gaz_naturel' ? 'chaudiere'
      : 'chauffe_eau_electrique',
    energy: dhwEnergy,
    ageYears: Math.min(sysAge, 15),
  };
  const cooling =
    (year >= 2001 || collective) && rnd() < (collective ? 0.1 : 0.12) ? 'pac_air_air' : null;
  const systems = {
    heating,
    heatingSecondary,
    dhw,
    cooling,
    ventilation: year >= 2017 && rnd() < 0.1 ? 'vmc_simple_flux' : 'naturelle',
    hasCeilingFans: false,
    pvSurfaceM2: year >= 2010 && !collective && rnd() < 0.03 ? 5 + Math.round(rnd() * 10) : 0,
  };

  // Energy performance (MODELLED — MC 001/2022 bands on primary energy).
  let epFinal = baseFinalEnergy(year);
  if (collective) epFinal *= 0.85;
  if (retro) epFinal *= 0.7;
  epFinal *= FUEL_FINAL_MULT[heatEnergy];
  // MC 001 applies a state penalty (p0) for dilapidated buildings; ~8% of the
  // pre-1981 individual stock is in very poor technical state.
  if (!collective && !retro && year < 1981 && rnd() < 0.08) epFinal *= 1.5;
  epFinal *= 0.8 + rnd() * 0.5; // per-building spread (orientation, occupancy, upkeep)
  epFinal = Math.round(Math.min(1000, Math.max(50, epFinal)) * 10) / 10;

  const epPrimary = Math.round(epFinal * PRIMARY_FACTOR[heatEnergy] * 10) / 10;
  const ges = Math.round(epFinal * CO2_FACTOR[heatEnergy] * 10) / 10;
  const label = mc001Label(epPrimary);

  const tariff = 0.85 * TARIFF_RON[heatEnergy] + 0.15 * TARIFF_RON.electricite;

  return {
    id,
    nationalDbId: `MSBF-RO-${cand.ref}`, // REAL MSBF tile + row reference
    registryId: `MODEL-RO-TL-${cand.ref}`, // MODELLED registry marker
    address: '', // no street-level invention (honest empty, like a missing field)
    city: loc.city,
    postcode: loc.postcode,
    department: 'Tulcea',
    lat: cand.lat,
    lng: cand.lng,
    usage,
    constructionYear: year,
    footprintAreaM2: footprint,
    floors,
    heightM,
    livingAreaM2,
    housingUnits,
    envelope,
    systems,
    certificate: { label, ep: epPrimary, ges, gesLabel: labelFromGes(ges) },
    comfort: null, // computed after ids are assigned (calibration pass)
    annualConsumptionKwhEp: Math.round(epPrimary * livingAreaM2),
    annualGesKgCo2: Math.round(ges * livingAreaM2),
    annualEnergyCostEur: Math.round(epFinal * livingAreaM2 * tariff), // RON (contract note)
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const t0 = Date.now();
  await loadBoundaries();
  const tiles = await loadTiles();

  const candidates = new Map(LOCALITIES.map((l) => [l.key, []]));
  for (const tile of tiles) {
    console.log(`Streaming tile ${tile.qk} (${tile.size})...`);
    await streamTile(tile, candidates);
  }

  // Coordinate validation gate (owner's standing rule): the Tulcea city
  // sample centroid must land near the known city center 45.1715, 28.7870.
  const tulcea = candidates.get('tulcea');
  if (tulcea.length > 0) {
    const clat = medianOf(tulcea.map((c) => c.lat));
    const clng = medianOf(tulcea.map((c) => c.lng));
    const dist = haversineM(clat, clng, 45.1715, 28.787);
    console.log(`Tulcea sample median centroid: ${clat.toFixed(5)}, ${clng.toFixed(5)} (${(dist / 1000).toFixed(2)} km from known city center)`);
    if (dist > 6000) {
      console.error('FATAL: Tulcea sample centroid is >6 km from the known city center — coordinate handling is wrong.');
      process.exit(1);
    }
  } else {
    console.error('FATAL: no footprints found in Tulcea — boundary or tile selection is wrong.');
    process.exit(1);
  }

  // Deterministic per-locality sampling.
  const rnd = mulberry32(SEED);
  const picked = [];
  const shortfalls = {};
  for (const loc of LOCALITIES) {
    const list = candidates.get(loc.key);
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    const take = list.slice(0, loc.target);
    if (take.length < loc.target) shortfalls[loc.city] = { available: take.length, target: loc.target };
    for (const c of take) picked.push({ cand: c, loc });
    console.log(`${loc.city}: available ${list.length}, target ${loc.target}, sampled ${take.length}`);
  }

  // Emit buildings (ids assigned in a stable order).
  picked.sort((a, b) => (a.cand.ref < b.cand.ref ? -1 : 1));
  const buildings = picked.map((p, i) =>
    modelBuilding(p.cand, p.loc, `bld-ro-${String(i + 1).padStart(5, '0')}`));

  // Comfort: two-pass calibration exactly like the other region pipelines.
  for (const b of buildings) b.comfort = computeComfortRo(b);
  comfortBase = medianOf(buildings.map((b) => b.comfort.dh2025));
  for (const b of buildings) b.comfort = computeComfortRo(b);

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  {
    const fd = fs.openSync(OUT_FILE, 'w');
    fs.writeSync(fd, '[');
    for (let i = 0; i < buildings.length; i++) {
      if (i > 0) fs.writeSync(fd, ',');
      fs.writeSync(fd, JSON.stringify(buildings[i]));
    }
    fs.writeSync(fd, ']\n');
    fs.closeSync(fd);
  }

  // ---------------- Validation: round-trip + contract + bbox ----------------
  const parsed = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8'));
  const REQUIRED = ['id', 'nationalDbId', 'registryId', 'address', 'city', 'postcode',
    'department', 'lat', 'lng', 'usage', 'constructionYear', 'footprintAreaM2',
    'floors', 'heightM', 'livingAreaM2', 'housingUnits', 'envelope', 'systems',
    'certificate', 'comfort', 'annualConsumptionKwhEp', 'annualGesKgCo2',
    'annualEnergyCostEur'];
  const ENV_KEYS = ['wallMaterial', 'wallInsulation', 'uWall', 'roofType', 'uRoof',
    'uFloor', 'glazingRatio', 'glazingType', 'solarProtection', 'inertia'];
  const SYS_KEYS = ['heating', 'heatingSecondary', 'dhw', 'cooling', 'ventilation',
    'hasCeilingFans', 'pvSurfaceM2'];
  let bad = 0;
  for (const b of parsed) {
    const missing = REQUIRED.filter((k) => !(k in b));
    const envMissing = ENV_KEYS.filter((k) => !(k in (b.envelope ?? {})));
    const sysMissing = SYS_KEYS.filter((k) => !(k in (b.systems ?? {})));
    const certOk = b.certificate && LABELS.includes(b.certificate.label) &&
      LABELS.includes(b.certificate.gesLabel) &&
      Number.isFinite(b.certificate.ep) && Number.isFinite(b.certificate.ges);
    const comfortOk = b.comfort && [b.comfort.dh2025, b.comfort.dh2050, b.comfort.dh2100].every(Number.isFinite);
    const inBbox = b.lat >= COUNTY.latMin && b.lat <= COUNTY.latMax &&
      b.lng >= COUNTY.lngMin && b.lng <= COUNTY.lngMax;
    if (missing.length || envMissing.length || sysMissing.length || !certOk || !comfortOk || !inBbox) {
      bad++;
      if (bad <= 5) console.error(`  BAD ${b.id}: missing=${missing} env=${envMissing} sys=${sysMissing} certOk=${certOk} comfortOk=${comfortOk} inBbox=${inBbox}`);
    }
  }
  if (bad > 0) {
    console.error(`FATAL: ${bad} records failed validation.`);
    process.exit(1);
  }

  const perCity = {}, perLabel = Object.fromEntries(LABELS.map((l) => [l, 0]));
  for (const b of parsed) {
    perCity[b.city] = (perCity[b.city] ?? 0) + 1;
    perLabel[b.certificate.label]++;
  }
  const medEp = medianOf(parsed.map((b) => b.certificate.ep));
  const comfortCv = {};
  for (const loc of LOCALITIES) {
    const vals = parsed.filter((b) => b.city === loc.city).map((b) => b.comfort.dh2025);
    if (!vals.length) continue;
    const m = vals.reduce((a, v) => a + v, 0) / vals.length;
    const sd = Math.sqrt(vals.reduce((a, v) => a + (v - m) ** 2, 0) / vals.length);
    comfortCv[loc.city] = `${(100 * sd / m).toFixed(1)}%`;
  }

  console.log('\n=== ROMANIA (TULCEA) INGEST SUMMARY ===');
  console.log(`Tiles streamed         : ${tiles.map((t) => t.qk).join(', ')}`);
  console.log('Counts per city        :', perCity);
  if (Object.keys(shortfalls).length) console.log('SHORTFALLS             :', shortfalls);
  console.log('Label distribution     :', perLabel);
  console.log(`Median ep (primary)    : ${medEp} kWh/m2/yr`);
  console.log('Comfort dh2025 CV/city :', comfortCv, '(target ~18%)');
  console.log(`MC001/2022 bands used  : A<=${MC001_BANDS[0]}, B<=${MC001_BANDS[1]}, C<=${MC001_BANDS[2]}, D<=${MC001_BANDS[3]}, E<=${MC001_BANDS[4]}, F<=${MC001_BANDS[5]}, G beyond (kWhEP/m2/yr primary energy, see header)`);
  console.log(`\nWRITTEN: ${OUT_FILE} (${(fs.statSync(OUT_FILE).size / 1e6).toFixed(2)} MB)`);
  console.log('CAVEATS: geometry + locality are REAL (MSBF + OSM); every other field is');
  console.log('MODELLED from documented distributions (registryId prefix MODEL-RO-).');
  console.log(`Done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

main().catch((err) => { console.error(err); process.exit(1); });
