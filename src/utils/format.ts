/**
 * format.ts — aides d'affichage pour l'interface.
 * Nombres, devises, unites et traduction des valeurs d'enum du contrat de
 * donnees, par locale de region : fr-FR (EUR), en-GB (GBP), en-US (USD),
 * en-NL (EUR), da-DK (DKK, symbole "kr.").
 *
 * La locale active est fixee par App quand la region change, via
 * setFormatConfig. Toutes les fonctions lisent la configuration courante ;
 * les defauts preservent le comportement francais initial.
 */

import type { Building, GestureLot } from '../types';
import { evaluateApplicability } from '../engine';
import type { RenovationGesture } from '../types';

export type FormatLang = 'fr' | 'en' | 'ro';

interface FormatConfig {
  locale: string;
  currencySymbol: string;
  lang: FormatLang;
}

let config: FormatConfig = { locale: 'fr-FR', currencySymbol: '€', lang: 'fr' };

let nf0 = new Intl.NumberFormat(config.locale, { maximumFractionDigits: 0 });
let nf1 = new Intl.NumberFormat(config.locale, { maximumFractionDigits: 1 });
let nf2 = new Intl.NumberFormat(config.locale, { maximumFractionDigits: 2 });

/** Active la locale et la devise d'une region (appele au changement de region). */
export function setFormatConfig(locale: string, currencySymbol: string, lang: FormatLang): void {
  config = { locale, currencySymbol, lang };
  nf0 = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  nf1 = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  nf2 = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
}

/** fr "12 400" / en "12,400" */
export function formatNumber(n: number): string {
  return nf0.format(Math.round(n));
}

/** fr "12 400 €" / en-GB "£12,400" / en-US "$12,400" / da-DK "12.345 kr." / ro "12.345 lei" */
export function formatCurrency(n: number): string {
  const num = formatNumber(n);
  const symbol = config.currencySymbol;
  // Danish: amount then kr. — French: amount then symbol — EN £/$ prefix.
  if (config.locale.startsWith('da') || symbol === 'kr.' || symbol === 'kr') {
    return `${num} ${symbol.endsWith('.') ? symbol : `${symbol}.`}`;
  }
  // Romanian: amount then lei, like French.
  if (config.lang === 'fr' || config.lang === 'ro') return `${num} ${symbol}`;
  return `${symbol}${num}`;
}

/** "1 733 m²" */
export function formatArea(n: number): string {
  return `${formatNumber(n)} m²`;
}

/** fr "9,3 m" / en "9.3 m" */
export function formatMeters(n: number): string {
  return `${nf1.format(n)} m`;
}

/** "0,93 W/m²K" */
export function formatUValue(n: number): string {
  return `${nf2.format(n)} W/m²K`;
}

/** fr/ro "218 kWhEP/m²/an" / en "218 kWh/m²/yr" */
export function formatEp(n: number): string {
  return `${formatNumber(n)} ${config.lang === 'en' ? 'kWh/m²/yr' : 'kWhEP/m²/an'}`;
}

/** fr/ro "34 kgCO2/m²/an" / en "34 kgCO2/m²/yr" */
export function formatGes(n: number): string {
  return `${formatNumber(n)} ${config.lang === 'en' ? 'kgCO2/m²/yr' : 'kgCO2/m²/an'}`;
}

/** fr/ro "377 794 kWhEP/an" / en "377,794 kWh/yr" */
export function formatAnnualKwh(n: number): string {
  return `${formatNumber(n)} ${config.lang === 'en' ? 'kWh/yr' : 'kWhEP/an'}`;
}

/** fr/ro "58,9 tCO2/an" / en "58.9 tCO2/yr" */
export function formatAnnualGes(n: number): string {
  return `${nf1.format(n / 1000)} ${config.lang === 'en' ? 'tCO2/yr' : 'tCO2/an'}`;
}

/** "2 160 °C.h" */
export function formatDh(n: number): string {
  return `${formatNumber(n)} °C.h`;
}

/** Retour sur investissement : 99 signifie hors limite. */
export function formatPayback(years: number): string {
  if (config.lang === 'fr') {
    if (years >= 99) return '> 99 ans';
    return `${nf1.format(years)} ans`;
  }
  if (config.lang === 'ro') {
    if (years >= 99) return '> 99 ani';
    return `${nf1.format(years)} ani`;
  }
  if (years >= 99) return '> 99 years';
  return `${nf1.format(years)} years`;
}

