import type {
  VolvoCar,
  TimelineEvent,
  FotoItem,
  EigenaarRecord,
  OnderhoudRecord,
  ModificatieRecord,
  SchadeRecord,
  VerhaalRecord,
  Melding,
  GebruikerProfiel
} from '../types/volvo.ts';

export const INITIAL_CARS: VolvoCar[] = [
  {
    kenteken: 'LS-NB-44',
    cleanKenteken: 'LSNB44',
    model: '850',
    generatie: 'P80',
    uitvoering: 'T-5R Estate (T-Gul)',
    bouwjaar: 1995,
    kleur: 'Cream Yellow (T-Gul / 607)',
    kleurcode: '#E8D26C',
    rdwKleur: 'GEEL',
    p80KleurCode: '607',
    isRdwRegisterOnly: false,
    motor: '2.3 B5234T5 5-cilinder Turbo (240 pk)',
    motorcode: 'B5234T5',
    motorType: 'Turbo (HPT)',
    aandrijving: 'FWD',
    specialeEditie: 'T-5R',
    brandstof: 'Benzine',
    transmissie: 'Handgeschakeld (5-bak)',
    apkStatus: 'Geldig tot 18-05-2027',
    apkGeldigTot: '2027-05-18',
    apkIsGeldig: true,
    tellerstandOordeel: 'Logisch',
    historieScore: 82,
    heroImage: 'https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=1600&q=80',
    rdwGegevens: {
      datumEersteToelating: '14-04-1995',
      datumEersteTenaamstellingInNL: '14-04-1995',
      aantalCilinders: 5,
      cilinderinhoud: '2319 cc',
      massaRijklaar: 1545,
      vermogenKw: 177,
      vermogenPk: 240,
      wielbasis: 266,
      inrichting: 'Stationwagen',
      handelsbenaming: '850 T-5R 2.3 TURBO',
      aantalDeuren: 5
    },
    statistieken: {
      bekendeEigenaren: 4,
      aantalFotos: 28,
      aantalOnderhoud: 19,
      aantalModificaties: 7,
      aantalVerhalen: 4,
      aantalDocumenten: 12
    },
    volgersAantal: 64,
    laatstBijgewerkt: '2 uur geleden'
  },
  {
    kenteken: 'TJ-FD-82',
    cleanKenteken: 'TJFD82',
    model: 'V70',
    generatie: 'P80',
    uitvoering: 'R AWD Automaat',
    bouwjaar: 1998,
    kleur: 'Laser Blue Pearl (417)',
    kleurcode: '#1D4ED8',
    rdwKleur: 'BLAUW',
    p80KleurCode: '417',
    isRdwRegisterOnly: false,
    motor: '2.3 B5234T4 20V Turbo (250 pk)',
    motorcode: 'B5234T4',
    motorType: 'Turbo (HPT)',
    aandrijving: 'AWD',
    specialeEditie: 'R',
    brandstof: 'Benzine',
    transmissie: 'Automaat (4-traps)',
    apkStatus: 'Geldig tot 22-09-2026',
    apkGeldigTot: '2026-09-22',
    apkIsGeldig: true,
    tellerstandOordeel: 'Logisch',
    historieScore: 91,
    heroImage: 'https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?auto=format&fit=crop&w=1600&q=80',
    rdwGegevens: {
      datumEersteToelating: '29-05-1998',
      datumEersteTenaamstellingInNL: '29-05-1998',
      aantalCilinders: 5,
      cilinderinhoud: '2319 cc',
      massaRijklaar: 1680,
      vermogenKw: 184,
      vermogenPk: 250,
      wielbasis: 266,
      inrichting: 'Stationwagen',
      handelsbenaming: 'V70 R AWD AUTOMATIC',
      aantalDeuren: 5
    },
    statistieken: {
      bekendeEigenaren: 3,
      aantalFotos: 42,
      aantalOnderhoud: 26,
      aantalModificaties: 5,
      aantalVerhalen: 6,
      aantalDocumenten: 18
    },
    volgersAantal: 89,
    laatstBijgewerkt: 'Gisteren'
  },
  {
    kenteken: 'ZB-GR-55',
    cleanKenteken: 'ZBGR55',
    model: 'C70',
    generatie: 'P80',
    uitvoering: 'T5 Coupé GT',
    bouwjaar: 1998,
    kleur: 'Saffron Pearl (435)',
    kleurcode: '#C76E2A',
    rdwKleur: 'ORANJE',
    p80KleurCode: '435',
    isRdwRegisterOnly: false,
    motor: '2.3 B5234T3 20V Turbo (240 pk)',
    motorcode: 'B5234T3',
    motorType: 'Turbo (HPT)',
    aandrijving: 'FWD',
    specialeEditie: 'T5',
    brandstof: 'Benzine',
    transmissie: 'Handgeschakeld (5-bak)',
    apkStatus: 'Geldig tot 15-08-2026',
    apkGeldigTot: '2026-08-15',
    apkIsGeldig: true,
    tellerstandOordeel: 'Logisch',
    historieScore: 74,
    heroImage: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1600&q=80',
    rdwGegevens: {
      datumEersteToelating: '18-09-1998',
      datumEersteTenaamstellingInNL: '18-09-1998',
      aantalCilinders: 5,
      cilinderinhoud: '2319 cc',
      massaRijklaar: 1560,
      vermogenKw: 177,
      vermogenPk: 240,
      wielbasis: 266,
      inrichting: 'Coupé',
      handelsbenaming: 'C70 COUPE 2.3 T5',
      aantalDeuren: 2
    },
    statistieken: {
      bekendeEigenaren: 3,
      aantalFotos: 19,
      aantalOnderhoud: 14,
      aantalModificaties: 4,
      aantalVerhalen: 3,
      aantalDocumenten: 8
    },
    volgersAantal: 41,
    laatstBijgewerkt: '5 dagen geleden'
  },
  {
    kenteken: 'RP-TV-19',
    cleanKenteken: 'RPTV19',
    model: 'S70',
    generatie: 'P80',
    uitvoering: '2.5T Comfort Line',
    bouwjaar: 1997,
    kleur: 'Dark Olive Pearl (421)',
    kleurcode: '#14532d',
    rdwKleur: 'GROEN',
    p80KleurCode: '421',
    isRdwRegisterOnly: false,
    motor: '2.4 B5254T LPT (193 pk)',
    motorcode: 'B5254T',
    motorType: 'Turbo (LPT)',
    aandrijving: 'FWD',
    specialeEditie: 'Classic',
    brandstof: 'Benzine',
    transmissie: 'Automaat (4-traps)',
    apkStatus: 'Geldig tot 04-12-2026',
    apkGeldigTot: '2026-12-04',
    apkIsGeldig: true,
    tellerstandOordeel: 'Logisch',
    historieScore: 68,
    heroImage: 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1600&q=80',
    rdwGegevens: {
      datumEersteToelating: '23-10-1997',
      datumEersteTenaamstellingInNL: '23-10-1997',
      aantalCilinders: 5,
      cilinderinhoud: '2435 cc',
      massaRijklaar: 1465,
      vermogenKw: 142,
      vermogenPk: 193,
      wielbasis: 266,
      inrichting: 'Sedan',
      handelsbenaming: 'S70 SEDAN 2.5T AUTOMAAT',
      aantalDeuren: 4
    },
    statistieken: {
      bekendeEigenaren: 2,
      aantalFotos: 15,
      aantalOnderhoud: 11,
      aantalModificaties: 2,
      aantalVerhalen: 2,
      aantalDocumenten: 6
    },
    volgersAantal: 27,
    laatstBijgewerkt: '1 week geleden'
  },
  {
    kenteken: 'HT-PV-22',
    cleanKenteken: 'HTPV22',
    model: '850',
    generatie: 'P80',
    uitvoering: 'T5 2.0 Turbo (Schuurvondst / Project)',
    bouwjaar: 1994,
    kleur: 'Anthracite Metallic (427)',
    kleurcode: '#334155',
    rdwKleur: 'GRIJS',
    p80KleurCode: '427',
    isRdwRegisterOnly: false,
    motor: '2.0 B5204T 20V Turbo (211 pk)',
    motorcode: 'B5204T',
    motorType: 'Turbo (HPT)',
    aandrijving: 'FWD',
    specialeEditie: 'T5',
    brandstof: 'Benzine',
    transmissie: 'Handgeschakeld (5-bak)',
    apkStatus: 'APK verlopen sinds 18-04-2021 (Geschorst)',
    apkGeldigTot: '2021-04-18',
    apkIsGeldig: false,
    tellerstandOordeel: 'Logisch',
    historieScore: 54,
    heroImage: 'https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?auto=format&fit=crop&w=1600&q=80',
    rdwGegevens: {
      datumEersteToelating: '22-04-1994',
      datumEersteTenaamstellingInNL: '22-04-1994',
      aantalCilinders: 5,
      cilinderinhoud: '1984 cc',
      massaRijklaar: 1440,
      vermogenKw: 155,
      vermogenPk: 211,
      wielbasis: 266,
      inrichting: 'Stationwagen',
      handelsbenaming: '850 ESTATE 2.0 T5',
      aantalDeuren: 5
    },
    statistieken: {
      bekendeEigenaren: 2,
      aantalFotos: 8,
      aantalOnderhoud: 6,
      aantalModificaties: 1,
      aantalVerhalen: 2,
      aantalDocumenten: 3
    },
    volgersAantal: 19,
    laatstBijgewerkt: 'Gisteren'
  },
  {
    kenteken: 'PD-FB-12',
    cleanKenteken: 'PDFB12',
    model: '850',
    generatie: 'P80',
    uitvoering: '2.5 10V Comfort Line',
    bouwjaar: 1996,
    kleur: 'Silver Metallic (426)',
    kleurcode: '#94a3b8',
    rdwKleur: 'GRIJS',
    p80KleurCode: '426',
    isRdwRegisterOnly: false,
    motor: '2.5 B5252S 10V Atmosferisch (144 pk)',
    motorcode: 'B5252S',
    motorType: 'Atmosferisch',
    aandrijving: 'FWD',
    specialeEditie: 'Classic',
    brandstof: 'Benzine',
    transmissie: 'Handgeschakeld (5-bak)',
    apkStatus: 'Geldig tot 11-09-2027',
    apkGeldigTot: '2027-09-11',
    apkIsGeldig: true,
    tellerstandOordeel: 'Logisch',
    historieScore: 71,
    heroImage: 'https://images.unsplash.com/photo-1583121274602-3e2820c69888?auto=format&fit=crop&w=1600&q=80',
    rdwGegevens: {
      datumEersteToelating: '11-09-1996',
      datumEersteTenaamstellingInNL: '11-09-1996',
      aantalCilinders: 5,
      cilinderinhoud: '2435 cc',
      massaRijklaar: 1410,
      vermogenKw: 106,
      vermogenPk: 144,
      wielbasis: 266,
      inrichting: 'Stationwagen',
      handelsbenaming: '850 ESTATE 2.5 10V',
      aantalDeuren: 5
    },
    statistieken: {
      bekendeEigenaren: 2,
      aantalFotos: 12,
      aantalOnderhoud: 16,
      aantalModificaties: 0,
      aantalVerhalen: 3,
      aantalDocumenten: 7
    },
    volgersAantal: 33,
    laatstBijgewerkt: '4 dagen geleden'
  }
];

