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
  
  // Eenvoudige & volledige patroonherkenning voor alle 6-teken Nederlandse sidecodes (1 t/m 14)
  if (clean.length === 6) {
    const patterns: [RegExp, (s: string) => string][] = [
      [/^[A-Z]{2}\d{2}\d{2}$/, (s) => `${s.slice(0, 2)}-${s.slice(2, 4)}-${s.slice(4, 6)}`], // XX-99-99
      [/^\d{2}\d{2}[A-Z]{2}$/, (s) => `${s.slice(0, 2)}-${s.slice(2, 4)}-${s.slice(4, 6)}`], // 99-99-XX
      [/^\d{2}[A-Z]{2}\d{2}$/, (s) => `${s.slice(0, 2)}-${s.slice(2, 4)}-${s.slice(4, 6)}`], // 99-XX-99
      [/^[A-Z]{2}\d{2}[A-Z]{2}$/, (s) => `${s.slice(0, 2)}-${s.slice(2, 4)}-${s.slice(4, 6)}`], // XX-99-XX
      [/^[A-Z]{2}[A-Z]{2}\d{2}$/, (s) => `${s.slice(0, 2)}-${s.slice(2, 4)}-${s.slice(4, 6)}`], // XX-XX-99
      [/^\d{2}[A-Z]{2}[A-Z]{2}$/, (s) => `${s.slice(0, 2)}-${s.slice(2, 4)}-${s.slice(4, 6)}`], // 99-XX-XX
      [/^\d{2}[A-Z]{3}\d{1}$/, (s) => `${s.slice(0, 2)}-${s.slice(2, 5)}-${s.slice(5, 6)}`], // 99-XXX-9
      [/^\d{1}[A-Z]{3}\d{2}$/, (s) => `${s.slice(0, 1)}-${s.slice(1, 4)}-${s.slice(4, 6)}`], // 9-XXX-99
      [/^[A-Z]{2}\d{3}[A-Z]{1}$/, (s) => `${s.slice(0, 2)}-${s.slice(2, 5)}-${s.slice(5, 6)}`], // XX-999-X
      [/^[A-Z]{1}\d{3}[A-Z]{2}$/, (s) => `${s.slice(0, 1)}-${s.slice(1, 4)}-${s.slice(4, 6)}`], // X-999-XX
      [/^[A-Z]{3}\d{2}[A-Z]{1}$/, (s) => `${s.slice(0, 3)}-${s.slice(3, 5)}-${s.slice(5, 6)}`], // XXX-99-X
      [/^[A-Z]{1}\d{2}[A-Z]{3}$/, (s) => `${s.slice(0, 1)}-${s.slice(1, 3)}-${s.slice(3, 6)}`], // X-99-XXX
      [/^\d{1}[A-Z]{2}\d{3}$/, (s) => `${s.slice(0, 1)}-${s.slice(1, 3)}-${s.slice(3, 6)}`], // 9-XX-999
      [/^\d{3}[A-Z]{2}\d{1}$/, (s) => `${s.slice(0, 3)}-${s.slice(3, 5)}-${s.slice(5, 6)}`], // 999-XX-9
    ];
    for (const [regex, formatter] of patterns) {
      if (regex.test(clean)) {
        return formatter(clean);
      }
    }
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
  if (desc.includes('C70') && !desc.includes('XC70')) {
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