/** Age d'un systeme : "1 an" / "12 ans" / "1 year" / "12 years" / "1 an" / "12 ani". */
export function formatAge(years: number): string {
  if (config.lang === 'fr') return `${years} an${years > 1 ? 's' : ''}`;
  if (config.lang === 'ro') return `${years} ${years === 1 ? 'an' : 'ani'}`;
  return `${years} year${years > 1 ? 's' : ''}`;
}

/** Fourchette de couts indicative, ex. "800 € à 5 000 €" / "£800 to £5,000" / "800 lei și 5.000 lei". */
export function formatCostRange(range: [number, number]): string {
  const [min, max] = range;
  const free = config.lang === 'fr' ? 'Gratuit' : config.lang === 'ro' ? 'Gratuit' : 'Free';
  const to = config.lang === 'fr' ? 'à' : config.lang === 'ro' ? 'și' : 'to';
  if (min === 0 && max === 0) return free;
  if (min === 0) return `0 ${to} ${formatCurrency(max)}`;
  return `${formatCurrency(min)} ${to} ${formatCurrency(max)}`;
}

// ---------------------------------------------------------------------------
// Traduction des enums
// ---------------------------------------------------------------------------

const USAGE_LABELS_FR: Record<string, string> = {
  residential_collective: 'Logement collectif',
  residential_individual: 'Maison individuelle',
  tertiary_office: 'Bureaux',
  tertiary_school: 'École',
  tertiary_commerce: 'Commerce',
};

const USAGE_LABELS_EN: Record<string, string> = {
  residential_collective: 'Multi-family housing',
  residential_individual: 'Single-family house',
  tertiary_office: 'Offices',
  tertiary_school: 'School',
  tertiary_commerce: 'Retail',
};

const WALL_MATERIAL_LABELS_FR: Record<string, string> = {
  beton: 'Béton',
  parpaing: 'Parpaing',
  brique: 'Brique',
  pierre: 'Pierre',
  bois: 'Bois',
  'pisé': 'Pisé',
};

const WALL_MATERIAL_LABELS_EN: Record<string, string> = {
  beton: 'Concrete',
  parpaing: 'Concrete block',
  brique: 'Brick',
  pierre: 'Stone',
  bois: 'Timber',
  'pisé': 'Rammed earth',
};

const WALL_INSULATION_LABELS_FR: Record<string, string> = {
  aucune: 'Aucune',
  iti: 'Par l’intérieur',
  ite: 'Par l’extérieur',
  repartie: 'Répartie',
  cavite_vide: 'Cavité non isolée',
};

const WALL_INSULATION_LABELS_EN: Record<string, string> = {
  aucune: 'None',
  iti: 'Internal',
  ite: 'External',
  repartie: 'Distributed',
  cavite_vide: 'Unfilled cavity',
};

const ROOF_TYPE_LABELS_FR: Record<string, string> = {
  terrasse: 'Toiture terrasse',
  inclinee: 'Toiture inclinée',
};

const ROOF_TYPE_LABELS_EN: Record<string, string> = {
  terrasse: 'Flat roof',
  inclinee: 'Pitched roof',
};

const GLAZING_LABELS_FR: Record<string, string> = {
  simple: 'Simple vitrage',
  double: 'Double vitrage',
  double_renouvele: 'Double vitrage renouvelé',
  triple: 'Triple vitrage',
};

const GLAZING_LABELS_EN: Record<string, string> = {
  simple: 'Single glazing',
  double: 'Double glazing',
  double_renouvele: 'Upgraded double glazing',
  triple: 'Triple glazing',
};

const INERTIA_LABELS_FR: Record<string, string> = {
  legere: 'Légère',
  moyenne: 'Moyenne',
  lourde: 'Lourde',
};

const INERTIA_LABELS_EN: Record<string, string> = {
  legere: 'Light',
  moyenne: 'Medium',
  lourde: 'Heavy',
};

const ENERGY_LABELS_FR: Record<string, string> = {
  gaz_naturel: 'Gaz naturel',
  fioul: 'Fioul',
  electricite: 'Électricité',
  reseau_chaleur: 'Réseau de chaleur',
  bois: 'Bois',
  pac: 'Pompe à chaleur',
};

