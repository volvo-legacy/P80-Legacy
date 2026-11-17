/**
 * Berekent de betrouwbare Historie-score (0-100%) op basis van feitelijke data
 */
export function calculateHistorieScore(
  statistieken: {
    bekendeEigenaren: number;
    aantalFotos: number;
    aantalOnderhoud: number;
    aantalModificaties: number;
    aantalVerhalen: number;
    aantalDocumenten: number;
  },
  apkGeldig: boolean
): number {
  let score = 20; // RDW basisdata is aanwezig

  if (apkGeldig) score += 10;
  score += Math.min(statistieken.bekendeEigenaren * 7, 21); // tot 3 bekende eigenaren
  score += Math.min(statistieken.aantalFotos * 1.5, 18); // fotos
  score += Math.min(statistieken.aantalOnderhoud * 2, 20); // onderhoud
  score += Math.min(statistieken.aantalModificaties * 2, 8); // modificaties
  score += Math.min(statistieken.aantalVerhalen * 4, 12); // verhalen
  score += Math.min(statistieken.aantalDocumenten * 1.5, 11); // facturen / docs

  return Math.min(Math.round(score), 100);
}
