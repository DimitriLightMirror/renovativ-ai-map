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
    title: 'Install external window shading',
    description:
      'External aluminium rulouri or shutters stop solar heat before it reaches the glass. This is the most effective passive measure against the strong Delta and coastal sun.',
    trigger: 'envelope.solarProtection=false',
    priority: 'essentiel',
    regulationRefs: ['canicula_anm', 'epbd_2024'],
    indicativeCostEUR: [4000, 16000],
  },
  {
    id: 'ro-night-ventilation',
    title: 'Use secure night ventilation',
    description:
      'Purge stored heat at night once outside air is cooler, then close windows and shading during the day. During tropical nights in the Delta the benefit is smaller, so combine with shading.',
    trigger: 'systems.cooling=null',
    priority: 'essentiel',
    regulationRefs: ['canicula_anm'],
    indicativeCostEUR: [0, 5000],
  },
  {
    id: 'ro-roof-summer',
    title: 'Insulate and lighten the roof',
    description:
      'Roof insulation and a light roof finish protect top floors from both winter losses and summer solar gain, which matters most for the many single-storey homes in Tulcea county.',
    trigger: 'envelope.uRoof>0.25',
    priority: 'recommande',
    regulationRefs: ['mc001_2022', 'casa_eficienta'],
    indicativeCostEUR: [15000, 60000],
  },
  {
    id: 'ro-ceiling-fans',
    title: 'Fit efficient ceiling fans',
    description:
      'Ceiling fans improve perceived comfort with much less energy use than portable air conditioning, a practical option during weeks of 35 degrees C afternoons.',
    trigger: 'systems.hasCeilingFans=false',
    priority: 'recommande',
    regulationRefs: ['canicula_anm'],
    indicativeCostEUR: [600, 3500],
  },
];