const ENERGY_LABELS_EN: Record<string, string> = {
  gaz_naturel: 'Natural gas',
  fioul: 'Heating oil',
  electricite: 'Electricity',
  reseau_chaleur: 'District heating',
  bois: 'Wood',
  pac: 'Heat pump',
};

const SYSTEM_KIND_LABELS_FR: Record<string, string> = {
  chaudiere_gaz: 'Chaudière gaz',
  chaudiere_gaz_condensation: 'Chaudière gaz à condensation',
  chaudiere_fioul: 'Chaudière fioul',
  chaudiere_bois: 'Chaudière bois',
  chaudiere: 'Chaudière',
  pac_air_eau: 'Pompe à chaleur air/eau',
  pac_air_air: 'Pompe à chaleur air/air',
  radiateurs_electriques: 'Radiateurs électriques',
  radiateurs_electriques_appoint: 'Radiateurs électriques d’appoint',
  convecteurs_electriques: 'Convecteurs électriques',
  poele_bois: 'Poêle à bois',
  reseau_chaleur: 'Réseau de chaleur',
  reseau_chaleur_urbain: 'Réseau de chaleur urbain',
  emetteurs_bas_temperature: 'Émetteurs basse température',
  emetteurs_basse_temperature: 'Émetteurs basse température',
  cv_ketel: 'Chaudière (CV-ketel)',
  cv_ketel_hr: 'Chaudière à condensation (HR)',
  cv_ketel_combi: 'Chaudière mixte (CV-combi)',
  stadsverwarming: 'Chauffage urbain',
  chauffe_eau_electrique: 'Chauffe-eau électrique',
  chauffe_eau_thermodynamique: 'Chauffe-eau thermodynamique',
  chauffe_bain_gaz: 'Chauffe-bain gaz',
  production_ecs_fioul: 'Production ECS au fioul',
  ecs_reseau_chaleur: 'ECS par réseau de chaleur',
  ballon_bois: 'Ballon bois',
};

const SYSTEM_KIND_LABELS_EN: Record<string, string> = {
  chaudiere_gaz: 'Gas boiler',
  chaudiere_gaz_condensation: 'Condensing gas boiler',
  chaudiere_fioul: 'Oil boiler',
  chaudiere_bois: 'Wood boiler',
  chaudiere: 'Boiler',
  pac_air_eau: 'Air-to-water heat pump',
  pac_air_air: 'Air-to-air heat pump',
  radiateurs_electriques: 'Electric radiators',
  radiateurs_electriques_appoint: 'Backup electric radiators',
  convecteurs_electriques: 'Electric convectors',
  poele_bois: 'Wood stove',
  reseau_chaleur: 'District heating',
  reseau_chaleur_urbain: 'District heating network',
  district_steam_coned: 'District steam (Con Edison)',
  emetteurs_bas_temperature: 'Low-temperature emitters',
  emetteurs_basse_temperature: 'Low-temperature emitters',
  cv_ketel: 'Gas boiler (CV-ketel)',
  cv_ketel_hr: 'Condensing gas boiler (HR)',
  cv_ketel_combi: 'Combi boiler (CV-combi)',
  stadsverwarming: 'District heating',
  chauffe_eau_electrique: 'Electric water heater',
  chauffe_eau_thermodynamique: 'Heat pump water heater',
  chauffe_bain_gaz: 'Gas water heater',
  production_ecs_fioul: 'Oil-fired hot water',
  ecs_reseau_chaleur: 'District hot water',
  ballon_bois: 'Wood-fired tank',
};

const COOLING_LABELS_FR: Record<string, string> = {
  pac_air_air: 'Pompe à chaleur air/air réversible',
  climatisation_centralisee: 'Climatisation centralisée',
};

const COOLING_LABELS_EN: Record<string, string> = {
  pac_air_air: 'Reversible air-to-air heat pump',
  climatisation_centralisee: 'Central air conditioning',
};

const VENTILATION_LABELS_FR: Record<string, string> = {
  naturelle: 'Ventilation naturelle',
  vmc_simple_flux: 'VMC simple flux',
  vmc_hygro: 'VMC hygroréglable',
  vmc_double_flux: 'VMC double flux',
};

const VENTILATION_LABELS_EN: Record<string, string> = {
  naturelle: 'Natural ventilation',
  vmc_simple_flux: 'Single-flow mechanical ventilation',
  vmc_hygro: 'Humidity-controlled ventilation',
  vmc_double_flux: 'Heat recovery ventilation',
};

