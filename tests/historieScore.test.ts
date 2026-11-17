import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateHistorieScore } from '../src/utils/score.ts';

describe('Historie Score Calculator', () => {
  it('gives base score of 20 with no extra items and no APK', () => {
    const stats = {
      bekendeEigenaren: 0,
      aantalFotos: 0,
      aantalOnderhoud: 0,
      aantalModificaties: 0,
      aantalVerhalen: 0,
      aantalDocumenten: 0
    };
    const score = calculateHistorieScore(stats, false);
    assert.equal(score, 20);
  });

  it('adds 10 points when APK is valid', () => {
    const stats = {
      bekendeEigenaren: 0,
      aantalFotos: 0,
      aantalOnderhoud: 0,
      aantalModificaties: 0,
      aantalVerhalen: 0,
      aantalDocumenten: 0
    };
    const score = calculateHistorieScore(stats, true);
    assert.equal(score, 30);
  });

  it('calculates rich history and caps at 100', () => {
    const richStats = {
      bekendeEigenaren: 5,
      aantalFotos: 20,
      aantalOnderhoud: 15,
      aantalModificaties: 10,
      aantalVerhalen: 5,
      aantalDocumenten: 10
    };
    const score = calculateHistorieScore(richStats, true);
    assert.equal(score, 100);
  });
});
