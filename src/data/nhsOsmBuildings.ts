import type { NhsSite } from './nhsDemo';
import raw0 from './osmRows0.json';
import raw1 from './osmRows1.json';
import raw2 from './osmRows2.json';
import raw3 from './osmRows3.json';

// Real OpenStreetMap footprints and addresses (ODbL: OpenStreetMap contributors).
type Row = [string, string, string, string, number, number, number, number, number, number, number, string, [number, number][], [number, number[][]][]];
const ROWS: Row[] = [...(raw0 as unknown as Row[]), ...(raw1 as unknown as Row[]), ...(raw2 as unknown as Row[]), ...(raw3 as unknown as Row[])];

const ADDR = ['OpenStreetMap building addr tags', 'Nominatim reverse geocode of point inside footprint (approximate street address)'];
const HSRC = ['OSM height tag', 'Estimated from OSM building:levels', 'Assumed model height (height not tagged in OSM)'];

export const OSM_NHS_SITES: NhsSite[] = ROWS.map((r) => {
  const [osmId, hospitalContext, block, contextLabel, lat, lng, footprintAreaM2, heightM, levels, ac, hc, buildingTag, polygon, nb] = r;
  let seed = 0;
  for (let i = 0; i < osmId.length; i += 1) seed = (seed * 31 + osmId.charCodeAt(i)) >>> 0;
  const rnd = (k: number) => { const x = Math.sin(seed + k * 97.13) * 43758.5453; return x - Math.floor(x); };
  const postcodeArea = contextLabel.includes(',') ? contextLabel.split(',').pop()!.trim().slice(0, 12) : 'London';
  return {
    id: `nhs-osm-${osmId}`, osmId, osmType: 'way', campus: `${hospitalContext} area`, hospitalContext,
    contextLabel, block, osmName: block.startsWith('OSM building way') ? '' : block,
    archetype: 'Hospital building footprint', postcodeArea, lat, lng, yearBuilt: 0,
    floorAreaM2: Math.round(footprintAreaM2 * levels), footprintAreaM2,
    glazingRatio: Number((0.24 + rnd(2) * 0.28).toFixed(2)), insulationScore: Number((0.22 + rnd(3) * 0.48).toFixed(2)),
    solarProtection: rnd(4) > 0.58,
    cooling: rnd(5) > 0.55 ? 'Central' : rnd(5) > 0.35 ? 'Partial' : 'None',
    ventilation: rnd(6) > 0.4 ? 'Mixed-mode / mechanical assumed (model)' : 'Natural ventilation assumed (model)',
    treeCanopyPct: Math.round(5 + rnd(7) * 20), roofAlbedo: Number((0.17 + rnd(8) * 0.26).toFixed(2)),
    lstAnomalyC: Number((1.8 + rnd(9) * 5.2).toFixed(1)),
    bmsCoverage: rnd(10) > 0.66 ? 'Full' : rnd(11) > 0.38 ? 'Partial' : 'None',
    vulnerabilityWeight: 1.12, sensitivity: Number((0.8 + rnd(12) * 0.3).toFixed(2)),
    polygon, levels, levelsSource: hc === 1 ? 'OSM building:levels' : 'Estimated from model height', heightM,
    heightSource: HSRC[hc], buildingTag, addressSource: ADDR[ac],
    footprintSource: `OpenStreetMap way ${osmId} (ODbL)`,
    neighbors: nb.map(([h, offsets], idx) => ({
      osmId: `context-${osmId}-${idx}`, heightM: h,
      polygon: offsets.map(([dx, dy]) => [lat + dy / 111320, lng + dx / (111320 * Math.cos((lat * Math.PI) / 180))] as [number, number]),
    })),
  };
});