export const INITIAL_TIMELINE_EVENTS: TimelineEvent[] = [
  // LS-NB-44 (Volvo 850 T-5R)
  {
    id: 'tl-1',
    carKenteken: 'LS-NB-44',
    jaar: 1995,
    datum: '14 april 1995',
    type: 'levering',
    titel: 'Nieuw geleverd door Volvo Niham Den Haag',
    omschrijving: 'In ontvangst genomen door dhr. Van der Meer in de legendarische introductiekleur Cream Yellow (T-Gul). Uitgerust met zwarte Amaretta/lederen bekleding en 17-inch Titan velgen in antraciet.',
    auteur: 'RDW Archief',
    auteurRol: 'RDW',
    badge: 'Originele Aflevering',
    kilometerstand: 12
  },
  {
    id: 'tl-2',
    carKenteken: 'LS-NB-44',
    jaar: 1999,
    datum: '12 september 1999',
    type: 'modificatie',
    titel: 'RICA Stage 1 ECU tuning geplaatst',
    omschrijving: 'Vermogen professioneel opgeschroefd van 240 pk naar 285 pk bij RICA Engineering in Waalwijk, inclusief dyno uitdraai en certificaat.',
    auteur: 'Jan Willem (Eerste eigenaar)',
    auteurRol: 'Geverifieerde eigenaar',
    badge: 'Tuning',
    kilometerstand: 68400
  },
  {
    id: 'tl-3',
    carKenteken: 'LS-NB-44',
    jaar: 2004,
    datum: '02 juni 2004',
    type: 'eigenaar',
    titel: 'Nieuwe eigenaar: Jan de Vries',
    omschrijving: 'Overgedragen aan Volvo-liefhebber Jan de Vries te Zwolle. Auto gestald in een verwarmde garage en uitsluitend hobbymatig gereden tijdens clubritten.',
    auteur: 'Jan de Vries',
    auteurRol: 'Geverifieerde eigenaar',
    badge: 'Eigendomsoverdracht',
    kilometerstand: 134200
  },
  {
    id: 'tl-4',
    carKenteken: 'LS-NB-44',
    jaar: 2015,
    datum: '28 augustus 2015',
    type: 'onderhoud',
    titel: 'Complete motorrevisie & carrosserie conservering',
    omschrijving: 'Volledige revisie van de B5234T5 vijfcilinder: nieuwe zuigerveren, krukaslagers, klepgeleiders en originele TD04HL-15G Mitsubishi turbocharger gereviseerd door KKK Turbo Service. Factuur aanwezig.',
    auteur: 'Jan de Vries',
    auteurRol: 'Geverifieerde eigenaar',
    badge: 'Grote Revisie',
    kilometerstand: 242000
  },
  {
    id: 'tl-5',
    carKenteken: 'LS-NB-44',
    jaar: 2026,
    datum: '10 maart 2026',
    type: 'foto',
    titel: 'Nieuwe foto’s toegevoegd: Voorjaarsrit Veluwe',
    omschrijving: 'Fotoserie in de vroege lentezon. Originele Titan velgen opnieuw gecoat in de fabrieksantraciet kleur.',
    auteur: 'Robin (Huidige eigenaar)',
    auteurRol: 'Geverifieerde eigenaar',
    badge: 'Foto Update',
    kilometerstand: 278150
  },

  // TJ-FD-82 (Volvo V70 R AWD)
  {
    id: 'tl-6',
    carKenteken: 'TJ-FD-82',
    jaar: 1998,
    datum: '29 mei 1998',
    type: 'levering',
    titel: 'Nieuw afgeleverd door Volvo Broekhuis Amersfoort',
    omschrijving: 'Geleverd in het iconische Laser Blue met beige leder/alcantara interieur en blauwgestikte R-meters.',
    auteur: 'Broekhuis Archief',
    auteurRol: 'RDW',
    badge: 'Aflevering',
    kilometerstand: 18
  },
  {
    id: 'tl-7',
    carKenteken: 'TJ-FD-82',
    jaar: 2011,
    datum: '15 november 2011',
    type: 'onderhoud',
    titel: 'AWD Viscokoppeling en haakse overbrenging vernieuwd',
    omschrijving: 'Preventieve vervanging van de haakse overbrenging en huls van het AWD-systeem met OEM Volvo onderdelen.',
    auteur: 'Mark S.',
    auteurRol: 'Geverifieerde eigenaar',
    badge: 'AWD Revisie',
    kilometerstand: 189400
  },
  {
    id: 'tl-8',
    carKenteken: 'TJ-FD-82',
    jaar: 2024,
    datum: '18 juli 2024',
    type: 'verhaal',
    titel: 'Met de V70 R naar de geboorteplaats in Torslanda (Zweden)',
    omschrijving: 'Reis van 3.200 kilometer over de Øresundsbrug naar Göteborg. Auto heeft de hele rit foutloos en met het kenmerkende 5-cilinder roffelgeluid afgelegd.',
    auteur: 'Thomas K.',
    auteurRol: 'Geverifieerde eigenaar',
    badge: 'Reisverslag',
    kilometerstand: 265000
  },

  // RP-TV-19 (Volvo S70 2.5T)
  {
    id: 'tl-9',
    carKenteken: 'RP-TV-19',
    jaar: 1997,
    datum: '04 december 1997',
    type: 'levering',
    titel: 'Nieuw geleverd door Volvo Bangarage Amstelveen',
    omschrijving: 'In ontvangst genomen als directieauto. Uitgevoerd in Dark Olive Pearl met beige lederen interieur en SC-805 audiosysteem.',
    auteur: 'RDW Archief',
    auteurRol: 'RDW',
    badge: 'Nieuw Geleverd',
    kilometerstand: 15
  },
  {
    id: 'tl-10',
    carKenteken: 'RP-TV-19',
    jaar: 2021,
    datum: '12 mei 2021',
    type: 'onderhoud',
    titel: 'Grote beurt + carterventilatie revisie (PCV)',
    omschrijving: 'Preventieve vervanging van de complete olieafscheider en slangen van de 5-cilinder lagedrukturbo.',
    auteur: 'Martin de K.',
    auteurRol: 'Geverifieerde eigenaar',
    badge: 'Onderhoud',
    kilometerstand: 215400
  },

  // HT-PV-22 (Volvo 850 T5 Project / Schuurvondst)
  {
    id: 'tl-11',
    carKenteken: 'HT-PV-22',
    jaar: 1994,
    datum: '22 april 1994',
    type: 'levering',
    titel: 'Nieuw geleverd in Milaan (Italiaanse 2.0 T5 markt)',
    omschrijving: 'Geleverd als fiscaal gunstige 2.0 liter 20V Turbo met 211 pk en handgeschakelde M56 versnellingsbak.',
    auteur: 'RDW Archief',
    auteurRol: 'RDW',
    badge: 'Import'
  },
  {
    id: 'tl-12',
    carKenteken: 'HT-PV-22',
    jaar: 2021,
    datum: '18 april 2021',
    type: 'onderhoud',
    titel: 'Voertuig geschorst voor restauratieproject',
    omschrijving: 'In opslag gezet wegens overlijden vorige eigenaar. Motor loopt rond, carrosserie roestvrij, APK verlopen.',
    auteur: 'Dennis V.',
    auteurRol: 'Lid',
    badge: 'Geschorst',
    kilometerstand: 289100
  },

  // PD-FB-12 (Volvo 850 2.5 10V)
  {
    id: 'tl-13',
    carKenteken: 'PD-FB-12',
    jaar: 1996,
    datum: '11 september 1996',
    type: 'levering',
    titel: 'Nieuw geleverd door Volvo Svala Auto Haarlem',
    omschrijving: 'Geleverd in Silver Metallic met handgeschakelde 5-bak en Comfort Line pakket.',
    auteur: 'RDW Archief',
    auteurRol: 'RDW',
    badge: 'Nieuw Geleverd',
    kilometerstand: 12
  }
];

