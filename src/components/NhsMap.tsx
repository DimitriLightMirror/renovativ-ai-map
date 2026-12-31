import { useEffect, useRef, useState } from 'react';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { NhsLayer, NhsSite, SiteForecast } from '../data/nhsDemo';
import { getComplexById, HOSPITAL_COMPLEXES } from '../data/hospitalComplexes';
import { riskBand } from '../data/nhsDemo';

interface Props {
  sites: NhsSite[];
  forecasts: Map<string, SiteForecast>;
  selectedId: string | null;
  onSelect: (site: NhsSite) => void;
  onOpen3D: (site: NhsSite, buildingId?: string) => void;
  layer: NhsLayer;
  satelliteOn: boolean;
  cloudCover: number;
  showStock: boolean;
  showCanopy: boolean;
  focusSeq: number;
}

function tempColor(value: number): string {
  if (value >= 32) return '#ff594f';
  if (value >= 30) return '#ff8a4c';
  if (value >= 28) return '#f4c84a';
  if (value >= 26) return '#65cdb8';
  return '#4a9fd8';
}

export default function NhsMap({ sites, forecasts, selectedId, onSelect, onOpen3D, layer, satelliteOn, cloudCover, showStock, showCanopy, focusSeq }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const buildingLayersRef = useRef<Map<string, L.Polygon[]>>(new Map());
  const boundaryLayersRef = useRef<Map<string, L.Polygon>>(new Map());
  const labelsRef = useRef<Map<string, L.Marker>>(new Map());
  const stockLayerRef = useRef<L.LayerGroup | null>(null);
  const thermalLayerRef = useRef<L.LayerGroup | null>(null);
  const canopyLayerRef = useRef<L.LayerGroup | null>(null);
  const [stock, setStock] = useState<{ lat: number; lng: number }[]>([]);
  const onSelectRef = useRef(onSelect); onSelectRef.current = onSelect;
  const onOpen3DRef = useRef(onOpen3D); onOpen3DRef.current = onOpen3D;
  const sitesRef = useRef(sites); sitesRef.current = sites;
  const forecastsRef = useRef(forecasts); forecastsRef.current = forecasts;
  const selectedRef = useRef(selectedId); selectedRef.current = selectedId;
  const layerRef = useRef(layer); layerRef.current = layer;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { center: [51.505, -0.11], zoom: 11, zoomControl: true, preferCanvas: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors', maxZoom: 19 }).addTo(map);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);
    mapRef.current = map;
    const ro = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    ro.observe(containerRef.current);
    return () => { ro.disconnect(); map.remove(); mapRef.current = null; buildingLayersRef.current.clear(); boundaryLayersRef.current.clear(); labelsRef.current.clear(); };
  }, []);

  useEffect(() => {
    if (!showStock || stock.length > 0) return;
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}data/uk-london.json`)
      .then((r) => r.json())
      .then((rows: { lat: number; lng: number }[]) => { if (!cancelled) setStock(rows.filter((_, i) => i % 2 === 0).map(({ lat, lng }) => ({ lat, lng }))); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [showStock, stock.length]);

  useEffect(() => {
    const map = mapRef.current; if (!map) return;
    if (stockLayerRef.current) { stockLayerRef.current.remove(); stockLayerRef.current = null; }
    if (showStock && stock.length) {
      const group = L.layerGroup();
      for (const p of stock) L.circleMarker([p.lat, p.lng], { radius: 2, stroke: false, fillColor: '#8fb6ad', fillOpacity: 0.25, interactive: false }).addTo(group);
      group.addTo(map); stockLayerRef.current = group;
    }
  }, [showStock, stock]);

  useEffect(() => {
    const map = mapRef.current; if (!map) return;
    if (thermalLayerRef.current) { thermalLayerRef.current.remove(); thermalLayerRef.current = null; }
    if (!satelliteOn || layer !== 'thermal') return;
    const group = L.layerGroup();
    for (let r = 0; r < 22; r += 1) for (let c = 0; c < 26; c += 1) {
      const hash = Math.abs(Math.sin(r * 41.3 + c * 17.7) * 997) % 1;
      if (hash < cloudCover / 100 - 0.18) continue;
      const anomaly = 2 + (hash * 4.2);
      L.rectangle([[51.35 + r * 0.0125, -0.28 + c * 0.022], [51.35 + (r + 1) * 0.0125, -0.28 + (c + 1) * 0.022]], { stroke: false, fillColor: anomaly > 5 ? '#ff6b47' : anomaly > 3.8 ? '#f2c85b' : '#4db7a8', fillOpacity: 0.17, interactive: false }).addTo(group);
    }
    group.addTo(map); thermalLayerRef.current = group;
  }, [layer, satelliteOn, cloudCover]);

  useEffect(() => {
    const map = mapRef.current; if (!map) return;
    if (canopyLayerRef.current) { canopyLayerRef.current.remove(); canopyLayerRef.current = null; }
    if (!showCanopy) return;
    const group = L.layerGroup();
    for (const c of HOSPITAL_COMPLEXES) L.circle([c.lat, c.lng], { radius: 180, color: '#58c99d', weight: 1, dashArray: '3 4', fillOpacity: 0.06, interactive: false }).addTo(group);
    group.addTo(map); canopyLayerRef.current = group;
  }, [showCanopy]);

  // Build all constituent hospital building polygons once per site set.
  useEffect(() => {
    const map = mapRef.current; if (!map) return;
    const svg = L.svg({ padding: 0.3 });
    svg.addTo(map);
    for (const site of sites) {
      const complex = getComplexById(site.id); if (!complex) continue;
      const polys: L.Polygon[] = [];
      complex.buildings.forEach((b) => {
        const latlngs: any = b.holes.length ? [b.poly, ...b.holes] : b.poly;
        const p = L.polygon(latlngs, { renderer: svg, weight: 1.2, color: '#d8f2ec', fillOpacity: 0.7, className: 'nhs-complex-building' });
        p.bindTooltip(`<strong>${complex.name}</strong><br>${b.displayName} · ${b.areaM2.toLocaleString('en-GB')} m²<br>${b.heightM} m ${b.heightEstimated ? '(estimated height)' : ''}<br><em>Click for whole-complex 3D</em>`, { direction: 'top', sticky: true });
        p.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          onSelectRef.current(site); onOpen3DRef.current(site, b.id);
        });
        p.addTo(map); polys.push(p);
      });
      buildingLayersRef.current.set(site.id, polys);
      const bp = L.polygon(complex.sitePolygon, { renderer: svg, color: '#58c9b9', weight: 1.4, dashArray: '6 5', fillOpacity: 0.02, interactive: true, className: 'nhs-complex-boundary' });
      bp.bindTooltip(`${complex.name} hospital estate boundary · ${complex.buildingCount} buildings`, { direction: 'top', sticky: true });
      bp.on('click', () => { onSelectRef.current(site); setFocusComplexOnly(site); });
      bp.addTo(map); boundaryLayersRef.current.set(site.id, bp);
    }
    // Store complex centres for row-frame helper through closure function below.
    (map as any).__fitSite = (site: NhsSite) => {
      const c = getComplexById(site.id); if (!c) return;
      const bounds = L.latLngBounds(c.sitePolygon as any);
      for (const b of c.buildings) bounds.extend(b.poly[0] as any);
      map.flyToBounds(bounds.pad(0.16), { duration: 0.9, maxZoom: 16 });
    };
  }, [sites]);

  const setFocusComplexOnly = (site: NhsSite) => {
    (mapRef.current as any)?.__fitSite?.(site);
  };

  // Restyle colours for risk layer and highlight the selected hospital complex.
  useEffect(() => {
    for (const site of sites) {
      const polys = buildingLayersRef.current.get(site.id) || [];
      const complex = getComplexById(site.id); if (!complex) continue;
      const f = forecasts.get(site.id); const sel = site.id === selectedId;
      polys.forEach((p, idx) => {
        const b = complex.buildings[idx]; if (!b) return;
        const wingShift = ((b.areaM2 % 17) - 8) * 0.18;
        const color = layer === 'humidity' ? tempColor((f?.peakRh ?? 55) / 2 + 3 + wingShift) : layer === 'thermal' ? tempColor(26 + (b.areaM2 % 11) + wingShift) : layer === 'mitigation' ? ((f?.degreeHours ?? 10) > 70 ? '#ff6b57' : '#f4c84a') : tempColor((f?.peakTemp ?? 29) + wingShift);
        p.setStyle({ fillColor: color, color: sel ? '#ffffff' : '#7fb9b0', weight: sel ? 1.8 : 0.8, fillOpacity: sel ? 0.9 : 0.58, opacity: sel ? 1 : 0.65 });
        if (sel) p.bringToFront();
      });
      const bp = boundaryLayersRef.current.get(site.id);
      if (bp) bp.setStyle({ weight: sel ? 2.6 : 1.2, opacity: sel ? 0.95 : 0.42, color: sel ? '#58c9b9' : '#6eaaa2' });
    }
  }, [sites, forecasts, layer, satelliteOn, selectedId]);

  // Frame whole selected hospital when requested from watchlist.
  useEffect(() => {
    if (!selectedId || focusSeq === 0) return;
    const s = sites.find((x) => x.id === selectedId); if (!s) return;
    const c = getComplexById(s.id); if (c && mapRef.current) mapRef.current.flyToBounds(L.latLngBounds(c.sitePolygon as any).pad(0.2), { duration: 0.85, maxZoom: 16 });
  }, [focusSeq, selectedId, sites]);

  const selectedCount = sites.filter((s) => (forecasts.get(s.id)?.riskScore ?? 0) >= 68).length;
  return (
    <div className="nhs-map-wrap">
      <div ref={containerRef} className="nhs-map" data-testid="nhs-map" aria-label="Map of 33 complete hospital complexes" />
      <div className="map-status-chip"><span className={`live-dot ${satelliteOn ? 'live-dot--eo' : ''}`} />33 full hospital complexes<span className="map-status-chip__sep">·</span>All constituent footprints</div>
      {layer === 'thermal' && satelliteOn && <div className="cloud-chip">Schematic thermal layer · {cloudCover}% cloud screening</div>}
      <div className="nhs-map-legend" aria-label="Map legend">
        <div className="nhs-map-legend__title">Whole hospital estates · {HOSPITAL_COMPLEXES.reduce((s, c) => s + c.buildingCount, 0)} building footprints total</div>
        <div className="nhs-map-legend__row">
          <span className="nhs-map-legend__item"><i style={{ backgroundColor: '#4a9fd8' }} />Lower modelled risk</span>
          <span className="nhs-map-legend__item"><i style={{ backgroundColor: '#65cdb8' }} />Watch</span>
          <span className="nhs-map-legend__item"><i style={{ backgroundColor: '#f4c84a' }} />Elevated</span>
          <span className="nhs-map-legend__item"><i style={{ backgroundColor: '#ff594f' }} />High priority</span>
          <span className="nhs-map-legend__item"><i style={{ backgroundColor: '#58c9b9' }} />Hospital area outline</span>
        </div>
        <div className="nhs-map-legend__note">Click a hospital in the left list to frame its entire campus. Click any constituent building outline to open the full complex in 3D with that wing highlighted. {selectedCount} complexes currently high/critical modelled priority.</div>
      </div>
    </div>
  );
}
