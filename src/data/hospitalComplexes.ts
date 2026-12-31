import type { NhsSite } from './nhsDemo';
import h00 from './hospitalComplexes/h00.json';
import h01 from './hospitalComplexes/h01.json';
import h02 from './hospitalComplexes/h02.json';
import h03 from './hospitalComplexes/h03.json';
import h04 from './hospitalComplexes/h04.json';
import h05 from './hospitalComplexes/h05.json';
import h06 from './hospitalComplexes/h06.json';
import h07 from './hospitalComplexes/h07.json';
import h08 from './hospitalComplexes/h08.json';
import h09 from './hospitalComplexes/h09.json';
import h10 from './hospitalComplexes/h10.json';
import h11 from './hospitalComplexes/h11.json';
import h12 from './hospitalComplexes/h12.json';
import h13 from './hospitalComplexes/h13.json';
import h14 from './hospitalComplexes/h14.json';
import h15 from './hospitalComplexes/h15.json';
import h16 from './hospitalComplexes/h16.json';
import h17 from './hospitalComplexes/h17.json';
import h18 from './hospitalComplexes/h18.json';
import h19 from './hospitalComplexes/h19.json';
import h20 from './hospitalComplexes/h20.json';
import h21 from './hospitalComplexes/h21.json';
import h22 from './hospitalComplexes/h22.json';
import h23 from './hospitalComplexes/h23.json';
import h24 from './hospitalComplexes/h24.json';
import h25 from './hospitalComplexes/h25.json';
import h26 from './hospitalComplexes/h26.json';
import h27 from './hospitalComplexes/h27.json';
import h28 from './hospitalComplexes/h28.json';
import h29 from './hospitalComplexes/h29.json';
import h30 from './hospitalComplexes/h30.json';
import h31 from './hospitalComplexes/h31.json';
import h32 from './hospitalComplexes/h32.json';

export interface ComplexBuilding {
  id: string;
  name: string;
  displayName: string;
  heightM: number;
  levels: number;
  areaM2: number;
  heightEstimated: boolean;
  poly: [number, number][];
  holes: [number, number][][];
  centroidLat: number;
  centroidLng: number;
}

export interface HospitalComplex {
  id: string;
  name: string;
  lat: number;
  lng: number;
  address: string;
  boundarySource: string;
  sitePolygon: [number, number][];
  buildingCount: number;
  footprintM2: number;
  buildings: ComplexBuilding[];
  context: { heightM: number; poly: [number, number][] }[];
}

type Offsets = [number, number][];
type RawBuilding = [number, number, number, string, number, Offsets, Offsets[]?];
interface RawComplex {
  id: string; name: string; lat: number; lng: number; address: string; boundarySource: string;
  sitePolygonOffsets: Offsets; buildingCount: number; footprintM2: number;
  buildings: RawBuilding[]; context: [number, Offsets][];
}

const RAW = [h00, h01, h02, h03, h04, h05, h06, h07, h08, h09, h10, h11, h12, h13, h14, h15, h16, h17, h18, h19, h20, h21, h22, h23, h24, h25, h26, h27, h28, h29, h30, h31, h32] as unknown as RawComplex[];

function toLL(offsets: Offsets, lat: number, lng: number): [number, number][] {
  const kx = 111320 * Math.cos((lat * Math.PI) / 180);
  return offsets.map(([dx, dy]) => [lat + dy / 111320, lng + dx / kx] as [number, number]);
}

