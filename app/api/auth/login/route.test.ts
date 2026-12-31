import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns } from 'drizzle-orm';
import { hash } from 'bcryptjs';
import { colaboradoras } from '@/lib/db/schema';

test('leitora com senha correta não entra durante a manutenção', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-31T12:00:00Z') });
  const dir = await mkdtemp(join(tmpdir(), 'clube-login-test-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  const setup = createClient({ url });
  try {
    const columns = Object.values(getTableColumns(colaboradoras))
      .map((column) => `"${column.name}" ${column.dataType === 'number' || column.dataType === 'boolean' || column.dataType === 'date' ? 'INTEGER' : 'TEXT'}`);
    await setup.execute(`CREATE TABLE colaboradoras (${columns.join(', ')})`);
    await setup.execute({
      sql: 'INSERT INTO colaboradoras (id, email, password, role, active) VALUES (?, ?, ?, ?, ?)',
      args: ['reader', 'reader@example.test', await hash('senha-de-teste', 4), 'leitora', 1],
    });
    const { POST } = await import('./route');
    const request = (password: string) => new Request('http://localhost/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'reader@example.test', password, consentimento: true }),
    });
    assert.equal((await POST(request('incorreta'))).status, 401);
    const response = await POST(request('senha-de-teste'));
    assert.equal(response.status, 403);
    const body = await response.json();
    assert.match(body.error, /2027/);
    assert.equal(body.maintenance, true);
    assert.equal(response.headers.get('set-cookie'), null);
    for (const status of ['bloqueada', 'excluida']) {
      await setup.execute({ sql: 'UPDATE colaboradoras SET status = ? WHERE id = ?', args: [status, 'reader'] });
      assert.equal((await POST(request('senha-de-teste'))).status, 401);
    }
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
