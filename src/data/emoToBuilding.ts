/**
 * Map a raw EMOData SearchResults row to the shared Building contract.
 * Envelope / floors / summer comfort are modelled (same approach as fetch-denmark.mjs).
 */
import type { Building, EnergyLabel, HeatingEnergy } from '../types';

export interface EmoRow {
  EntityIdentifier?: string | number;
  BFENumber?: string | number;
  EnergyLabelSerialIdentifier?: string | number;
  EnergyLabelClassification?: string;
  EnergyLabelTypeUsage?: string;
  YearOfConstruction?: string | number;
  HeatSupply?: string;
  StreetName?: string;
  HouseNumber?: string;
  CityName?: string;
  ZipCode?: string;
  MunicipalityNumber?: string;
  Wgs84Latitude?: number | string;
  Wgs84Longitude?: number | string;
}

function label(value: unknown): EnergyLabel {
  const result = String(value ?? '')
    .toUpperCase()
    .replace(/[^A-G].*$/, '');
  return (['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const).includes(result as EnergyLabel)
    ? (result as EnergyLabel)
    : 'G';
}

function epForLabel(value: EnergyLabel): number {
  return { A: 45, B: 70, C: 110, D: 150, E: 190, F: 240, G: 300 }[value];
}

function heatSystem(value: unknown): { kind: string; energy: HeatingEnergy } {
  const source = String(value ?? '').toLowerCase();
  if (source.includes('district')) return { kind: 'reseau_chaleur', energy: 'reseau_chaleur' };
  if (source.includes('naturalgas') || source.includes('gas')) return { kind: 'chaudiere_gaz', energy: 'gaz_naturel' };
  if (source.includes('electric')) return { kind: 'radiateurs_electriques', energy: 'electricite' };
  if (source.includes('heatpump')) return { kind: 'pac_air_eau', energy: 'pac' };
  if (source.includes('wood')) return { kind: 'poele_bois', energy: 'bois' };
  return { kind: 'reseau_chaleur', energy: 'reseau_chaleur' };
}

function era(year: number) {
  if (year < 1960) return { uWall: 1.7, uRoof: 1.5, uFloor: 1, insulation: 'aucune', glazing: 'double' as const };
  if (year < 1980) return { uWall: 1, uRoof: 0.6, uFloor: 0.7, insulation: 'iti', glazing: 'double' as const };
  if (year < 2007) return { uWall: 0.45, uRoof: 0.25, uFloor: 0.35, insulation: 'iti', glazing: 'double' as const };
  return { uWall: 0.25, uRoof: 0.15, uFloor: 0.2, insulation: 'repartie', glazing: 'triple' as const };
}

function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

/** Lightweight DK comfort model (defaultBase 550, Nordic horizons). */
function comfortFor(id: string, year: number, lat: number, lng: number) {
  const inertia = 0.7; // lourde / brick stock
  const glazing = 1 + Math.max(0, 0.2 - 0.2) * 1.2;
  const protection = 1;
  let eraF = 1.05;
  if (year < 1945) eraF = 0.95;
  else if (year < 1975) eraF = 1.1;
  else if (year < 2006) eraF = 1.05;
  else if (year < 2016) eraF = 0.85;
  else eraF = 0.7;
  // UHI vs Copenhagen centre
  const dLat = ((lat - 55.676) * Math.PI) / 180;
  const dLng = ((lng - 12.568) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((55.676 * Math.PI) / 180) * Math.cos((lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  const d = 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(a)));
  const uhi = 1 + 0.35 * Math.exp(-d / 8000);
  const base = 550;
  let dh2025 = base * inertia * glazing * protection * eraF * uhi;
  const noise = (hash01(id) * 0.3 - 0.15) * dh2025;
  dh2025 = Math.min(6000, Math.max(150, Math.round(dh2025 + noise)));
  return {
    dh2025,
    dh2050: Math.round(dh2025 * 1.5),
    dh2100: Math.round(dh2025 * 2.2),
  };
}

export function emoRowToBuilding(row: EmoRow): Building | null {
  if (row.EntityIdentifier == null) return null;
  const lat = Number(row.Wgs84Latitude);
  const lng = Number(row.Wgs84Longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const yearRaw = String(row.YearOfConstruction ?? '').split(',')[0].trim();
  const constructionYear = Math.min(Math.max(Number(yearRaw) || 1975, 1600), 2026);
  const envelope = era(constructionYear);
  const heating = heatSystem(row.HeatSupply);
  const rating = label(row.EnergyLabelClassification);
  const livingAreaM2 = 120;
  const id = `dk-${row.EntityIdentifier}`;
  const annualConsumption = epForLabel(rating) * livingAreaM2;
  const tariff =
    heating.energy === 'reseau_chaleur'
      ? 0.95
      : heating.energy === 'electricite'
        ? 2.5
        : heating.energy === 'gaz_naturel'
          ? 1.2
          : heating.energy === 'pac'
            ? 2.2
            : 1.0;

  return {
    id,
    nationalDbId: String(row.BFENumber ?? row.EntityIdentifier),
    registryId: String(row.EnergyLabelSerialIdentifier ?? row.EntityIdentifier),
    address: `${row.StreetName ?? ''} ${row.HouseNumber ?? ''}`.trim(),
    city: String(row.CityName ?? ''),
    postcode: String(row.ZipCode ?? ''),
    department: String(row.MunicipalityNumber ?? ''),
    lat,
    lng,
    usage: String(row.EnergyLabelTypeUsage ?? '')
      .toLowerCase()
      .includes('multi')
      ? 'residential_collective'
      : 'residential_individual',
    constructionYear,
    footprintAreaM2: 60,
    floors: 2,
    heightM: 6,
    livingAreaM2,
    housingUnits: 1,
    envelope: {
      wallMaterial: 'brique',
      wallInsulation: envelope.insulation,
      uWall: envelope.uWall,
      roofType: 'inclinee',
      uRoof: envelope.uRoof,
      uFloor: envelope.uFloor,
      glazingRatio: 0.2,
      glazingType: envelope.glazing,
      solarProtection: false,
      inertia: 'lourde',
    },
    systems: {
      heating: { ...heating, ageYears: 10 },
      heatingSecondary: null,
      dhw: {
        ...heating,
        kind: heating.kind === 'reseau_chaleur' ? 'reseau_chaleur' : 'chaudiere',
        ageYears: 10,
      },
      cooling: null,
      ventilation: 'naturelle',
      hasCeilingFans: false,
      pvSurfaceM2: 0,
    },
    certificate: { label: rating, ep: epForLabel(rating), ges: 0, gesLabel: rating },
    comfort: comfortFor(id, constructionYear, lat, lng),
    annualConsumptionKwhEp: annualConsumption,
    annualGesKgCo2: 0,
    annualEnergyCostEur: Math.round(annualConsumption * tariff),
  };
}
