import type { RenovationGesture } from '../types';

/**
 * Romanian renovation gestures — English UI names, RON costs, refs into
 * regulation-ro.ts. Costs are 2025/2026 Romanian market levels, researched
 * October 2026 session (sources per gesture in comments).
 */
export const GESTURES_RO: RenovationGesture[] = [
  {
    id: 'ro-izolatie-acoperis',
    name: 'Attic and roof insulation',
    lot: 'toiture',
    mode: 'simple',
    description:
      'Add or thicken attic or roof insulation (izolație pod cu vată minerală) to cut winter heat loss and protect top floors from the strong Dobrogea summer sun.',
    // Materials 30 cm mineral wool plus labor: vata minerala 13-40 lei/mp
    // per layer (ypc.ro, ghidamenajari.ro), labor 40-100 lei/mp
    // (https://prolist.ro/preturi-intalnite-pentru-izolatii-termice/).
    // Complete work around 120-180 lei/mp.
    costPerM2: 150,
    epSavingPct: 0.16,
    gesSavingPct: 0.16,
    dhReductionPct: 0.12,
    applicableWhen: 'envelope.uRoof>0.25',
    requiresGestureIds: [],
    regulationRefs: ['mc001_2022', 'casa_eficienta'],
  },
  {
    id: 'ro-termosistem-eps',
    name: 'External wall insulation (EPS termosistem)',
    lot: 'murs',
    mode: 'simple',
    description:
      'Insulate the facade with 10 to 15 cm EPS (termosistem cu polistiren), the standard Romanian retrofit, finished with base coat and decorative render.',
    // Complete termosistem with EPS 10 cm: 150-220 lei/mp
    // (https://devizrapid.ro/blog/cat-costa-termosistem-casa-2026);
    // 220 RON/mp all-in incl. scaffold
    // (https://www.reconstruct.ro/pret-manopera/termosistem-polistiren/);
    // DaiBau breakdown about 170 lei/mp for 10 cm EPS plus base render
    // (https://www.daibau.ro/preturi/fatade_case).
    costPerM2: 200,
    epSavingPct: 0.15,
    gesSavingPct: 0.15,
    dhReductionPct: 0.08,
    applicableWhen: 'envelope.uWall>0.4',
    requiresGestureIds: [],
    regulationRefs: ['mc001_2022', 'casa_eficienta'],
  },
  {
    id: 'ro-termopan',
    name: 'Double or triple glazing replacement',
    lot: 'baies',
    mode: 'simple',
    description:
      'Replace old frames with PVC termopan windows, double Low-E or triple glazing (geam tripan) with argon, Uw around 1.0 W/m2K or better.',
    // PVC windows installed: double glazing 600-750 RON/mp, triple
    // 750-950 RON/mp (https://brig.ro/blog/termopan-dublu-sau-triplu-analiza-costuri-economii);
    // 75-190 EUR/mp depending on spec
    // (https://marpet-grup.ro/blog-marpet/1.html).
    costPerM2: 850,
    epSavingPct: 0.1,
    gesSavingPct: 0.1,
    dhReductionPct: 0.06,
    applicableWhen: 'envelope.glazingType!=triple',
    requiresGestureIds: [],
    regulationRefs: ['mc001_2022', 'casa_eficienta'],
  },
  {
    id: 'ro-centrala-condensare',
    name: 'Gas condensing boiler',
    lot: 'chauffage',
    mode: 'simple',
    description:
      'Replace an old gas boiler with a condensing unit (centrală termică în condensare), sized to the home and installed by an ISCIR-authorized fitter.',
    // Boiler 4,000-8,000 lei plus 1,000-3,000 lei install, total
    // 5,000-11,000 lei incl. VAT
    // (https://www.greenlead.ro/blog/pompa-de-caldura-vs-centrala-pe-gaz-comparatie-completa-costuri-2026);
    // install 750-1,000 lei plus ISCIR permit about 200 lei
    // (https://www.bosch-homecomfort.com/ro/ro/rezidential/informatii-utile/sfaturi-sisteme-incalzire/centrale-termice-pe-gaz/cat-costa-o-centrala-termica-pe-gaz/).
    fixedCost: 9000,
    epSavingPct: 0.12,
    gesSavingPct: 0.12,
    dhReductionPct: 0,
    applicableWhen: 'systems.heating.energy=gaz_naturel',
    requiresGestureIds: [],
    regulationRefs: ['casa_eficienta'],
  },
  {
    id: 'ro-pompa-caldura',
    name: 'Air-to-water heat pump',
    lot: 'chauffage',
    mode: 'simple',
    description:
      'Replace a gas boiler with an air-to-water heat pump (pompă de căldură aer-apă), most effective after the envelope is insulated. Full installed package in RON.',
    // Unit 25,000-50,000 lei incl. VAT plus install 3,000-7,000 lei
    // (https://www.greenlead.ro/blog/pompa-de-caldura-vs-centrala-pe-gaz-comparatie-completa-costuri-2026);
    // complete systems 22,000-33,000 lei (https://homefort.ro/cat-costa-o-pompa-de-caldura/)
    // and 28,000-35,000 lei
    // (https://www.cazanecentrale.ro/pompa-de-caldura-functionare-eficienta/).
    fixedCost: 40000,
    capacityPricing: false,
    epSavingPct: 0.32,
    gesSavingPct: 0.42,
    dhReductionPct: 0,
    applicableWhen: 'systems.heating.energy=gaz_naturel',
    requiresGestureIds: [],
    regulationRefs: ['casa_eficienta', 'epbd_2024'],
  },
  {
    id: 'ro-centrala-peleti',
    name: 'Wood pellet boiler',
    lot: 'chauffage',
    mode: 'simple',
    description:
      'Replace an old wood stove or boiler with an automatic pellet boiler (centrală pe peleți), a common upgrade in rural Tulcea where firewood is the traditional fuel.',
    // Pellet boiler about 26,000 lei installed
    // (https://www.cazanecentrale.ro/pompa-de-caldura-functionare-eficienta/);
    // pellets 1,400-1,600 lei/t (https://pifcentrale.ro/blog/pret-peleti-2026).
    fixedCost: 25000,
    epSavingPct: 0.1,
    gesSavingPct: 0.3,
    dhReductionPct: 0,
    applicableWhen: 'systems.heating.energy=bois',
    requiresGestureIds: [],
    regulationRefs: ['casa_eficienta'],
  },
  {
    id: 'ro-fotovoltaice',
    name: 'Rooftop solar PV',
    lot: 'solaire',
    mode: 'simple',
    description:
      'Install photovoltaic panels on an unshaded roof and register as a prosumer. Tulcea county has some of the best solar yield in Romania, with 2,250 sunshine hours per year.',
    // Installed systems 3,500-5,000 RON/kW; 5 kW system 22,500-25,000 RON
    // (https://brig.ro/cat-costa/instalare-panouri-fotovoltaice);
    // 5 kWp turnkey 25,000-35,000 lei
    // (https://casa-verde-fotovoltaice.ro/blog/cat-costa-sistem-fotovoltaic-2026/).
    // At about 200 Wp per m2 of panels this is roughly 700-1,000 RON/m2.
    costPerM2: 900,
    epSavingPct: 0.07,
    gesSavingPct: 0.05,
    dhReductionPct: 0,
    applicableWhen: 'systems.pvSurfaceM2<10',
    requiresGestureIds: [],
    regulationRefs: ['casa_verde'],
  },
  {
    id: 'ro-rulouri',
    name: 'External solar shading (rulouri)',
    lot: 'protections_solaires',
    mode: 'detail',
    description:
      'Fit external aluminium roller shutters (rulouri exterioare) on sun-exposed windows to block heat before it reaches the glass during Dobrogea heatwaves.',
    // Aluminium rulouri about 620 RON/mp incl. VAT (https://www.sunna.ro,
    // rulouri exterioare price list); 250-300 EUR/mp premium
    // (https://www.daibau.ro/preturi/rulouri_exterioare); typical window
    // 1,100-1,500 lei installed (smartconfort.ro). A house with about
    // 10 m2 of exposed glazing lands around 6,000-9,000 lei.
    fixedCost: 7000,
    epSavingPct: 0.01,
    gesSavingPct: 0.01,
    dhReductionPct: 0.3,
    applicableWhen: 'envelope.solarProtection=false',
    requiresGestureIds: [],
    regulationRefs: ['epbd_2024', 'canicula_anm'],
  },
];