export const INITIAL_PHOTOS: FotoItem[] = [
  {
    id: 'photo-1',
    carKenteken: 'LS-NB-44',
    jaar: 1995,
    datum: '14 april 1995',
    titel: 'Aflevering Niham showroom',
    omschrijving: 'Eerste foto op de dag van aflevering met de originele blauwe handelaarsplaten.',
    url: 'https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=1200&q=80',
    toegevoegdDoor: 'Jan Willem',
    tijdperk: '1995 - Originele aflevering'
  },
  {
    id: 'photo-2',
    carKenteken: 'LS-NB-44',
    jaar: 2005,
    datum: '20 augustus 2005',
    titel: 'Clubrit Volvo 850 Club Nederland',
    omschrijving: 'Op de afsluitdijk tijdens de jubileumrit. Vers gewassen en gepolijst.',
    url: 'https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?auto=format&fit=crop&w=1200&q=80',
    toegevoegdDoor: 'Jan de Vries',
    tijdperk: '2005 - Clubritten & meetings'
  },
  {
    id: 'photo-3',
    carKenteken: 'LS-NB-44',
    jaar: 2015,
    datum: '15 september 2015',
    titel: 'Na de motorrevisie bij specialist',
    omschrijving: 'Blik onder de motorkap: schone vijfcilinder kop, nieuwe vacuümslangen en verse siliconen turboslangen.',
    url: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1200&q=80',
    toegevoegdDoor: 'Jan de Vries',
    tijdperk: '2015 - Grote revisie'
  },
  {
    id: 'photo-4',
    carKenteken: 'LS-NB-44',
    jaar: 2026,
    datum: '10 maart 2026',
    titel: 'Huidige staat 2026',
    omschrijving: 'Gefotografeerd op de Veluwe in ochtendlicht. Zeldzame verschijning op de Nederlandse wegen.',
    url: 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1200&q=80',
    toegevoegdDoor: 'Robin',
    tijdperk: '2026 - Huidige staat'
  },

  // Foto's TJ-FD-82
  {
    id: 'photo-5',
    carKenteken: 'TJ-FD-82',
    jaar: 1998,
    datum: '29 mei 1998',
    titel: 'Fabrieksfoto Laser Blue V70 R',
    omschrijving: 'In de showroom te Amersfoort, nog zonder kentekenplaten.',
    url: 'https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?auto=format&fit=crop&w=1200&q=80',
    toegevoegdDoor: 'Broekhuis Archief',
    tijdperk: '1998 - Nieuwstaat'
  },
  {
    id: 'photo-6',
    carKenteken: 'TJ-FD-82',
    jaar: 2024,
    datum: '22 juli 2024',
    titel: 'V70 R voor het Volvo Museum in Torslanda',
    omschrijving: 'Voor het hoofdkantoor van Volvo Cars in Zweden.',
    url: 'https://images.unsplash.com/photo-1583121274602-3e2820c69888?auto=format&fit=crop&w=1200&q=80',
    toegevoegdDoor: 'Thomas K.',
    tijdperk: '2024 - Zweden reis'
  },

  // Foto ZB-GR-55 (C70 T5 Saffron)
  {
    id: 'photo-7',
    carKenteken: 'ZB-GR-55',
    jaar: 2025,
    datum: '14 juni 2025',
    titel: 'C70 T5 Coupé in Saffron Pearl bij zonsondergang',
    omschrijving: 'Originele Propus C 17-inch driedelige BBS velgen na restauratie.',
    url: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1200&q=80',
    toegevoegdDoor: 'Sander M.',
    tijdperk: '2025 - Zomerrit'
  },

  // Foto RP-TV-19 (S70 2.5T)
  {
    id: 'photo-8',
    carKenteken: 'RP-TV-19',
    jaar: 2024,
    datum: '09 september 2024',
    titel: 'S70 2.5T in Dark Olive Pearl',
    omschrijving: 'Klassieke P80 sedan in originele staat.',
    url: 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1200&q=80',
    toegevoegdDoor: 'Martin de K.',
    tijdperk: '2024 - Huidige staat'
  }
];

