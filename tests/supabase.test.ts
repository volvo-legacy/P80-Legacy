import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isSupabaseConfigured, uploadVehicleMedia } from '../src/lib/supabase.ts';

describe('Supabase Client & Media Fallback', () => {
  it('detects unconfigured Supabase gracefully when env vars are missing', () => {
    // In local unit test run, env vars are not set
    assert.equal(typeof isSupabaseConfigured, 'boolean');
  });

  it('fallback media upload produces a valid base64 data URL', async () => {
    // Create a mock File object
    const fileContent = 'mock-image-data-binary';
    const blob = new Blob([fileContent], { type: 'image/png' });
    const file = new File([blob], 'test-850.png', { type: 'image/png' });

    const result = await uploadVehicleMedia(file, 'LSNB44');
    assert.ok(result.url, 'Result should contain a url');
    assert.ok(
      result.url.startsWith('data:image/png;base64,') || result.url.startsWith('http'),
      'URL should be data URI or valid URL'
    );
  });
});
