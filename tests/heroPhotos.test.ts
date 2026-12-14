import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CURATED_P80_HERO_PHOTOS, type P80HeroPhoto } from '../src/data/p80HeroPhotos.ts';

describe('Nederlandse P80 Hero Photos', () => {
  it('contains only valid, curated Dutch P80 photos', () => {
    assert.ok(CURATED_P80_HERO_PHOTOS.length >= 10, 'Should have at least 10 curated Dutch P80 photos');

    const validModels = new Set(['850', 'V70', 'S70', 'C70']);

    for (const photo of CURATED_P80_HERO_PHOTOS) {
      assert.ok(photo.url.startsWith('https://'), `Photo URL must use HTTPS: ${photo.url}`);
      assert.ok(photo.label && photo.label.trim().length > 0, `Photo must have a label: ${photo.url}`);
      
      if (photo.model) {
        assert.ok(validModels.has(photo.model), `Model must be a valid P80: ${photo.model}`);
      }

      // Geen buitenlandse kenmerken
      const lower = (photo.label + ' ' + (photo.locatie || '')).toLowerCase();
      assert.ok(!lower.includes('australia'), `Cannot contain Australian photos: ${photo.label}`);
      assert.ok(!lower.includes('germany'), `Cannot contain German photos: ${photo.label}`);
      assert.ok(!lower.includes('united kingdom'), `Cannot contain UK photos: ${photo.label}`);
      assert.ok(!lower.includes('america'), `Cannot contain US photos: ${photo.label}`);

      // Alle foto's met locatie specificeren Nederland
      if (photo.locatie) {
        assert.ok(photo.locatie.includes('Nederland'), `Locatie must be in Nederland: ${photo.locatie}`);
      }
    }
  });

  it('covers all 4 P80 generation models (850, V70, S70, C70)', () => {
    const modelsFound = new Set(CURATED_P80_HERO_PHOTOS.map((p) => p.model).filter(Boolean));
    assert.ok(modelsFound.has('850'), 'Must contain 850');
    assert.ok(modelsFound.has('V70'), 'Must contain V70');
    assert.ok(modelsFound.has('S70'), 'Must contain S70');
    assert.ok(modelsFound.has('C70'), 'Must contain C70');
  });

  it('filters properly by model without foreign leakage', () => {
    const filterByModel = (model: string): P80HeroPhoto[] => {
      return CURATED_P80_HERO_PHOTOS.filter((p) => p.model?.toUpperCase() === model.toUpperCase());
    };

    const p850 = filterByModel('850');
    assert.ok(p850.length > 0);
    assert.ok(p850.every((p) => p.model === '850'));

    const v70 = filterByModel('V70');
    assert.ok(v70.length > 0);
    assert.ok(v70.every((p) => p.model === 'V70'));

    const s70 = filterByModel('S70');
    assert.ok(s70.length > 0);
    assert.ok(s70.every((p) => p.model === 'S70'));

    const c70 = filterByModel('C70');
    assert.ok(c70.length > 0);
    assert.ok(c70.every((p) => p.model === 'C70'));
  });

  it('all photos have verified Dutch plate or Dutch location context', () => {
    for (const photo of CURATED_P80_HERO_PHOTOS) {
      const hasDutchPlate = Boolean(photo.kenteken && photo.kenteken.includes('-'));
      const hasDutchLocatie = Boolean(photo.locatie && photo.locatie.includes('Nederland'));
      assert.ok(
        hasDutchPlate || hasDutchLocatie,
        `Photo ${photo.label} must have a Dutch plate or verified Dutch location`
      );
    }
  });
});
