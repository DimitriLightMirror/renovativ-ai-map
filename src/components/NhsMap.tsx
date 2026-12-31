import { useEffect, useRef, useState } from 'react';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { NhsLayer, NhsSite, SiteForecast } from '../data/nhsDemo';
import { riskBand } from '../data/nhsDemo';

interface NhsMapProps {
  sites: NhsSite[];
  forecasts: Map<string, SiteForecast>;
  selectedId: string | null;
  onSelect: (site: NhsSite) => void;
  layer: NhsLayer;
  satelliteOn: boolean;
  cloudCover: number;
  showStock: boolean;
  showCanopy: boolean;
  focusSeq: number;
}

interface StockPoint {
  lat: number;
  lng: number;
}

function tempColor(value: number): string {
  if (value >= 32) return '#ff594f';
  if (value >= 30) return '#ff8a4c';
  if (value >= 28) return '#f4c84a';
  if (value >= 26) return '#65cdb8';
  return '#4a9fd8';
}

function cellColor(anomaly: number): string {
  if (anomaly >= 6.2) return '#ff5a45';
  if (anomaly >= 5) return '#ff9147';
  if (anomaly >= 3.6) return '#e5c95c';
  return '#4db7a8';
}

export default function NhsMap({
  sites,
  forecasts,
  selectedId,
  onSelect,
  layer,
  satelliteOn,
  cloudCover,
  showStock,
  showCanopy,
  focusSeq,
}: NhsMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.CircleMarker>>(new Map());
  const stockLayerRef = useRef<L.LayerGroup | null>(null);
  const thermalLayerRef = useRef<L.LayerGroup | null>(null);
  const canopyLayerRef = useRef<L.LayerGroup | null>(null);
  const [stock, setStock] = useState<StockPoint[]>([]);
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;
  const layerRef = useRef(layer);
  layerRef.current = layer;
  const satRef = useRef(satelliteOn);
  satRef.current = satelliteOn;
  const forecastRef = useRef(forecasts);
  forecastRef.current = forecasts;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [51.505, -0.105],
      zoom: 11,
      zoomControl: true,
      preferCanvas: true,
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);
    mapRef.current = map;
    const ro = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    ro.observe(containerRef.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    if (!showStock || stock.length > 0) return;
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}data/uk-london.json`)
      .then((r) => r.json())
      .then((rows: { lat: number; lng: number }[]) => {
        if (!cancelled) setStock(rows.filter((_, i) => i % 2 === 0).map(({ lat, lng }) => ({ lat, lng })));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [showStock, stock.length]);

  // Real London EPC-derived background context (optional layer).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (stockLayerRef.current) {
      stockLayerRef.current.remove();
      stockLayerRef.current = null;
    }
    if (showStock && stock.length) {
      const group = L.layerGroup();
      for (const p of stock) {
        L.circleMarker([p.lat, p.lng], {
          radius: 2,
          stroke: false,
          fillColor: '#8fb6ad',
          fillOpacity: 0.25,
          interactive: false,
        }).addTo(group);
      }
      group.addTo(map);
      stockLayerRef.current = group;
      group.eachLayer((layerItem) => { if (layerItem instanceof L.CircleMarker) layerItem.bringToBack(); });
    }
  }, [showStock, stock]);

  // Schematic satellite surface-temperature anomaly raster and cloud gaps.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (thermalLayerRef.current) {
      thermalLayerRef.current.remove();
      thermalLayerRef.current = null;
    }
    if (!satelliteOn || layer !== 'thermal') return;
    const group = L.layerGroup();
    const lat0 = 51.35;
    const lng0 = -0.28;
    const dLat = 0.0125;
    const dLng = 0.022;
    for (let r = 0; r < 22; r += 1) {
      for (let c = 0; c < 26; c += 1) {
        const hash = Math.abs(Math.sin(r * 41.3 + c * 17.7) * 997) % 1;
        const southCloud = r > 15 && c < 9 && hash < cloudCover / 100 + 0.35;
        if (southCloud || hash < cloudCover / 100 - 0.18) continue;
        const centerBias = Math.exp(-((r - 10) ** 2 + (c - 12) ** 2) / 95);
        const anomaly = 1.4 + centerBias * 4.2 + (hash - 0.5) * 2.1;
        const bounds: L.LatLngBoundsExpression = [
          [lat0 + r * dLat, lng0 + c * dLng],
          [lat0 + (r + 1) * dLat, lng0 + (c + 1) * dLng],
        ];
        L.rectangle(bounds, {
          stroke: false,
          fillColor: cellColor(anomaly),
          fillOpacity: 0.24,
          interactive: false,
        }).addTo(group);
      }
    }
    group.addTo(map);
    thermalLayerRef.current = group;
  }, [layer, satelliteOn, cloudCover]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (canopyLayerRef.current) {
      canopyLayerRef.current.remove();
      canopyLayerRef.current = null;
    }
    if (!showCanopy) return;
    const group = L.layerGroup();
    for (const s of sites) {
      L.circle([s.lat, s.lng], {
        radius: 280 + s.treeCanopyPct * 11,
        color: '#58c99d',
        weight: 1,
        dashArray: '3 4',
        fillColor: '#58c99d',
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(group);
    }
    group.addTo(map);
    canopyLayerRef.current = group;
  }, [showCanopy, sites]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const ids = new Set(sites.map((s) => s.id));
    for (const [id, marker] of markersRef.current) {
      if (!ids.has(id)) {
        marker.remove();
        markersRef.current.delete(id);
      }
    }
    for (const s of sites) {
      if (markersRef.current.has(s.id)) continue;
      const m = L.circleMarker([s.lat, s.lng], {
        radius: 8,
        color: '#dcebe7',
        weight: 1.5,
        fillOpacity: 0.94,
      });
      m.on('click', () => onSelectRef.current(s));
      m.addTo(map);
      markersRef.current.set(s.id, m);
    }

    for (const s of sites) {
      const m = markersRef.current.get(s.id);
      if (!m) continue;
      const f = forecasts.get(s.id);
      const color =
        !f
          ? '#52c7b5'
          : layer === 'humidity'
            ? tempColor(f.peakRh / 2 + 2)
            : layer === 'thermal'
              ? cellColor(s.lstAnomalyC)
              : layer === 'mitigation'
                ? f.degreeHours > 18
                  ? '#ff6b57'
                  : f.degreeHours > 7
                    ? '#f4a340'
                    : '#52c7b5'
                : tempColor(f.peakTemp);
      const isSelected = s.id === selectedRef.current;
      m.setStyle({
        fillColor: color,
        fillOpacity: satelliteOn || layer !== 'thermal' ? 0.94 : 0.45,
        color: isSelected ? '#ffffff' : '#dcebe7',
        weight: isSelected ? 3.5 : 1.3,
        radius: isSelected ? 13 : layer === 'risk' ? 7 + Math.min(5, f ? f.riskScore / 18 : 2) : 9,
      });
      m.unbindTooltip();
      m.bindTooltip(
        `<strong>${s.campus}</strong><br>${s.block}<br>Modelled peak ${f?.peakTemp ?? '—'}°C · RH ${f?.peakRh ?? '—'}%`,
        { direction: 'top', sticky: true },
      );
      if (isSelected) m.bringToFront();
    }
    // Re-trigger visual emphasis for selectedId changes (selectedRef updated above).
  }, [sites, forecasts, layer, satelliteOn, selectedId]);

  useEffect(() => {
    if (!selectedId || focusSeq === 0) return;
    const s = sites.find((x) => x.id === selectedId);
    if (s && mapRef.current) mapRef.current.flyTo([s.lat, s.lng], 13, { duration: 0.9 });
  }, [focusSeq, selectedId, sites]);

  const legendItems =
    layer === 'thermal'
      ? [
          { color: '#4db7a8', label: '<3.6°C anomaly' },
          { color: '#e5c95c', label: '3.6–5°C' },
          { color: '#ff9147', label: '5–6.2°C' },
          { color: '#ff5a45', label: '>6.2°C' },
        ]
      : layer === 'mitigation'
        ? [
            { color: '#52c7b5', label: '≤7 K·h load' },
            { color: '#f4a340', label: '8–18 K·h load' },
            { color: '#ff6b57', label: '>18 K·h load' },
          ]
      : [
          { color: '#4a9fd8', label: layer === 'humidity' ? 'Lower RH' : '<26°C' },
          { color: '#65cdb8', label: layer === 'humidity' ? 'Elevated RH' : '26–28°C' },
          { color: '#f4c84a', label: '28–30°C' },
          { color: '#ff8a4c', label: '30–32°C' },
          { color: '#ff594f', label: '≥32°C' },
        ];

  const criticalCount = Array.from(forecasts.values()).filter((f) => riskBand(f.riskScore).color === '#ff6b57').length;

  return (
    <div className="nhs-map-wrap">
      <div ref={containerRef} className="nhs-map" data-testid="nhs-map" aria-label="Interactive NHS heat and humidity risk map of London" />
      <div className="map-status-chip">
        <span className={`live-dot ${satelliteOn ? 'live-dot--eo' : ''}`} />
        {satelliteOn ? 'Satellite-enhanced R&D model' : 'Baseline model · satellite inputs excluded'}
        <span className="map-status-chip__sep">·</span>
        Illustrative outputs
      </div>
      {layer === 'thermal' && satelliteOn && (
        <div className="cloud-chip">Cloud-limited revisit · {cloudCover}% cloud screening · clear pixels only</div>
      )}
      <div className="nhs-map-legend" aria-label="Map legend">
        <div className="nhs-map-legend__title">
          {layer === 'thermal' ? 'Modelled LST anomaly (schematic)' : layer === 'humidity' ? 'Peak indoor relative humidity' : layer === 'mitigation' ? 'Exceedance load above temperature trigger (K·h)' : 'Peak indoor temperature · next horizon'}
        </div>
        <div className="nhs-map-legend__row">
          {legendItems.map((item) => (
            <span key={item.label} className="nhs-map-legend__item">
              <i style={{ backgroundColor: item.color }} />
              {item.label}
            </span>
          ))}
        </div>
        <div className="nhs-map-legend__note">
          Click a marker to inspect a building scenario. {criticalCount} critical-priority scenarios in current portfolio.
          {!satelliteOn && layer === 'thermal' && ' Satellite layer hidden while satellite mode is off.'}
        </div>
      </div>
    </div>
  );
}
