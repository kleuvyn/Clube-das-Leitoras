import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns } from 'drizzle-orm';
import { colaboradoras, solicitacoes } from '@/lib/db/schema';

test('aprova e disponibiliza a carteirinha mesmo sem serviço de e-mail configurado', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'clube-carteirinha-test-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.SESSION_SECRET = 'test-session-secret-for-isolated-route-tests-only';
  process.env.BREVO_API_KEY = '';
  process.env.RESEND_API_KEY = '';
  process.env.NEXT_PUBLIC_SITE_URL = 'https://example.test';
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
    const requestColumns = Object.values(getTableColumns(solicitacoes))
      .map((column) => `"${column.name}" ${column.dataType === 'date' ? 'INTEGER' : 'TEXT'}`);
    await setup.execute(`CREATE TABLE solicitacoes (${requestColumns.join(', ')})`);
    await setup.execute(`CREATE TABLE carteirinhas (
      id TEXT PRIMARY KEY, solicitacao_id TEXT, colaboradora_id TEXT, url TEXT, created_at INTEGER
    )`);
    await setup.execute({
      sql: 'INSERT INTO colaboradoras (id, email, name, role, active, status) VALUES (?, ?, ?, ?, ?, ?)',
      args: ['admin', 'admin@example.test', 'Admin', 'admin', 1, 'ativa'],
    });
    await setup.execute({
      sql: 'INSERT INTO colaboradoras (id, email, name, role, active, status, phone) VALUES (?, ?, ?, ?, ?, ?, ?)',
      args: ['member', 'member@example.test', 'Leitora', 'leitora', 1, 'ativa', '61999990000'],
    });
    await setup.execute({
      sql: 'INSERT INTO solicitacoes (id, tipo, nome, email, whatsapp, foto_url, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      args: ['card-request', 'carteirinha', 'Leitora', 'member@example.test', '61999990000', 'https://example.test/photo.jpg', 'pendente'],
    });

    const { createSessionToken } = await import('@/lib/session-token');
    const { PATCH } = await import('./route');
    const response = await PATCH(new Request('http://localhost/api/solicitacoes', {
      method: 'PATCH',
      headers: {
        cookie: `clube-sessao=${createSessionToken({ id: 'admin', email: 'admin@example.test', role: 'admin' })}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ id: 'card-request', status: 'aprovada' }),
    }));

    assert.equal(response.status, 200);
    assert.equal((await setup.execute("SELECT status FROM solicitacoes WHERE id = 'card-request'")).rows[0].status, 'aprovada');
    assert.equal((await setup.execute("SELECT carteirinha_url FROM solicitacoes WHERE id = 'card-request'")).rows[0].carteirinha_url, 'https://example.test/carteirinha');
    assert.equal((await setup.execute("SELECT carteirinha_url FROM colaboradoras WHERE id = 'member'")).rows[0].carteirinha_url, 'https://example.test/carteirinha');
    assert.equal((await setup.execute("SELECT COUNT(*) AS count FROM carteirinhas WHERE solicitacao_id = 'card-request'")).rows[0].count, 1);

    const database = await import('@/lib/db');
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
