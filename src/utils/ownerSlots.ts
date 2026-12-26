import type { EigenaarRecord, OwnerSlotType, RDWVoertuigGegevens } from '../types/volvo.ts';

export interface ClaimSlotPreset {
  slotType: OwnerSlotType;
  slotLabel: string;
  periode: string;
  isHuidig: boolean;
}

export interface ResolvedOwnerSlots {
  isSingleOwnerSinceNewNl: boolean;
  eersteToelating: string;
  eersteTenaamstellingNL: string;
  huidigeTenaamstelling?: string;
  isImport: boolean;
  firstOwnerSlot: {
    label: string;
    sublabel: string;
    suggestedPeriode: string;
    isHuidig: boolean;
    claimedOwner: EigenaarRecord | null;
  };
  intermediateOwners: EigenaarRecord[];
  currentOwnerSlot: {
    label: string;
    sublabel: string;
    suggestedPeriode: string;
    isHuidig: true;
    claimedOwner: EigenaarRecord | null;
  } | null;
}

function extractStartYear(periode: string): number {
  const match = periode.match(/\b(19\d{2}|20\d{2})\b/);
  return match ? parseInt(match[1], 10) : 9999;
}

function isDuplicateOfPrimarySlot(
  candidate: EigenaarRecord,
  primary: EigenaarRecord | null
): boolean {
  if (!primary) return false;
  if (candidate.id === primary.id) return true;
  if (candidate.isHuidig && primary.isHuidig) return true;
  if (candidate.slotType === 'huidig' && primary.slotType === 'huidig') return true;

  const sameUser =
    (Boolean(candidate.userId) && candidate.userId === primary.userId) ||
    candidate.naam.trim().toLowerCase() === primary.naam.trim().toLowerCase();
  if (!sameUser) return false;

  if (candidate.periode.trim().toLowerCase() === primary.periode.trim().toLowerCase()) {
    return true;
  }
  const yCand = extractStartYear(candidate.periode);
  const yPrim = extractStartYear(primary.periode);
  return yCand < 9999 && yCand === yPrim;
}

/**
 * Bepaalt op basis van de officiële RDW-ankers (datumEersteTenaamstellingInNL & datumTenaamstelling)
 * en reeds ingediende eigendomsclaims welke tijdslots geclaimd zijn en welke nog openstaan.
 */
