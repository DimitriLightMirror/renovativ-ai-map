/**
 * Romanian regulation corpus (Romania · Tulcea region).
 * Shown in the CPE, Renovation and Heatwave tabs.
 * The `key` values are referenced by renovation gestures and heatwave
 * recommendations. English text, Romanian official titles.
 *
 * Sources (all found via web research, October 2026 session):
 * - Law 372/2005, republished in Monitorul Oficial nr. 868 of
 *   23 September 2020 (republished under art. VII of Law 101/2020):
 *   https://www.universuljuridic.ro/legea-nr-372-2005-privind-performanta-energetica-a-cladirilor-republicare-m-of-nr-868-23-09-2020/
 *   https://www.sibiu.ro/ro2/hotarari/prohot2026/24.04.2026/5.pdf
 * - CPE validity 10 years, issued only by MDLPA-accredited energy auditors:
 *   https://www.storia.ro/blog/ghid-imobiliar/certificatul-de-performanta-energetica
 *   https://www.capital.ro/documentul-obligatoriu-pentru-proprietarii-de-locuinte-nu-se-poate-vinde-in-lipsa-acestuia-are-valabilitate-10-ani.html
 * - MC 001: 2006 edition approved by Ordin MTCT 157/2007 (three parts:
 *   envelope, installations, audit and certificate), replaced by
 *   Mc001-2022 (in force partially March 2023, fully July 2023):
 *   http://www.arott.ro/files/1-2.1-7/Brosura 1.pdf
 *   https://www.proidea.ro/comunicate-de-presa-6/modificarile-din-legea-372-2005-imposibil-de-aplicat-haosul-va-stapani-din-nou-sectorul-constructiilor-de-cladiri-din-romania-23361.shtml
 * - Mc001-2022 class bands (primary energy, kWh/m2/yr, A+ to G):
 *   https://www.avest.ro/blog/?interpretare-date-certificat-energetic-exemplu-calcul-
 * - Law 238/2024 (amends Law 372/2005): unique registration code, national
 *   CPE register at MDLPA, certificates without the code are void by law;
 *   promulgated 19 July 2024, published M. Of. nr. 714 of 22 July 2024:
 *   https://legislatie.just.ro/Public/DetaliiDocument/285769
 *   https://arenaconstruct.ro/noua-lege-a-performantei-energetice-a-cladirilor-a-fost-promulgata/
 * - Recast EPBD (EU) 2024/1275, official Romanian text:
 *   https://eur-lex.europa.eu/legal-content/RO/TXT/PDF/?uri=OJ:L_202401275
 * - Casa Eficienta Energetic (AFM, 2020): 60 percent of eligible costs,
 *   max 15,000 euro (about 70,000 lei), budget 430 million lei, about
 *   9,000 beneficiaries, minimum one energy class improvement:
 *   https://www.energynomics.ro/programul-casa-eficienta-energetic-ofera-subventii-de-60-si-maximum-15-000-de-euro/
 *   https://www.engie.ro/casa-eficienta-energetic/
 *   Casa Eficienta Energetic 2026 relaunch (secondary source, AFM guide
 *   not fetched directly): voucher up to 75,000 lei (about 15,000 euro),
 *   budget 600 million lei, works must improve at least 2 energy classes:
 *   https://economisi.ro/energie/programe-finantare/casa-eficienta-energetic
 * - Casa Verde Fotovoltaice (AFM): 2019 edition 20,000 lei; 2024 edition
 *   (Ordin AFM 2.045/2024) up to 30,000 lei incl. storage, own
 *   contribution 3,000 lei, budget about 2 billion lei, 65,996 files;
 *   suspended in 2025; 2026 budget funds batteries only (400 million
 *   lei), no new PV session (secondary sources):
 *   https://baterie-casa-verde.ro/despre-programul-casa-verde-2026/
 *   https://electricup.ro/energie-regenerabila/casa-verde-fotovoltaice-2026-panouri-oprite-baterii-finantate-ce-se-schimba-pentru-prosumatori/
 * - PNRR C5 Valul Renovarii, multifamily renovation guide (MFE):
 *   allocation 670 million euro, minimum 50 percent heating energy
 *   reduction, 30 percent (moderate) / 60 percent (deep) primary energy
 *   reduction, implementation by 30 June 2026:
 *   https://legislatie.just.ro/Public/DetaliiDocumentAfis/253267
 * - Law 169/2026, Codul amenajarii teritoriului, urbanismului si
 *   constructiilor (published M. Of. nr. 661, in force 2026): creates the
 *   Registrul National al Constructiilor and five public online registers
 *   including the register of energy auditors; digitalization of permits:
 *   https://verificatori.ro/legislatie/legea-169-2026-cod-urbanism-monitorul-oficial-661.pdf
 *   https://monitorlegal.ro/constructii-imobiliare/codul-amenajarii-teritoriului-urbanismului-constructiilor-legea-169-2026/
 * - ANM heatwave context for Tulcea (code orange, up to 38 degrees C in
 *   the county, 32 degrees C in the Delta, tropical nights):
 *   https://www.tlnews.ro/tulcea-intra-sub-cod-portocaliu-de-canicula-temperaturi-de-pana-la-38-de-grade-in-judet-si-nopti-tropicale-in-delta-dunarii/
 *   https://meteo.ro/post/vremea-in-tulcea-in-iulie-cat-de-cald-este-si-ce-merita-sa-vizitezi-1
 */

