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
  GebruikerProfiel,
} from '../types/volvo.ts';

/**
 * Kale beginstaat van het archief: geen vooraf ingevulde voorbeeldauto's,
 * bijdragen of testprofielen. Alle data komt uit RDW Open Data en eigen gebruik.
 */
export const INITIAL_CARS: VolvoCar[] = [];

export const INITIAL_TIMELINE_EVENTS: TimelineEvent[] = [];

export const INITIAL_PHOTOS: FotoItem[] = [];

export const INITIAL_OWNERS: EigenaarRecord[] = [];

export const INITIAL_MAINTENANCE: OnderhoudRecord[] = [];

export const INITIAL_MODS: ModificatieRecord[] = [];

export const INITIAL_DAMAGES: SchadeRecord[] = [];

export const INITIAL_STORIES: VerhaalRecord[] = [];

export const INITIAL_NOTIFICATIONS: Melding[] = [];

export const INITIAL_USER_PROFILE: GebruikerProfiel = {
  id: 'gebruiker',
  naam: 'Mijn profiel',
  rol: 'Lid',
  lidSinds: String(new Date().getFullYear()),
  volvosGehad: 0,
  fotosToegevoegd: 0,
  verhalenGeschreven: 0,
  onderhoudsActies: 0,
  gevolgdeKentekens: [],
};
