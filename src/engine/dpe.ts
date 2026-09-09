/**
 * dpe.ts — etiquettes energie par profil de region.
 * France : DPE 2021 (arrete du 31 mars 2021), double critere EP + GES,
 * la classe finale est la plus defavorable des deux.
 * Royaume-Uni : bandes EPC (kWh/m2/an), etiquette sur l'energie seule.
 * Etats-Unis : bandes style HERS (kWh/m2/an), etiquette sur l'energie seule.
 * Danemark : Energimaerke (A2020/A2015/A2010/B..G, kWh/m2/an, BR18),
 * replie sur A..G (toutes les classes A20xx comptent comme A).
 *
 * L'etiquette stockee dans les donnees (certificate.label) est reelle et
 * fait foi pour l'affichage ; ces bandes ne servent qu'au newLabel simule
 * apres renovation.
 */

import type { EnergyLabel } from '../types';

/** Profil de bandes : fr (DPE), uk (EPC), us (HERS), nl (Energielabel), dk (Energimaerke), ro (CPE). */
export type EngineProfile = 'fr' | 'uk' | 'us' | 'nl' | 'dk' | 'ro';

const LABELS: EnergyLabel[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

/** Seuils hauts par etiquette, kWhEP/m2/an (au-dela => etiquette suivante). */
const EP_THRESHOLDS_FR: readonly number[] = [70, 110, 180, 250, 330, 420];

/** Seuils hauts par etiquette, kgCO2/m2/an (France uniquement). */
const GES_THRESHOLDS_FR: readonly number[] = [6, 11, 30, 50, 70, 100];

/** Bandes EPC Royaume-Uni, kWh/m2/an. */
const EP_THRESHOLDS_UK: readonly number[] = [45, 90, 140, 190, 260, 340];

/** Bandes style HERS pour New York, kWh/m2/an. */
const EP_THRESHOLDS_US: readonly number[] = [55, 70, 85, 100, 115, 130];

/** Bandes Energielabel Pays-Bas (echelle A+++..G repliee sur A..G), kWh/m2/an. */
const EP_THRESHOLDS_NL: readonly number[] = [120, 165, 205, 250, 300, 360];

/**
 * Bandes Energimaerke Danemark (BR18), kWh/m2/an de surface chauffee.
 * L'echelle danoise reelle est A2020/A2015/A2010/B/C/D/E/F/G avec des
 * cadres d'energie (energiramme) d'environ :
 *   A2020 <= 27, A2015 <= 30, A2010 <= 52, B <= 70, C <= 110,
 *   D <= 150, E <= 190, F <= 240, G au-dela.
 * Le contrat moteur n'utilise que A..G : les trois classes A20xx sont
 * repliees sur A (seuil 55 pour absorber A2010), le reste suit BR18.
 */
const EP_THRESHOLDS_DK: readonly number[] = [55, 70, 110, 150, 190, 240];

/**
 * Bandes CPE Roumanie (Mc001-2022), kWh/m2/an d'energie primaire totale.
 * L'echelle roumaine reelle en vigueur (integralement depuis juillet 2023)
 * compte 8 classes, A+ a G :
 *   A+ <= 56, A 56.1-78, B 78.1-154, C 154.1-238, D 238.1-323,
 *   E 323.1-404, F 404.1-484, G > 484.
 * Source : https://www.avest.ro/blog/?interpretare-date-certificat-energetic-exemplu-calcul-
 * (grille Mc001/2022, consommation specifique annuelle d'energie primaire).
 * Entree en vigueur Mc001/2022 : partielle en mars 2023, integrale en juillet 2023,
 * cf. https://www.proidea.ro/comunicate-de-presa-6/modificarile-din-legea-372-2005-imposibil-de-aplicat-haosul-va-stapani-din-nou-sectorul-constructiilor-de-cladiri-din-romania-23361.shtml
 * Le contrat moteur n'utilise que A..G : A+ est replie sur A (seuil 78
 * absorbe A+), le reste suit Mc001-2022.
 * Ancienne echelle Mc001/2006 (remplacee) pour reference : A <= 125 a
 * G > 820 kWh/m2/an, cf. https://www.ppcenergy.ro/electripedia/ghid-utilitati/certificatul-energetic/
 */
const EP_THRESHOLDS_RO: readonly number[] = [78, 154, 238, 323, 404, 484];

const EP_THRESHOLDS_BY_PROFILE: Record<EngineProfile, readonly number[]> = {
  fr: EP_THRESHOLDS_FR,
  uk: EP_THRESHOLDS_UK,
  us: EP_THRESHOLDS_US,
  nl: EP_THRESHOLDS_NL,
  dk: EP_THRESHOLDS_DK,
  ro: EP_THRESHOLDS_RO,
};

/** Bornes visuelles de la jauge A..G par profil (derniere borne = plafond). */
const GAUGE_BOUNDS_BY_PROFILE: Record<EngineProfile, readonly number[]> = {
  fr: [0, 70, 110, 180, 250, 330, 420, 560],
  uk: [0, 45, 90, 140, 190, 260, 340, 450],
  us: [0, 55, 70, 85, 100, 115, 130, 180],
  nl: [0, 120, 165, 205, 250, 300, 360, 470],
  dk: [0, 55, 70, 110, 150, 190, 240, 320],
  ro: [0, 78, 154, 238, 323, 404, 484, 640],
};

/** Couleurs officielles de l'echelle, de A (vert) a G (rouge). */
const LABEL_COLORS: Record<EnergyLabel, string> = {
  A: '#319834',
  B: '#33CC31',
  C: '#CBFC34',
  D: '#FBFE06',
  E: '#FBCC0C',
  F: '#FC9935',
  G: '#FD0205',
};

function labelFromThresholds(value: number, thresholds: readonly number[]): EnergyLabel {
  for (let i = 0; i < thresholds.length; i++) {
    if (value <= thresholds[i]) return LABELS[i];
  }
  return 'G';
}

/** Etiquette energie primaire pour une consommation en kWhEP/m2/an. */
export function labelFromEp(ep: number, profile: EngineProfile = 'fr'): EnergyLabel {
  return labelFromThresholds(ep, EP_THRESHOLDS_BY_PROFILE[profile]);
}

/** Etiquette GES pour des emissions en kgCO2/m2/an (barème francais). */
export function labelFromGes(ges: number): EnergyLabel {
  return labelFromThresholds(ges, GES_THRESHOLDS_FR);
}

/** Rang numerique d'une etiquette : A = 0 ... G = 6. */
export function labelRank(label: EnergyLabel): number {
  return LABELS.indexOf(label);
}

/** Etiquette finale : la plus defavorable entre energie et GES. */
export function finalLabel(epLabel: EnergyLabel, gesLabel: EnergyLabel): EnergyLabel {
  return labelRank(epLabel) >= labelRank(gesLabel) ? epLabel : gesLabel;
}

/**
 * Etiquette finale calculee depuis les indicateurs.
 * France : double critere EP + GES. UK/US : energie seule (les bandes
 * EPC/HERS ne sont pas double critere dans ce modele).
 */
export function labelFromIndicators(
  ep: number,
  ges: number,
  profile: EngineProfile = 'fr',
): EnergyLabel {
  if (profile === 'fr') return finalLabel(labelFromEp(ep, 'fr'), labelFromGes(ges));
  return labelFromEp(ep, profile);
}

/** Bornes de la jauge A..G pour un profil donne. */
export function gaugeBounds(profile: EngineProfile = 'fr'): readonly number[] {
  return GAUGE_BOUNDS_BY_PROFILE[profile];
}

/** Couleur d'affichage (echelle officielle). */
export function labelColor(label: EnergyLabel): string {
  return LABEL_COLORS[label];
}
