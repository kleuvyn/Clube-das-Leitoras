import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { CREATE_WHATSAPP_ROSTER, saveWhatsAppRosterStatement } from '../../../lib/whatsapp-roster';

test('cadastro requires a confirmed roster and rejects numbers outside it', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'clube-cadastro-test-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.BREVO_API_KEY = '';
  process.env.RESEND_API_KEY = '';
  const setup = createClient({ url });

  try {
    await setup.execute(`CREATE TABLE colaboradoras (
      id TEXT PRIMARY KEY, email TEXT, password TEXT, name TEXT, avatar_url TEXT,
      carteirinha_url TEXT, conchinhas INTEGER, role TEXT, must_change_password INTEGER,
      active INTEGER, status TEXT, phone TEXT, birthdate INTEGER, tempo_clube TEXT,
      endereco_completo TEXT, carta_mimo INTEGER, envios_realizados INTEGER,
      ultima_interacao INTEGER, gdpr_consentido INTEGER, gdpr_consentido_em INTEGER,
      gdpr_consentimento_versao TEXT, gdpr_consentimento_finalidade TEXT,
      temp_password_expires_at INTEGER, created_at INTEGER, last_login INTEGER
    )`);
    await setup.execute(`CREATE TABLE solicitacoes (
      id TEXT PRIMARY KEY, tipo TEXT, nome TEXT, email TEXT, telefone TEXT, whatsapp TEXT,
      foto_url TEXT, carteirinha_url TEXT, site TEXT, instagram TEXT, mensagem TEXT,
      endereco_completo TEXT, status TEXT, approved_at INTEGER, created_at INTEGER
    )`);

    const { POST } = await import('./route');
    const submit = (phone: string) => POST(new Request('http://localhost/api/cadastro', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'leitora@example.test', name: 'Leitora', phone, birthdate: '2000-01-01' }),
    }));

    assert.equal((await submit('61999998888')).status, 503);
    await setup.batch([
      CREATE_WHATSAPP_ROSTER,
      saveWhatsAppRosterStatement(['61999998888']),
    ], 'write');
    const refused = await submit('62999998888');
    assert.equal(refused.status, 403);
    assert.match((await refused.json()).error, /não consta na lista/);
    assert.equal((await setup.execute('SELECT id FROM solicitacoes')).rows.length, 0);
    assert.equal((await submit('+55 (61) 99999-8888')).status, 201);
    assert.equal((await setup.execute('SELECT id FROM solicitacoes')).rows.length, 1);
    const database = await import('../../../lib/db');
    database.client.close();
    database.writeClient.close();
  } finally {
    setup.close();
    await rm(path, { force: true });
    await rm(`${path}-wal`, { force: true });
    await rm(`${path}-shm`, { force: true });
    await rmdir(dir);
  }
});