const LOT_LABELS_FR: Record<GestureLot, string> = {
  murs: 'Murs',
  toiture: 'Toiture',
  plancher: 'Plancher bas',
  baies: 'Baies et vitrages',
  protections_solaires: 'Protections solaires',
  chauffage: 'Chauffage',
  ecs: 'Eau chaude sanitaire',
  refroidissement: 'Rafraîchissement',
  ventilation: 'Ventilation',
  solaire: 'Solaire',
  usage: 'Usages',
};

const LOT_LABELS_EN: Record<GestureLot, string> = {
  murs: 'Walls',
  toiture: 'Roof',
  plancher: 'Ground floor',
  baies: 'Windows and glazing',
  protections_solaires: 'Solar shading',
  chauffage: 'Heating',
  ecs: 'Domestic hot water',
  refroidissement: 'Cooling',
  ventilation: 'Ventilation',
  solaire: 'Solar',
  usage: 'Usage',
};

// --- Tables roumaines (ro) -------------------------------------------------

const USAGE_LABELS_RO: Record<string, string> = {
  residential_collective: 'Bloc de locuințe',
  residential_individual: 'Casă individuală',
  tertiary_office: 'Birouri',
  tertiary_school: 'Școală',
  tertiary_commerce: 'Comerț',
};

const WALL_MATERIAL_LABELS_RO: Record<string, string> = {
  beton: 'Beton',
  parpaing: 'Bloc de beton',
  brique: 'Cărămidă',
  pierre: 'Piatră',
  bois: 'Lemn',
  'pisé': 'Pământ bătut',
};

const WALL_INSULATION_LABELS_RO: Record<string, string> = {
  aucune: 'Fără',
  iti: 'Din interior',
  ite: 'Din exterior',
  repartie: 'Repartizată',
  cavite_vide: 'Cavitate neizolată',
};

const ROOF_TYPE_LABELS_RO: Record<string, string> = {
  terrasse: 'Acoperiș terasă',
  inclinee: 'Acoperiș în pantă',
};

const GLAZING_LABELS_RO: Record<string, string> = {
  simple: 'Geam simplu',
  double: 'Geam dublu',
  double_renouvele: 'Geam dublu modernizat',
  triple: 'Geam triplu',
};

const INERTIA_LABELS_RO: Record<string, string> = {
  legere: 'Mică',
  moyenne: 'Medie',
  lourde: 'Mare',
};

const ENERGY_LABELS_RO: Record<string, string> = {
  gaz_naturel: 'Gaz natural',
  fioul: 'Motorină',
  electricite: 'Electricitate',
  reseau_chaleur: 'Termoficare',
  bois: 'Lemn',
  pac: 'Pompă de căldură',
};

const SYSTEM_KIND_LABELS_RO: Record<string, string> = {
  chaudiere_gaz: 'Centrală pe gaz',
  chaudiere_gaz_condensation: 'Centrală pe gaz în condensare',
  chaudiere_fioul: 'Centrală pe motorină',
  chaudiere_bois: 'Centrală pe lemne',
  chaudiere: 'Centrală termică',
  pac_air_eau: 'Pompă de căldură aer-apă',
  pac_air_air: 'Pompă de căldură aer-aer',
  radiateurs_electriques: 'Radiatoare electrice',
  radiateurs_electriques_appoint: 'Radiatoare electrice de rezervă',
  convecteurs_electriques: 'Convectoare electrice',
  poele_bois: 'Sobă pe lemne',
  reseau_chaleur: 'Termoficare',
  reseau_chaleur_urbain: 'Termoficare urbană',
  district_steam_coned: 'Abur urban (Con Edison)',
  emetteurs_bas_temperature: 'Radiatoare de temperatură joasă',
  emetteurs_basse_temperature: 'Radiatoare de temperatură joasă',
  cv_ketel: 'Centrală pe gaz (CV-ketel)',
  cv_ketel_hr: 'Centrală în condensare (HR)',
  cv_ketel_combi: 'Centrală mixtă (CV-combi)',
  stadsverwarming: 'Termoficare',
  chauffe_eau_electrique: 'Boiler electric',
  chauffe_eau_thermodynamique: 'Boiler termodinamic',
  chauffe_bain_gaz: 'Boiler pe gaz',
  production_ecs_fioul: 'Apă caldă pe motorină',
  ecs_reseau_chaleur: 'Apă caldă din termoficare',
  ballon_bois: 'Boiler pe lemne',
};

