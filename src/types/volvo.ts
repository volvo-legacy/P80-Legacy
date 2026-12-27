export type VolvoModel = '850' | 'S70' | 'V70' | 'C70';

export type UserRole = 'Gast' | 'Lid' | 'Geverifieerde eigenaar' | 'Moderator';

export type VerificationLevel = 1 | 2 | 3;

export type MotorType = 'Turbo (HPT)' | 'Turbo (LPT)' | 'Atmosferisch' | 'Diesel (TDI)';

export type Aandrijving = 'FWD' | 'AWD';

export type SpecialeEditie = 'T-5R' | 'R' | 'T5' | 'AWD / Cross Country' | 'Classic';

export type TransmissieType =
  | 'Handgeschakeld (5-bak)'
  | 'Handgeschakeld (6-bak)'
  | 'Automaat (4-traps)'
  | 'Automaat (5-traps)'
  | 'Automaat (6-traps)'
  | 'Niet geregistreerd';

export type RdwColor =
  | 'BLAUW'
  | 'ROOD'
  | 'ZWART'
  | 'GRIJS'
  | 'GROEN'
  | 'WIT'
  | 'GEEL'
  | 'SAFFRAAN'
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
  modellen: VolvoModel[];
  jaren: [number, number];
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
  uitvoering?: string;
  specialeEditie?: SpecialeEditie;
  carrosserie: string;
  motorLabel: string;
  transmissie: 'HANDGESCHAKELD' | 'AUTOMAAT' | 'ONBEKEND';
  transmissieLabel: string;
  bouwjaar: number;
  datumEersteToelating: string;
  eersteKleur: string;
  p80KleurCode?: string;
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
  transmissie?: string;
  editie?: string;
  bouwjaarVan?: string;
  bouwjaarTot?: string;
  herkomst?: string;
  sort?: string;
  excludePlates?: string[];
  onlyPlates?: string[];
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
  datumTenaamstelling?: string;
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

export interface VehicleSpecsDraft {
  model: VolvoModel;
  carrosserie: 'Sedan' | 'Stationwagen' | 'Coupé' | 'Cabriolet';
  bouwjaar: number;
  uitvoering: string;
  specialeEditie: SpecialeEditie;
  motor: string;
  motorcode?: string;
  motorType: MotorType;
  vermogenPk?: number;
  cilinderinhoudCc?: number;
  aantalCilinders?: number;
  brandstof: string;
  transmissie: TransmissieType;
  aandrijving: Aandrijving;
  colorMode: 'keep' | 'oem' | 'custom';
  p80KleurCode?: string;
  customKleurNaam?: string;
  customRdwKleur?: RdwColor;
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
  specsGeverifieerdDoorEigenaar?: boolean;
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
  type:
    | 'levering'
    | 'eigenaar'
    | 'onderhoud'
    | 'modificatie'
    | 'schade'
    | 'verhaal'
    | 'foto'
    | 'project'
    | 'sloop';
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
  userId?: string;
  userEmail?: string;
  jaar: number;
  datum: string;
  titel: string;
  omschrijving: string;
  url: string;
  toegevoegdDoor: string;
  tijdperk: string;
}

export type OwnerSlotType = 'eerste_nl' | 'tussenliggend' | 'huidig';

export interface EigenaarRecord {
  id: string;
  carKenteken: string;
  userId?: string;
  userEmail?: string;
  naam: string;
  periode: string;
  isHuidig: boolean;
  slotType?: OwnerSlotType;
  verificatieNiveau: VerificationLevel;
  verificatieLabel: 'Niet bevestigd' | 'Community bevestigd' | 'Geverifieerd';
  bijdragenAantal: number;
  opmerking?: string;
}

export interface OnderhoudRecord {
  id: string;
  carKenteken: string;
  userId?: string;
  userEmail?: string;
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
  userId?: string;
  userEmail?: string;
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
  userId?: string;
  userEmail?: string;
  datum: string;
  omschrijving: string;
  herstelstatus: 'Volledig hersteld' | 'Deels hersteld' | 'Onhersteld';
  afbeeldingen?: string[];
  toegevoegdDoor: string;
}

