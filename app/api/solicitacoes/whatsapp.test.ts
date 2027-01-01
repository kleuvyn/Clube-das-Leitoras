import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns } from 'drizzle-orm';
import { solicitacoes } from '@/lib/db/schema';

test('cruza solicitações com a lista do WhatsApp e apaga solicitações rejeitadas', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'clube-solicitacoes-whatsapp-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.SESSION_SECRET = 'test-session-secret-for-isolated-route-tests-only';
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
    await setup.execute(`CREATE TABLE whatsapp_grupo_lista (
      id INTEGER PRIMARY KEY CHECK (id = 1), telefones TEXT NOT NULL
    )`);
    await setup.execute({
      sql: 'INSERT INTO colaboradoras (id, email, name, role, active, status) VALUES (?, ?, ?, ?, ?, ?)',
      args: ['admin', 'admin@example.test', 'Admin', 'admin', 1, 'ativa'],
    });
    await setup.execute({
      sql: 'INSERT INTO whatsapp_grupo_lista (id, telefones) VALUES (1, ?)',
      args: [JSON.stringify(['6199998888'])],
    });
    await setup.execute({
      sql: 'INSERT INTO solicitacoes (id, tipo, nome, email, whatsapp, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      args: ['req-match', 'leitora', 'Match 9dig', 'match@example.test', '+55 (61) 99999-8888', 'pendente', 3],
    });
    await setup.execute({
      sql: 'INSERT INTO solicitacoes (id, tipo, nome, email, whatsapp, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      args: ['req-absent', 'leitora', 'Fora Lista', 'absent@example.test', '62999998888', 'pendente', 2],
    });
    await setup.execute({
      sql: 'INSERT INTO solicitacoes (id, tipo, nome, email, whatsapp, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      args: ['req-invalid', 'leitora', 'Sem Numero', 'invalid@example.test', '', 'pendente', 1],
    });
    await setup.execute({
      sql: 'INSERT INTO solicitacoes (id, tipo, nome, email, whatsapp, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      args: ['req-rejected', 'leitora', 'Rejeitada', 'rej@example.test', '61999998888', 'rejeitada', 0],
    });

    const { createSessionToken } = await import('@/lib/session-token');
    const cookie = `clube-sessao=${createSessionToken({ id: 'admin', email: 'admin@example.test', role: 'admin' })}`;
    const { GET, DELETE } = await import('./route');

    const allRes = await GET(new Request('http://localhost/api/solicitacoes?status=pendente&page=1&limit=10', {
      headers: { cookie },
    }));
    const allJson = await allRes.json();
    assert.equal(allRes.status, 200);
    assert.equal(allJson.whatsappRosterAvailable, true);
    const matchById = Object.fromEntries(allJson.data.map((row: any) => [row.id, row.whatsappMatch]));
    assert.deepEqual(matchById, {
      'req-match': 'present',
      'req-absent': 'absent',
      'req-invalid': 'invalid',
    });

    const onlyPresentRes = await GET(new Request('http://localhost/api/solicitacoes?status=pendente&whatsapp=present&page=1&limit=10', {
      headers: { cookie },
    }));
    const onlyPresentJson = await onlyPresentRes.json();
    assert.equal(onlyPresentJson.data.length, 1);
    assert.equal(onlyPresentJson.data[0].id, 'req-match');
    assert.equal(onlyPresentJson.pagination.total, 1);

    const deleteRes = await DELETE(new Request('http://localhost/api/solicitacoes?status=rejeitada', {
      method: 'DELETE',
      headers: { cookie },
    }));
    const deleteJson = await deleteRes.json();
    assert.equal(deleteRes.status, 200);
    assert.equal(deleteJson.deletedCount, 1);
    assert.equal((await setup.execute("SELECT COUNT(*) AS count FROM solicitacoes WHERE status = 'rejeitada'")).rows[0].count, 0);
    assert.equal((await setup.execute("SELECT COUNT(*) AS count FROM solicitacoes WHERE status = 'pendente'")).rows[0].count, 3);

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