export const INITIAL_OWNERS: EigenaarRecord[] = [
  // LS-NB-44
  {
    id: 'own-1',
    carKenteken: 'LS-NB-44',
    naam: 'Dhr. J.W. van der Meer',
    periode: '1995 - 2004',
    isHuidig: false,
    verificatieNiveau: 3,
    verificatieLabel: 'Geverifieerd',
    bijdragenAantal: 8,
    opmerking: 'Eerste eigenaar. Aankoopfactuur en originele garantiekaart geverifieerd via Niham archief.'
  },
  {
    id: 'own-2',
    carKenteken: 'LS-NB-44',
    naam: 'Jan de Vries',
    periode: '2004 - 2018',
    isHuidig: false,
    verificatieNiveau: 3,
    verificatieLabel: 'Geverifieerd',
    bijdragenAantal: 24,
    opmerking: '14 jaar met veel zorg bereden. Heeft de complete motorrevisie van 2015 gedocumenteerd.'
  },
  {
    id: 'own-3',
    carKenteken: 'LS-NB-44',
    naam: 'Pieter Kampinga',
    periode: '2018 - 2023',
    isHuidig: false,
    verificatieNiveau: 2,
    verificatieLabel: 'Community bevestigd',
    bijdragenAantal: 6,
    opmerking: 'Bekend binnen de Volvo 850 Club. Heeft de Titan velgen laten herstellen.'
  },
  {
    id: 'own-4',
    carKenteken: 'LS-NB-44',
    naam: 'Robin (Huidige eigenaar)',
    periode: '2023 - heden',
    isHuidig: true,
    verificatieNiveau: 3,
    verificatieLabel: 'Geverifieerd',
    bijdragenAantal: 17,
    opmerking: 'Eigenaar van het kentekenbewijs deel 1A/1B en huidige beheerder van deze pagina.'
  },

  // TJ-FD-82
  {
    id: 'own-5',
    carKenteken: 'TJ-FD-82',
    naam: 'Autobedrijf Broekhuis Directie',
    periode: '1998 - 2001',
    isHuidig: false,
    verificatieNiveau: 3,
    verificatieLabel: 'Geverifieerd',
    bijdragenAantal: 4
  },
  {
    id: 'own-6',
    carKenteken: 'TJ-FD-82',
    naam: 'Mark Schouten',
    periode: '2001 - 2019',
    isHuidig: false,
    verificatieNiveau: 3,
    verificatieLabel: 'Geverifieerd',
    bijdragenAantal: 19
  },
  {
    id: 'own-7',
    carKenteken: 'TJ-FD-82',
    naam: 'Thomas K. (Huidige eigenaar)',
    periode: '2019 - heden',
    isHuidig: true,
    verificatieNiveau: 3,
    verificatieLabel: 'Geverifieerd',
    bijdragenAantal: 15
  },

  // RP-TV-19 (Volvo S70)
  {
    id: 'own-8',
    carKenteken: 'RP-TV-19',
    naam: 'Directie B.V. Amstelveen',
    periode: '1997 - 2009',
    isHuidig: false,
    verificatieNiveau: 2,
    verificatieLabel: 'Community bevestigd',
    bijdragenAantal: 4
  },
  {
    id: 'own-9',
    carKenteken: 'RP-TV-19',
    naam: 'Martin de K.',
    periode: '2009 - heden',
    isHuidig: true,
    verificatieNiveau: 3,
    verificatieLabel: 'Geverifieerd',
    bijdragenAantal: 16
  }
];

