import type { RenovationGesture } from '../types';

/**
 * Romanian renovation gestures — Romanian UI names, RON costs, refs into
 * regulation-ro.ts. Costs are 2025/2026 Romanian market levels, researched
 * October 2026 session (sources per gesture in comments).
 */
export const GESTURES_RO: RenovationGesture[] = [
  {
    id: 'ro-izolatie-acoperis',
    name: 'Izolarea podului și a acoperișului',
    lot: 'toiture',
    mode: 'simple',
    description:
      'Adaugă sau îngroașă izolația podului sau a acoperișului (izolație pod cu vată minerală), ca să tai pierderile de căldură iarna și să protejezi etajele superioare de soarele puternic al verii dobrogene.',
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
    name: 'Izolare exterioară a pereților (termosistem EPS)',
    lot: 'murs',
    mode: 'simple',
    description:
      'Izolează fațada cu EPS de 10 până la 15 cm (termosistem cu polistiren), renovarea standard în România, finisată cu strat de bază și tencuială decorativă.',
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
    name: 'Înlocuirea ferestrelor cu geam dublu sau triplu',
    lot: 'baies',
    mode: 'simple',
    description:
      'Înlocuiește tâmplăria veche cu ferestre termopan din PVC, cu geam dublu Low-E sau triplu (geam tripan) cu argon, Uw în jur de 1,0 W/m²K sau mai bun.',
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
    name: 'Centrală pe gaz în condensare',
    lot: 'chauffage',
    mode: 'simple',
    description:
      'Înlocuiește o centrală pe gaz veche cu una în condensare (centrală termică în condensare), dimensionată pentru locuință și montată de un instalator autorizat ISCIR.',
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
    name: 'Pompă de căldură aer-apă',
    lot: 'chauffage',
    mode: 'simple',
    description:
      'Înlocuiește o centrală pe gaz cu o pompă de căldură aer-apă, cel mai eficient după izolarea anvelopei. Pachet complet montat, în lei.',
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
    name: 'Centrală pe peleți',
    lot: 'chauffage',
    mode: 'simple',
    description:
      'Înlocuiește o sobă sau o centrală pe lemne veche cu o centrală automată pe peleți, o îmbunătățire obișnuită în zona rurală din Tulcea, unde lemnul de foc este combustibilul tradițional.',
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
    name: 'Panouri fotovoltaice pe acoperiș',
    lot: 'solaire',
    mode: 'simple',
    description:
      'Montează panouri fotovoltaice pe un acoperiș fără umbre și înregistrează-te ca prosumator. Județul Tulcea are unul dintre cele mai bune potențiale solare din România, cu 2.250 de ore de soare pe an.',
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
    name: 'Umbrire solară exterioară (rulouri)',
    lot: 'protections_solaires',
    mode: 'detail',
    description:
      'Montează rulouri exterioare din aluminiu pe ferestrele expuse la soare, ca să blocheze căldura înainte să ajungă la geam în timpul caniculelor dobrogene.',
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