export function resolveOwnerSlots(
  rdw: RDWVoertuigGegevens,
  owners: EigenaarRecord[],
  lang: 'nl' | 'en' = 'nl'
): ResolvedOwnerSlots {
  const isEn = lang === 'en';
  const unknownStr = isEn ? 'Unknown' : 'Onbekend';
  const rawToelating = rdw.datumEersteToelating;
  const eersteToelating =
    !rawToelating || rawToelating === 'Onbekend' ? unknownStr : rawToelating;
  const rawTenaamNl = rdw.datumEersteTenaamstellingInNL;
  const eersteTenaamstellingNL =
    !rawTenaamNl || rawTenaamNl === 'Onbekend' ? eersteToelating : rawTenaamNl;
  const huidigeTenaamstelling =
    rdw.datumTenaamstelling && rdw.datumTenaamstelling !== 'Onbekend'
      ? rdw.datumTenaamstelling
      : undefined;

  const isImport =
    eersteToelating !== unknownStr &&
    eersteTenaamstellingNL !== unknownStr &&
    eersteToelating !== eersteTenaamstellingNL;

  const isSingleOwnerSinceNewNl = Boolean(
    huidigeTenaamstelling &&
      eersteTenaamstellingNL !== unknownStr &&
      huidigeTenaamstelling === eersteTenaamstellingNL
  );

  const firstNlYear = extractStartYear(eersteTenaamstellingNL);

  // 1. Zoek huidige eigenaar
  const currentClaimed =
    owners.find((o) => o.slotType === 'huidig') ||
    owners.find((o) => o.isHuidig) ||
    null;

  // 2. Indien 1e NL eigenaar en huidige eigenaar exact dezelfde RDW-datum delen: 1 gecombineerd slot
  if (isSingleOwnerSinceNewNl) {
    const singleClaimed =
      currentClaimed ||
      owners.find((o) => o.slotType === 'eerste_nl') ||
      null;

    const remaining = owners
      .filter((o) => !isDuplicateOfPrimarySlot(o, singleClaimed))
      .sort((a, b) => extractStartYear(a.periode) - extractStartYear(b.periode));

    return {
      isSingleOwnerSinceNewNl: true,
      eersteToelating,
      eersteTenaamstellingNL,
      huidigeTenaamstelling,
      isImport,
      firstOwnerSlot: {
        label: isImport
          ? isEn
            ? '1st & Current owner in the Netherlands'
            : '1e & Huidige eigenaar in Nederland'
          : isEn
          ? '1st & Current owner (since new)'
          : '1e & Huidige eigenaar (vanaf nieuw)',
        sublabel: isEn
          ? `RDW registration since ${eersteTenaamstellingNL}`
          : `RDW tenaamstelling sinds ${eersteTenaamstellingNL}`,
        suggestedPeriode: `${eersteTenaamstellingNL} - ${isEn ? 'present' : 'heden'}`,
        isHuidig: true,
        claimedOwner: singleClaimed,
      },
      intermediateOwners: remaining,
      currentOwnerSlot: null,
    };
  }

  // 3. Zoek 1e eigenaar in NL (los van de huidige eigenaar)
  const firstClaimed =
    owners.find((o) => o.id !== currentClaimed?.id && o.slotType === 'eerste_nl') ||
    owners.find(
      (o) =>
        o.id !== currentClaimed?.id &&
        !o.isHuidig &&
        !o.slotType &&
        (o.periode.includes(eersteTenaamstellingNL) ||
          (firstNlYear < 9999 && extractStartYear(o.periode) === firstNlYear))
    ) ||
    null;

  // 4. Alle overige geclaimde tussenliggende eigenaren chronologisch (zonder dubbele kopieën van huidige/1e eigenaar)
  const seenInterKeys = new Set<string>();
  const intermediateOwners = owners
    .filter(
      (o) =>
        !isDuplicateOfPrimarySlot(o, firstClaimed) &&
        !isDuplicateOfPrimarySlot(o, currentClaimed) &&
        o.slotType !== 'huidig' &&
        !o.isHuidig
    )
    .filter((o) => {
      const key = `${(o.userId || o.naam).trim().toLowerCase()}::${o.periode.trim().toLowerCase()}`;
      if (seenInterKeys.has(key)) return false;
      seenInterKeys.add(key);
      return true;
    })
    .sort((a, b) => extractStartYear(a.periode) - extractStartYear(b.periode));

  const firstEndHint = huidigeTenaamstelling || (isEn ? 'transfer' : 'overschrijving');

  return {
    isSingleOwnerSinceNewNl: false,
    eersteToelating,
    eersteTenaamstellingNL,
    huidigeTenaamstelling,
    isImport,
    firstOwnerSlot: {
      label: isImport
        ? isEn
          ? '1st Owner in the Netherlands'
          : '1e Eigenaar in Nederland'
        : isEn
        ? '1st Owner (Delivered new in NL)'
        : '1e Eigenaar (Nieuw geleverd in NL)',
      sublabel:
        eersteTenaamstellingNL !== unknownStr
          ? isEn
            ? `RDW start date: ${eersteTenaamstellingNL}`
            : `RDW startdatum: ${eersteTenaamstellingNL}`
          : isEn
          ? 'First registration in the Netherlands'
          : 'Eerste tenaamstelling in Nederland',
      suggestedPeriode:
        eersteTenaamstellingNL !== unknownStr
          ? `${eersteTenaamstellingNL} - ${firstEndHint}`
          : isEn
          ? '1st ownership period'
          : '1e bezitsperiode',
      isHuidig: false,
      claimedOwner: firstClaimed,
    },
    intermediateOwners,
    currentOwnerSlot: {
      label: isEn ? 'Current owner' : 'Huidige eigenaar',
      sublabel: huidigeTenaamstelling
        ? isEn
          ? `RDW registration since ${huidigeTenaamstelling}`
          : `RDW tenaamstelling sinds ${huidigeTenaamstelling}`
        : isEn
        ? 'Latest known RDW registration'
        : 'Laatst bekende tenaamstelling bij RDW',
      suggestedPeriode: huidigeTenaamstelling
        ? `${huidigeTenaamstelling} - ${isEn ? 'present' : 'heden'}`
        : isEn
        ? 'Present'
        : 'Heden',
      isHuidig: true,
      claimedOwner: currentClaimed,
    },
  };
}
