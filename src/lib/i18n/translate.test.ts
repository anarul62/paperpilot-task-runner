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
  test('recognizes either source language and normalizes multiline UI phrases', () => {
    assert.equal(translate('ফ্রি পুরস্কারের নোটিফিকেশন', 'en'), 'Free reward notifications');
    assert.equal(translate('Free reward notifications', 'bn'), 'ফ্রি পুরস্কারের নোটিফিকেশন');
    assert.equal(translate('  Send\n Free gift  ', 'ur'), '  مفت تحفہ بھیجیں  ');
  });
  test('keeps dynamic UID and amount values unchanged when translating messages', () => {
    assert.equal(translate('Extra task saved for UID 1000029', 'bn'), 'UID 1000029-এর অতিরিক্ত কাজ সংরক্ষণ হয়েছে');
    assert.equal(translate('Envelope 7', 'ur'), 'لفافہ 7');
    assert.equal(translate('অতিরিক্ত Golden Egg দাবি করুন', 'en'), 'Claim extra Golden Egg');
  });
});