export const INITIAL_MAINTENANCE: OnderhoudRecord[] = [
  // LS-NB-44
  {
    id: 'maint-1',
    carKenteken: 'LS-NB-44',
    datum: '14 mei 2025',
    kilometerstand: 274300,
    onderdeel: 'Distributieriem',
    omschrijving: 'Distributieset compleet vervangen inclusief waterpomp, spanrol, multiriem en krukaskeerring. OEM Volvo onderdelen gebruikt.',
    heeftFactuur: true,
    factuurReferentie: 'Factuur #2025-0819 Volvobeurt Utrecht (€ 1.140,-)',
    toegevoegdDoor: 'Robin'
  },
  {
    id: 'maint-2',
    carKenteken: 'LS-NB-44',
    datum: '02 november 2024',
    kilometerstand: 268900,
    onderdeel: 'Remmen',
    omschrijving: 'Rondom nieuwe geventileerde remschijven (302mm voorzijde) en Ferodo DS2500 remblokken. Remvloeistof ververst (DOT 5.1).',
    heeftFactuur: true,
    factuurReferentie: 'Factuur #2024-1142 (€ 680,-)',
    toegevoegdDoor: 'Robin'
  },
  {
    id: 'maint-3',
    carKenteken: 'LS-NB-44',
    datum: '18 april 2024',
    kilometerstand: 262100,
    onderdeel: 'Olie',
    omschrijving: 'Kleine beurt: Castrol Edge 10W60 volsynthetische olie, Mann oliefilter en nieuw carterpan ringetje.',
    heeftFactuur: true,
    factuurReferentie: 'Aankoopbon Brezan (€ 115,-)',
    toegevoegdDoor: 'Robin'
  },
  {
    id: 'maint-4',
    carKenteken: 'LS-NB-44',
    datum: '12 juni 2021',
    kilometerstand: 254800,
    onderdeel: 'Airco',
    omschrijving: 'Verdamper vervangen (dashboard uitgebouwd) en aircosysteem opnieuw afgevuld met R134a. IJskoud werkend.',
    heeftFactuur: true,
    factuurReferentie: 'Factuur #2021-391 AircoSpecialist Apeldoorn (€ 950,-)',
    toegevoegdDoor: 'Pieter Kampinga'
  },
  {
    id: 'maint-5',
    carKenteken: 'LS-NB-44',
    datum: '28 augustus 2015',
    kilometerstand: 242000,
    onderdeel: 'Overig',
    omschrijving: 'Volledige motorrevisie vijfcilinder: hoonwerk cilinders, nieuwe lagers, kleppen geslepen, carterventilatie (PCV) compleet vernieuwd.',
    heeftFactuur: true,
    factuurReferentie: 'Factuur #2015-8812 Motorenrevisie De Jong (€ 4.250,-)',
    toegevoegdDoor: 'Jan de Vries'
  }
];

