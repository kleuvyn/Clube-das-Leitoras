import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns, type Table } from 'drizzle-orm';
import { colaboradoras, solicitacoes } from '@/lib/db/schema';

test('o ranking completo inclui todas as leitoras ativas e sua posição', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'clube-ranking-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.SESSION_SECRET = 'test-session-secret-for-isolated-ranking-only';
  const setup = createClient({ url });
  const columns = (table: Table) => Object.values(getTableColumns(table)).map((column) =>
    `"${column.name}" ${column.dataType === 'number' || column.dataType === 'boolean' || column.dataType === 'date' ? 'INTEGER' : 'TEXT'}`).join(', ');
  try {
    await setup.execute(`CREATE TABLE colaboradoras (${columns(colaboradoras)})`);
    await setup.execute('CREATE UNIQUE INDEX ranking_colaboradora_id ON colaboradoras (id)');
    await setup.execute(`CREATE TABLE solicitacoes (${columns(solicitacoes)})`);
    for (let i = 1; i <= 31; i++) {
      const num = String(i).padStart(2, '0');
      await setup.execute({
        sql: 'INSERT INTO colaboradoras (id, name, email, role, active) VALUES (?, ?, ?, ?, ?)',
        args: [num, `Leitora ${num}`, `${num}@example.test`, 'leitora', 1],
      });
    }
    await setup.execute("INSERT INTO colaboradoras (id, name, email, role, active) VALUES ('admin', 'Z Administradora', 'admin@example.test', 'admin', 1)");
    await setup.execute("INSERT INTO colaboradoras (id, name, email, role, active) VALUES ('inativa', 'Inativa', 'inativa@example.test', 'leitora', 0)");
    await setup.execute("INSERT INTO colaboradoras (id, name, email, role, active, status) VALUES ('bloqueada', 'Bloqueada', 'bloqueada@example.test', 'leitora', 1, 'bloqueada'), ('excluida', 'Excluída', 'excluida@example.test', 'leitora', 1, 'excluida')");
    const { createSessionToken } = await import('@/lib/session-token');
    const { GET } = await import('./route');
    const token = createSessionToken({ id: '31', email: '31@example.test', role: 'leitora' });
    const response = await GET(new Request('http://localhost/api/paginasliterarias', {
      headers: { cookie: `clube-sessao=${token}` },
    }));
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.ranking.length, 32);
    assert.equal(data.ranking[0].nome, 'Leitora 01');
    assert.equal(data.ranking[30].nome, 'Leitora 31');
    assert.equal(data.ranking[30].posicao, 31);
    assert.equal(data.meuPerfil.posicao, 31);
    const adminToken = createSessionToken({ id: 'admin', email: 'admin@example.test', role: 'admin' });
    const adminResponse = await GET(new Request('http://localhost/api/paginasliterarias', {
      headers: { cookie: `clube-admin-token=${adminToken}` },
    }));
    assert.equal(adminResponse.status, 200);
    const adminData = await adminResponse.json();
    assert.equal(adminData.meuPerfil.id, 'admin');
    assert.equal(adminData.meuPerfil.posicao, 32);
    assert.equal(adminData.ranking[31].id, 'admin');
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
