import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns, type Table } from 'drizzle-orm';
import { colaboradoras, solicitacoes } from '@/lib/db/schema';

test('perfil da colega exige autenticação, oculta dados sensíveis e bloqueia inativas', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'clube-leitora-perfil-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.SESSION_SECRET = 'test-session-secret-for-isolated-perfil-only';
  const setup = createClient({ url });
  const columns = (table: Table) =>
    Object.values(getTableColumns(table))
      .map(
        (column) =>
          `"${column.name}" ${
            column.dataType === 'number' || column.dataType === 'boolean' || column.dataType === 'date'
              ? 'INTEGER'
              : 'TEXT'
          }`
      )
      .join(', ');

  try {
    await setup.execute(`CREATE TABLE colaboradoras (${columns(colaboradoras)})`);
    await setup.execute('CREATE UNIQUE INDEX perfil_colaboradora_id ON colaboradoras (id)');
    await setup.execute(`CREATE TABLE solicitacoes (${columns(solicitacoes)})`);
    await setup.execute({
      sql: 'INSERT INTO colaboradoras (id, name, email, role, active, tempo_clube, phone) VALUES (?, ?, ?, ?, ?, ?, ?)',
      args: ['col-1', 'Ana Leitora', 'ana@example.test', 'leitora', 1, '2 anos', '11999999999'],
    });
    await setup.execute({
      sql: 'INSERT INTO colaboradoras (id, name, email, role, active) VALUES (?, ?, ?, ?, ?)',
      args: ['col-2', 'Bia Colega', 'bia@example.test', 'leitora', 1],
    });
    await setup.execute({
      sql: 'INSERT INTO colaboradoras (id, name, email, role, active, status) VALUES (?, ?, ?, ?, ?, ?)',
      args: ['col-inativa', 'Inativa', 'inativa@example.test', 'leitora', 1, 'bloqueada'],
    });

    const { createSessionToken } = await import('@/lib/session-token');
    const { GET } = await import('./route');

    const unauth = await GET(new Request('http://localhost/api/leitoras/col-1'), {
      params: Promise.resolve({ id: 'col-1' }),
    });
    assert.equal(unauth.status, 401);

    const token = createSessionToken({ id: 'col-2', email: 'bia@example.test', role: 'leitora' });
    const res = await GET(
      new Request('http://localhost/api/leitoras/col-1', {
        headers: { cookie: `clube-sessao=${token}` },
      }),
      { params: Promise.resolve({ id: 'col-1' }) }
    );
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.leitora.id, 'col-1');
    assert.equal(data.leitora.nome, 'Ana Leitora');
    assert.equal(data.leitora.tempoClube, '2 anos');
    assert.equal(data.leitora.ehMeuPerfil, false);
    assert.equal('email' in data.leitora, false);
    assert.equal('phone' in data.leitora, false);
    assert.equal(data.paginas.posicao, 1);

    const blockedRes = await GET(
      new Request('http://localhost/api/leitoras/col-inativa', {
        headers: { cookie: `clube-sessao=${token}` },
      }),
      { params: Promise.resolve({ id: 'col-inativa' }) }
    );
    assert.equal(blockedRes.status, 404);

    const meRes = await GET(
      new Request('http://localhost/api/leitoras/me', {
        headers: { cookie: `clube-sessao=${token}` },
      }),
      { params: Promise.resolve({ id: 'me' }) }
    );
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.leitora.id, 'col-2');
    assert.equal(meData.leitora.ehMeuPerfil, true);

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
