/**
 * regions/index.ts — registre des regions couvertes par la carte.
 * Chaque region associe son jeu de donnees reel, son certificat national,
 * sa langue, sa devise, son profil de calcul et ses contenus (reglementation,
 * gestes de renovation, recommandations canicule).
 */

import type {
  HeatwaveRecommendation,
  RegulationItem,
  RenovationGesture,
} from '../types';
import { REGULATION_FR } from '../content/regulation-fr';
import { GESTURES_FR } from '../content/gestures-fr';
import { HEATWAVE_RECS_FR } from '../content/heatwave-fr';
import { REGULATION_UK } from '../content/regulation-uk';
import { GESTURES_UK } from '../content/gestures-uk';
import { HEATWAVE_RECS_UK } from '../content/heatwave-uk';
import { REGULATION_US } from '../content/regulation-us';
import { GESTURES_US } from '../content/gestures-us';
import { HEATWAVE_RECS_US } from '../content/heatwave-us';
import { REGULATION_NL } from '../content/regulation-nl';
import { GESTURES_NL } from '../content/gestures-nl';
import { HEATWAVE_RECS_NL } from '../content/heatwave-nl';
import { REGULATION_DK } from '../content/regulation-dk';
import { GESTURES_DK } from '../content/gestures-dk';
import { HEATWAVE_RECS_DK } from '../content/heatwave-dk';
import { REGULATION_RO } from '../content/regulation-ro';
import { GESTURES_RO } from '../content/gestures-ro';
import { HEATWAVE_RECS_RO } from '../content/heatwave-ro';

export type RegionId = 'fr' | 'uk' | 'us' | 'nl' | 'dk' | 'ro';
export type RegionLanguage = 'fr' | 'en' | 'ro';

export interface RegionContent {
  regulation: RegulationItem[];
  gestures: RenovationGesture[];
  heatwave: HeatwaveRecommendation[];
}

export interface LocalizedName {
  fr: string;
  en: string;
  ro: string;
}

export interface RegionConfig {
  id: RegionId;
  /** Full titles by UI language, e.g. "France · Alpes-Maritimes (06)". */
  name: LocalizedName;
  /** Short selector labels by UI language. */
  shortName: LocalizedName;
  language: RegionLanguage;
  /** Locale Intl pour les nombres et la devise. */
  locale: string;
  mapCenter: [number, number];
  mapZoom: number;
  /** Nom complet du certificat national. */
  certificateName: string;
  /** Libelle court pour les boutons et onglets. */
  certificateShortName: string;
  currencySymbol: string;
  /**
   * Default retail energy price in local currency / kWh (fallback).
   * Renovation savings use fuel-aware prices from engine/energyPrice.ts.
   */
  energyPrice: number;
  /** Profil de bandes de l'engine pour les etiquettes simulees. */
  engineProfile: RegionId;
  /** Chemin public du JSON de batiments (servi par Vite / GitHub Pages). */
  dataUrl: string;
  /** Nom de la source affiche dans l'onglet caracteristiques. */
  sourceName: string;
  /** Note d'honnetete sur les champs modelises, dans la langue de la region. */
  disclaimer: string;
  /** Optional override when a national tiled dataset is active (Denmark). */
  disclaimerNational?: string;
  mapCenterNational?: [number, number];
  mapZoomNational?: number;
  /**
   * Fond de carte. Defaut : OSM carto. Pour les regions dont les batiments
   * viennent de footprints detectees sur imagerie satellite (MSBF), le fond
   * OSM dessine ses propres batiments decales : utiliser l'imagerie a la
   * place pour que chaque point tombe sur le toit detecte.
   */
  basemap?: {
    url: string;
    attribution: string;
    maxZoom: number;
    /** Overlay de toponymes au-dessus de l'imagerie (optionnel). */
    labelsUrl?: string;
    labelsAttribution?: string;
  };
  content: RegionContent;
}

const base = import.meta.env.BASE_URL;

