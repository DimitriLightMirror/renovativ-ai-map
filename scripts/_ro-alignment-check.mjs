// One-off diagnostic: compare ro.json (MSBF centroids) with OSM buildings
// rendered by the basemap, in central Babadag. Uses the main OSM API map
// endpoint (Overpass is rate-limiting).
import fs from 'node:fs';

const BBOX = { s: 44.894, w: 28.704, n: 44.902, e: 28.714 }; // central Babadag
const mPerDegLat = 110574;
const mPerDegLng = 111320 * Math.cos((44.9 * Math.PI) / 180);

const url = `https://api.openstreetmap.org/api/0.6/map?bbox=${BBOX.w},${BBOX.s},${BBOX.e},${BBOX.n}`;
const res = await fetch(url, {
  headers: { 'User-Agent': 'renovativ-alignment-check/1.0 (research)' },
  signal: AbortSignal.timeout(90000),
});
if (!res.ok) { console.error(`OSM API HTTP ${res.status}`); process.exit(1); }
const xml = await res.text();

// Minimal XML parse: nodes table, then building ways
const nodes = new Map();
for (const m of xml.matchAll(/<node id="(\d+)"[^>]*lat="([\d.-]+)"[^>]*lon="([\d.-]+)"/g)) {
  nodes.set(m[1], [parseFloat(m[3]), parseFloat(m[2])]);
}
const osmPts = [];
for (const m of xml.matchAll(/<way id="\d+"[^>]*>([\s\S]*?)<\/way>/g)) {
  const body = m[1];
  if (!/<tag k="building"/.test(body)) continue;
  const refs = [...body.matchAll(/<nd ref="(\d+)"/g)].map((r) => r[1]);
  const pts = refs.map((r) => nodes.get(r)).filter(Boolean);
  if (pts.length < 4) continue;
  // area centroid in local meters
  let sx = 0, sy = 0, a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0] * mPerDegLng, yi = pts[i][1] * mPerDegLat;
    const xj = pts[j][0] * mPerDegLng, yj = pts[j][1] * mPerDegLat;
    const cross = xj * yi - xi * yj;
    a += cross; sx += (xj + xi) * cross; sy += (yj + yi) * cross;
  }
  a = a / 2;
  if (Math.abs(a) < 1) continue;
  osmPts.push([sx / (6 * a), sy / (6 * a)]);
}
console.log(`OSM nodes: ${nodes.size}, building ways: ${osmPts.length}`);

const ro = JSON.parse(fs.readFileSync('public/data/ro.json', 'utf8'));
const msbf = ro.filter(
  (b) => b.city === 'Babadag' && b.lat > BBOX.s && b.lat < BBOX.n && b.lng > BBOX.w && b.lng < BBOX.e,
);
console.log(`MSBF points in bbox: ${msbf.length}`);
if (osmPts.length === 0 || msbf.length === 0) process.exit(1);

const dists = [], vectors = [];
for (const b of msbf) {
  const x = b.lng * mPerDegLng, y = b.lat * mPerDegLat;
  let best = null, bestD = Infinity;
  for (const p of osmPts) {
    const d = Math.hypot(p[0] - x, p[1] - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best && bestD < 60) { dists.push(bestD); vectors.push([best[0] - x, best[1] - y]); }
}
dists.sort((a, b) => a - b);
const med = (arr) => arr[Math.floor(arr.length / 2)];
const dxs = vectors.map((v) => v[0]).sort((a, b) => a - b);
const dys = vectors.map((v) => v[1]).sort((a, b) => a - b);
console.log(`matched pairs (<60m): ${dists.length}/${msbf.length}`);
console.log(`nearest-OSM distance: median ${med(dists)?.toFixed(1)} m, p90 ${dists[Math.floor(dists.length * 0.9)]?.toFixed(1)} m`);
console.log(`median offset vector OSM-MSBF: dE ${med(dxs)?.toFixed(1)} m, dN ${med(dys)?.toFixed(1)} m`);
// spread of vectors to see if offset is systematic or random
const spreadE = dxs[Math.floor(dxs.length * 0.9)] - dxs[Math.floor(dxs.length * 0.1)];
const spreadN = dys[Math.floor(dys.length * 0.9)] - dys[Math.floor(dys.length * 0.1)];
console.log(`vector p10-p90 spread: dE ${spreadE?.toFixed(1)} m, dN ${spreadN?.toFixed(1)} m`);
