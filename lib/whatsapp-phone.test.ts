import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getCanonicalWhatsAppPhone,
  getWhatsAppPhoneVariants,
  normalizeWhatsAppPhone,
  whatsAppPhoneMatches,
} from './whatsapp-phone';

test('normalizes Brazilian WhatsApp numbers with or without country code', () => {
  assert.equal(normalizeWhatsAppPhone('+55 (61) 99999-8888'), '61999998888');
  assert.equal(normalizeWhatsAppPhone('61999998888'), '61999998888');
  assert.equal(normalizeWhatsAppPhone('5561999998888@s.whatsapp.net'), '61999998888');
  assert.equal(normalizeWhatsAppPhone('061999998888'), '61999998888');
  assert.equal(normalizeWhatsAppPhone('55061999998888'), '61999998888');
});

test('matches Brazilian mobile numbers with or without the 9th digit', () => {
  assert.deepEqual(getWhatsAppPhoneVariants('61999998888'), ['61999998888', '6199998888']);
  assert.deepEqual(getWhatsAppPhoneVariants('556199998888'), ['6199998888', '61999998888']);
  assert.equal(whatsAppPhoneMatches('61999998888', '556199998888@s.whatsapp.net'), true);
  assert.equal(whatsAppPhoneMatches('6199998888', '+55 (61) 9 9999-8888'), true);
  assert.equal(whatsAppPhoneMatches('6133334444', '61933334444'), false);
  assert.equal(whatsAppPhoneMatches('61999998888', '6299998888'), false);
  assert.equal(getCanonicalWhatsAppPhone('61999998888'), '6199998888');
  assert.equal(getCanonicalWhatsAppPhone('556199998888'), '6199998888');
  assert.equal(getCanonicalWhatsAppPhone('6133334444'), '6133334444');
});

test('rejects partial numbers instead of matching on the last digits', () => {
  assert.equal(normalizeWhatsAppPhone('99998888'), '');
  assert.notEqual(
    normalizeWhatsAppPhone('6199998888'),
    normalizeWhatsAppPhone('6299998888'),
  );
});