export const REGIONS: RegionConfig[] = [
  {
    id: 'fr',
    name: {
      fr: 'France · Alpes-Maritimes (06)',
      en: 'France · Alpes-Maritimes (06)',
      ro: 'Franța · Alpes-Maritimes (06)',
    },
    shortName: { fr: 'France', en: 'France', ro: 'Franța' },
    language: 'fr',
    locale: 'fr-FR',
    mapCenter: [43.85, 7.05],
    mapZoom: 9,
    certificateName: 'DPE',
    certificateShortName: 'DPE',
    currencySymbol: '€',
    energyPrice: 0.15,
    engineProfile: 'fr',
    dataUrl: `${base}data/fr.json`,
    sourceName: 'BDNB',
    disclaimer:
      'Données réelles issues de la BDNB (Licence Ouverte 2.0). Le confort d’été est modélisé par projection climatique.',
    content: {
      regulation: REGULATION_FR,
      gestures: GESTURES_FR,
      heatwave: HEATWAVE_RECS_FR,
    },
  },
  {
    id: 'uk',
    name: {
      fr: 'Royaume-Uni · Londres',
      en: 'United Kingdom · London',
      ro: 'Regatul Unit · Londra',
    },
    shortName: { fr: 'Royaume-Uni', en: 'United Kingdom', ro: 'Regatul Unit' },
    language: 'en',
    locale: 'en-GB',
    mapCenter: [51.5, -0.12],
    mapZoom: 10,
    certificateName: 'EPC',
    certificateShortName: 'EPC',
    currencySymbol: '£',
    energyPrice: 0.12,
    engineProfile: 'uk',
    dataUrl: `${base}data/uk-london.json`,
    sourceName: 'EPC register (DLUHC)',
    disclaimer:
      'Real EPC certificates (DLUHC). Coordinates are postcode centroids with a small offset; floor counts are modelled. Annual costs use EPC heating/hot-water/lighting fields when present, otherwise a fuel-aware UK tariff.',
    content: {
      regulation: REGULATION_UK,
      gestures: GESTURES_UK,
      heatwave: HEATWAVE_RECS_UK,
    },
  },
  {
    id: 'us',
    name: {
      fr: 'États-Unis · New York',
      en: 'United States · New York',
      ro: 'Statele Unite · New York',
    },
    shortName: { fr: 'États-Unis', en: 'United States', ro: 'Statele Unite' },
    language: 'en',
    locale: 'en-US',
    mapCenter: [40.75, -73.98],
    mapZoom: 11,
    certificateName: 'HERS Index / LL84',
    certificateShortName: 'HERS',
    currencySymbol: '$',
    energyPrice: 0.18,
    engineProfile: 'us',
    dataUrl: `${base}data/us-nyc.json`,
    sourceName: 'NYC LL84 / PLUTO',
    disclaimer:
      'Real Manhattan footprints (DoITT, PLUTO). Energy use is measured for the 71% of buildings covered by LL84 benchmarking, modelled otherwise. Large buildings show whole-building costs; per-m² figures are also displayed.',
    content: {
      regulation: REGULATION_US,
      gestures: GESTURES_US,
      heatwave: HEATWAVE_RECS_US,
    },
  },
  {
    id: 'nl',
    name: {
      fr: 'Pays-Bas · Randstad',
      en: 'Netherlands · Randstad',
      ro: 'Țările de Jos · Randstad',
    },
    shortName: { fr: 'Pays-Bas', en: 'Netherlands', ro: 'Țările de Jos' },
    language: 'en',
    locale: 'en-NL',
    mapCenter: [52.15, 4.65],
    mapZoom: 9,
    certificateName: 'Energielabel',
    certificateShortName: 'Energielabel',
    currencySymbol: '€',
    energyPrice: 0.18,
    engineProfile: 'nl',
    dataUrl: `${base}data/nl.json`,
    sourceName: 'PDOK BAG',
    disclaimer:
      'Real BAG buildings (addresses, bouwjaar, areas) from PDOK. Energielabels and envelope/system attributes are modelled pending an EP-online API key; summer comfort is modelled (TOjuli proxy).',
    content: {
      regulation: REGULATION_NL,
      gestures: GESTURES_NL,
      heatwave: HEATWAVE_RECS_NL,
    },
  },
  {
    id: 'dk',
    name: {
      fr: 'Danemark',
      en: 'Denmark',
      ro: 'Danemarca',
    },
    shortName: { fr: 'Danemark', en: 'Denmark', ro: 'Danemarca' },
    language: 'en',
    locale: 'da-DK',
    mapCenter: [55.68, 12.57],
    mapZoom: 12,
    mapCenterNational: [56.2, 10.4],
    mapZoomNational: 7,
    certificateName: 'Energimærke',
    certificateShortName: 'Energimærke',
    currencySymbol: 'kr.',
    energyPrice: 1.0,
    engineProfile: 'dk',
    dataUrl: `${base}data/dk.json`,
    sourceName: 'EMOData (Energistyrelsen)',
    disclaimer:
      'Copenhagen-area EMOData sample. Real energy labels and addresses from the Danish Energy Agency. Envelope attributes, floor counts and summer comfort are modelled. Most homes use district heating (fjernvarme); bills use a fuel-aware DKK tariff.',
    disclaimerNational:
      'National EMOData download (local tiles). Real energy labels and addresses from the Danish Energy Agency. Envelope attributes, floor counts and summer comfort are modelled. Most homes use district heating (fjernvarme); bills use a fuel-aware DKK tariff. Zoom in to load buildings; click one for the full Renovativ diagnosis.',
    content: {
      regulation: REGULATION_DK,
      gestures: GESTURES_DK,
      heatwave: HEATWAVE_RECS_DK,
    },
  },
  {
    id: 'ro',
    name: {
      fr: 'Roumanie · Tulcea',
      en: 'Romania · Tulcea',
      ro: 'România · Tulcea',
    },
    shortName: { fr: 'Roumanie', en: 'Romania', ro: 'România' },
    language: 'ro',
    locale: 'ro-RO',
    mapCenter: [45.17, 28.79],
    mapZoom: 10,
    certificateName: 'Certificat de Performanță Energetică',
    certificateShortName: 'CPE',
    currencySymbol: 'lei',
    // Researched 2026 default: the 0.68 lei/kWh household cap expired on
    // 30 June 2025; market offers run 1.06 to 1.63 lei/kWh.
    // Source: https://solutiiverzi.ro/stiri-energie/preturi-energie-electrica-2026/
    energyPrice: 1.3,
    engineProfile: 'ro',
    dataUrl: `${base}data/ro.json`,
    sourceName: 'Microsoft Building Footprints + RPL2021',
    disclaimer:
      'Geometrii reale de clădiri din Microsoft Global Building Footprints (ODbL). Clasele energetice, anvelopa, sistemele, numărul de nivele și confortul de vară sunt modelate din distribuțiile județene ale recensământului RPL2021 pentru Tulcea. România nu are o bază de date publică cu certificate energetice la nivel de clădire.',
    // Imagerie Esri (Maxar) : les points MSBF sont detectes sur ce type
    // d'imagerie, donc chaque point tombe sur son toit. Le fond OSM carto
    // dessine ses propres batiments decales de ~20 m dans cette zone.
    basemap: {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution:
        'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
      maxZoom: 18,
      labelsUrl:
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      labelsAttribution: 'Esri, DeLorme, HERE',
    },
    content: {
      regulation: REGULATION_RO,
      gestures: GESTURES_RO,
      heatwave: HEATWAVE_RECS_RO,
    },
  },
];

export const DEFAULT_REGION_ID: RegionId = 'fr';

export function getRegion(id: RegionId): RegionConfig {
  const region = REGIONS.find((r) => r.id === id);
  if (!region) throw new Error(`Unknown region: ${id}`);
  return region;
}

/** Selector / title label in the active UI language. */
export function regionShortName(region: RegionConfig, language: RegionLanguage): string {
  return region.shortName[language];
}

export function regionFullName(region: RegionConfig, language: RegionLanguage): string {
  return region.name[language];
}
