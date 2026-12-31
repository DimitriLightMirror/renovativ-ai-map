export type ScenarioId = 'heatwave' | 'humid' | 'future';
export type NhsLayer = 'risk' | 'humidity' | 'thermal' | 'mitigation';
export type NhsView = 'operations' | 'investment' | 'evidence' | 'delivery';

export interface NhsSite {
  id: string;
  campus: string;
  contextLabel: string;
  block: string;
  archetype: string;
  postcodeArea: string;
  lat: number;
  lng: number;
  yearBuilt: number;
  floorAreaM2: number;
  glazingRatio: number;
  insulationScore: number; // 0 (poor) .. 1 (good)
  solarProtection: boolean;
  cooling: 'None' | 'Partial' | 'Central';
  ventilation: string;
  treeCanopyPct: number;
  roofAlbedo: number; // 0..1
  lstAnomalyC: number; // modelled satellite land-surface-temperature anomaly
  bmsCoverage: 'Full' | 'Partial' | 'None';
  vulnerabilityWeight: number; // acuity / clinical criticality proxy for prioritisation
  sensitivity: number;
}

export interface ForecastOptions {
  scenario: ScenarioId;
  satelliteOn: boolean;
  horizonHours: number;
  tempThreshold: number;
  rhThreshold: number;
  mitigationId?: string | null;
}

export interface ForecastPoint {
  hour: number;
  outdoorTemp: number;
  indoorTemp: number;
  outdoorRh: number;
  indoorRh: number;
  tempThreshold: number;
  rhThreshold: number;
}

export interface SiteForecast {
  points: ForecastPoint[];
  peakTemp: number;
  peakHour: number;
  peakRh: number;
  hoursAboveTemp: number;
  hoursAboveBoth: number;
  degreeHours: number;
  riskScore: number;
  humidityRisk: number;
  uncertaintyC: number;
  warningHours: number;
  lstContributionC: number;
}

export interface MitigationOption {
  id: string;
  name: string;
  category: string;
  costBand: string;
  capexLow: number;
  capexHigh: number;
  tempReductionC: number;
  rhEffectPct: number;
  dhReductionPct: number;
  evidence: 'Established physics' | 'NHS R&D hypothesis' | 'Site-dependent';
  detail: string;
}

interface CampusSeed {
  campus: string;
  postcodeArea: string;
  lat: number;
  lng: number;
  blocks: [string, string, number][]; // label, archetype, year
}

