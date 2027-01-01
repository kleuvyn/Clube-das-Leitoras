import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@libsql/client';
import {
  checkWhatsAppRoster,
  CREATE_WHATSAPP_ROSTER,
  saveWhatsAppRosterStatement,
  whatsAppRegistrationError,
} from './whatsapp-roster';

test('only the last confirmed WhatsApp roster permits registration', async () => {
  const client = createClient({ url: 'file::memory:' });
  try {
    assert.equal(await checkWhatsAppRoster(client, '61999998888'), 'unavailable');
    await client.execute(CREATE_WHATSAPP_ROSTER);
    assert.equal(await checkWhatsAppRoster(client, '61999998888'), 'unavailable');
    await client.batch([saveWhatsAppRosterStatement(['61999998888'])], 'write');
    assert.equal(await checkWhatsAppRoster(client, '+55 (61) 99999-8888'), 'present');
    assert.equal(await checkWhatsAppRoster(client, '556199998888'), 'present');
    assert.equal(await checkWhatsAppRoster(client, '62999998888'), 'absent');
    assert.equal(await checkWhatsAppRoster(client, '99998888'), 'invalid');
    await client.batch([saveWhatsAppRosterStatement(['62999998888'])], 'write');
    assert.equal(await checkWhatsAppRoster(client, '61999998888'), 'absent');
    assert.equal(await checkWhatsAppRoster(client, '62999998888'), 'present');
    assert.match(whatsAppRegistrationError('absent')!.error, /não consta na lista/);
    assert.equal(whatsAppRegistrationError('unavailable')!.status, 503);
  } finally {
    client.close();
  }
});
