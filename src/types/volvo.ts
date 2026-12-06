export type VolvoModel = '850' | 'S70' | 'V70' | 'C70';

export type UserRole = 'Gast' | 'Lid' | 'Geverifieerde eigenaar' | 'Moderator';

export type VerificationLevel = 1 | 2 | 3;

export type MotorType = 'Turbo (HPT)' | 'Turbo (LPT)' | 'Atmosferisch' | 'Diesel (TDI)';

export type Aandrijving = 'FWD' | 'AWD';

export type SpecialeEditie = 'T-5R' | 'R' | 'T5' | 'AWD / Cross Country' | 'Classic';

export type TransmissieType = 'Handgeschakeld (5-bak)' | 'Automaat (4-traps)' | 'Automaat (5-traps)';

export type RdwColor =
  | 'BLAUW'
  | 'ROOD'
  | 'ZWART'
  | 'GRIJS'
  | 'GROEN'
  | 'WIT'
  | 'GEEL'
  | 'ORANJE'
  | 'BRUIN'
  | 'PAARS'
  | 'BEIGE'
  | 'DIVERSEN';

export interface P80ColorInfo {
  code: string;
  naam: string;
  hex: string;
  rdwKleur: RdwColor;
  beschrijving: string;
  populairOp?: string;
}

export interface RdwKleurStat {
  rdwKleur: RdwColor;
  naam: string;
  hex: string;
  totaal: number;
  metApk: number;
  zonderApk: number;
  percentage: number;
  p80Kleuren: P80ColorInfo[];
}

export interface RdwP80Stats {
  peildatum: string;
  totaalGeregistreerd: number;
  totaalMetApk: number;
  totaalZonderApk: number;
  overlevingsPercentage: number;
  modellen: {
    model: VolvoModel;
    totaal: number;
    metApk: number;
    zonderApk: number;
    percentage: number;
  }[];
  specialeVersies: {
    naam: string;
    code: string;
    totaal: number;
    metApk: number;
    percentage: number;
  }[];
  kleuren?: RdwKleurStat[];
}

export interface RdwRegisterVehicle {
  kenteken: string;
  cleanKenteken: string;
  model: VolvoModel;
  handelsbenaming: string;
  carrosserie: string;
  bouwjaar: number;
  datumEersteToelating: string;
  eersteKleur: string;
  kleurLabel: string;
  kleurHex: string;
  cilinderinhoud: number | null;
  aantalCilinders: number | null;
  apkGeldigTot: string;
  apkVervaldatumRaw: string;
  apkIsGeldig: boolean;
  isOrigineelNL: boolean;
}

export interface RdwRegisterFilters {
  q?: string;
  model?: string;
  carrosserie?: string;
  apk?: string;
  kleur?: string;
  motor?: string;
  bouwjaarVan?: string;
  bouwjaarTot?: string;
  herkomst?: string;
  sort?: string;
}

export interface RdwRegisterResponse {
  bron: 'rdw_live' | 'lokaal_fallback';
  totaal: number;
  metApk: number;
  zonderApk: number;
  page: number;
  limit: number;
  totalPages: number;
  vehicles: RdwRegisterVehicle[];
}

export interface RDWVoertuigGegevens {
  datumEersteToelating: string;
  datumEersteTenaamstellingInNL: string;
  aantalCilinders: number;
  cilinderinhoud: string;
  massaRijklaar: number;
  vermogenKw: number;
  vermogenPk: number;
  wielbasis: number;
  inrichting: string;
  handelsbenaming: string;
  aantalDeuren: number;
}

export interface Statistieken {
  bekendeEigenaren: number;
  aantalFotos: number;
  aantalOnderhoud: number;
  aantalModificaties: number;
  aantalVerhalen: number;
  aantalDocumenten: number;
}

