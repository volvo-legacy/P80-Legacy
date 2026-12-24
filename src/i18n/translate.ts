export type Language = 'nl' | 'en';

/**
 * Vertaalt dynamische RDW-, voertuig-, onderhouds- en statuswaarden naar het Engels
 * wanneer `lang === 'en'`. In het Nederlands (`'nl'`) blijft de tekst ongewijzigd.
 */
export function translateDynamicValue(raw: string | undefined | null, lang: Language): string {
  if (!raw) return '';
  if (lang === 'nl') return raw;

  const exactMap: Record<string, string> = {
    // Transmissie & carrosserie
    'Handgeschakeld (5-bak)': 'Manual (5-speed)',
    'Handgeschakeld (6-bak)': 'Manual (6-speed)',
    'Automaat (4-traps)': 'Automatic (4-speed)',
    'Automaat (5-traps)': 'Automatic (5-speed)',
    'Automaat (6-traps)': 'Automatic (6-speed)',
    Handgeschakeld: 'Manual',
    Automaat: 'Automatic',
    Stationwagen: 'Estate',
    Sedan: 'Saloon / Sedan',
    Coupé: 'Coupé',
    Cabriolet: 'Convertible',
    Personenauto: 'Passenger car',
    'Niet geregistreerd': 'Not registered',
    'Niet gespecificeerd': 'Not specified',
    Onbekend: 'Unknown',
    onbekend: 'unknown',

    // Brandstof & motortype
    Benzine: 'Petrol',
    'Benzine / LPG': 'Petrol / LPG',
    'LPG / Benzine': 'LPG / Petrol',
    'Benzine / CNG': 'Petrol / CNG',
    Atmosferisch: 'Naturally aspirated',

    // APK & tellerstand
    'Geen APK': 'No valid MOT',
    Logisch: 'Logical',
    Onlogisch: 'Illogical',
    'Geen oordeel': 'No judgement',

    // Tijd & status
    Zojuist: 'Just now',
    Vandaag: 'Today',
    'RDW Register peildatum': 'RDW Register snapshot',

    // Kleur-uitzonderingen
    'Geel · niet-standaard / bedrijfskleur': 'Yellow · non-standard / fleet color',
    'Oranje · afwijkend / bedrijfskleur': 'Orange · non-standard / fleet color',
    'Oranje · tweekleurig / bedrijfskleur': 'Orange · two-tone / fleet color',
    'Geel (niet-standaard / bedrijfskleur)': 'Yellow · non-standard / fleet color',
    'Oranje (afwijkend / bedrijfskleur)': 'Orange · non-standard / fleet color',
    'Oranje (tweekleurig / bedrijfskleur)': 'Orange · two-tone / fleet color',
    'Oranje (afwijkend)': 'Orange (non-standard)',
    'Oranje (niet-standaard)': 'Orange (non-standard)',

    // Onderhoud onderdelen
    Distributieriem: 'Timing belt',
    Remmen: 'Brakes',
    Olie: 'Oil & Filters',
    'Olie & Filters': 'Oil & Filters',
    Airco: 'Air conditioning',
    Elektronica: 'Electronics',
    Onderstel: 'Suspension & Chassis',
    Overig: 'Other',
    'Factuur aanwezig': 'Invoice available',

    // Modificatie categorieën
    Motor: 'Engine',
    Interieur: 'Interior',
    Exterieur: 'Exterior',
    Audio: 'Audio',

    // Schade herstelstatus
    'Volledig hersteld': 'Fully repaired',
    'Deels hersteld': 'Partially repaired',
    Onhersteld: 'Unrepaired',

    // Sloopredenen
    'Gedemonteerd / donorauto': 'Dismantled / parts car',
    'Total loss na schade': 'Total loss after accident',
    'Gesloopt (roest / technisch)': 'Scrapped (rust / mechanical)',
    'Geëxporteerd in onderdelen': 'Exported in parts',

    // Projectfasen
    'Demontage & inspectie': 'Disassembly & inspection',
    'Plaatwerk & spuitwerk': 'Bodywork & paint',
    'Technisch herstel (motor / bak / onderstel)':
      'Mechanical rebuild (engine / gearbox / chassis)',
    'Elektronica & interieur': 'Electronics & interior',
    'Wachten op onderdelen': 'Waiting for parts',
    'Opbouwen & afstellen': 'Reassembly & tuning',
    'Bijna klaar voor APK-keuring': 'Nearly ready for MOT inspection',

    // Auth foutmeldingen
    'Vul een geldig e-mailadres in.': 'Please enter a valid email address.',
    'Vul je naam in.': 'Please enter your name.',
    'Kies een wachtwoord van minimaal 6 tekens.': 'Choose a password of at least 6 characters.',
    'Er bestaat al een account met dit e-mailadres.':
      'An account with this email address already exists.',
    'Geen account gevonden met dit e-mailadres.': 'No account found with this email address.',
    'Onjuist wachtwoord.': 'Incorrect password.',
    'Inloggen mislukt.': 'Sign in failed.',
    'Registreren mislukt.': 'Registration failed.',
  };

  if (exactMap[raw]) return exactMap[raw];

  return raw
    .replace(/\b5-cilinder\b/g, '5-cylinder')
    .replace(/\b(\d+)\s*pk\b/g, '$1 hp')
    .replace(/\b(\d+)\s*cil\./g, '$1 cyl.')
    .replace(/^Geldig tot\s+/i, 'Valid until ')
    .replace(/^APK verlopen sinds\s+/i, 'MOT expired since ')
    .replace(/\(Geschorst \/ Project\)/gi, '(SORN / Project)')
    .replace(/\(Geschorst\)/gi, '(SORN)')
    .replace(/^APK verlopen$/i, 'MOT expired')
    .replace(/\s-\sheden$/i, ' - present')
    .replace(/\s-\soverschrijving$/i, ' - transfer')
    .replace(/\bStationwagen\b/g, 'Estate')
    .replace(/\bCabriolet\b/g, 'Convertible')
    .replace(/\bHandgeschakeld\b/g, 'Manual')
    .replace(/\bAutomaat\b/g, 'Automatic')
    .replace(/\bBenzine\b/g, 'Petrol');
}