const CAMPUSES: CampusSeed[] = [
  { campus: 'St Thomas’ campus', postcodeArea: 'SE1', lat: 51.4988, lng: -0.1184, blocks: [['Riverside inpatient tower', 'Acute inpatient', 1975], ['North wing wards', 'Older ward pavilion', 1928], ['Imaging & diagnostics block', 'Diagnostics / imaging', 1998]] },
  { campus: 'Guy’s campus', postcodeArea: 'SE1', lat: 51.5026, lng: -0.0878, blocks: [['Southwark tower wards', 'High-rise ward tower', 1974], ['Outpatients & therapy centre', 'Outpatient / clinic', 2010], ['Critical care extension', 'Critical care', 2018]] },
  { campus: 'King’s College campus', postcodeArea: 'SE5', lat: 51.4689, lng: -0.0975, blocks: [['Helen Browning wing', 'Acute inpatient', 1999], ['South block wards', 'Older ward pavilion', 1962], ['Medical block', 'Diagnostics / imaging', 1988]] },
  { campus: 'Bloomsbury campus', postcodeArea: 'WC1N', lat: 51.5255, lng: -0.1357, blocks: [['Central inpatient tower', 'High-rise ward tower', 1976], ['Eastman-linked clinic wing', 'Outpatient / clinic', 1992], ['Maternity & women’s block', 'Acute inpatient', 2008]] },
  { campus: 'Paddington campus', postcodeArea: 'W2', lat: 51.5174, lng: -0.1738, blocks: [['Victorian ward pavilion', 'Older ward pavilion', 1854], ['QEQM inpatient wing', 'Acute inpatient', 2008], ['Diagnostic imaging centre', 'Diagnostics / imaging', 1995]] },
  { campus: 'Hammersmith campus', postcodeArea: 'W12', lat: 51.4996, lng: -0.2358, blocks: [['East wards block', 'Older ward pavilion', 1930], ['Modern inpatient wing', 'Acute inpatient', 2012], ['Surgery & imaging block', 'Diagnostics / imaging', 1984]] },
  { campus: 'Whitechapel campus', postcodeArea: 'E1', lat: 51.5176, lng: -0.0595, blocks: [['Alexandra Wing', 'Acute inpatient', 1986], ['Barts Heart-linked block', 'Critical care', 2015], ['Old ward pavilion', 'Older ward pavilion', 1935]] },
  { campus: 'Homerton campus', postcodeArea: 'E9', lat: 51.5495, lng: -0.0426, blocks: [['Main ward block', 'Acute inpatient', 1993], ['Maternity unit', 'Acute inpatient', 1985], ['Therapies & outpatient wing', 'Outpatient / clinic', 2005]] },
  { campus: 'Islington campus', postcodeArea: 'N19', lat: 51.5655, lng: -0.1386, blocks: [['North inpatient block', 'High-rise ward tower', 1970], ['Older cottage wards', 'Older ward pavilion', 1925], ['Diagnostic & outpatient centre', 'Outpatient / clinic', 2001]] },
  { campus: 'Tooting campus', postcodeArea: 'SW17', lat: 51.4267, lng: -0.1735, blocks: [['Lanesborough wing', 'High-rise ward tower', 1988], ['St James’ wing wards', 'Acute inpatient', 1976], ['Medical & surgical therapies', 'Outpatient / clinic', 1997]] },
  { campus: 'Croydon campus', postcodeArea: 'CR7', lat: 51.3755, lng: -0.1018, blocks: [['Main tower wards', 'High-rise ward tower', 1968], ['Outpatient & surgical centre', 'Outpatient / clinic', 2012], ['Older medical wards', 'Older ward pavilion', 1952]] },
  { campus: 'North Middlesex campus', postcodeArea: 'N18', lat: 51.5944, lng: -0.0787, blocks: [['North London inpatient block', 'Acute inpatient', 1997], ['Diagnostic & therapy wing', 'Diagnostics / imaging', 2011], ['Older general wards', 'Older ward pavilion', 1968]] },
];

const OFFSETS: [number, number][] = [[0, 0], [0.0017, 0.0021], [-0.0015, 0.0018]];

