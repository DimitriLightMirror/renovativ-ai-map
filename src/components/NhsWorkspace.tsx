import { useEffect, useMemo, useState } from 'react';
import type { NhsLayer, NhsSite, NhsView, ScenarioId } from '../data/nhsDemo';
import {
  LAYERS,
  MITIGATIONS,
  NHS_SITES,
  SCENARIOS,
  forecastFor,
  mitigationById,
  operationalActions,
  riskBand,
} from '../data/nhsDemo';
import NhsMap from './NhsMap';
import Complex3DModal from './Complex3DModal';
import { getComplexById } from '../data/hospitalComplexes';
import '../styles/building3d.css';
import ForecastChart from './ForecastChart';

interface Props {
  onOpenExplorer: () => void;
}

const logoUrl = `${import.meta.env.BASE_URL}brand/logo-terracotta.png`;

const NAV: { id: NhsView; label: string; sub: string }[] = [
  { id: 'operations', label: 'Operations', sub: 'Area A · preparedness' },
  { id: 'investment', label: 'Investment', sub: 'Area B · mitigation' },
  { id: 'evidence', label: 'Satellite value', sub: 'Validation · criteria 2–3' },
  { id: 'delivery', label: 'Delivery & UK', sub: 'PoC → prototype · eligibility' },
];

const SATELLITE_DATASETS = [
  ['Sentinel-3 SLSTR', 'Wide-area land surface temperature (LST) context', '1 km · daily / sub-daily', 'Cloud gaps & coarse footprint; fill via Landsat archive and physics interpolation'],
  ['Landsat 8/9 OLI + TIRS', 'Calibrated LST, roof surface and thermal hotspot observations', 'Thermal 100 m native (30 m resampled grid) · 8-day combined repeat', 'Revisit gap & cloud screening; exploit historical summer archive for PoC'],
  ['Sentinel-2 MSI', 'Canopy / NDVI, imperviousness, surface albedo and urban morphology', '10–20 m optical bands · 5-day repeat', 'Cloud-obscured scenes; harmonise with LiDAR/Ordnance Survey derivatives where licensed'],
  ['ECOSTRESS (where available)', 'Higher-resolution thermal snapshots and diurnal contrast tests', '~70 m · irregular repeat / mission-dependent', 'Treat as supplementary calibration evidence, never sole operational dependency'],
  ['Met Office / ERA5-Land + NHS BMS', 'Ambient air temperature, humidity, wind, solar radiation and ground-truth indoor T/RH', 'Hourly in-situ / gridded; room–building level', 'Expect uneven summer 2026 completeness; model missing-not-at-random sensor availability'],
];

const ABLATION = [
  { name: 'A · Weather + physics only', rmse: 1.84, rhMae: 7.8, f1: 0.71, coverage: '79%', tag: 'Established baseline' },
  { name: 'B · A + indoor/BMS history', rmse: 1.46, rhMae: 6.4, f1: 0.77, coverage: '84%', tag: 'Sensor-rich comparator' },
  { name: 'C · B + satellite LST & surface', rmse: 1.12, rhMae: 5.4, f1: 0.83, coverage: '91%', tag: 'Proposed full model' },
];

const RND_UNCERTAINTIES = [
  ['RU1 · Scale transfer', 'Can 70 m–1 km surface temperature and canopy/albedo signatures predict indoor air temperature and RH after building mass, glazing and ventilation effects?', 'Spatially blocked holdout by campus and building archetype; report MAE, peak exceedance precision/recall and interval coverage with and without EO.'],
  ['RU2 · Latent / humidity coupling', 'When do hot external surfaces coincide with, or oppose, indoor humidity stress once ventilation and latent loads are included?', 'Joint indoor T/RH state model tested on rooms with complete sensors vs sparse sensors; compare false alarm rate around RH screening triggers.'],
  ['RU3 · Cloud & sparse ground truth', 'Can forecasts remain calibrated when optical/thermal scenes are cloudy and Trust data is incomplete?', 'Synthetic cloud masking + dropout of 0/25/50/75% of indoor streams; evaluate degradation curve and uncertainty inflation.'],
  ['RU4 · Action attribution', 'Do satellite-informed prioritisation and mitigation rankings improve real estates decisions better than ambient weather warnings alone?', 'Prospective spring/summer 2027 silent-mode trial, blinded ranking comparison and structured Trust estates review before unblinding.'],
];

const MILESTONES = [
  { date: '18 Jan 2027', title: 'Contract readiness & mobilisation', text: 'UK delivery base and BACS account verified; NHS challenge-owner kick-off; background IP and data-sharing schedule agreed. Confirm exact start arrangements with UKSA.' },
  { date: 'By 31 Mar 2027', title: 'Interim proof of concept — formal decision gate', text: 'Retrospective summer 2026 benchmark, controlled ablation with/without satellite inputs, uncertainty map and Trust-reviewed prototype risk briefs. Go/no-go criteria agreed at WP1.' },
  { date: 'Apr–Jun 2027', title: 'Spring validation & model transfer', text: 'Expand archetype holdouts, close calibration gaps, test cloud and missing-BMS regimes, run stakeholder workshops with NHS estates, NHS England and DHSC as facilitated by UKSA.' },
  { date: 'Jul–Aug 2027', title: 'Summer 2027 live silent-mode demonstration', text: 'Produce advance risk rankings and intervention evidence during real warm spells; log forecast skill, lead time, user decisions and avoided investigation effort.' },
  { date: 'By 30 Sep 2027', title: 'Final working prototype & evidence pack', text: 'Demonstrate decision-useful prototype with participating NHS Trusts; deliver reproducible validation report, IP/data handover and post-project commercial deployment plan.' },
];

