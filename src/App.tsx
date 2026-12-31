import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Building } from './types';
import NhsWorkspace from './components/NhsWorkspace';
import './styles/nhs.css';
import './styles/stock-nhs-tab.css';
import { getCached, loadRegion, searchIn, statsOf } from './data';
import {
  dkNationalAvailable,
  loadDkViewport,
  searchDkCached,
  MIN_ZOOM_LOAD,
} from './data/denmarkNational';
import {
  DEFAULT_REGION_ID,
  REGIONS,
  getRegion,
  regionFullName,
  regionShortName,
  type RegionId,
} from './regions';
import { stringsFor } from './regions/i18n';
import { setFormatConfig, formatNumber } from './utils/format';
import MapView, { type FocusRequest, type MapColorMode } from './components/MapView';
import SearchBar from './components/SearchBar';
import BuildingPanel from './components/BuildingPanel';

const logoUrl = `${import.meta.env.BASE_URL}brand/logo-terracotta.png`;

/**
 * App shell: country selector, fullscreen map, diagnosis panel, stats.
 * Denmark uses the local national EMOData tile download when present
 * (viewport loading + full Renovativ BuildingPanel); otherwise dk.json.
 */
export default function App() {
  const [nhsActive, setNhsActive] = useState(false);
  const [regionId, setRegionId] = useState<RegionId>(DEFAULT_REGION_ID);
  const region = getRegion(regionId);
  const t = stringsFor(region.language);

  const [buildings, setBuildings] = useState<Building[]>(() => getCached(DEFAULT_REGION_ID) ?? []);
  const [loading, setLoading] = useState<boolean>(() => getCached(DEFAULT_REGION_ID) === undefined);
  const [selected, setSelected] = useState<Building | null>(null);
  const [colorMode, setColorMode] = useState<MapColorMode>('dpe');
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const [dkReady, setDkReady] = useState(false);
  const [dkNational, setDkNational] = useState(false);
  const [viewportHint, setViewportHint] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const viewportToken = useRef(0);

  const mapRegion = useMemo((): typeof region => {
    if (region.id !== 'dk' || !dkNational) return region;
    return {
      ...region,
      mapCenter: region.mapCenterNational ?? region.mapCenter,
      mapZoom: region.mapZoomNational ?? region.mapZoom,
      disclaimer: region.disclaimerNational ?? region.disclaimer,
    };
  }, [region, dkNational]);

  useEffect(() => {
    setFormatConfig(region.locale, region.currencySymbol, region.language);
    document.documentElement.lang = region.language;
  }, [region]);

  useEffect(() => {
    if (regionId !== 'dk') {
      setDkNational(false);
      setDkReady(true);
      return;
    }
    let cancelled = false;
    (async () => {
      const ok = await dkNationalAvailable();
      if (cancelled) return;
      setDkNational(ok);
      setDkReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [regionId]);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);

    if (regionId === 'dk') {
      if (!dkReady) {
        setLoading(true);
        return;
      }
      if (dkNational) {
        setBuildings([]);
        setLoading(false);
        setViewportHint(
          `Zoom in (level ${MIN_ZOOM_LOAD}+) to load buildings from your national download`,
        );
        return;
      }
    }

    const cached = getCached(regionId);
    if (cached) {
      setBuildings(cached);
      setLoading(false);
      setViewportHint(null);
      return;
    }

    setBuildings([]);
    setLoading(true);
    loadRegion(regionId)
      .then((data) => {
        if (cancelled) return;
        setBuildings(data);
        setLoading(false);
        setViewportHint(null);
      })
      .catch(() => {
        if (cancelled) return;
        setBuildings([]);
        setLoading(false);
        setLoadError(stringsFor(getRegion(regionId).language).header.loadError);
      });

    return () => {
      cancelled = true;
    };
  }, [regionId, dkReady, dkNational]);

  const onViewportChange = useCallback(
    (bounds: { south: number; west: number; north: number; east: number }, zoom: number) => {
      if (regionId !== 'dk' || !dkNational) return;
      const token = ++viewportToken.current;
      setLoading(true);
      window.setTimeout(() => {
        loadDkViewport(bounds, zoom)
          .then(({ buildings: next, totalNational, truncated }) => {
            if (token !== viewportToken.current) return;
            setBuildings(next);
            setLoading(false);
            if (zoom < MIN_ZOOM_LOAD) {
              setViewportHint(
                `${totalNational.toLocaleString('en-DK')} buildings nationwide — zoom in (level ${MIN_ZOOM_LOAD}+)`,
              );
            } else if (truncated) {
              setViewportHint(`Dense area — showing ${next.length.toLocaleString('en-DK')} markers`);
            } else if (next.length === 0) {
              setViewportHint('No buildings in this view — try another area');
            } else {
              setViewportHint(null);
            }
          })
          .catch(() => {
            if (token === viewportToken.current) setLoading(false);
          });
      }, 120);
    },
    [regionId, dkNational],
  );

  const stats = useMemo(() => statsOf(buildings), [buildings]);

  const handleRegionChange = useCallback((id: RegionId) => {
    setRegionId(id);
    setSelected(null);
    setViewportHint(null);
  }, []);

  const handleSelect = useCallback((building: Building) => {
    setSelected(building);
  }, []);

  const handleSearchPick = useCallback((building: Building) => {
    setSelected(building);
    setFocusRequest((prev) => ({
      lat: building.lat,
      lng: building.lng,
      seq: (prev?.seq ?? 0) + 1,
    }));
  }, []);

  const searchBuildings = useCallback(
    (query: string) => {
      if (regionId === 'dk' && dkNational) {
        const cached = searchDkCached(query, 20);
        if (cached.length > 0) return cached;
      }
      return searchIn(buildings, query);
    },
    [regionId, dkNational, buildings],
  );

  useEffect(() => {
    document.title = nhsActive
      ? 'NHS Heat & Humidity Risk · Renovativ AI Map'
      : 'Renovativ AI Map · Multi-country building stock map';
  }, [nhsActive]);

  if (nhsActive) {
    return <NhsWorkspace onOpenExplorer={() => setNhsActive(false)} />;
  }

  const fgCount = stats.perLabel.F + stats.perLabel.G;
  const fgPct = stats.total > 0 ? Math.round((fgCount / stats.total) * 100) : 0;

  return (
    <div className="app">
      <header className="app-header">
        <img className="app-header__logo" src={logoUrl} alt="Renovativ" />
        <h1 className="app-header__title">Renovativ AI Map</h1>

        <nav
          className="region-selector"
          role="group"
          aria-label={t.header.regionSelectorLabel}
        >
          {REGIONS.map((r) => (
            <button
              key={r.id}
              type="button"
              className={`region-selector__btn ${r.id === regionId ? 'is-active' : ''}`}
              aria-pressed={r.id === regionId}
              title={regionFullName(r, region.language)}
              onClick={() => handleRegionChange(r.id)}
            >
              {regionShortName(r, region.language)}
            </button>
          ))}
          <button
            type="button"
            className="region-selector__btn region-selector__btn--nhs"
            aria-pressed={nhsActive}
            title="Open NHS Heat & Humidity Risk demonstrator"
            onClick={() => setNhsActive(true)}
          >
            NHS Heat &amp; Humidity Risk
          </button>
        </nav>

        <SearchBar
          key={regionId}
          buildings={buildings}
          searchFn={searchBuildings}
          placeholder={t.search.placeholder}
          ariaLabel={t.search.ariaLabel}
          onPick={handleSearchPick}
        />
      </header>

      <main className="map-container">
        <MapView
          buildings={buildings}
          region={mapRegion}
          colorMode={colorMode}
          onColorModeChange={setColorMode}
          selectedId={selected?.id ?? null}
          onSelect={handleSelect}
          focusRequest={focusRequest}
          onViewportChange={regionId === 'dk' && dkNational ? onViewportChange : undefined}
        />

        {loading && (
          <div className="map-loading" role="status">
            <span className="map-loading__spinner" aria-hidden="true" />
            {t.header.loading}
          </div>
        )}

        {loadError && !loading && (
          <div className="map-loading" role="alert">
            {loadError}
          </div>
        )}

        {viewportHint && !loading && (
          <div className="map-loading" role="status" style={{ opacity: 0.92 }}>
            {viewportHint}
          </div>
        )}

        <BuildingPanel building={selected} region={mapRegion} onClose={() => setSelected(null)} />

        <footer className="stats-bar" aria-label={t.stats.ariaLabel}>
          <span className="stats-bar__chip">
            {formatNumber(stats.total)} {t.stats.buildingsMapped}
          </span>
          <span className="stats-bar__chip">
            {Object.keys(stats.perCity).length} {t.stats.cities}
          </span>
          <span className="stats-bar__chip stats-bar__chip--alert">
            {fgPct} % {t.stats.ratedForG}
          </span>
        </footer>
      </main>
    </div>
  );
}