function noise(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export const NHS_SITES: NhsSite[] = CAMPUSES.flatMap((c, ci) =>
  c.blocks.map(([block, archetype, yearBuilt], bi): NhsSite => {
    const seed = ci * 17 + bi * 7 + 11;
    const n = (offset: number) => noise(seed + offset);
    const older = yearBuilt < 1970;
    const heavySolar = archetype.includes('ward') || archetype === 'Outpatient / clinic';
    return {
      id: `nhs-${String(ci + 1).padStart(2, '0')}-${bi + 1}`,
      campus: c.campus,
      contextLabel: `London hospital campus context · ${c.postcodeArea}`,
      block,
      archetype,
      postcodeArea: c.postcodeArea,
      lat: c.lat + OFFSETS[bi][0],
      lng: c.lng + OFFSETS[bi][1],
      yearBuilt,
      floorAreaM2: Math.round(3200 + n(1) * 10500),
      glazingRatio: Number((0.24 + n(2) * (archetype === 'Outpatient / clinic' ? 0.38 : 0.24)).toFixed(2)),
      insulationScore: Number(((older ? 0.18 : 0.38) + n(3) * 0.4).toFixed(2)),
      solarProtection: n(4) > (older ? 0.62 : 0.35),
      cooling: archetype === 'Critical care' ? 'Central' : n(5) > 0.7 ? 'Partial' : 'None',
      ventilation: n(6) > 0.45 ? 'Mechanical / mixed-mode' : 'Natural ventilation',
      treeCanopyPct: Math.round(6 + n(7) * 24),
      roofAlbedo: Number((0.16 + n(8) * 0.28).toFixed(2)),
      lstAnomalyC: Number((1.4 + n(9) * 5.8 - (c.blocks[bi][0].includes('Older') ? 0.2 : 0)).toFixed(1)),
      bmsCoverage: n(10) > 0.68 ? 'Full' : n(11) > 0.42 ? 'Partial' : 'None',
      vulnerabilityWeight: Number(((archetype === 'Critical care' ? 1.25 : 1) + (heavySolar ? 0.06 : 0)).toFixed(2)),
      sensitivity: Number((0.72 + (1 - (older ? 0.18 : 0.38)) * 0.18 + (heavySolar ? 0.1 : 0) - (c.blocks[bi][0].includes('Mechanical') ? 0.05 : 0) + n(12) * 0.2).toFixed(2)),
    };
  }),
);

export const MITIGATIONS: MitigationOption[] = [
  {
    id: 'solar-shading',
    name: 'External solar shading & glazing control',
    category: 'Passive envelope',
    costBand: '£180–£420 / m² shaded',
    capexLow: 180,
    capexHigh: 420,
    tempReductionC: 1.65,
    rhEffectPct: 1.8,
    dhReductionPct: 0.28,
    evidence: 'Established physics',
    detail: 'Reduces transmitted solar gains before internal air heats; model from orientation-specific glazing ratio and external shading factor.',
  },
  {
    id: 'night-purge',
    name: 'Secure night-purge & controlled ventilation',
    category: 'Ventilation strategy',
    costBand: '£35–£110 / m² served',
    capexLow: 35,
    capexHigh: 110,
    tempReductionC: 1.15,
    rhEffectPct: -4.5,
    dhReductionPct: 0.22,
    evidence: 'Site-dependent',
    detail: 'Uses cooler night air when outdoor dew point allows; automatically constrains operation during high outdoor humidity or air-quality alerts.',
  },
  {
    id: 'canopy-albedo',
    name: 'Canopy expansion & cool-roof surfaces',
    category: 'Nature-based / exterior',
    costBand: '£25–£90 / m² treated',
    capexLow: 25,
    capexHigh: 90,
    tempReductionC: 0.72,
    rhEffectPct: 2.2,
    dhReductionPct: 0.16,
    evidence: 'Site-dependent',
    detail: 'Tests Sentinel-2 canopy/albedo and satellite LST hotspots to target shade and cool surfaces; accounts for humidity trade-off from evapotranspiration.',
  },
  {
    id: 'lightmirror-daylight',
    name: 'LightMirror reflective daylighting package',
    category: 'Company-specific R&D track',
    costBand: 'R&D costing in WP4',
    capexLow: 0,
    capexHigh: 0,
    tempReductionC: 0.12,
    rhEffectPct: -0.8,
    dhReductionPct: 0.04,
    evidence: 'NHS R&D hypothesis',
    detail: 'Illustrative net daylighting heat-credit hypothesis (0.12°C peak effect after assumed lighting-heat savings and residual solar flux). Open R&D question, not a proven cooling claim: test optical gain, glare and orientation trade-offs explicitly.',
  },
  {
    id: 'targeted-dehumidification',
    name: 'Targeted cooling + humidity control',
    category: 'Plant / operational',
    costBand: '£140–£360 / m² served',
    capexLow: 140,
    capexHigh: 360,
    tempReductionC: 2.4,
    rhEffectPct: -11,
    dhReductionPct: 0.38,
    evidence: 'Established physics',
    detail: 'Compares local dehumidification or air-conditioning against passive measures, including latent load, electrical peak, heat rejection and maintenance constraints.',
  },
];

export function mitigationById(id?: string | null): MitigationOption | undefined {
  return MITIGATIONS.find((m) => m.id === id);
}

export function forecastFor(site: NhsSite, opts: ForecastOptions): SiteForecast {
  const { scenario, satelliteOn, horizonHours, tempThreshold, rhThreshold } = opts;
  const mit = mitigationById(opts.mitigationId);
  const scenarioPeak = scenario === 'heatwave' ? 33.2 : scenario === 'humid' ? 29.8 : 36.4;
  const scenarioMean = scenario === 'heatwave' ? 23.2 : scenario === 'humid' ? 22.6 : 25.4;
  const rhBase = scenario === 'humid' ? 67 : 53;
  const inertiaLag = site.floorAreaM2 > 8000 ? 7 : 4;
  const insulationPenalty = (1 - site.insulationScore) * 1.4;
  const shadeFactor = site.solarProtection ? 0.75 : 1.12;
  const coolingFactor = site.cooling === 'Central' ? 0.48 : site.cooling === 'Partial' ? 0.78 : 1;
  const eoOffset = satelliteOn
    ? ((site.lstAnomalyC - 4.1) * 0.31 + (site.roofAlbedo - 0.3) * -1.6) * site.sensitivity
    : 0;
  const nonSatError = satelliteOn ? 0 : (site.glazingRatio - 0.34) * 3.8 + (site.treeCanopyPct - 16) * -0.045;
  const horizonFactor = Math.min(1.08, 0.9 + horizonHours / 720);
  const points: ForecastPoint[] = [];

  for (let h = 0; h <= horizonHours; h += 1) {
    const hourOfDay = (13 + h) % 24; // synthetic window starts 13:00, warm afternoon peak
    const diurnal = Math.cos(((hourOfDay - 15) / 24) * Math.PI * 2);
    const outdoorTemp = scenarioMean + (scenarioPeak - scenarioMean) * 0.5 * (1 + diurnal);
    const outdoorRh = Math.min(96, Math.max(34, rhBase - (outdoorTemp - scenarioMean) * 1.85 + Math.sin(h / 9 + site.lng) * 3));
    const solarHour = hourOfDay >= 9 && hourOfDay <= 19 ? Math.sin(((hourOfDay - 9) / 10) * Math.PI) : 0;
    const airWeight = 0.46 + 0.25 * site.sensitivity;
    const indoorTarget =
      outdoorTemp * airWeight +
      scenarioMean * (1 - airWeight) +
      insulationPenalty +
      solarHour * site.glazingRatio * 3.8 * shadeFactor +
      eoOffset +
      nonSatError;
    const mitigated = mit
      ? indoorTarget - mit.tempReductionC * (0.55 + solarHour * 0.45)
      : indoorTarget;
    const indoorTemp = mitigated * coolingFactor + scenarioMean * (1 - coolingFactor);
    const indoorRh = Math.min(95, Math.max(32, outdoorRh * 0.64 + rhBase * 0.36 + (outdoorTemp - indoorTemp) * -0.8 + (mit ? mit.rhEffectPct * 0.25 : 0)));
    points.push({
      hour: h,
      outdoorTemp: Number(outdoorTemp.toFixed(2)),
      indoorTemp: Number((indoorTemp - (hourOfDay < 6 ? inertiaLag * 0.12 : 0)).toFixed(2)),
      outdoorRh: Number(outdoorRh.toFixed(1)),
      indoorRh: Number(indoorRh.toFixed(1)),
      tempThreshold,
      rhThreshold,
    });
  }

  // Peak metrics derived from the forecast trace so charts and cards agree.
  let peakPoint = points[0];
  for (const p of points) if (p.indoorTemp > peakPoint.indoorTemp) peakPoint = p;
  const peakRh = Math.max(...points.map((p) => p.indoorRh));
  const hoursAboveTemp = points.filter((p) => p.indoorTemp >= tempThreshold).length;
  const hoursAboveBoth = points.filter((p) => p.indoorTemp >= tempThreshold && p.indoorRh >= rhThreshold).length;
  const degreeHours = points.reduce((s, p) => s + Math.max(0, p.indoorTemp - tempThreshold), 0);
  const uncertaintyC = (satelliteOn ? 1.05 : 2.05) * (site.bmsCoverage === 'None' ? 1.2 : site.bmsCoverage === 'Partial' ? 1.1 : 0.94);
  const rawRisk =
    hoursAboveTemp * 2.4 +
    hoursAboveBoth * 2.2 +
    Math.max(0, peakPoint.indoorTemp - tempThreshold) * 9.5 +
    Math.max(0, peakRh - rhThreshold) * 2.4;
  const riskScore = Math.min(99, Math.round(rawRisk * site.vulnerabilityWeight * 0.68));
  const humidityRisk = Math.min(99, Math.round((Math.max(0, peakRh - 50) * 2.1 + hoursAboveBoth * 4.2) * site.vulnerabilityWeight));
  const warningHours = Math.min(horizonHours, Math.max(6, horizonHours - 6));

  return {
    points,
    peakTemp: Number(peakPoint.indoorTemp.toFixed(1)),
    peakHour: peakPoint.hour,
    peakRh: Number(peakRh.toFixed(1)),
    hoursAboveTemp,
    hoursAboveBoth,
    degreeHours: Math.round(degreeHours),
    riskScore,
    humidityRisk,
    uncertaintyC: Number(uncertaintyC.toFixed(1)),
    warningHours,
    lstContributionC: Number(eoOffset.toFixed(2)),
  };
}

export function riskBand(score: number): { label: string; color: string } {
  if (score >= 68) return { label: 'Critical priority', color: '#ff6b57' };
  if (score >= 46) return { label: 'High priority', color: '#f4a340' };
  if (score >= 28) return { label: 'Watch', color: '#e6cf5b' };
  return { label: 'Lower risk', color: '#52c7b5' };
}

export function operationalActions(site: NhsSite, f: SiteForecast, tempThreshold: number, rhThreshold: number): string[] {
  const actions: string[] = [];
  if (f.peakTemp >= tempThreshold) {
    actions.push(`Before +${f.peakHour}h: inspect top-floor and solar-exposed rooms; confirm room thermometers and alert route with the duty estates team.`);
  }
  if (f.peakRh >= rhThreshold) {
    actions.push(`Humidity trigger ${rhThreshold}% RH approached/exceeded (modelled ${f.peakRh}%): check condensation-prone plant rooms and review ventilation/dehumidification settings with estates and IPC leads.`);
  }
  if (site.bmsCoverage !== 'Full') {
    actions.push(site.bmsCoverage === 'None'
      ? 'No assumed indoor telemetry: deploy temporary calibrated loggers (temperature + RH) on shaded north/south aspects before the warm spell.'
      : 'Partial indoor telemetry: extend logger coverage to unsensorised departments and flag confidence intervals on unmonitored floors.');
  }
  if (site.solarProtection === false) {
    actions.push('Close internal blinds or deploy external shading where safe before 09:00; keep escape routes and clinical equipment clearances unobstructed.');
  }
  actions.push(`Advance-warning window ${f.warningHours}h in scenario run: review staffing, portable cooling units and escalation triggers against the Trust’s local heatwave plan.`);
  return actions.slice(0, 4);
}

export const LAYERS: { id: NhsLayer; label: string }[] = [
  { id: 'risk', label: 'Overheating risk' },
  { id: 'humidity', label: 'Humidity risk' },
  { id: 'thermal', label: 'Satellite LST anomaly' },
  { id: 'mitigation', label: 'Mitigation priority' },
];

export const SCENARIOS: { id: ScenarioId; label: string; short: string }[] = [
  { id: 'heatwave', label: 'Hot spell · 33°C peak', short: 'Hot spell' },
  { id: 'humid', label: 'Hot & humid · high RH', short: 'Hot & humid' },
  { id: 'future', label: 'Future climate · 2050s stress', short: '2050s stress' },
];