export interface VerhaalRecord {
  id: string;
  carKenteken: string;
  userId?: string;
  userEmail?: string;
  datum: string;
  titel: string;
  tekst: string;
  auteur: string;
  periode?: string;
  afbeeldingen?: string[];
}

export type SloopReden =
  | 'Gedemonteerd / donorauto'
  | 'Total loss na schade'
  | 'Gesloopt (roest / technisch)'
  | 'Geëxporteerd in onderdelen'
  | 'Overig';

export interface SloopMelding {
  id: string;
  kenteken: string;
  cleanKenteken: string;
  model: VolvoModel;
  handelsbenaming?: string;
  bouwjaar?: number;
  wasApkGeldig: boolean;
  reden: SloopReden;
  toelichting?: string;
  jaar: number;
  datum: string;
  gemeldDoor: string;
  bewijsFotoUrl?: string;
  verificatieStatus: 'gemeld' | 'geverifieerd';
}

export type ProjectFase =
  | 'Demontage & inspectie'
  | 'Plaatwerk & spuitwerk'
  | 'Technisch herstel (motor / bak / onderstel)'
  | 'Elektronica & interieur'
  | 'Wachten op onderdelen'
  | 'Opbouwen & afstellen'
  | 'Bijna klaar voor APK-keuring';

export interface ProjectMelding {
  id: string;
  kenteken: string;
  cleanKenteken: string;
  userId?: string;
  userEmail?: string;
  model: VolvoModel;
  handelsbenaming?: string;
  bouwjaar?: number;
  fase: ProjectFase;
  streefjaar?: number;
  toelichting?: string;
  jaar: number;
  datum: string;
  gemeldDoor: string;
  projectFotoUrl?: string;
  verificatieStatus: 'gemeld' | 'geverifieerd';
}

export interface Melding {
  id: string;
  kenteken: string;
  autoModel: string;
  titel: string;
  bericht: string;
  tijd: string;
  type:
    | 'eigenaar'
    | 'foto'
    | 'onderhoud'
    | 'bijdrage'
    | 'claim'
    | 'project'
    | 'sloop'
    | 'beheer';
  gelezen: boolean;
}

export interface PersoonlijkBerichtItem {
  id: string;
  titel: string;
  bericht: string;
  tijd: string;
  createdAt?: string;
}

export interface MeldingVoorkeuren {
  bereik: 'alle' | 'gevolgd';
  claims: boolean;
  bijdragen: boolean;
  onderhoud: boolean;
  projecten: boolean;
  sloop: boolean;
  updatedAt?: number;
}

export const DEFAULT_MELDING_VOORKEUREN: MeldingVoorkeuren = {
  bereik: 'alle',
  claims: true,
  bijdragen: true,
  onderhoud: true,
  projecten: true,
  sloop: true,
};

export function normalizeMeldingVoorkeuren(
  raw?: Partial<MeldingVoorkeuren> | null
): MeldingVoorkeuren {
  return {
    bereik: raw?.bereik === 'gevolgd' ? 'gevolgd' : 'alle',
    claims: raw?.claims !== undefined ? Boolean(raw.claims) : true,
    bijdragen: raw?.bijdragen !== undefined ? Boolean(raw.bijdragen) : true,
    onderhoud: raw?.onderhoud !== undefined ? Boolean(raw.onderhoud) : true,
    projecten: raw?.projecten !== undefined ? Boolean(raw.projecten) : true,
    sloop: raw?.sloop !== undefined ? Boolean(raw.sloop) : true,
    ...(typeof raw?.updatedAt === 'number' ? { updatedAt: raw.updatedAt } : {}),
  };
}

export interface GebruikerProfiel {
  id: string;
  email?: string;
  naam: string;
  rol: UserRole;
  thema?: 'dark' | 'light';
  meldingVoorkeuren?: MeldingVoorkeuren;
  persoonlijkeBerichten?: PersoonlijkBerichtItem[];
  lidSinds: string;
  volvosGehad: number;
  fotosToegevoegd: number;
  verhalenGeschreven: number;
  onderhoudsActies: number;
  gevolgdeKentekens: string[];
}
