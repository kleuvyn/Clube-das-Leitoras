import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns, type Table } from 'drizzle-orm';
import { NextRequest } from 'next/server';
import { colaboradoras } from '@/lib/db/schema';

test('visitas autenticadas registram check-in automático apenas uma vez ao dia', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2027-01-02T12:00:00Z') });
  const dir = await mkdtemp(join(tmpdir(), 'clube-visitas-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.SESSION_SECRET = 'test-session-secret-for-isolated-visits-only';
  const setup = createClient({ url });
  const columns = (table: Table) => Object.values(getTableColumns(table)).map((column) =>
    `"${column.name}" ${column.dataType === 'number' || column.dataType === 'boolean' || column.dataType === 'date' ? 'INTEGER' : 'TEXT'}`).join(', ');
  try {
    await setup.execute(`CREATE TABLE colaboradoras (${columns(colaboradoras)})`);
    await setup.execute('CREATE UNIQUE INDEX visitas_membro_id ON colaboradoras (id)');
    await setup.execute("INSERT INTO colaboradoras (id, email, role, active) VALUES ('a', 'a@example.test', 'leitora', 1), ('admin', 'admin@example.test', 'admin', 1)");
    const { proxy } = await import('./proxy');
    const { createSessionToken } = await import('@/lib/session-token');
    const token = createSessionToken({ id: 'a', email: 'a@example.test', role: 'leitora' });
    const visita = (path: string, autenticada = true) => new NextRequest(`http://localhost${path}`, {
      method: 'HEAD',
      headers: { 'X-Missao-Visita': '1', ...(autenticada ? { cookie: `clube-sessao=${token}` } : {}) },
    });
    assert.equal((await proxy(visita('/', false))).status, 401);
    assert.equal((await proxy(visita('/'))).status, 204);
    assert.equal((await proxy(visita('/eventos'))).status, 204);
    const adminToken = createSessionToken({ id: 'admin', email: 'admin@example.test', role: 'admin' });
    const visitaAdmin = () => new NextRequest('http://localhost/eventos', {
      method: 'HEAD',
      headers: { 'X-Missao-Visita': '1', cookie: `clube-admin-token=${adminToken}` },
    });
    assert.equal((await proxy(visitaAdmin())).status, 204);
    assert.equal((await proxy(visitaAdmin())).status, 204);
    const premiosAdmin = await setup.execute("SELECT COUNT(*) AS n FROM conchinhas_extrato WHERE colaboradora_id = 'admin' AND acao = 'login_diario'");
    assert.equal(premiosAdmin.rows[0].n, 1);
    let premios = await setup.execute("SELECT COUNT(*) AS n FROM conchinhas_extrato WHERE colaboradora_id = 'a' AND acao = 'login_diario'");
    assert.equal(premios.rows[0].n, 1);
    t.mock.timers.setTime(new Date('2027-01-03T12:00:00Z').getTime());
    assert.equal((await proxy(visita('/'))).status, 204);
    premios = await setup.execute("SELECT COUNT(*) AS n FROM conchinhas_extrato WHERE colaboradora_id = 'a' AND acao = 'login_diario'");
    assert.equal(premios.rows[0].n, 2);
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