export const INITIAL_MODS: ModificatieRecord[] = [
  {
    id: 'mod-1',
    carKenteken: 'LS-NB-44',
    datum: '12 september 1999',
    categorie: 'Motor',
    titel: 'RICA Stage 1 ECU Software',
    omschrijving: 'Veilige optimalisatie van turbodruk en brandstofinjectie. Vermogen 240 pk -> 285 pk, koppel 330 Nm -> 390 Nm.',
    toegevoegdDoor: 'Jan Willem'
  },
  {
    id: 'mod-2',
    carKenteken: 'LS-NB-44',
    datum: '05 mei 2006',
    categorie: 'Onderstel',
    titel: 'Koni FSD Schokdempers & Eibach veren',
    omschrijving: 'Subtiele verlaging van 25mm voor een strakkere wegligging met behoud van het klassieke veercomfort op de snelweg.',
    toegevoegdDoor: 'Jan de Vries'
  },
  {
    id: 'mod-3',
    carKenteken: 'LS-NB-44',
    datum: '14 oktober 2016',
    categorie: 'Remmen',
    titel: '302mm V70 R Remklauwhouders',
    omschrijving: 'Conversie van standaard 280mm naar 302mm schijven met originele Volvo R klauwhouders. Betere remkracht vanaf hoge snelheden.',
    toegevoegdDoor: 'Jan de Vries'
  },
  {
    id: 'mod-4',
    carKenteken: 'LS-NB-44',
    datum: '03 juni 2023',
    categorie: 'Audio',
    titel: 'SC-805 Bluetooth module retrofit',
    omschrijving: 'Onzichtbare bluetooth module aangesloten op de CD-wisselaar poort van de originele SC-805 radio. Behoud van de OEM look.',
    toegevoegdDoor: 'Robin'
  }
];

