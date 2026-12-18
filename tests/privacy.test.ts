import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatPublicAuthorName,
  formatPublicTimelineTitle,
  sanitizeNotificationMessage,
} from '../src/utils/privacy.ts';

describe('Privacy & Public Author Name Masking', () => {
  it('abbreviates regular first and last names to FirstName L.', () => {
    assert.equal(formatPublicAuthorName('Dirk Doornbos'), 'Dirk D.');
    assert.equal(formatPublicAuthorName('Willem Alexander'), 'Willem A.');
    assert.equal(formatPublicAuthorName('John Doe'), 'John D.');
  });

  it('handles Dutch surname prefixes gracefully', () => {
    assert.equal(formatPublicAuthorName('Jan van den Berg'), 'Jan v. d. B.');
    assert.equal(formatPublicAuthorName('Klaas de Vries'), 'Klaas d. V.');
  });

  it('leaves single first names, roles, or already abbreviated names intact', () => {
    assert.equal(formatPublicAuthorName('Johan'), 'Johan');
    assert.equal(formatPublicAuthorName('Community lid'), 'Community lid');
    assert.equal(formatPublicAuthorName('Deelnemer'), 'Deelnemer');
    assert.equal(formatPublicAuthorName('Dirk D.'), 'Dirk D.');
  });

  it('anonymizes raw email addresses into clean public names', () => {
    assert.equal(formatPublicAuthorName('dirk.doornbos@hotmail.com'), 'dirk D.');
  });

  it('sanitizes personal names in notification broadcast messages', () => {
    assert.equal(
      sanitizeNotificationMessage('Dirk Doornbos heeft een nieuwe foto geplaatst: "850 T-5R".'),
      'Dirk D. heeft een nieuwe foto geplaatst: "850 T-5R".'
    );
    assert.equal(
      sanitizeNotificationMessage('Johan heeft eigenaarschap geclaimd voor de periode 2020 - heden.'),
      'Johan heeft eigenaarschap geclaimd voor de periode 2020 - heden.'
    );
  });

  it('abbreviates owner surnames embedded in timeline event titles while keeping role labels intact', () => {
    assert.equal(formatPublicTimelineTitle('Eigenaar: Dirk Doornbos'), 'Eigenaar: Dirk D.');
    assert.equal(
      formatPublicTimelineTitle('Eigenaar: Dirk Doornbos (Huidige eigenaar)'),
      'Eigenaar: Dirk D. (Huidige eigenaar)'
    );
    assert.equal(
      formatPublicTimelineTitle('Eigenaar: Jan van den Berg (1e Eigenaar NL)'),
      'Eigenaar: Jan v. d. B. (1e Eigenaar NL)'
    );
    assert.equal(
      formatPublicTimelineTitle('Onderhoud: Distributieriem'),
      'Onderhoud: Distributieriem'
    );
  });
});