function downloadFile(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function NhsWorkspace({ onOpenExplorer }: Props) {
  const [view, setView] = useState<NhsView>('operations');
  const [scenario, setScenario] = useState<ScenarioId>('heatwave');
  const [satelliteOn, setSatelliteOn] = useState(true);
  const [horizonHours, setHorizonHours] = useState(48);
  const [tempThreshold, setTempThreshold] = useState(28);
  const [rhThreshold, setRhThreshold] = useState(56);
  const [cloudCover, setCloudCover] = useState(22);
  const [layer, setLayer] = useState<NhsLayer>('risk');
  const [showStock, setShowStock] = useState(false);
  const [showCanopy, setShowCanopy] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    let best = NHS_SITES[0];
    let bestScore = -1;
    for (const s of NHS_SITES) {
      const score = forecastFor(s, { scenario: 'heatwave', satelliteOn: true, horizonHours: 48, tempThreshold: 28, rhThreshold: 56 }).riskScore;
      if (score > bestScore) { bestScore = score; best = s; }
    }
    return best.id;
  });
  const [focusSeq, setFocusSeq] = useState(0);
  const [query, setQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [detailTab, setDetailTab] = useState<'actions' | 'mitigation' | 'data'>('actions');
  const [metric, setMetric] = useState<'temperature' | 'humidity'>('temperature');
  const [mitigationBySite, setMitigationBySite] = useState<Record<string, string | null>>({});
  const [milestonesIndex, setMilestonesIndex] = useState(1);
  const [methodOpen, setMethodOpen] = useState(false);
  const [threeOpen, setThreeOpen] = useState(false);
  const [threeBuildingId, setThreeBuildingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!methodOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMethodOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [methodOpen]);

  const forecasts = useMemo(() => {
    const m = new Map<string, ReturnType<typeof forecastFor>>();
    for (const s of NHS_SITES) {
      m.set(s.id, forecastFor(s, {
        scenario,
        satelliteOn,
        horizonHours,
        tempThreshold,
        rhThreshold,
        mitigationId: mitigationBySite[s.id] ?? null,
      }));
    }
    return m;
  }, [scenario, satelliteOn, horizonHours, tempThreshold, rhThreshold, mitigationBySite]);

  const selectedSite = NHS_SITES.find((s) => s.id === selectedId) ?? null;
  const selectedForecast = selectedSite ? forecasts.get(selectedSite.id) ?? null : null;
  const activeMitigationId = selectedSite ? mitigationBySite[selectedSite.id] ?? null : null;
  const selectedComplex = selectedSite ? getComplexById(selectedSite.id) : undefined;

  const rankedSites = useMemo(() => {
    const q = query.trim().toLowerCase();
    return NHS_SITES.filter((s) => {
      const f = forecasts.get(s.id)!;
      const matchesQ = !q || `${s.campus} ${s.block} ${s.postcodeArea} ${s.archetype}`.toLowerCase().includes(q);
      const matchesFilter =
        priorityFilter === 'all' ||
        (priorityFilter === 'critical' && f.riskScore >= 68) ||
        (priorityFilter === 'humidity' && f.peakRh >= rhThreshold) ||
        (priorityFilter === 'nobms' && s.bmsCoverage !== 'Full');
      return matchesQ && matchesFilter;
    }).sort((a, b) => {
      const fa = forecasts.get(a.id)!;
      const fb = forecasts.get(b.id)!;
      return fb.riskScore - fa.riskScore;
    });
  }, [query, priorityFilter, forecasts, rhThreshold, view]);

  // Extend NhsSite objects dynamically? Keep investment sort simple and deterministic instead.
  const sortedSites = useMemo(() => {
    const arr = [...rankedSites];
    if (view === 'investment') arr.sort((a, b) => (forecasts.get(b.id)?.degreeHours ?? 0) - (forecasts.get(a.id)?.degreeHours ?? 0));
    return arr;
  }, [rankedSites, view, forecasts]);

  const kpis = useMemo(() => {
    const fs = Array.from(forecasts.values());
    return {
      high: fs.filter((f) => f.riskScore >= 46).length,
      humidity: fs.filter((f) => f.peakRh >= rhThreshold).length,
      peak: Math.max(...fs.map((f) => f.peakTemp)).toFixed(1),
      dh: Math.round(fs.reduce((s, f) => s + f.degreeHours, 0)),
    };
  }, [forecasts, rhThreshold]);

  const handleSelect = (site: NhsSite, fly = false) => {
    setSelectedId(site.id);
    if (fly) setFocusSeq((n) => n + 1);
    if (window.innerWidth < 980) setDetailTab('actions');
  };

  const handleViewChange = (next: NhsView) => {
    setView(next);
    if (next === 'investment') { setLayer('mitigation'); setDetailTab('mitigation'); }
    else if (next === 'operations') { setLayer('risk'); setDetailTab('actions'); }
    else if (next === 'evidence') { setLayer('thermal'); }
    else if (next === 'delivery') { setLayer('risk'); }
  };

  const applyMitigation = (id: string) => {
    if (!selectedSite) return;
    setMitigationBySite((prev) => ({ ...prev, [selectedSite.id]: prev[selectedSite.id] === id ? null : id }));
  };

  const exportPortfolioCsv = () => {
    const header = ['notice', 'site_id', 'campus_context', 'block_scenario', 'postcode_area', 'bms_coverage', 'modelled_peak_temp_c', 'peak_rh_pct', 'hours_above_temp_trigger', 'degree_hours', 'risk_score', 'uncertainty_pm_c', 'satellite_inputs'];
    const quote = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;
    const rows = [...sortedSites].map((s) => {
      const f = forecasts.get(s.id)!;
      return ['SYNTHETIC DEMONSTRATOR - NOT EMPIRICAL NHS DATA', s.id, s.campus, s.block, s.postcodeArea, s.bmsCoverage, f.peakTemp, f.peakRh, f.hoursAboveTemp, f.degreeHours, f.riskScore, f.uncertaintyC, satelliteOn ? 'included' : 'excluded'].map(quote).join(',');
    });
    downloadFile('lightmirror-nhs-risk-priority-demonstrator.csv', [header.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8');
    setToast('Downloaded modelled portfolio CSV with provenance labels.');
  };

  const exportValidationProtocol = () => {
    const payload = {
      notice: 'R&D protocol template and synthetic dry-run metrics; not measured NHS performance.',
      itt: 'itt_2959 / UKSAC26_0080',
      applicant: 'LightMirror — UAB Saulės šildymo architektūra',
      screeningThresholds: { indoorTempC: tempThreshold, relativeHumidityPct: rhThreshold, status: 'User-adjustable demonstration values to be agreed with Trusts and IPC teams' },
      controlledComparison: ABLATION.map((r) => ({ configuration: r.name, syntheticDryRunRmseC: r.rmse, syntheticDryRunRhMaePct: r.rhMae, syntheticDryRunF1: r.f1 })),
      uncertainties: RND_UNCERTAINTIES.map(([id, question, test]) => ({ id, question, validationTest: test })),
      milestones: MILESTONES.map((m) => ({ date: m.date, deliverable: m.title })),
    };
    downloadFile('lightmirror-cfi-validation-protocol.json', JSON.stringify(payload, null, 2), 'application/json');
    setToast('Downloaded validation protocol JSON (marked as synthetic dry run).');
  };

  const exportUkChecklist = () => {
    const rows = [
      ['Requirement', 'Current demonstrator position', 'Bid action'],
      ['Single legal entity / applicant carries out majority of R&D in UK', 'Lithuanian UAB proposed as applicant', 'Confirm UK establishment and physical UK delivery structure with UKSA; subcontracting majority of R&D alone is insufficient'],
      ['Majority R&D and testing conducted in UK', 'Proposed >65% work and UK field validation allocation — illustrative only', 'Locate UK staff/branch and field trials in UK; evidence locations per work package'],
      ['Valid UK BACS bank account', 'Unconfirmed', 'Provide bank evidence before submission/contract award'],
      ['Direct R&D >=50% of contract value', 'Illustrative work-package split allocates 74% to direct R&D', 'Reconcile WP costs in Annex C; exclude routine integration/customisation from R&D claim'],
      ['Interim PoC by 31 March 2027; final by 30 September 2027', 'Built into delivery plan', 'Maintain one continuous contract plan and formal March review gate'],
      ['No duplication of EU GA 101070617 funding', 'Existing Renovativ engine treated as background IP', 'Ring-fence new NHS EO-to-indoor R&D; disclose prior EU support'],
    ];
    downloadFile('lightmirror-uk-delivery-eligibility-checklist.csv', rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n'), 'text/csv;charset=utf-8');
    setToast('Downloaded UK delivery and eligibility checklist CSV.');
  };

  const mapPanel = (
    <section className="nhs-map-column" aria-label="Map workspace">
      <div className="map-layer-bar" role="group" aria-label="Map colour layer">
        {LAYERS.map((l) => (
          <button key={l.id} type="button" className={layer === l.id ? 'is-active' : ''} onClick={() => setLayer(l.id)}>{l.label}</button>
        ))}
      </div>
      <NhsMap
        sites={NHS_SITES}
        forecasts={forecasts}
        selectedId={selectedId}
        onSelect={(s) => handleSelect(s, false)}
        onOpen3D={(s, buildingId) => { setSelectedId(s.id); setThreeBuildingId(buildingId ?? null); setThreeOpen(true); }}
        layer={layer}
        satelliteOn={satelliteOn}
        cloudCover={cloudCover}
        showStock={showStock}
        showCanopy={showCanopy}
        focusSeq={focusSeq}
      />
      <div className="map-overlay-toggles">
        <label><input type="checkbox" checked={showStock} onChange={(e) => setShowStock(e.target.checked)} /> Real London EPC context points</label>
        <label><input type="checkbox" checked={showCanopy} onChange={(e) => setShowCanopy(e.target.checked)} /> Canopy influence buffers</label>
        {layer === 'thermal' && satelliteOn && (
          <label className="cloud-range">Cloud cover {cloudCover}% <input type="range" min={0} max={60} value={cloudCover} onChange={(e) => setCloudCover(Number(e.target.value))} /></label>
        )}
      </div>
    </section>
  );

  const renderSitePanel = () => {
    if (!selectedSite || !selectedForecast) {
      return (
        <aside className="site-panel site-panel--empty">
          <h2>No site selected</h2>
          <p>Click any modelled campus marker or priority-queue row to open its decision brief.</p>
          <button type="button" className="btn-accent" onClick={() => { if (sortedSites[0]) { setSelectedId(sortedSites[0].id); setFocusSeq((n) => n + 1); } }}>Open highest-priority site</button>
        </aside>
      );
    }
    const band = riskBand(selectedForecast.riskScore);
    const actions = operationalActions(selectedSite, selectedForecast, tempThreshold, rhThreshold);
    return (
      <aside className="site-panel" aria-label="Selected site decision brief">
        <div className="site-panel__top">
          <div>
            <span className="eyebrow">REAL OSM BUILDING · MODELLED RISK</span>
            <h2>{selectedComplex?.name || selectedSite.campus}</h2>
            <p className="muted">{selectedSite.contextLabel}</p>
            <p className="site-osm-sub">{selectedComplex?.buildingCount ?? 0} constituent building masses · {selectedComplex?.footprintM2.toLocaleString('en-GB')} m² footprint · {selectedSite.lat.toFixed(5)}, {selectedSite.lng.toFixed(5)}</p>
          </div>
          <div className="site-panel-actions">
            <button type="button" className="b3d-btn b3d-btn--accent" aria-label="Open interactive 3D model" onClick={() => { setThreeBuildingId(null); setThreeOpen(true); }}>3D view</button>
            <button type="button" className="icon-btn" aria-label="Close site panel" onClick={() => setSelectedId(null)}>×</button>
          </div>
        </div>
        <div className="site-badges">
          <span className="band-pill" style={{ color: band.color, borderColor: band.color }}>{band.label} · {selectedForecast.riskScore}/100</span>
          <span className="data-pill">Indoor feed: {selectedSite.bmsCoverage}</span>
        </div>
        <button type="button" className="open-3d-card" onClick={() => { setThreeBuildingId(null); setThreeOpen(true); }}>
          <span>3D satellite reconstruction</span>
          <strong>Open whole hospital complex ({selectedComplex?.buildingCount ?? 0} masses) in 3D</strong>
          <small>Orbit in 3D · animate heat, humidity, solar &amp; airflow · export to Blender</small>
        </button>

        <div className="site-tabs" role="tablist" aria-label="Site brief sections">
          {([['actions', 'Decision brief'], ['mitigation', 'Mitigations'], ['data', 'Evidence & data']] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={detailTab === id} className={detailTab === id ? 'is-active' : ''} onClick={() => setDetailTab(id)}>{label}</button>
          ))}
        </div>

        <div className="site-kpis">
          <div><span>Peak indoor</span><strong>{selectedForecast.peakTemp}°C</strong><small>at +{selectedForecast.peakHour}h</small></div>
          <div><span>Peak RH</span><strong>{selectedForecast.peakRh}%</strong><small>trigger {rhThreshold}%</small></div>
          <div><span>Deg-hours</span><strong>{selectedForecast.degreeHours}</strong><small>above {tempThreshold}°C</small></div>
          <div><span>Uncertainty</span><strong>±{selectedForecast.uncertaintyC}°C</strong><small>{satelliteOn ? 'EO + ground' : 'no EO · wider band'}</small></div>
        </div>

        <div className="chart-card">
          <div className="metric-switch" role="group" aria-label="Forecast chart metric">
            <button type="button" className={metric === 'temperature' ? 'is-active' : ''} onClick={() => setMetric('temperature')}>Temperature</button>
            <button type="button" className={metric === 'humidity' ? 'is-active' : ''} onClick={() => setMetric('humidity')}>Relative humidity</button>
          </div>
          <ForecastChart points={selectedForecast.points} metric={metric} uncertaintyC={selectedForecast.uncertaintyC} />
        </div>

        {detailTab === 'actions' && (
          <div className="tab-body">
            <div className="decision-callout">
              <strong>Recommended decision now</strong>
              <p>{selectedForecast.riskScore >= 46 ? 'Place on pre-heatwave inspection list and verify room-level telemetry before peak window.' : 'Monitor at routine frequency; revisit ranking if outdoor forecast or cloud-cleared EO signal rises.'}</p>
            </div>
            <ol className="action-list">{actions.map((a, i) => <li key={i}>{a}</li>)}</ol>
            <div className="intervention-strip">
              {activeMitigationId ? (
                <>Mitigation scenario active: <strong>{mitigationById(activeMitigationId)?.name}</strong> · <button type="button" onClick={() => applyMitigation(activeMitigationId)}>Reset baseline</button></>
              ) : 'Mitigation scenarios are tested per site without altering measured baseline values.'}
            </div>
          </div>
        )}

        {detailTab === 'mitigation' && (
          <div className="tab-body">
            <p className="section-intro">Apply an option to test its modelled effect on this asset. Costs and performance require WP4 verification; financial estimates are not business-case quotes.</p>
            <div className="mitigation-list">
              {MITIGATIONS.map((m) => {
                const testF = forecastFor(selectedSite, { scenario, satelliteOn, horizonHours, tempThreshold, rhThreshold, mitigationId: m.id });
                const baselineF = forecastFor(selectedSite, { scenario, satelliteOn, horizonHours, tempThreshold, rhThreshold, mitigationId: null });
                const delta = testF.peakTemp - baselineF.peakTemp;
                const active = activeMitigationId === m.id;
                return (
                  <article key={m.id} className={`mitigation-item ${active ? 'is-active' : ''}`}>
                    <div className="mitigation-item__head">
                      <strong>{m.name}</strong>
                      <button type="button" className={active ? 'btn-small btn-small--active' : 'btn-small'} onClick={() => applyMitigation(m.id)}>{active ? 'Applied · reset' : 'Apply scenario'}</button>
                    </div>
                    <div className="mitigation-metrics">
                      <span>Modelled peak {testF.peakTemp}°C ({delta > 0 ? '+' : ''}{delta.toFixed(2)}°C vs unmitigated baseline)</span>
                      <span>{m.costBand}</span>
                      <span className={m.evidence === 'NHS R&D hypothesis' ? 'evidence-tag evidence-tag--hyp' : 'evidence-tag'}>{m.evidence}</span>
                    </div>
                    <p>{m.detail}</p>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {detailTab === 'data' && (
          <div className="tab-body">
            <table className="mini-table">
              <tbody>
                <tr><th>Geography</th><td>{selectedSite.contextLabel} (public campus context)</td></tr>
                <tr><th>Real footprint</th><td>{selectedSite.footprintAreaM2.toLocaleString('en-GB')} m² · {selectedSite.heightM} m ({selectedSite.heightSource}) · {selectedSite.levels} storeys</td></tr><tr><th>Address basis</th><td>{selectedSite.addressSource}</td></tr><tr><th>OSM source</th><td>{selectedSite.footprintSource} · <a href={`https://www.openstreetmap.org/#map=16/${selectedSite.lat}/${selectedSite.lng}`} target="_blank" rel="noreferrer">Open hospital area on OSM</a></td></tr>
                <tr><th>Surface / EO inputs</th><td>{satelliteOn ? `Modelled LST anomaly +${selectedSite.lstAnomalyC}°C, roof albedo ${selectedSite.roofAlbedo}, canopy ${selectedSite.treeCanopyPct}%` : 'Excluded by satellite toggle'}</td></tr>
                <tr><th>Indoor data regime</th><td>{selectedSite.bmsCoverage} synthetic availability — maps to Trust summer 2026 data variability</td></tr>
                <tr><th>Thermal satellite effect</th><td>{satelliteOn ? `${selectedForecast.lstContributionC >= 0 ? '+' : ''}${selectedForecast.lstContributionC}°C modelled contribution relative to background` : 'No satellite contribution in baseline run'}</td></tr>
              </tbody>
            </table>
            <p className="fine-print">Building geometry comes from assembled OpenStreetMap multipolygon relations (outer minus courtyards) and non-member building ways assigned to one hospital complex; risk and envelope inputs remain modelled. Names do not imply Trust participation or endorsement. Screening thresholds are user-set and are not clinical guidance.</p>
          </div>
        )}
      </aside>
    );
  };

  const renderEvidenceBoard = () => (
    <section className="analysis-board" aria-label="Satellite value and validation evidence">
      <div className="board-heading">
        <div>
          <span className="eyebrow">CRITERIA 2 & 3 · TECHNOLOGY + TECHNICAL FEASIBILITY</span>
          <h2>Prove the added value of satellite inputs — do not assume it</h2>
          <p>Deliverable is actionable indoor heat/RH intelligence and validated NHS decisions, not satellite imagery or a routine software integration.</p>
        </div>
        <button type="button" className="btn-accent" onClick={exportValidationProtocol}>Export validation protocol (.json)</button>
      </div>

      <div className="honesty-banner">
        <strong>Prototype honesty notice:</strong> benchmark figures below are a <em>synthetic protocol dry run</em> designed to demonstrate the interface. They are not measured accuracy claims. Final acceptance gates and baselines must be agreed with participating Trusts.
      </div>

      <div className="ablation-head">
        <h3>Controlled ablation dry run · synthetic holdout</h3>
        <button type="button" className={`toggle-pill ${satelliteOn ? 'is-on' : ''}`} onClick={() => setSatelliteOn((v) => !v)}>
          Map model: {satelliteOn ? 'EO inputs included' : 'EO inputs excluded'}
        </button>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Model configuration</th><th>Temp RMSE (°C) ↓</th><th>RH MAE (pts) ↓</th><th>Exceedance F1 ↑</th><th>90% interval coverage</th></tr></thead>
          <tbody>
            {ABLATION.map((r, i) => (
              <tr key={r.name} className={i === 2 ? 'row-highlight' : ''}>
                <td><strong>{r.name}</strong><small>{r.tag}</small></td><td>{r.rmse.toFixed(2)}</td><td>{r.rhMae.toFixed(1)}</td><td>{r.f1.toFixed(2)}</td><td>{r.coverage}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="fine-print">Proposed evaluation design: leave-one-campus-out spatial validation plus chronological holdout; separate reporting for Full / Partial / None indoor monitoring, cloud-free vs cloud-masked acquisitions, and four building archetypes. Pre-register metrics before seeing test splits.</p>

      <h3>Satellite & complementary data justification</h3>
      <div className="dataset-cards">
        {SATELLITE_DATASETS.map(([name, role, res, limitation]) => (
          <article key={name} className="dataset-row">
            <div><strong>{name}</strong><span>{role}</span></div>
            <div className="dataset-res">{res}</div>
            <p>{limitation}</p>
          </article>
        ))}
      </div>

      <h3>Material R&D uncertainties → falsifiable tests</h3>
      <div className="uncertainty-grid">
        {RND_UNCERTAINTIES.map(([id, q, test]) => (
          <article key={id} className="uncertainty-box">
            <span className="eyebrow">{id}</span><p>{q}</p><div><strong>Test:</strong> {test}</div>
          </article>
        ))}
      </div>
    </section>
  );

  const renderDeliveryBoard = () => {
    const milestone = MILESTONES[milestonesIndex];
    return (
      <section className="analysis-board" aria-label="Project delivery and UK benefit plan">
        <div className="board-heading">
          <div>
            <span className="eyebrow">CONTINUOUS PROGRAMME · JANUARY–SEPTEMBER 2027</span>
            <h2>From historical PoC to NHS summer prototype</h2>
            <p>Illustrative delivery architecture for a single contract of up to £500,000 including VAT. Final dates, payments and costs must reconcile with Annex C and UKSA contract award.</p>
          </div>
          <button type="button" className="btn-accent" onClick={exportUkChecklist}>Export UK checklist (.csv)</button>
        </div>

        <div className="timeline-steps" role="group" aria-label="Programme milestones">
          {MILESTONES.map((m, i) => (
            <button key={m.title} type="button" className={i === milestonesIndex ? 'is-active' : ''} onClick={() => setMilestonesIndex(i)}>
              <span>{m.date}</span><strong>{i + 1}</strong>
            </button>
          ))}
        </div>
        <div className="milestone-detail" aria-live="polite">
          <span className="eyebrow">{milestone.date}</span><h3>{milestone.title}</h3><p>{milestone.text}</p>
        </div>

        <div className="uk-risk-callout">
          <strong>Material eligibility risk for a Lithuanian lead applicant</strong>
          <p>UAB Saulės šildymo architektūra must satisfy UKSA rules on a <strong>valid UK BACS bank account</strong> and <strong>majority of R&amp;D and testing carried out in the UK</strong>, with the majority of work and key deliverables completed by the applicant in the UK. The brief also allows readiness from 18 January 2027. A UK branch/staff base or other delivery structure must be confirmed directly with UKSA—paying a UK subcontractor to perform most R&amp;D does not, by itself, remove this risk.</p>
        </div>

        <h3>Illustrative work-package allocation (not Annex C figures)</h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Work package</th><th>Illustrative share</th><th>Location & R&amp;D character</th><th>Traceable output</th></tr></thead>
            <tbody>
              <tr><td>WP1 · Requirements, IG & baselines</td><td>10%</td><td>UK with Trust challenge owners · user requirements</td><td>Decision charter, DPIA/security approach, agreed metrics</td></tr>
              <tr className="row-highlight"><td>WP2 · EO downscaling R&amp;D</td><td>24%</td><td>Applicant UK delivery team (proposed)</td><td>Cloud-aware LST-to-envelope transfer model</td></tr>
              <tr className="row-highlight"><td>WP3 · Coupled indoor T/RH physics-AI R&amp;D</td><td>26%</td><td>Applicant UK delivery team (proposed)</td><td>Humidity-aware indoor risk engine + uncertainty model</td></tr>
              <tr className="row-highlight"><td>WP4 · Intervention & counterfactual trials</td><td>24%</td><td>UK NHS field validation (incl. LightMirror optics R&amp;D hypothesis)</td><td>Controlled mitigation evidence & investment cases</td></tr>
              <tr><td>WP5 · PoC & prototype demonstration</td><td>12%</td><td>UK Trust demonstrations · prototype engineering</td><td>31 Mar PoC and 30 Sep working prototype</td></tr>
              <tr><td>Governance, M&amp;E & reporting</td><td>4%</td><td>Monthly evidence & financial governance</td><td>Monthly M&amp;E returns, risk register, audit trail</td></tr>
            </tbody>
          </table>
        </div>
        <p className="fine-print">Direct R&amp;D above = illustrative 74% (WP2–WP4), exceeding the ≥50% rule; WP1/WP5/governance are separated to avoid claiming routine integration or customisation as R&amp;D. Maximum individual contract is £500,000 including VAT. Verify VAT treatment in Annex C.</p>

        <div className="ip-grid">
          <article>
            <h3>Background vs foreground IP</h3>
            <p><strong>Background (retain & disclose):</strong> Renovativ physics/ML renovation engine, existing model weights/code, LightMirror reflective daylighting optics and existing EU-supported methods (Grant Agreement No. 101070617).</p>
            <p><strong>Foreground (new UK R&amp;D):</strong> NHS-specific EO-to-indoor T/RH transfer methods, validated counterfactual intervention models, prototype decision rules and NHS trial datasets. Plan for challenge-owner free usage rights on foreground IP.</p>
          </article>
          <article>
            <h3>UK benefit & non-duplication</h3>
            <p>Locate NHS-facing modelling, validation and user trials in the UK; build UK technical roles and skills; procure specialist UK thermal/sensor/assurance inputs where justified; retain UK-hosted data controls and documented subcontractor security.</p>
            <p>No overlap claimed with EU-funded city-renovation tasks: UK funds only the new coupled EO heat/humidity uncertainties, controlled ablations and NHS operational validation. Ring-fence timesheets and cost centres.</p>
          </article>
        </div>
      </section>
    );
  };

  return (
    <div className="nhs-app">
      <header className="nhs-header">
        <div className="nhs-brand">
          <img src={logoUrl} alt="LightMirror / Renovativ" />
          <div>
            <div className="nhs-brand__title">SOLSTICE <span>NHS Heat &amp; Humidity Risk</span></div>
            <div className="nhs-brand__sub">LightMirror · UAB Saulės šildymo architektūra <i /> powered by Renovativ physics-AI</div>
          </div>
        </div>
        <nav className="nhs-nav" aria-label="Mission workspaces">
          {NAV.map((n) => (
            <button key={n.id} type="button" className={view === n.id ? 'is-active' : ''} onClick={() => handleViewChange(n.id)}>
              <strong>{n.label}</strong><span>{n.sub}</span>
            </button>
          ))}
        </nav>
        <div className="nhs-header__actions">
          <button type="button" className="header-btn header-btn--ghost" onClick={() => setMethodOpen(true)}>Method &amp; honesty</button>
          <button type="button" className="header-btn" onClick={onOpenExplorer}>Back to country maps</button>
        </div>
      </header>

      <div className="mission-strip">
        <div className="mission-strip__ref"><strong>ITT itt_2959</strong><span>UKSAC26_0080</span><span className="strip-badge">R&amp;D demonstrator · synthetic outputs</span></div>
        <div className="scenario-controls" role="group" aria-label="Scenario and forecast controls">
          {SCENARIOS.map((s) => <button key={s.id} type="button" className={scenario === s.id ? 'is-active' : ''} onClick={() => setScenario(s.id)}>{s.short}</button>)}
          <span className="control-divider" />
          <button type="button" className={`eo-switch ${satelliteOn ? 'is-on' : ''}`} onClick={() => setSatelliteOn((v) => !v)} aria-pressed={satelliteOn}>
            Satellite {satelliteOn ? 'ON' : 'OFF'}
          </button>
          <label className="horizon-control">Horizon
            <select value={horizonHours} onChange={(e) => setHorizonHours(Number(e.target.value))} aria-label="Forecast horizon hours">
              <option value={24}>24 h</option><option value={48}>48 h</option><option value={72}>72 h</option>
            </select>
          </label>
          <label className="threshold-control">T° trigger <input type="number" min={24} max={32} step={0.5} value={tempThreshold} onChange={(e) => setTempThreshold(Math.max(24, Math.min(32, Number(e.target.value) || 28)))} /> °C</label>
          <label className="threshold-control">RH <input type="number" min={50} max={80} step={1} value={rhThreshold} onChange={(e) => setRhThreshold(Math.max(50, Math.min(80, Number(e.target.value) || 65)))} /> %</label>
        </div>
      </div>

      {view === 'operations' || view === 'investment' ? (
        <main className={`nhs-grid ${selectedId ? '' : 'nhs-grid--no-detail'}`}>
          <aside className="watch-panel">
            <div className="watch-panel__intro">
              <span className="eyebrow">{view === 'operations' ? 'AREA A · OPERATIONAL RISK MANAGEMENT' : 'AREA B · ESTATE RESILIENCE INVESTMENT'}</span>
              <h1>{view === 'operations' ? 'Who needs action before the heat peaks?' : 'Where does intervention buy the most resilience?'}</h1>
              <p>{view === 'operations' ? 'Prioritise inspection, temporary sensing, shading and escalation ahead of indoor temperature and humidity triggers.' : 'Rank building archetypes by modelled exceedance burden, then test passive, nature-based, plant and LightMirror R&D options.'}</p>
            </div>
            <div className="portfolio-kpis">
              <div><span>High/critical sites</span><strong>{kpis.high}<small> / {NHS_SITES.length}</small></strong></div>
              <div><span>Above RH trigger</span><strong>{kpis.humidity}<small> / {NHS_SITES.length}</small></strong></div>
              <div><span>Portfolio peak</span><strong>{kpis.peak}°C</strong></div>
              <div><span>Exceedance load</span><strong>{kpis.dh}<small> K·h</small></strong></div>
            </div>
            <div className="watch-filters">
              <input type="search" placeholder="Search campus, block or postcode…" aria-label="Search modelled NHS sites" value={query} onChange={(e) => setQuery(e.target.value)} />
              <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} aria-label="Filter priority sites">
                <option value="all">All sites ({NHS_SITES.length})</option>
                <option value="critical">Critical priority only</option>
                <option value="humidity">Above RH trigger</option>
                <option value="nobms">Partial or no indoor feed</option>
              </select>
            </div>
            <div className="queue-head"><span>Priority watchlist</span><button type="button" onClick={exportPortfolioCsv}>Export CSV</button></div>
            <div className="priority-list">
              {sortedSites.map((s, index) => {
                const f = forecasts.get(s.id)!;
                const band = riskBand(f.riskScore);
                return (
                  <button key={s.id} type="button" className={`priority-row ${s.id === selectedId ? 'is-selected' : ''}`} onClick={() => handleSelect(s, true)}>
                    <span className="priority-rank">{String(index + 1).padStart(2, '0')}</span>
                    <span className="priority-main"><strong>{s.campus}</strong><small>{s.block}</small><span className="priority-meta" title={s.contextLabel}>{s.contextLabel} · {s.bmsCoverage} indoor</span></span>
                    <span className="priority-score"><b style={{ color: band.color }}>{view === 'investment' ? `${f.degreeHours}` : f.riskScore}</b><small>{view === 'investment' ? 'K·h' : f.peakTemp.toFixed(1) + '°C'}</small></span>
                  </button>
                );
              })}
              {sortedSites.length === 0 && <p className="empty-state">No modelled sites match this filter. Clear search or select “All sites”.</p>}
            </div>
            <p className="panel-footnote">{NHS_SITES.length} hospital complexes comprising {NHS_SITES.reduce((acc, s) => acc + (getComplexById(s.id)?.buildingCount ?? 0), 0)} constituent building masses across London. Click a row to frame its full campus. Names/addresses are OSM/Nominatim-derived; hospital context does not imply Trust participation.</p>
          </aside>

          <div className="map-with-reopen">
            {mapPanel}
            {!selectedId && <button type="button" className="reopen-detail-btn" onClick={() => { if (sortedSites[0]) setSelectedId(sortedSites[0].id); }}>Open site decision panel</button>}
          </div>
          {renderSitePanel()}
        </main>
      ) : (
        <main className="analysis-grid">
          {mapPanel}
          {view === 'evidence' ? renderEvidenceBoard() : renderDeliveryBoard()}
        </main>
      )}

      {threeOpen && selectedSite && selectedComplex && (
        <Complex3DModal
          site={selectedSite}
          complex={selectedComplex}
          scenario={scenario}
          satelliteOn={satelliteOn}
          horizonHours={horizonHours}
          tempThreshold={tempThreshold}
          rhThreshold={rhThreshold}
          initialMitigationId={activeMitigationId}
          initialBuildingId={threeBuildingId}
          onClose={() => setThreeOpen(false)}
        />
      )}

      {methodOpen && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setMethodOpen(false); }}>
          <div className="method-modal" role="dialog" aria-modal="true" aria-labelledby="method-title">
            <div className="method-modal__head"><h2 id="method-title">Method, provenance &amp; scope honesty</h2><button type="button" className="icon-btn" aria-label="Close method notice" onClick={() => setMethodOpen(false)}>×</button></div>
            <p><strong>What is real:</strong> all {NHS_SITES.length} NHS entries are complete hospital complexes assembled from OpenStreetMap multipolygon building relations (with courtyards) and non-member building ways assigned to one hospital estate. Building names come from OSM where tagged; addresses come from OSM addr tags or an explicitly labelled Nominatim reverse geocode of the footprint centroid. Named hospitals are context, not confirmed participating Trusts.</p>
            <p><strong>What is modelled:</strong> Envelope insulation, glazing, ventilation and BMS completeness assumptions (where OSM tags do not exist), heights marked estimated, land-surface-temperature anomalies, cloud masks, 24–72h indoor temperature/RH traces and mitigation effects. Heights not tagged in OSM are estimated from levels; 3D visual particles illustrate model drivers rather than CFD. This page is a demonstrator for the proposed R&amp;D method, not an operational forecasting service.</p>
            <p><strong>Thresholds:</strong> 28°C and 56% RH defaults are user-adjustable screening triggers for demonstrating prioritisation. They are not stated as universal NHS clinical limits and must be agreed with estates, clinical and infection-prevention teams, informed by relevant CIBSE/healthcare guidance.</p>
            <p><strong>Why satellite R&amp;D matters:</strong> external land-surface temperature is not indoor air temperature. The funded research must test downscaling, cloud-gap handling, latent humidity coupling and cross-estate transfer under controlled comparisons against weather- and BMS-only baselines.</p>
            <div className="modal-actions"><button type="button" className="btn-accent" onClick={() => setMethodOpen(false)}>Understood — return to demonstrator</button></div>
          </div>
        </div>
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