export const INITIAL_DAMAGES: SchadeRecord[] = [
  {
    id: 'dmg-1',
    carKenteken: 'LS-NB-44',
    datum: '18 november 2008',
    omschrijving: 'Lichte parkeerschade linksachter op de bumperhoek door uitparkerend voertuig.',
    herstelstatus: 'Volledig hersteld',
    toegevoegdDoor: 'Jan de Vries'
  }
];

export const INITIAL_STORIES: VerhaalRecord[] = [
  {
    id: 'story-1',
    carKenteken: 'LS-NB-44',
    datum: '14 februari 2026',
    titel: 'Met deze T-5R naar Zweden gereden voor het 30-jarig jubileum',
    tekst: 'Dertig jaar nadat de 850 T-5R in Genk van de band rolde, hebben we de auto meegenomen naar het jaarlijkse VROM-treffen in Zweden. Over de Duitse Autobahn voelde de auto zich nog altijd thuis op de linkerbaan. Overal waar je parkeert steken Volvo-fans hun duim op bij het zien van de Cream Yellow lak.',
    auteur: 'Robin (Huidige eigenaar)',
    periode: '2023 - heden'
  },
  {
    id: 'story-2',
    carKenteken: 'LS-NB-44',
    datum: '12 maart 2012',
    titel: 'Deze auto was veertien jaar het familietrots',
    tekst: 'Als kind zat ik achterin toen mijn vader deze gele 850 kocht. Iedere zomervakantie ging hij volgepakt met dakkoffer mee naar Zuid-Frankrijk. Nooit liet de vijfcilinder ons in de steek. Geweldig om te zien dat de auto via P80 Legacy nu bewaard blijft voor de toekomst.',
    auteur: 'Vincent de Vries (Zoon van Jan)',
    periode: '2004 - 2018'
  }
];