const COOLING_LABELS_RO: Record<string, string> = {
  pac_air_air: 'Pompă de căldură aer-aer reversibilă',
  climatisation_centralisee: 'Aer condiționat centralizat',
};

const VENTILATION_LABELS_RO: Record<string, string> = {
  naturelle: 'Ventilație naturală',
  vmc_simple_flux: 'Ventilație mecanică simplu flux',
  vmc_hygro: 'Ventilație higroreglabilă',
  vmc_double_flux: 'Ventilație dublu flux cu recuperare de căldură',
};

const LOT_LABELS_RO: Record<GestureLot, string> = {
  murs: 'Pereți',
  toiture: 'Acoperiș',
  plancher: 'Pardoseală',
  baies: 'Ferestre și vitraje',
  protections_solaires: 'Protecții solare',
  chauffage: 'Încălzire',
  ecs: 'Apă caldă menajeră',
  refroidissement: 'Răcire',
  ventilation: 'Ventilație',
  solaire: 'Solar',
  usage: 'Utilizare',
};

type LabelTables = Record<FormatLang, Record<string, string>>;

function lookup(tables: LabelTables, key: string): string {
  return tables[config.lang][key] ?? key;
}

export const usageLabel = (v: string): string =>
  lookup({ fr: USAGE_LABELS_FR, en: USAGE_LABELS_EN, ro: USAGE_LABELS_RO }, v);
export const wallMaterialLabel = (v: string): string =>
  lookup({ fr: WALL_MATERIAL_LABELS_FR, en: WALL_MATERIAL_LABELS_EN, ro: WALL_MATERIAL_LABELS_RO }, v);
export const wallInsulationLabel = (v: string): string =>
  lookup(
    { fr: WALL_INSULATION_LABELS_FR, en: WALL_INSULATION_LABELS_EN, ro: WALL_INSULATION_LABELS_RO },
    v,
  );
export const roofTypeLabel = (v: string): string =>
  lookup({ fr: ROOF_TYPE_LABELS_FR, en: ROOF_TYPE_LABELS_EN, ro: ROOF_TYPE_LABELS_RO }, v);
export const glazingLabel = (v: string): string =>
  lookup({ fr: GLAZING_LABELS_FR, en: GLAZING_LABELS_EN, ro: GLAZING_LABELS_RO }, v);
export const inertiaLabel = (v: string): string =>
  lookup({ fr: INERTIA_LABELS_FR, en: INERTIA_LABELS_EN, ro: INERTIA_LABELS_RO }, v);
export const energyLabel = (v: string): string =>
  lookup({ fr: ENERGY_LABELS_FR, en: ENERGY_LABELS_EN, ro: ENERGY_LABELS_RO }, v);
export const systemKindLabel = (v: string): string =>
  lookup({ fr: SYSTEM_KIND_LABELS_FR, en: SYSTEM_KIND_LABELS_EN, ro: SYSTEM_KIND_LABELS_RO }, v);
export const coolingLabel = (v: string): string =>
  lookup({ fr: COOLING_LABELS_FR, en: COOLING_LABELS_EN, ro: COOLING_LABELS_RO }, v);
export const ventilationLabel = (v: string): string =>
  lookup({ fr: VENTILATION_LABELS_FR, en: VENTILATION_LABELS_EN, ro: VENTILATION_LABELS_RO }, v);
export const lotLabel = (v: GestureLot): string =>
  ({ fr: LOT_LABELS_FR, en: LOT_LABELS_EN, ro: LOT_LABELS_RO })[config.lang][v];

// ---------------------------------------------------------------------------
// DSL partage pour les declencheurs des recommandations canicule
// ---------------------------------------------------------------------------

/**
 * Evalue le champ `trigger` d'une recommandation canicule avec le meme DSL
 * que le filtre intelligent des gestes de renovation.
 */
export function matchesTrigger(building: Building, trigger: string): boolean {
  const rule = (trigger ?? '').trim();
  if (rule === '') return true;
  const pseudoGesture = { applicableWhen: rule } as RenovationGesture;
  return evaluateApplicability(building, pseudoGesture).applicable;
}
