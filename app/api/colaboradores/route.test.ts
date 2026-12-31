import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns } from 'drizzle-orm';
import { colaboradoras, solicitacoes } from '@/lib/db/schema';

test('lista administrativa filtra e pagina contas inativas sem liberar sessões revogadas', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'clube-contas-test-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.SESSION_SECRET = 'test-session-secret-for-isolated-route-tests-only';
  const setup = createClient({ url });
  try {
    const columns = Object.values(getTableColumns(colaboradoras))
      .map((column) => `"${column.name}" ${column.dataType === 'number' || column.dataType === 'boolean' || column.dataType === 'date' ? 'INTEGER' : 'TEXT'}`);
    await setup.execute(`CREATE TABLE colaboradoras (${columns.join(', ')})`);
    for (const [id, name, role, active, status] of [
      ['admin', 'Admin', 'admin', 1, 'ativa'],
      ['member', 'Ana ativa', 'leitora', 1, 'ativa'],
      ['blocked', 'Ana bloqueada', 'leitora', 1, 'ativa'],
      ['deleted', 'Ana excluída', 'leitora', 1, 'ativa'],
      ['other', 'Bia bloqueada', 'leitora', 0, 'bloqueada'],
    ] as const) {
      await setup.execute({
        sql: 'INSERT INTO colaboradoras (id, email, name, role, active, status) VALUES (?, ?, ?, ?, ?, ?)',
        args: [id, `${id}@example.test`, name, role, active, status],
      });
    }
    const { createSessionToken } = await import('@/lib/session-token');
    const { requireMember } = await import('@/lib/auth');
    const { GET } = await import('./route');
    const tokens = Object.fromEntries(['admin', 'member', 'blocked', 'deleted'].map((id) => [
      id, createSessionToken({ id, email: `${id}@example.test`, role: 'leitora' }),
    ]));
    await setup.execute("UPDATE colaboradoras SET active = 0, status = 'bloqueada' WHERE id = 'blocked'");
    await setup.execute("UPDATE colaboradoras SET status = 'excluida' WHERE id = 'deleted'");
    const request = (id: string, query = '') => new Request(`http://localhost/api/colaboradores${query}`, {
      headers: { cookie: `clube-sessao=${tokens[id]}` },
    });

    assert.equal((await GET(new Request('http://localhost/api/colaboradores'))).status, 401);
    assert.equal((await GET(request('member'))).status, 403);
    assert.equal((await GET(request('blocked'))).status, 401);
    assert.equal((await requireMember(request('member'))).id, 'member');
    for (const id of ['blocked', 'deleted']) {
      await assert.rejects(requireMember(request(id)), (error: { status: number }) => error.status === 401);
    }

    const first = await (await GET(request('admin', '?status=inativas&search=ana&limit=1&page=1'))).json();
    assert.equal(first.pagination.total, 2);
    assert.equal(first.pagination.pages, 2);
    assert.equal(first.data.length, 1);
    const second = await (await GET(request('admin', '?status=inativas&search=ana&limit=1&page=2'))).json();
    assert.equal(second.data.length, 1);
    assert.deepEqual(new Set([first.data[0].id, second.data[0].id]), new Set(['blocked', 'deleted']));
    const blocked = await (await GET(request('admin', '?status=bloqueada&search=ana'))).json();
    assert.equal(blocked.pagination.total, 1);
    assert.equal(blocked.data[0].id, 'blocked');

    const requestColumns = Object.values(getTableColumns(solicitacoes))
      .map((column) => `"${column.name}" ${column.dataType === 'date' ? 'INTEGER' : 'TEXT'}`);
    await setup.execute(`CREATE TABLE solicitacoes (${requestColumns.join(', ')})`);
    const { PATCH } = await import('@/app/api/solicitacoes/route');
    for (const id of ['blocked', 'deleted']) {
      await setup.execute({
        sql: 'INSERT INTO solicitacoes (id, tipo, nome, email, status) VALUES (?, ?, ?, ?, ?)',
        args: [id, 'leitora', 'Teste', `${id}@example.test`, 'pendente'],
      });
      const approval = new Request('http://localhost/api/solicitacoes', {
        method: 'PATCH',
        headers: { cookie: `clube-sessao=${tokens.admin}`, 'content-type': 'application/json' },
        body: JSON.stringify({ id, status: 'aprovada' }),
      });
      assert.equal((await PATCH(approval)).status, 409);
      const current = await setup.execute({ sql: 'SELECT status FROM solicitacoes WHERE id = ?', args: [id] });
      assert.equal(current.rows[0].status, 'pendente');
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