export const INITIAL_NOTIFICATIONS: Melding[] = [
  {
    id: 'notif-1',
    kenteken: 'LS-NB-44',
    autoModel: 'Volvo 850 T-5R',
    titel: 'Nieuwe foto’s toegevoegd',
    bericht: 'Eigenaar Robin heeft 4 nieuwe foto’s van de Voorjaarsrit Veluwe toegevoegd.',
    tijd: '2 uur geleden',
    type: 'foto',
    gelezen: false
  },
  {
    id: 'notif-2',
    kenteken: 'TJ-FD-82',
    autoModel: 'Volvo V70 R AWD',
    titel: 'Nieuwe onderhoudsactie geregistreerd',
    bericht: 'Grote beurt en preventieve Haldex controle toegevoegd inclusief factuur.',
    tijd: 'Gisteren',
    type: 'onderhoud',
    gelezen: false
  },
  {
    id: 'notif-3',
    kenteken: 'RP-TV-19',
    autoModel: 'Volvo S70 2.5T Comfort Line',
    titel: 'Claim bevestigd',
    bericht: 'Eigendomsclaim voor Martin de K. is succesvol geverifieerd (Niveau 3: Geverifieerd).',
    tijd: '3 dagen geleden',
    type: 'claim',
    gelezen: true
  },
  {
    id: 'notif-4',
    kenteken: 'ZB-GR-55',
    autoModel: 'Volvo C70 T5 Coupé',
    titel: 'Nieuw verhaal geplaatst',
    bericht: 'Oud-eigenaar heeft herinneringen over de aankoop in 1998 gedeeld.',
    tijd: '5 dagen geleden',
    type: 'bijdrage',
    gelezen: true
  }
];

export const INITIAL_USER_PROFILE: GebruikerProfiel = {
  id: 'user-robin',
  naam: 'Robin',
  rol: 'Geverifieerde eigenaar',
  lidSinds: '2026',
  volvosGehad: 3,
  fotosToegevoegd: 28,
  verhalenGeschreven: 11,
  onderhoudsActies: 47,
  gevolgdeKentekens: ['LS-NB-44', 'TJ-FD-82', 'RP-TV-19', 'ZB-GR-55']
};
