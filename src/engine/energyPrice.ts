/**
 * Fuel-aware retail energy prices in each region's local currency per kWh.
 * Used for renovation savings and for indicative annual bills when register
 * costs are missing. Values are 2025/26 ballparks, not regulated tariffs.
 */

import type { Building } from '../types';
import type { RegionConfig, RegionId } from '../regions';

type FuelKey =
  | 'gaz_naturel'
  | 'fioul'
  | 'electricite'
  | 'reseau_chaleur'
  | 'bois'
  | 'pac'
  | 'default';

const FUEL_PRICES: Record<RegionId, Partial<Record<FuelKey, number>>> = {
  fr: {
    electricite: 0.22,
    gaz_naturel: 0.12,
    fioul: 0.14,
    reseau_chaleur: 0.11,
    bois: 0.08,
    pac: 0.2,
    default: 0.15,
  },
  uk: {
    electricite: 0.26,
    gaz_naturel: 0.07,
    fioul: 0.09,
    reseau_chaleur: 0.1,
    bois: 0.08,
    pac: 0.22,
    default: 0.12,
  },
  us: {
    electricite: 0.3,
    gaz_naturel: 0.05,
    fioul: 0.08,
    reseau_chaleur: 0.12,
    bois: 0.06,
    pac: 0.28,
    default: 0.18,
  },
  nl: {
    electricite: 0.28,
    gaz_naturel: 0.12,
    fioul: 0.14,
    reseau_chaleur: 0.1,
    bois: 0.08,
    pac: 0.25,
    default: 0.18,
  },
  /** DKK/kWh — Copenhagen stock is mostly fjernvarme, not electricity. */
  dk: {
    electricite: 2.5,
    gaz_naturel: 1.2,
    fioul: 1.4,
    reseau_chaleur: 0.95,
    bois: 0.7,
    pac: 2.2,
    default: 1.0,
  },
  /**
   * RON/kWh, Romania 2026.
   * electricite : 1.3. Le plafond de 0.68 lei/kWh a expire le 30 juin 2025
   * (marche liberalise). Fourchette 2026 : 1.06 (offre Hidroelectrica) a
   * 1.63 lei/kWh, mediane environ 1.48 (economisi.ro, fev. 2026), la
   * plupart des menages autour de 1.45 (InfoCons, nov. 2025).
   * Sources : https://solutiiverzi.ro/stiri-energie/preturi-energie-electrica-2026/
   * https://infocons.ro/pretul-energiei-electrice-la-consumatorii-casnici-nu-va-scadea-in-urmatorii-ani-infocons-protectia-consumatorilor-de-energie-electrica/
   * gaz_naturel : 0.32. Plafond menages 0.31 lei/kWh jusqu'au 31 mars 2026,
   * puis mecanisme de prix de reference OUG 12/2026 (1 avril 2026 a
   * 31 mars 2027) ; offres post-plafond annoncees 0.30 a 0.38 lei/kWh.
   * Sources : https://www.electricafurnizare.ro/cms/comunicate-de-presa/2025/masurile-aplicabile-clientilor-din-piata-de-energie-electrica-in-perioada-1-aprilie-2025-30-iunie-2025-si-clientilor-de-gaze-naturale-in-perioada-1-aprilie-2025-31-martie-2026/
   * https://bzb.ro/stire/cu-cat-se-scumpesc-gazele-de-la-1-aprilie-furnizorul-clasic-al-brasovului-de-la-031-la-0365-leikwh-a216920
   * reseau_chaleur : 0.30. Prix population termoficare environ 347 lei/Gcal
   * (Bucarest) et 350 lei/Gcal (Constanta 2024/25) ; 1 Gcal = 1163 kWh.
   * Sources : https://economedia.ro/care-este-pretul-incalzirii-in-cele-mai-mari-orase-din-romania-si-previzibila-criza-a-subventiilor.html
   * https://focuspress.ro/pretul-energiei-termice-pentru-iarna-2025-2026-in-dezbatere-scumpiri-semnificative-la-productie-incertitudine-pentru-populatie/
   * bois : 0.35. Peleti 1400-1600 lei/t (a 4.7 kWh/kg, soit 0.30-0.34) et
   * 72-88 EUR/MWh en projection 2026-2028 ; bois de chauffage 55-75 EUR/MWh.
   * Sources : https://pifcentrale.ro/blog/pret-peleti-2026
   * https://tvrinfo.ro/p-incalzirea-in-romania-intre-2026-si-2028-peletii-si-lemnul-raman-cele-mai-stabile-optiuni-analiza-unui-distribuitor-national/
   * fioul : 0.75. Pas de marche residentiel du fioul en Roumanie ; proxy
   * gazole pompe environ 7.5 lei/l pour environ 10 kWh/l (approximation).
   * pac : 1.15. Meme convention que dk/nl : legerement sous l'electricite.
   */
  ro: {
    electricite: 1.3,
    gaz_naturel: 0.32,
    fioul: 0.75,
    reseau_chaleur: 0.3,
    bois: 0.35,
    pac: 1.15,
    default: 1.0,
  },
};

/** Retail price in the region's currency for this building's main heating fuel. */
export function energyPriceForBuilding(building: Building, region: RegionConfig): number {
  const fuel = (building.systems.heating.energy ?? 'default') as FuelKey;
  const table = FUEL_PRICES[region.id];
  return table[fuel] ?? table.default ?? region.energyPrice;
}

/** Indicative annual bill from consumption × fuel tariff (local currency). */
export function estimateAnnualEnergyCost(building: Building, region: RegionConfig): number {
  return Math.round(building.annualConsumptionKwhEp * energyPriceForBuilding(building, region));
}