export interface VolvoCar {
  kenteken: string; // bv. "AB-12-CD"
  cleanKenteken: string; // bv. "AB12CD"
  model: VolvoModel;
  generatie: string;
  uitvoering: string;
  bouwjaar: number;
  kleur: string;
  kleurcode?: string;
  rdwKleur?: RdwColor | string;
  p80KleurCode?: string;
  isRdwRegisterOnly?: boolean;
  motor: string;
  motorcode?: string;
  motorType: MotorType;
  aandrijving: Aandrijving;
  specialeEditie?: SpecialeEditie;
  brandstof: string;
  transmissie: TransmissieType;
  apkStatus: string;
  apkGeldigTot: string;
  apkIsGeldig: boolean;
  tellerstandOordeel: 'Logisch' | 'Onlogisch' | 'Geen oordeel';
  historieScore: number; // percentage 0-100
  heroImage: string;
  rdwGegevens: RDWVoertuigGegevens;
  statistieken: Statistieken;
  volgersAantal: number;
  laatstBijgewerkt: string;
}

export interface TimelineEvent {
  id: string;
  carKenteken: string;
  jaar: number;
  datum: string;
  type: 'levering' | 'eigenaar' | 'onderhoud' | 'modificatie' | 'schade' | 'verhaal' | 'foto';
  titel: string;
  omschrijving: string;
  auteur: string;
  auteurRol?: string;
  badge?: string;
  kilometerstand?: number;
  afbeeldingen?: string[];
}

export interface FotoItem {
  id: string;
  carKenteken: string;
  jaar: number;
  datum: string;
  titel: string;
  omschrijving: string;
  url: string;
  toegevoegdDoor: string;
  tijdperk: string;
}

export interface EigenaarRecord {
  id: string;
  carKenteken: string;
  naam: string;
  periode: string;
  isHuidig: boolean;
  verificatieNiveau: VerificationLevel;
  verificatieLabel: 'Niet bevestigd' | 'Community bevestigd' | 'Geverifieerd';
  bijdragenAantal: number;
  opmerking?: string;
}

export interface OnderhoudRecord {
  id: string;
  carKenteken: string;
  datum: string;
  kilometerstand: number;
  onderdeel: 'Distributieriem' | 'Remmen' | 'Olie' | 'Automaat' | 'Airco' | 'Elektronica' | 'Onderstel' | 'Overig';
  omschrijving: string;
  heeftFactuur: boolean;
  factuurReferentie?: string;
  afbeeldingen?: string[];
  toegevoegdDoor: string;
}

export interface ModificatieRecord {
  id: string;
  carKenteken: string;
  datum: string;
  categorie: 'Motor' | 'Onderstel' | 'Remmen' | 'Interieur' | 'Exterieur' | 'Audio' | 'Elektronica';
  titel: string;
  omschrijving: string;
  afbeeldingen?: string[];
  toegevoegdDoor: string;
}

export interface SchadeRecord {
  id: string;
  carKenteken: string;
  datum: string;
  omschrijving: string;
  herstelstatus: 'Volledig hersteld' | 'Deels hersteld' | 'Onhersteld';
  afbeeldingen?: string[];
  toegevoegdDoor: string;
}

export interface VerhaalRecord {
  id: string;
  carKenteken: string;
  datum: string;
  titel: string;
  tekst: string;
  auteur: string;
  periode?: string;
  afbeeldingen?: string[];
}

export interface Melding {
  id: string;
  kenteken: string;
  autoModel: string;
  titel: string;
  bericht: string;
  tijd: string;
  type: 'eigenaar' | 'foto' | 'onderhoud' | 'bijdrage' | 'claim';
  gelezen: boolean;
}

export interface GebruikerProfiel {
  id: string;
  naam: string;
  rol: UserRole;
  lidSinds: string;
  volvosGehad: number;
  fotosToegevoegd: number;
  verhalenGeschreven: number;
  onderhoudsActies: number;
  gevolgdeKentekens: string[];
}
