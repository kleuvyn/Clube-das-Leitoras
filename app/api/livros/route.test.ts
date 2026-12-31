import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns, type Table } from 'drizzle-orm';
import { colaboradoras, livros } from '@/lib/db/schema';

test('apenas a curadoria pode adicionar livros à votação', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'clube-livros-test-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.SESSION_SECRET = 'test-session-secret-for-isolated-books-only';
  const setup = createClient({ url });
  const columns = (table: Table) => Object.values(getTableColumns(table)).map((column) =>
    `"${column.name}" ${['number', 'boolean', 'date'].includes(column.dataType) ? 'INTEGER' : 'TEXT'}`).join(', ');

  try {
    await setup.execute(`CREATE TABLE colaboradoras (${columns(colaboradoras)})`);
    await setup.execute(`CREATE TABLE livros (${columns(livros)})`);
    await setup.execute("INSERT INTO colaboradoras (id, email, role, active, status) VALUES ('admin', 'admin@example.test', 'admin', 1, 'ativa'), ('member', 'member@example.test', 'leitora', 1, 'ativa')");
    const { POST } = await import('./route');
    const { createSessionToken } = await import('@/lib/session-token');
    const request = (id?: string) => new Request('http://localhost/api/livros', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(id ? { cookie: `clube-sessao=${createSessionToken({ id, email: `${id}@example.test`, role: 'leitora' })}` } : {}),
      },
      body: JSON.stringify({ titulo: 'Livro de teste', autor: 'Autora', isVotacao: true }),
    });

    assert.equal((await POST(request())).status, 401);
    assert.equal((await POST(request('member'))).status, 403);
    assert.equal((await setup.execute('SELECT id FROM livros')).rows.length, 0);
    const response = await POST(request('admin'));
    assert.equal(response.status, 201);
    assert.equal((await response.json()).tipo, 'candidato');
    assert.equal((await setup.execute('SELECT id FROM livros')).rows.length, 1);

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