import type { RegulationItem } from '../types';

export const REGULATION_RO: RegulationItem[] = [
  {
    key: 'legea_372',
    title: 'Legea nr. 372/2005 privind performanța energetică a clădirilor (energy performance of buildings law)',
    shortName: 'Legea 372/2005',
    summary:
      'Legea 372/2005 is the Romanian implementation of the European Energy Performance of Buildings Directive. A certificat de performanță energetică (CPE) is mandatory when a building or apartment is built, sold or rented, and for major renovations. The certificate shows the energy class, the specific primary energy use, the CO2 indicator and the renewable share, plus recommended improvement measures. The law was republished in Monitorul Oficial nr. 868 of 23 September 2020, following the amendments of Legea 101/2020. In force.',
    obligations: [
      'A valid CPE is mandatory at sale, at rental, for new buildings and for major renovations.',
      'Only an energy auditor accredited by MDLPA may issue a certificate.',
      'Certificates are valid for 10 years, or until a major renovation changes the energy performance.',
      'Owners of buildings over 250 m2 used by public authorities must display the certificate.',
    ],
    thresholds: [
      { label: 'Validity', value: '10 years from issue' },
      { label: 'Issued by', value: 'MDLPA-accredited energy auditors (auditori energetici)' },
      { label: 'Status', value: 'in force, republished M. Of. 868/23.09.2020' },
    ],
    officialUrl:
      'https://www.universuljuridic.ro/legea-nr-372-2005-privind-performanta-energetica-a-cladirilor-republicare-m-of-nr-868-23-09-2020/',
    relevance: ['certificate', 'renovation'],
  },
  {
    key: 'mc001_2022',
    title: 'Metodologia Mc001-2022 (CPE calculation methodology and class bands)',
    shortName: 'Mc001-2022',
    summary:
      'Metodologia de calcul al performanței energetice a clădirilor is the calculation method behind every Romanian CPE. The 2006 edition (Ordin MTCT 157/2007) had three parts: the envelope, the installations, and the audit and certificate. It was replaced by Mc001-2022, in force partially from March 2023 and fully from July 2023. The new methodology classifies buildings from A+ to G on specific annual primary energy use: A+ up to 56 kWh/m2 per year, A up to 78, B up to 154, C up to 238, D up to 323, E up to 404, F up to 484, G above 484. In force.',
    obligations: [
      'CPE classes follow the Mc001-2022 bands for total specific primary energy.',
      'The certificate also shows the CO2 emission indicator and the renewable share.',
      'Energy audits for funded renovation must follow the same methodology.',
      'Minimum performance requirements differ by building function (residential, offices, education, health, commerce).',
    ],
    thresholds: [
      { label: 'Scale', value: 'A+ to G (A+ up to 56, G above 484 kWh/m2 per year)' },
      { label: 'Band B', value: '78.1 to 154 kWh/m2 per year' },
      { label: 'Band E', value: '323.1 to 404 kWh/m2 per year' },
      { label: 'Status', value: 'in force fully since July 2023' },
    ],
    officialUrl: 'https://www.avest.ro/blog/?interpretare-date-certificat-energetic-exemplu-calcul-',
    relevance: ['certificate', 'renovation'],
  },
  {
    key: 'legea_238',
    title: 'Legea nr. 238/2024 (unique registration code and national CPE register)',
    shortName: 'Legea 238/2024',
    summary:
      'Legea 238/2024 amends Legea 372/2005 and was published in Monitorul Oficial nr. 714 of 22 July 2024. It creates the Registrul național al certificatelor de performanță energetică, administered by MDLPA. Every certificate must be transmitted electronically to the register and must carry a unique registration code from the ministry. Certificates issued without the unique code are void by law. The register includes a public section where holders can check the authenticity of a certificate. In force.',
    obligations: [
      'Every CPE must be uploaded electronically to the national register at MDLPA.',
      'Certificates must use the official template with a unique identification code.',
      'A certificate issued without the unique code is void by law.',
      'The register must include a public authenticity check for certificate holders.',
    ],
    thresholds: [
      { label: 'Published', value: 'M. Of. nr. 714 of 22 July 2024' },
      { label: 'Register operator', value: 'MDLPA (Ministry of Development, Public Works and Administration)' },
      { label: 'Status', value: 'in force' },
    ],
    officialUrl: 'https://legislatie.just.ro/Public/DetaliiDocument/285769',
    relevance: ['certificate'],
  },
  {
    key: 'epbd_2024',
    title: 'Recast EPBD, Directive (EU) 2024/1275, including the Article 22 national database',
    shortName: 'EPBD 2024/1275',
    summary:
      'The recast Energy Performance of Buildings Directive (EU) 2024/1275 applies to Romania directly as the European framework for CPEs. Certificates must move to a closed A to G scale by 29 May 2026, with A for zero-emission buildings and G for the worst stock. Article 22 obliges every member state to set up a national database for the energy performance of buildings, holding certificate and inspection data and feeding the EU Building Stock Observatory. Member states must cut the average primary energy use of the residential stock by at least 16 percent by 2030 and 20 to 22 percent by 2035, with 55 percent of the reduction in the worst-performing buildings. In force at EU level; Romania still has to complete national transposition and a public building-level database.',
    obligations: [
      'Closed A to G certificate scale by 29 May 2026 (A = zero-emission, G = worst stock).',
      'Article 22: a national database for the energy performance of buildings.',
      'Residential stock: minus 16 percent average primary energy by 2030.',
      '55 percent of the reduction must come from the worst-performing buildings.',
    ],
    thresholds: [
      { label: '2030 target', value: 'minus 16 percent average residential primary energy' },
      { label: '2035 target', value: 'minus 20 to 22 percent' },
      { label: 'Database', value: 'Article 22 national EPC database obligation' },
      { label: 'Status', value: 'in force at EU level, Romanian database not yet public' },
    ],
    officialUrl:
      'https://energy.ec.europa.eu/topics/energy-efficiency/energy-efficient-buildings/energy-performance-buildings-directive_en',
    relevance: ['certificate', 'renovation', 'heatwave'],
  },
  {
    key: 'casa_eficienta',
    title: 'Casa Eficientă Energetic (national energy efficiency grant scheme, AFM)',
    shortName: 'Casa Eficientă Energetic',
    summary:
      'Casa Eficientă Energetic is the national grant scheme for energy renovation of single-family homes, run by the Environmental Fund Administration (AFM). The 2020 edition refunded 60 percent of eligible costs up to 15,000 euro (about 70,000 lei), with a budget of 430 million lei for about 9,000 owners; the home had to gain at least one energy class and works had to finish within 18 months. Applications to that edition are closed. The 2026 relaunch works with a voucher of up to 75,000 lei (about 15,000 euro) and a budget of 600 million lei, and the works package must improve the home by at least two energy classes. Eligible works: wall and roof insulation, windows, heat pumps, condensing boilers, ventilation with heat recovery. In force with sessions.',
    obligations: [
      'Applicant must own the single-family home and have local taxes paid.',
      'An energy audit by an accredited auditor is mandatory before works.',
      'The works package must improve the home by at least one energy class (2020 edition) or two classes (2026 voucher scheme).',
      'Works must be completed and the reimbursement file submitted within 18 months.',
    ],
    thresholds: [
      { label: 'Grant 2020', value: '60 percent of eligible costs, max 15,000 euro (about 70,000 lei)' },
      { label: 'Voucher 2026', value: 'up to 75,000 lei, budget 600 million lei' },
      { label: 'Audit', value: '1,000 to 2,500 lei, deductible from the grant' },
      { label: 'Status', value: 'in force; 2020 edition closed, 2026 relaunch per secondary sources' },
    ],
    officialUrl: 'https://www.afm.ro/casa_eficienta_energetic.php',
    relevance: ['renovation', 'funding'],
  },
  {
    key: 'casa_verde',
    title: 'Casa Verde Fotovoltaice (residential PV grants, AFM)',
    shortName: 'Casa Verde Fotovoltaice',
    summary:
      'Casa Verde Fotovoltaice funds rooftop PV systems for households through AFM, with AFM paying the validated installer directly. The 2019 edition granted up to 20,000 lei. The 2024 edition (Ordin AFM 2.045/2024) granted up to 30,000 lei including a storage battery, with a minimum own contribution of 3,000 lei, a budget of about 2 billion lei and 65,996 approved files; beneficiaries must become prosumers. The 2025 session was suspended. The 2026 AFM budget funds only battery storage for existing prosumers (400 million lei, draft guide in consultation since 18 August 2026); no new PV session is open. Partly in force: PV sessions closed, battery line planned.',
    obligations: [
      'Applicant must be an individual, own the home and have no debts to the state or local budget.',
      'Installation only through AFM-validated installers.',
      'The beneficiary must become a prosumer with a supply contract.',
      'One funding per address; equipment must be new.',
    ],
    thresholds: [
      { label: 'Grant 2024', value: 'up to 30,000 lei incl. battery, own contribution 3,000 lei' },
      { label: '2026 budget', value: '400 million lei, batteries only, minimum 12 kWh storage (draft guide)' },
      { label: 'Status', value: 'PV sessions closed since 2025; battery line planned for autumn 2026' },
    ],
    officialUrl:
      'https://solutiiverzi.ro/stiri-energie/casa-verde-fotovoltaice-2026-statut-program-subventie-si-conditii/',
    relevance: ['renovation', 'funding'],
  },
  {
    key: 'valul_renovarii',
    title: 'PNRR Componenta 5, Valul Renovării (multifamily renovation grants)',
    shortName: 'PNRR Valul Renovării',
    summary:
      'The Renovation Wave under the Romanian recovery plan (PNRR, Componenta 5) funds moderate and deep energy renovation of multifamily residential buildings, applied for by municipalities or owners associations. The allocation for Operațiunea A.3 is 670 million euro. Projects must cut the annual specific heating energy use by at least 50 percent and reduce primary energy by at least 30 percent (moderate renovation) or at least 60 percent (deep renovation). Works must be completed by 30 June 2026. For apartment blocks in Tulcea county this is the main public funding route, since Casa Eficientă Energetic only covers single-family homes. In force, with implementation ending 30 June 2026.',
    obligations: [
      'Projects target multifamily residential buildings, submitted by local authorities or associations.',
      'Minimum 50 percent reduction of specific annual heating energy per building.',
      'Minimum 30 percent (moderate) or 60 percent (deep) primary energy reduction.',
      'Implementation of all activities by 30 June 2026.',
    ],
    thresholds: [
      { label: 'Allocation', value: '670 million euro (Operatiunea A.3)' },
      { label: 'Deep renovation', value: 'at least 60 percent primary energy reduction' },
      { label: 'Deadline', value: '30 June 2026' },
      { label: 'Status', value: 'in force, PNRR horizon' },
    ],
    officialUrl: 'https://legislatie.just.ro/Public/DetaliiDocumentAfis/253267',
    relevance: ['renovation', 'funding'],
  },
  {
    key: 'legea_169',
    title: 'Legea nr. 169/2026, Codul amenajării teritoriului, urbanismului și construcțiilor (new construction code and national register)',
    shortName: 'Legea 169/2026',
    summary:
      'Legea 169/2026 is the new Romanian code for spatial planning, urbanism and construction, published in Monitorul Oficial nr. 661 and in force since 2026. It creates the Registrul Național al Construcțiilor, the national digital register of constructions, and five public online professional registers including the register of energy auditors. The code keeps energy performance as a fundamental requirement (art. 401 to 402), referring back to Legea 372/2005 and the Mc001 methodology, and it moves permitting and reception records to digital platforms with GIS formats. In force.',
    obligations: [
      'Every completed construction must be recorded in the Registrul Național al Construcțiilor.',
      'Reception, technical book and register entry stay mandatory even for notified works.',
      'Public online registers cover energy auditors, technical experts, project verifiers and site managers.',
      'Energy performance remains a fundamental construction requirement under Legea 372/2005.',
    ],
    thresholds: [
      { label: 'Published', value: 'M. Of. nr. 661 (2026)' },
      { label: 'Register', value: 'Registrul National al Constructiilor (national constructions register)' },
      { label: 'Status', value: 'in force since 2026, secondary legislation still being issued' },
    ],
    officialUrl: 'https://verificatori.ro/legislatie/legea-169-2026-cod-urbanism-monitorul-oficial-661.pdf',
    relevance: ['certificate', 'renovation'],
  },
  {
    key: 'canicula_anm',
    title: 'Caniculă in Dobrogea (ANM heatwave warnings and the Tulcea summer)',
    shortName: 'Canicula ANM',
    summary:
      'Tulcea county sits between the Danube Delta and the Black Sea in a temperate semi-arid Pontic climate. Summers are long, hot and dry: about 142 summer days at Tulcea, 2,250 hours of sunshine per year on average, and rainfall of only 350 to 450 mm. The national meteorological service ANM issues yellow, orange and red heatwave codes when maxima pass about 35 degrees C with high thermal discomfort. In late June 2026 Tulcea was under an orange code with up to 38 degrees C inland and tropical nights in the Delta; July maxima frequently reach 32 to 38 degrees C with night minima of 24 to 25 degrees C. Coastal areas benefit from the sea breeze, but homes without shading overheat for weeks. Context, not a binding regulation.',
    obligations: [
      'ANM heatwave codes (galben, portocaliu, rosu) trigger public health advice.',
      'Tropical nights above 20 degrees C reduce the benefit of night ventilation near the coast.',
      'No legal obligation on owners; summer comfort is a design and renovation topic.',
    ],
    thresholds: [
      { label: 'Summer days', value: 'about 142 per year at Tulcea' },
      { label: 'Sunshine', value: '2,250 hours per year average, up to 2,600' },
      { label: 'Heatwave maxima', value: 'up to 38 degrees C inland, 32 degrees C in the Delta (June 2026)' },
    ],
    officialUrl:
      'https://www.tlnews.ro/tulcea-intra-sub-cod-portocaliu-de-canicula-temperaturi-de-pana-la-38-de-grade-in-judet-si-nopti-tropicale-in-delta-dunarii/',
    relevance: ['heatwave'],
  },
];
