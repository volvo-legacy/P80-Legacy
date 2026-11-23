/**
 * Hulpfuncties voor Nederlandse kentekens
 */

export function cleanKenteken(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

/**
 * Formatteert een schoon kenteken (bv LSNB44) naar de officiële Nederlandse weergave (LS-NB-44)
 */
export function formatKenteken(raw: string): string {
  const clean = cleanKenteken(raw);
  if (!clean || clean.length < 5 || clean.length > 8) {
    return raw.toUpperCase();
  }

  // Patronen voor Nederlandse sidecodes
  // 1: XX-99-99
  // 2: 99-99-XX
  // 3: 99-XX-99
  // 4: XX-99-XX
  // 5: XX-XX-99
  // 6: 99-XX-XX
  // 7: 99-XXX-9
  // 8: 9-XXX-99
  // 9: XX-999-X
  // 10: X-999-XX
  // 11: XXX-99-X
  // 12: X-99-XXX
  // 13: 9-XX-999
  // 14: 999-XX-9
  
  // Eenvoudige regex voor de meest voorkomende 6-karakter kentekens
  if (clean.length === 6) {
    // 2-2-2 indeling (de meest voorkomende bij klassiekers zoals 850 / V70)
    return `${clean.slice(0, 2)}-${clean.slice(2, 4)}-${clean.slice(4, 6)}`;
  }

  return clean;
}

export function isClassicVolvoModel(handelsbenaming?: string, merk?: string): {
  isVolvo: boolean;
  isSupportedModel: boolean;
  detectedModel: '850' | 'S70' | 'V70' | 'C70' | null;
} {
  const brand = (merk || '').toUpperCase();
  const desc = (handelsbenaming || '').toUpperCase();

  const isVolvo = brand.includes('VOLVO') || desc.includes('VOLVO');

  if (!isVolvo) {
    return { isVolvo: false, isSupportedModel: false, detectedModel: null };
  }

  if (desc.includes('850')) {
    return { isVolvo: true, isSupportedModel: true, detectedModel: '850' };
  }
  if (desc.includes('V70')) {
    return { isVolvo: true, isSupportedModel: true, detectedModel: 'V70' };
  }
  if (desc.includes('S70')) {
    return { isVolvo: true, isSupportedModel: true, detectedModel: 'S70' };
  }
  if (desc.includes('C70')) {
    return { isVolvo: true, isSupportedModel: true, detectedModel: 'C70' };
  }

  return { isVolvo: true, isSupportedModel: false, detectedModel: null };
}

/**
 * Geeft de huidige datum terug als YYYYMMDD string (voor RDW datumvergelijkingen)
 */
export function getTodayYyyyMmDd(customDate?: Date): string {
  const d = customDate || new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}
