import { describe, it as test } from 'vitest';
import assert from 'node:assert/strict';
import { isLanguage, translate } from './translate';

describe('language rules', () => {
  test('English is a supported language', () => { assert.equal(isLanguage('en'), true); });
  test('Bengali is a supported language', () => { assert.equal(isLanguage('bn'), true); });
  test('Urdu is a supported language', () => { assert.equal(isLanguage('ur'), true); });
  test('currency codes are not language preferences', () => {
    assert.equal(isLanguage('BDT'), false);
    assert.equal(isLanguage('PKR'), false);
  });
  test('language changes never convert a monetary value or player identity', () => {
    for (const language of ['en', 'bn', 'ur'] as const) {
      assert.equal(translate('৳ 299.50', language), '৳ 299.50');
      assert.equal(translate('9986345322', language), '9986345322');
    }
  });
});