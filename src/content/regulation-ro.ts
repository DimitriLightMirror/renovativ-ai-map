/**
 * Romanian regulation corpus (Romania · Tulcea region).
 * Shown in the CPE, Renovation and Heatwave tabs.
 * The `key` values are referenced by renovation gestures and heatwave
 * recommendations. Romanian text, Romanian official titles.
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
    title: 'Legea nr. 372/2005 privind performanța energetică a clădirilor',
    shortName: 'Legea 372/2005',
    summary:
      'Legea 372/2005 este transpunerea românească a Directivei europene privind performanța energetică a clădirilor. Un certificat de performanță energetică (CPE) este obligatoriu la construirea, vânzarea sau închirierea unei clădiri sau a unui apartament și la renovările majore. Certificatul arată clasa energetică, consumul specific de energie primară, indicatorul de CO2 și ponderea energiei regenerabile, plus măsuri de îmbunătățire recomandate. Legea a fost republicată în Monitorul Oficial nr. 868 din 23 septembrie 2020, după modificările aduse de Legea 101/2020. În vigoare.',
    obligations: [
      'Un CPE valabil este obligatoriu la vânzare, la închiriere, pentru clădirile noi și pentru renovările majore.',
      'Doar un auditor energetic acreditat de MDLPA poate emite un certificat.',
      'Certificatele sunt valabile 10 ani sau până când o renovare majoră modifică performanța energetică.',
      'Proprietarii clădirilor de peste 250 m² folosite de autorități publice trebuie să afișeze certificatul.',
    ],
    thresholds: [
      { label: 'Valabilitate', value: '10 ani de la emitere' },
      { label: 'Emis de', value: 'auditori energetici acreditați MDLPA' },
      { label: 'Statut', value: 'în vigoare, republicată în M. Of. 868/23.09.2020' },
    ],
    officialUrl:
      'https://www.universuljuridic.ro/legea-nr-372-2005-privind-performanta-energetica-a-cladirilor-republicare-m-of-nr-868-23-09-2020/',
    relevance: ['certificate', 'renovation'],
  },
  {
    key: 'mc001_2022',
    title: 'Metodologia Mc001-2022 (metodologia de calcul CPE și intervalele de clasă)',
    shortName: 'Mc001-2022',
    summary:
      'Metodologia de calcul al performanței energetice a clădirilor stă la baza fiecărui CPE românesc. Ediția din 2006 (Ordin MTCT 157/2007) avea trei părți: anvelopa, instalațiile și auditul cu certificatul. A fost înlocuită de Mc001-2022, în vigoare parțial din martie 2023 și integral din iulie 2023. Noua metodologie clasează clădirile de la A+ la G după consumul anual specific de energie primară: A+ până la 56 kWh/m² pe an, A până la 78, B până la 154, C până la 238, D până la 323, E până la 404, F până la 484, G peste 484. În vigoare.',
    obligations: [
      'Clasele CPE urmează intervalele Mc001-2022 pentru energia primară specifică totală.',
      'Certificatul arată și indicatorul de emisii de CO2 și ponderea energiei regenerabile.',
      'Auditurile energetice pentru renovările finanțate urmează aceeași metodologie.',
      'Cerințele minime de performanță diferă după funcțiunea clădirii (rezidențial, birouri, învățământ, sănătate, comerț).',
    ],
    thresholds: [
      { label: 'Scară', value: 'A+ până la G (A+ până la 56, G peste 484 kWh/m² pe an)' },
      { label: 'Clasa B', value: '78,1 până la 154 kWh/m² pe an' },
      { label: 'Clasa E', value: '323,1 până la 404 kWh/m² pe an' },
      { label: 'Statut', value: 'în vigoare integral din iulie 2023' },
    ],
    officialUrl: 'https://www.avest.ro/blog/?interpretare-date-certificat-energetic-exemplu-calcul-',
    relevance: ['certificate', 'renovation'],
  },
  {
    key: 'legea_238',
    title: 'Legea nr. 238/2024 (cod unic de înregistrare și registru național CPE)',
    shortName: 'Legea 238/2024',
    summary:
      'Legea 238/2024 modifică Legea 372/2005 și a fost publicată în Monitorul Oficial nr. 714 din 22 iulie 2024. Creează Registrul național al certificatelor de performanță energetică, administrat de MDLPA. Fiecare certificat trebuie transmis electronic către registru și trebuie să poarte un cod unic de înregistrare de la minister. Certificatele emise fără codul unic sunt nule de drept. Registrul include o secțiune publică în care deținătorii pot verifica autenticitatea unui certificat. În vigoare.',
    obligations: [
      'Fiecare CPE trebuie încărcat electronic în registrul național de la MDLPA.',
      'Certificatele trebuie să folosească modelul oficial cu un cod unic de identificare.',
      'Un certificat emis fără codul unic este nul de drept.',
      'Registrul trebuie să includă o verificare publică de autenticitate pentru deținătorii de certificate.',
    ],
    thresholds: [
      { label: 'Publicată', value: 'M. Of. nr. 714 din 22 iulie 2024' },
      { label: 'Operatorul registrului', value: 'MDLPA (Ministerul Dezvoltării, Lucrărilor Publice și Administrației)' },
      { label: 'Statut', value: 'în vigoare' },
    ],
    officialUrl: 'https://legislatie.just.ro/Public/DetaliiDocument/285769',
    relevance: ['certificate'],
  },
  {
    key: 'epbd_2024',
    title: 'EPBD refăcută, Directiva (UE) 2024/1275, inclusiv baza de date națională din Articolul 22',
    shortName: 'EPBD 2024/1275',
    summary:
      'Directiva refăcută privind performanța energetică a clădirilor (UE) 2024/1275 se aplică direct României, ca cadru european pentru CPE. Certificatele trebuie să treacă la o scară închisă de la A la G până la 29 mai 2026, cu A pentru clădirile cu emisii zero și G pentru cel mai slab parc. Articolul 22 obligă fiecare stat membru să înființeze o bază de date națională pentru performanța energetică a clădirilor, cu date despre certificate și inspecții, care alimentează Observatorul UE al parcului de clădiri. Statele membre trebuie să reducă consumul mediu de energie primară al parcului rezidențial cu cel puțin 16 la sută până în 2030 și cu 20 până la 22 la sută până în 2035, 55 la sută din reducere venind din clădirile cu cele mai slabe performanțe. În vigoare la nivel UE; România trebuie încă să finalizeze transpunerea națională și o bază de date publică la nivel de clădire.',
    obligations: [
      'Scară închisă de certificate de la A la G până la 29 mai 2026 (A = emisii zero, G = cel mai slab parc).',
      'Articolul 22: o bază de date națională pentru performanța energetică a clădirilor.',
      'Parcul rezidențial: minus 16 la sută energie primară medie până în 2030.',
      '55 la sută din reducere trebuie să vină din clădirile cu cele mai slabe performanțe.',
    ],
    thresholds: [
      { label: 'Țintă 2030', value: 'minus 16 la sută energie primară rezidențială medie' },
      { label: 'Țintă 2035', value: 'minus 20 până la 22 la sută' },
      { label: 'Baza de date', value: 'obligația de bază națională CPE din Articolul 22' },
      { label: 'Statut', value: 'în vigoare la nivel UE, baza de date românească nu este încă publică' },
    ],
    officialUrl:
      'https://energy.ec.europa.eu/topics/energy-efficiency/energy-efficient-buildings/energy-performance-buildings-directive_en',
    relevance: ['certificate', 'renovation', 'heatwave'],
  },
  {
    key: 'casa_eficienta',
    title: 'Casa Eficientă Energetic (program național de finanțare pentru eficiență energetică, AFM)',
    shortName: 'Casa Eficientă Energetic',
    summary:
      'Casa Eficientă Energetic este programul național de finanțare pentru renovarea energetică a caselor unifamiliale, administrat de Administrația Fondului pentru Mediu (AFM). Ediția 2020 rambursa 60 la sută din costurile eligibile, până la 15.000 de euro (circa 70.000 de lei), cu un buget de 430 de milioane de lei pentru aproximativ 9.000 de proprietari; locuința trebuia să câștige cel puțin o clasă energetică, iar lucrările se terminau în 18 luni. Înscrierile la acea ediție sunt închise. Relansarea din 2026 funcționează cu un voucher de până la 75.000 de lei (circa 15.000 de euro) și un buget de 600 de milioane de lei, iar pachetul de lucrări trebuie să îmbunătățească locuința cu cel puțin două clase energetice. Lucrări eligibile: izolarea pereților și a acoperișului, ferestre, pompe de căldură, centrale în condensare, ventilație cu recuperare de căldură. În vigoare, cu sesiuni.',
    obligations: [
      'Solicitantul trebuie să dețină casa unifamilială și să aibă taxele locale plătite.',
      'Un audit energetic realizat de un auditor acreditat este obligatoriu înainte de lucrări.',
      'Pachetul de lucrări trebuie să îmbunătățească locuința cu cel puțin o clasă energetică (ediția 2020) sau două clase (programul cu voucher 2026).',
      'Lucrările trebuie finalizate, iar dosarul de rambursare depus în 18 luni.',
    ],
    thresholds: [
      { label: 'Finanțare 2020', value: '60 la sută din costurile eligibile, maximum 15.000 de euro (circa 70.000 de lei)' },
      { label: 'Voucher 2026', value: 'până la 75.000 de lei, buget 600 de milioane de lei' },
      { label: 'Audit', value: '1.000 până la 2.500 de lei, deductibil din finanțare' },
      { label: 'Statut', value: 'în vigoare; ediția 2020 închisă, relansare 2026 conform surselor secundare' },
    ],
    officialUrl: 'https://www.afm.ro/casa_eficienta_energetic.php',
    relevance: ['renovation', 'funding'],
  },
  {
    key: 'casa_verde',
    title: 'Casa Verde Fotovoltaice (finanțări pentru fotovoltaice rezidențiale, AFM)',
    shortName: 'Casa Verde Fotovoltaice',
    summary:
      'Casa Verde Fotovoltaice finanțează sisteme fotovoltaice montate pe acoperiș pentru gospodării, prin AFM, care plătește direct instalatorul validat. Ediția 2019 acorda până la 20.000 de lei. Ediția 2024 (Ordin AFM 2.045/2024) acorda până la 30.000 de lei, inclusiv o baterie de stocare, cu o contribuție proprie de minimum 3.000 de lei, un buget de circa 2 miliarde de lei și 65.996 de dosare aprobate; beneficiarii trebuie să devină prosumatori. Sesiunea 2025 a fost suspendată. Bugetul AFM pentru 2026 finanțează doar stocarea în baterii pentru prosumatorii existenți (400 de milioane de lei, ghid în consultare din 18 august 2026); nu este deschisă o nouă sesiune pentru panouri. Parțial în vigoare: sesiunile pentru panouri sunt închise, linia pentru baterii este planificată.',
    obligations: [
      'Solicitantul trebuie să fie persoană fizică, să dețină locuința și să nu aibă datorii la bugetul de stat sau local.',
      'Montajul se face doar prin instalatori validați de AFM.',
      'Beneficiarul trebuie să devină prosumator, cu contract de furnizare.',
      'O singură finanțare pe adresă; echipamentele trebuie să fie noi.',
    ],
    thresholds: [
      { label: 'Finanțare 2024', value: 'până la 30.000 de lei, inclusiv baterie; contribuție proprie 3.000 de lei' },
      { label: 'Buget 2026', value: '400 de milioane de lei, doar baterii, stocare minimum 12 kWh (ghid în variantă de proiect)' },
      { label: 'Statut', value: 'sesiunile pentru panouri închise din 2025; linia pentru baterii planificată pentru toamna 2026' },
    ],
    officialUrl:
      'https://solutiiverzi.ro/stiri-energie/casa-verde-fotovoltaice-2026-statut-program-subventie-si-conditii/',
    relevance: ['renovation', 'funding'],
  },
  {
    key: 'valul_renovarii',
    title: 'PNRR Componenta 5, Valul Renovării (finanțări pentru renovarea blocurilor de locuințe)',
    shortName: 'PNRR Valul Renovării',
    summary:
      'Valul Renovării din planul de redresare al României (PNRR, Componenta 5) finanțează renovarea energetică moderată și profundă a clădirilor rezidențiale multifamiliale, la cererea municipalităților sau a asociațiilor de proprietari. Alocarea pentru Operațiunea A.3 este de 670 de milioane de euro. Proiectele trebuie să reducă consumul anual specific de energie pentru încălzire cu cel puțin 50 la sută și energia primară cu cel puțin 30 la sută (renovare moderată) sau cel puțin 60 la sută (renovare profundă). Lucrările trebuie finalizate până la 30 iunie 2026. Pentru blocurile din județul Tulcea aceasta este principala sursă de finanțare publică, deoarece Casa Eficientă Energetic acoperă doar casele unifamiliale. În vigoare, cu implementare până la 30 iunie 2026.',
    obligations: [
      'Proiectele vizează clădiri rezidențiale multifamiliale, depuse de autorități locale sau asociații.',
      'Reducere de minimum 50 la sută a energiei anuale specifice pentru încălzire, pe clădire.',
      'Reducere a energiei primare de minimum 30 la sută (moderată) sau 60 la sută (profundă).',
      'Implementarea tuturor activităților până la 30 iunie 2026.',
    ],
    thresholds: [
      { label: 'Alocare', value: '670 de milioane de euro (Operațiunea A.3)' },
      { label: 'Renovare profundă', value: 'reducere a energiei primare de cel puțin 60 la sută' },
      { label: 'Termen limită', value: '30 iunie 2026' },
      { label: 'Statut', value: 'în vigoare, orizont PNRR' },
    ],
    officialUrl: 'https://legislatie.just.ro/Public/DetaliiDocumentAfis/253267',
    relevance: ['renovation', 'funding'],
  },
  {
    key: 'legea_169',
    title: 'Legea nr. 169/2026, Codul amenajării teritoriului, urbanismului și construcțiilor (noul cod al construcțiilor și registrul național)',
    shortName: 'Legea 169/2026',
    summary:
      'Legea 169/2026 este noul cod românesc pentru amenajarea teritoriului, urbanism și construcții, publicată în Monitorul Oficial nr. 661 și în vigoare din 2026. Creează Registrul Național al Construcțiilor, registrul digital național al construcțiilor, și cinci registre profesionale publice online, inclusiv registrul auditorilor energetici. Codul păstrează performanța energetică ca cerință fundamentală (art. 401-402), cu trimitere la Legea 372/2005 și metodologia Mc001, și mută autorizarea și recepțiile pe platforme digitale cu formate GIS. În vigoare.',
    obligations: [
      'Fiecare construcție finalizată trebuie înregistrată în Registrul Național al Construcțiilor.',
      'Recepția, cartea tehnică și înscrierea în registru rămân obligatorii chiar și pentru lucrările notificate.',
      'Registrele publice online acoperă auditori energetici, experți tehnici, verificatori de proiecte și diriginți de șantier.',
      'Performanța energetică rămâne o cerință fundamentală a construcțiilor conform Legii 372/2005.',
    ],
    thresholds: [
      { label: 'Publicată', value: 'M. Of. nr. 661 (2026)' },
      { label: 'Registru', value: 'Registrul Național al Construcțiilor' },
      { label: 'Statut', value: 'în vigoare din 2026, legislația secundară încă se emite' },
    ],
    officialUrl: 'https://verificatori.ro/legislatie/legea-169-2026-cod-urbanism-monitorul-oficial-661.pdf',
    relevance: ['certificate', 'renovation'],
  },
  {
    key: 'canicula_anm',
    title: 'Canicula în Dobrogea (avertizările ANM de caniculă și vara tulceană)',
    shortName: 'Canicula ANM',
    summary:
      'Județul Tulcea se află între Delta Dunării și Marea Neagră, într-un climat pontic temperat semiarid. Verile sunt lungi, călduroase și uscate: circa 142 de zile de vară la Tulcea, în medie 2.250 de ore de soare pe an și precipitații de doar 350 până la 450 mm. Serviciul meteorologic național ANM emite coduri galbene, portocalii și roșii de caniculă când maximele depășesc aproximativ 35 de grade C, cu disconfort termic ridicat. La sfârșitul lunii iunie 2026, Tulcea era sub cod portocaliu, cu până la 38 de grade C în interiorul județului și nopți tropicale în Deltă; maximele din iulie ajung frecvent la 32 până la 38 de grade C, cu minime nocturne de 24 până la 25 de grade C. Zonele de coastă beneficiază de briza mării, dar locuințele fără umbrire se supraîncălzesc săptămâni la rând. Context, nu o reglementare obligatorie.',
    obligations: [
      'Codurile ANM de caniculă (galben, portocaliu, roșu) declanșează recomandări de sănătate publică.',
      'Nopțile tropicale de peste 20 de grade C reduc beneficiul ventilației nocturne lângă coastă.',
      'Nicio obligație legală pentru proprietari; confortul de vară ține de proiectare și renovare.',
    ],
    thresholds: [
      { label: 'Zile de vară', value: 'circa 142 pe an la Tulcea' },
      { label: 'Soare', value: '2.250 de ore pe an în medie, până la 2.600' },
      { label: 'Maxime de caniculă', value: 'până la 38 de grade C în interiorul județului, 32 de grade C în Deltă (iunie 2026)' },
    ],
    officialUrl:
      'https://www.tlnews.ro/tulcea-intra-sub-cod-portocaliu-de-canicula-temperaturi-de-pana-la-38-de-grade-in-judet-si-nopti-tropicale-in-delta-dunarii/',
    relevance: ['heatwave'],
  },
];