export const HOSPITAL_COMPLEXES: HospitalComplex[] = RAW.map((c) => ({
  id: c.id, name: c.name, lat: c.lat, lng: c.lng, address: c.address, boundarySource: c.boundarySource,
  sitePolygon: toLL(c.sitePolygonOffsets, c.lat, c.lng),
  buildingCount: c.buildingCount, footprintM2: c.footprintM2,
  buildings: c.buildings.map((b, idx) => {
    const poly = toLL(b[5], c.lat, c.lng);
    const holes = (b[6] || []).map((h) => toLL(h, c.lat, c.lng));
    const openRing = b[5].slice(0, -1);
    const centroidLng = c.lng + (openRing.reduce((s, p) => s + p[0], 0) / Math.max(1, openRing.length)) / (111320 * Math.cos((c.lat * Math.PI) / 180));
    const centroidLat = c.lat + (openRing.reduce((s, p) => s + p[1], 0) / Math.max(1, openRing.length)) / 111320;
    return {
      id: `${c.id}-b${idx + 1}`, name: b[3],
      displayName: b[3] || `Unnamed building footprint ${idx + 1}`,
      heightM: b[0], levels: b[1], areaM2: b[2], heightEstimated: b[4] === 1,
      poly, holes, centroidLat, centroidLng,
    };
  }),
  context: c.context.map(([h, poly]) => ({ heightM: h, poly: toLL(poly, c.lat, c.lng) })),
}));

const BY_ID = new Map(HOSPITAL_COMPLEXES.map((c) => [c.id, c]));
export function getComplexById(id: string): HospitalComplex | undefined { return BY_ID.get(id); }

export function complexSummarySites(): NhsSite[] {
  return HOSPITAL_COMPLEXES.map((c, ci) => {
    const totalFloor = c.buildings.reduce((s, b) => s + b.areaM2 * b.levels, 0);
    const avgH = c.buildings.reduce((s, b) => s + b.heightM * b.areaM2, 0) / Math.max(1, c.footprintM2);
    const avgLv = c.buildings.reduce((s, b) => s + b.levels * b.areaM2, 0) / Math.max(1, c.footprintM2);
    let seed = ci * 17 + 5; const rnd = (k: number) => { const x = Math.sin(seed + k * 91.7) * 43758.5453; return x - Math.floor(x); };
    const post = c.address.includes(',') ? c.address.split(',').pop()!.trim().slice(0, 10) : 'London';
    return {
      id: c.id, campus: c.name, contextLabel: c.address, block: `${c.buildingCount} building footprints · full complex`,
      archetype: 'Full hospital complex', postcodeArea: post, lat: c.lat, lng: c.lng, yearBuilt: 0,
      floorAreaM2: Math.round(totalFloor), glazingRatio: Number((0.22 + rnd(2) * 0.24).toFixed(2)),
      insulationScore: Number((0.24 + rnd(3) * 0.45).toFixed(2)), solarProtection: rnd(4) > 0.5,
      cooling: rnd(5) > 0.5 ? 'Partial' : rnd(5) > 0.3 ? 'Central' : 'None',
      ventilation: 'Mixed hospital estate (modelled)', treeCanopyPct: Math.round(8 + rnd(7) * 20),
      roofAlbedo: Number((0.18 + rnd(8) * 0.24).toFixed(2)), lstAnomalyC: Number((1.8 + rnd(9) * 5.0).toFixed(1)),
      bmsCoverage: ci % 3 === 0 ? 'Full' : ci % 3 === 1 ? 'Partial' : 'None',
      vulnerabilityWeight: 1.12, sensitivity: Number((0.85 + rnd(12) * 0.25).toFixed(2)),
      osmId: c.id, osmType: 'complex', hospitalContext: c.name, osmName: c.name, addressSource: 'Hospital area centroid reverse-geocoded street context (Nominatim)',
      footprintAreaM2: c.footprintM2, polygon: c.sitePolygon, levels: Math.max(1, Math.round(avgLv)),
      levelsSource: 'Area-weighted constituent building levels', heightM: Number(avgH.toFixed(1)),
      heightSource: 'Area-weighted constituent building heights (tagged/estimated mix)', buildingTag: 'hospital complex',
      footprintSource: `${c.buildingCount} OSM building masses assembled from relation and way footprints (ODbL)`,
      neighbors: c.context.slice(0, 8).map((nb, ni) => ({ osmId: `ctx-${ni}`, polygon: nb.poly, heightM: nb.heightM })),
    };
  });
}
