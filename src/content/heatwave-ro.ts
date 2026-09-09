import type { HeatwaveRecommendation } from '../types';

/**
 * Summer comfort recommendations for the Romania · Tulcea region.
 * Costs in RON (the contract field keeps the historical EUR suffix).
 * Climate context: Tulcea county sits between the Danube Delta and the
 * Black Sea, temperate semi-arid Pontic climate, about 142 summer days
 * and 2,250 sunshine hours per year at Tulcea; heatwave codes reach
 * 38 degrees C inland with tropical nights of 24-25 degrees C.
 * Sources: https://www.tlnews.ro/tulcea-intra-sub-cod-portocaliu-de-canicula-temperaturi-de-pana-la-38-de-grade-in-judet-si-nopti-tropicale-in-delta-dunarii/
 * https://meteo.ro/post/vremea-in-tulcea-in-iulie-cat-de-cald-este-si-ce-merita-sa-vizitezi-1
 * https://wildtravel.ro/ro/clima-0/
 */
export const HEATWAVE_RECS_RO: HeatwaveRecommendation[] = [
  {
    id: 'ro-external-shading',
    title: 'Montează umbrire exterioară pentru ferestre',
    description:
      'Rulourile sau obloanele exterioare din aluminiu opresc căldura solară înainte să ajungă la geam. Este cea mai eficientă măsură pasivă împotriva soarelui puternic din Deltă și de pe litoral.',
    trigger: 'envelope.solarProtection=false',
    priority: 'essentiel',
    regulationRefs: ['canicula_anm', 'epbd_2024'],
    indicativeCostEUR: [4000, 16000],
  },
  {
    id: 'ro-night-ventilation',
    title: 'Folosește ventilația nocturnă în siguranță',
    description:
      'Elimină noaptea căldura acumulată, când aerul exterior e mai răcoros, apoi închide ferestrele și umbrirea în timpul zilei. În nopțile tropicale din Deltă beneficiul e mai mic, deci combină cu umbrirea.',
    trigger: 'systems.cooling=null',
    priority: 'essentiel',
    regulationRefs: ['canicula_anm'],
    indicativeCostEUR: [0, 5000],
  },
  {
    id: 'ro-roof-summer',
    title: 'Izolează acoperișul și deschide-l la culoare',
    description:
      'Izolația acoperișului și un finisaj deschis la culoare protejează etajele superioare atât de pierderile de iarnă, cât și de căldura solară de vară, important mai ales pentru numeroasele case cu un singur nivel din județul Tulcea.',
    trigger: 'envelope.uRoof>0.25',
    priority: 'recommande',
    regulationRefs: ['mc001_2022', 'casa_eficienta'],
    indicativeCostEUR: [15000, 60000],
  },
  {
    id: 'ro-ceiling-fans',
    title: 'Montează ventilatoare de tavan eficiente',
    description:
      'Ventilatoarele de tavan îmbunătățesc confortul resimțit cu un consum mult mai mic decât aerul condiționat portabil, o opțiune practică în săptămânile cu după-amiezi de 35 de grade C.',
    trigger: 'systems.hasCeilingFans=false',
    priority: 'recommande',
    regulationRefs: ['canicula_anm'],
    indicativeCostEUR: [600, 3500],
  },
];
