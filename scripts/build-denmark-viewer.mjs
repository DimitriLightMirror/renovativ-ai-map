/**
 * Build compact per-tile point files for the local Denmark map viewer.
 *
 * Reads Denmark/tile-*.json (EMOData checkpoints) and writes:
 *   Denmark/viewer-data/manifest.json
 *   Denmark/viewer-data/tile-NNN.json   — [{i,la,ln,l,a,c,z}, ...]
 *
 * Usage:
 *   node scripts/build-denmark-viewer.mjs [path-to-Denmark-dir]
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const SRC_DIR = path.resolve(process.argv[2] ?? '../Denmark');
const OUT_DIR = path.join(SRC_DIR, 'viewer-data');

function labelOf(row) {
  const raw = String(row.EnergyLabelClassification ?? '').toUpperCase().replace(/[^A-G].*$/, '');
  return ['A', 'B', 'C', 'D', 'E', 'F', 'G'].includes(raw) ? raw : 'G';
}

function compactRow(row) {
  const la = Number(row.Wgs84Latitude);
  const ln = Number(row.Wgs84Longitude);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return null;
  return {
    i: row.EntityIdentifier ?? row.BFENumber ?? null,
    la: Math.round(la * 1e5) / 1e5,
    ln: Math.round(ln * 1e5) / 1e5,
    l: labelOf(row),
    a: `${row.StreetName ?? ''} ${row.HouseNumber ?? ''}`.trim(),
    c: String(row.CityName ?? ''),
    z: String(row.ZipCode ?? ''),
  };
}

/** Stream-write a JSON array without building one giant string. */
function writeJsonArray(file, items) {
  const fd = fs.openSync(file, 'w');
  fs.writeSync(fd, '[');
  for (let i = 0; i < items.length; i += 1) {
    if (i > 0) fs.writeSync(fd, ',');
    fs.writeSync(fd, JSON.stringify(items[i]));
  }
  fs.writeSync(fd, ']\n');
  fs.closeSync(fd);
}

fs.mkdirSync(OUT_DIR, { recursive: true });

const tileFiles = fs.readdirSync(SRC_DIR)
  .filter((name) => /^tile-\d{3}\.json$/.test(name))
  .sort();

const manifest = {
  generatedAt: new Date().toISOString(),
  sourceDir: SRC_DIR,
  tiles: [],
  total: 0,
  perLabel: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, G: 0 },
};

for (const name of tileFiles) {
  const src = path.join(SRC_DIR, name);
  const raw = JSON.parse(fs.readFileSync(src, 'utf8'));
  const rows = Array.isArray(raw) ? raw : (raw.SearchResults ?? []);
  const points = [];
  let minLa = 90; let maxLa = -90; let minLn = 180; let maxLn = -180;

  for (const row of rows) {
    const p = compactRow(row);
    if (!p) continue;
    points.push(p);
    if (p.la < minLa) minLa = p.la;
    if (p.la > maxLa) maxLa = p.la;
    if (p.ln < minLn) minLn = p.ln;
    if (p.ln > maxLn) maxLn = p.ln;
    manifest.perLabel[p.l] += 1;
  }

  const outName = name;
  const outPath = path.join(OUT_DIR, outName);
  writeJsonArray(outPath, points);

  const bbox = raw.bbox ?? (points.length ? [minLa, minLn, maxLa, maxLn] : null);
  manifest.tiles.push({
    file: outName,
    tile: raw.tile ?? Number(name.match(/\d+/)[0]),
    count: points.length,
    bbox, // [south, west, north, east] when from checkpoint; else derived
  });
  manifest.total += points.length;
  console.log(`${name}: ${points.length} points → viewer-data/${outName}`);
}

fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`\nDone. ${manifest.total} buildings → ${OUT_DIR}`);
console.log('Labels:', manifest.perLabel);
