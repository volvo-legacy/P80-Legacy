/**
 * Privacy helper: anonimiseert publieke weergavenamen.
 * Converteert volledige namen naar "Voornaam A." (bv. "Dirk Doornbos" -> "Dirk D.")
 * Respecteert tussenvoegsels (bv. "Jan van den Berg" -> "Jan v. d. B." of "Jan v.")
 * Laat enkele voornamen of reeds geanonimiseerde namen ongemoeid.
 */

const KNOWN_ROLES_OR_DEFAULTS = new Set([
  'community lid',
  'deelnemer',
  'contributor',
  'eigenaar',
  'gast',
  'lid',
  'volvo liefhebber',
  'anonieme eigenaar',
  'onbekend',
  'rdw open data',
  'beheerder',
  'admin',
]);

export function formatPublicAuthorName(rawName?: string | null): string {
  if (!rawName) return 'Lid';

  const trimmed = rawName.trim();
  if (!trimmed) return 'Lid';

  // Als het een generieke placeholder is, laat zoals het is
  if (KNOWN_ROLES_OR_DEFAULTS.has(trimmed.toLowerCase())) {
    return trimmed;
  }

  // Als het een e-mailadres is, anonimiseer naar het deel voor de @
  if (trimmed.includes('@')) {
    const localPart = trimmed.split('@')[0].replace(/[._-]/g, ' ').trim();
    return formatPublicAuthorName(localPart);
  }

  // Splits op spaties
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return parts[0] || 'Lid';
  }

  const firstName = parts[0];
  const rest = parts.slice(1);

  // Als de rest al afgekort is (bv. "D." of "v. d. B."), behoud dat
  if (rest.every((p) => p.endsWith('.') || p.length === 1)) {
    return trimmed;
  }

  // Verkort alle achternaam-delen naar hun eerste letter met een punt
  const abbreviatedSurname = rest
    .map((p) => {
      const cleanWord = p.replace(/[^a-zA-Z0-9À-ž]/g, '');
      if (!cleanWord) return '';
      const firstChar = cleanWord[0];
      // Tussenvoegsels zoals 'van', 'de', 'der' behouden kleine letter, achternamen hoofdletter
      const isDutchPrefix = /^(van|de|der|den|het|ter|ten|te|in|op|du|le|la|von|da)$/i.test(p);
      return `${isDutchPrefix ? firstChar.toLowerCase() : firstChar.toUpperCase()}.`;
    })
    .filter(Boolean)
    .join(' ');

  return abbreviatedSurname ? `${firstName} ${abbreviatedSurname}` : firstName;
}

/**
 * Anonimiseert eigenaarsnamen die in een tijdlijntitel staan
 * bv. "Eigenaar: Dirk Doornbos" -> "Eigenaar: Dirk D."
 * bv. "Eigenaar: Dirk Doornbos (Huidige eigenaar)" -> "Eigenaar: Dirk D. (Huidige eigenaar)"
 */
export function formatPublicTimelineTitle(rawTitle?: string | null): string {
  if (!rawTitle) return '';
  const trimmed = rawTitle.trim();
  const ownerPrefixMatch = trimmed.match(/^(Eigenaar|Owner):\s*([^(]+?)(\s*\(.*\))?$/i);
  if (ownerPrefixMatch) {
    const prefix = ownerPrefixMatch[1];
    const namePart = ownerPrefixMatch[2].trim();
    const roleSuffix = ownerPrefixMatch[3] || '';
    return `${prefix}: ${formatPublicAuthorName(namePart)}${roleSuffix}`;
  }
  return trimmed;
}

/**
 * Filtert ook persoonsnamen binnen dynamische meldingsteksten
 * bv. "Dirk Doornbos heeft een foto geplaatst" -> "Dirk D. heeft een foto geplaatst"
 */
export function sanitizeNotificationMessage(text: string): string {
  if (!text) return '';
  return text.replace(
    /\b([A-ZÀ-Ž][a-zà-ž]+(?:\s+[a-zà-ž]+)*\s+[A-ZÀ-Ž][a-zà-ž]+)\b/g,
    (match) => {
      // Voorkom dat 'Volvo 850', 'Open Data' of 'P80 Legacy' wordt afgekort
      if (/^(Volvo\s|P80\s|RDW\s|Open\sData|Classic\sVolvo)/i.test(match)) {
        return match;
      }
      return formatPublicAuthorName(match);
    }
  );
}
