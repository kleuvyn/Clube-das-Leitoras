import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeWhatsAppPhone } from './whatsapp-phone';

test('normalizes Brazilian WhatsApp numbers with or without country code', () => {
  assert.equal(normalizeWhatsAppPhone('+55 (61) 99999-8888'), '61999998888');
  assert.equal(normalizeWhatsAppPhone('61999998888'), '61999998888');
  assert.equal(normalizeWhatsAppPhone('5561999998888@s.whatsapp.net'), '61999998888');
});

test('rejects partial numbers instead of matching on the last digits', () => {
  assert.equal(normalizeWhatsAppPhone('99998888'), '');
  assert.notEqual(
    normalizeWhatsAppPhone('6199998888'),
    normalizeWhatsAppPhone('6299998888'),
  );
});
