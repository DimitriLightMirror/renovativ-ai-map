/**
 * National Denmark loader — serves EMOData tile checkpoints via /dk-national/
 * and maps visible tiles to Building[] for the Renovativ UI.
 */
import type { Building, EnergyLabel } from '../types';
import { emoRowToBuilding } from './emoToBuilding';

export interface DkTileMeta {
  file: string;
  tile: number;
  count: number;
  /** [south, west, north, east] */
  bbox: [number, number, number, number] | null;
}

export interface DkManifest {
  generatedAt: string;
  total: number;
  perLabel: Record<EnergyLabel, number>;
  tiles: DkTileMeta[];
}

export interface MapBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

const MANIFEST_URL = '/dk-national/viewer-data/manifest.json';
const tileFileUrl = (tile: number) =>
  `/dk-national/viewer-data/tile-${String(tile).padStart(3, '0')}.json`;

let manifestPromise: Promise<DkManifest | null> | null = null;
const tileCache = new Map<number, Building[]>();
const pendingTiles = new Map<number, Promise<Building[]>>();

const MAX_VISIBLE = 12000;
const MIN_ZOOM_LOAD = 9;

export function dkNationalAvailable(): Promise<boolean> {
  return loadDkManifest().then((m) => m != null && m.total > 0);
}

export function loadDkManifest(): Promise<DkManifest | null> {
  if (!manifestPromise) {
    manifestPromise = fetch(MANIFEST_URL)
      .then((res) => (res.ok ? (res.json() as Promise<DkManifest>) : null))
      .catch(() => null);
  }
  return manifestPromise;
}

function intersects(bbox: [number, number, number, number] | null, b: MapBounds): boolean {
  if (!bbox) return true;
  const [s, w, n, e] = bbox;
  return !(e < b.west || w > b.east || n < b.south || s > b.north);
}

function inBounds(building: Building, b: MapBounds): boolean {
  return (
    building.lat >= b.south &&
    building.lat <= b.north &&
    building.lng >= b.west &&
    building.lng <= b.east
  );
}

interface CompactDkRow {
  i?: string | number;
  la?: number;
  ln?: number;
  l?: string;
  a?: string;
  c?: string;
  z?: string;
}

function compactRowToBuilding(row: CompactDkRow, tile: number, index: number): Building | null {
  return emoRowToBuilding({
    EntityIdentifier: row.i ?? `${tile}-${index}-${row.la ?? ''}-${row.ln ?? ''}`,
    EnergyLabelClassification: row.l,
    StreetName: row.a,
    CityName: row.c,
    ZipCode: row.z,
    Wgs84Latitude: row.la,
    Wgs84Longitude: row.ln,
  });
}

async function loadViewerTile(tile: number): Promise<Building[]> {
  if (tileCache.has(tile)) return tileCache.get(tile)!;
  const running = pendingTiles.get(tile);
  if (running) return running;

  const promise = fetch(tileFileUrl(tile))
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status} for tile ${tile}`);
      const rows: CompactDkRow[] = await res.json();
      const buildings: Building[] = [];
      for (let index = 0; index < rows.length; index += 1) {
        const b = compactRowToBuilding(rows[index], tile, index);
        if (b) buildings.push(b);
      }
      tileCache.set(tile, buildings);
      pendingTiles.delete(tile);
      return buildings;
    })
    .catch((err) => {
      pendingTiles.delete(tile);
      throw err;
    });

  pendingTiles.set(tile, promise);
  return promise;
}

/**
 * Load buildings intersecting the map bounds (zoom must be >= MIN_ZOOM_LOAD).
 * Caps the returned array so Leaflet stays responsive.
 */
export async function loadDkViewport(
  bounds: MapBounds,
  zoom: number,
): Promise<{ buildings: Building[]; totalNational: number; truncated: boolean }> {
  const manifest = await loadDkManifest();
  if (!manifest) return { buildings: [], totalNational: 0, truncated: false };

  if (zoom < MIN_ZOOM_LOAD) {
    return { buildings: [], totalNational: manifest.total, truncated: false };
  }

  const needed = manifest.tiles.filter((t) => t.count > 0 && intersects(t.bbox, bounds));
  const batches = await Promise.all(needed.map((t) => loadViewerTile(t.tile)));

  const visible: Building[] = [];
  for (const batch of batches) {
    for (const b of batch) {
      if (inBounds(b, bounds)) visible.push(b);
    }
  }

  if (visible.length <= MAX_VISIBLE) {
    return { buildings: visible, totalNational: manifest.total, truncated: false };
  }

  const step = Math.ceil(visible.length / MAX_VISIBLE);
  return {
    buildings: visible.filter((_, i) => i % step === 0),
    totalNational: manifest.total,
    truncated: true,
  };
}

/** Search within tiles already cached in memory (zoom/pan first for best results). */
export function searchDkCached(query: string, limit = 20): Building[] {
  const q = query
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (q.length < 2) return [];
  const out: Building[] = [];
  for (const buildings of tileCache.values()) {
    for (const b of buildings) {
      const hay = `${b.address} ${b.city} ${b.postcode}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      if (hay.includes(q)) {
        out.push(b);
        if (out.length >= limit) return out;
      }
    }
  }
  return out;
}

export { MIN_ZOOM_LOAD };
