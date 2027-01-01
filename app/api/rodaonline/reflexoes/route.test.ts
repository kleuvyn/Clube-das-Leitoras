import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns } from 'drizzle-orm';
import { colaboradoras, reflexoesRodaOnline } from '@/lib/db/schema';

test('edição de reflexão exige sessão válida e email autenticado da autora', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-30T12:00:00Z') });
  const path = resolve(`reflexoes-test-${randomUUID()}.db`);
  const url = `file:${path}`;
  const previousEnv = {
    TURSO_DATABASE_URL: process.env.TURSO_DATABASE_URL,
    TURSO_WRITE_URL: process.env.TURSO_WRITE_URL,
    TURSO_AUTH_TOKEN: process.env.TURSO_AUTH_TOKEN,
    TURSO_WRITE_AUTH_TOKEN: process.env.TURSO_WRITE_AUTH_TOKEN,
    SESSION_SECRET: process.env.SESSION_SECRET,
  };
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.TURSO_AUTH_TOKEN = '';
  process.env.TURSO_WRITE_AUTH_TOKEN = '';
  process.env.SESSION_SECRET = 'test-secret-for-isolated-reflections-only';
  const setup = createClient({ url });
  let database: typeof import('@/lib/db') | undefined;
  t.after(async () => {
    database?.client.close();
    database?.writeClient.close();
    setup.close();
    for (const suffix of ['', '-wal', '-shm']) await rm(`${path}${suffix}`, { force: true });
    for (const [key, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  const columns = (table: typeof colaboradoras | typeof reflexoesRodaOnline) =>
    Object.values(getTableColumns(table)).map((column) =>
      `"${column.name}" ${column.dataType === 'number' || column.dataType === 'boolean' || column.dataType === 'date' ? 'INTEGER' : 'TEXT'}`).join(', ');
  await setup.execute(`CREATE TABLE colaboradoras (${columns(colaboradoras)})`);
  await setup.execute('CREATE UNIQUE INDEX colaboradoras_id_test ON colaboradoras (id)');
  await setup.execute(`CREATE TABLE reflexoes_roda_online (${columns(reflexoesRodaOnline)})`);
  await setup.execute(`INSERT INTO colaboradoras (id, email, role, active) VALUES
    ('a', 'a@example.test', 'leitora', 1),
    ('b', 'b@example.test', 'colaboradora', 1),
    ('c', 'c@example.test', 'admin', 1),
    ('inactive', 'inactive@example.test', 'leitora', 0)`);
  await setup.execute(`INSERT INTO reflexoes_roda_online (id, roda_id, autora_nome, autora_email, texto, likes) VALUES
    ('a', 'roda', 'Autora', '  A@EXAMPLE.TEST  ', 'Original', 0),
    ('b', 'roda', 'Colaboradora', 'b@example.test', 'Original B', 0),
    ('c', 'roda', 'Admin', 'c@example.test', 'Original C', 0),
    ('legacy', 'roda', 'Autora', NULL, 'Legado', 0),
    ('blank', 'roda', 'Autora', ' ', 'Sem email', 0)`);

  const { createSessionToken } = await import('@/lib/session-token');
  const route = await import('./route');
  database = await import('@/lib/db');
  const token = (id: string, role = 'leitora') =>
    createSessionToken({ id, email: `${id}@example.test`, role });
  const patch = (id: string, cookie: string, texto = 'Alterado', action?: string) =>
    route.PATCH(new Request('http://localhost/api/rodaonline/reflexoes', {
      method: 'PATCH',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ id, texto, action }),
    }));
  const forged = 'clube-user-email=a%40example.test; clube-user-name=Autora';
  const post = (cookie: string, autoraEmail?: string) =>
    route.POST(new Request('http://localhost/api/rodaonline/reflexoes', {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ rodaId: 'roda', autoraNome: 'Autora', autoraEmail, texto: 'Reflexão nova' }),
    }));

  for (const [cookie, email] of [['', 'a@example.test'], [forged, undefined], [`clube-sessao=invalido; ${forged}`, 'a@example.test']] as const) {
    const response = await post(cookie, email);
    assert.equal(response.status, 201);
    const visitor = await response.json();
    assert.equal(visitor.autoraEmail, null);
    assert.equal((await patch(visitor.id, `clube-sessao=${token('a')}; ${forged}`)).status, 403);
    assert.equal((await setup.execute({ sql: 'SELECT autora_email FROM reflexoes_roda_online WHERE id = ?', args: [visitor.id] })).rows[0].autora_email, null);
  }
  const response = await post(`clube-sessao=${token('b', 'colaboradora')}; ${forged}`, 'a@example.test');
  assert.equal(response.status, 201);
  const authenticated = await response.json();
  assert.equal(authenticated.autoraEmail, 'b@example.test');
  assert.equal((await setup.execute({ sql: 'SELECT autora_email FROM reflexoes_roda_online WHERE id = ?', args: [authenticated.id] })).rows[0].autora_email, 'b@example.test');
  assert.equal((await patch(authenticated.id, `clube-sessao=${token('a')}`)).status, 403);
  assert.equal((await patch(authenticated.id, `clube-sessao=${token('b', 'colaboradora')}`)).status, 200);

  assert.equal((await patch('a', forged)).status, 401);
  assert.equal((await patch('a', `clube-sessao=invalido; ${forged}`)).status, 401);
  assert.equal((await patch('a', `clube-sessao=${token('inactive')}; ${forged}`)).status, 401);
  assert.equal((await patch('a', `clube-sessao=${token('missing')}; ${forged}`)).status, 401);
  assert.equal((await patch('a', `clube-sessao=${token('b', 'colaboradora')}; ${forged}`)).status, 403);
  assert.equal((await patch('a', `clube-sessao=${token('c', 'admin')}; ${forged}`)).status, 403);
  assert.equal((await patch('legacy', `clube-sessao=${token('a')}; ${forged}`)).status, 403);
  assert.equal((await patch('blank', `clube-sessao=${token('a')}; ${forged}`)).status, 403);
  assert.equal((await patch('inexistente', `clube-sessao=${token('a')}`)).status, 404);
  const denied = await setup.execute("SELECT id, texto FROM reflexoes_roda_online WHERE id IN ('a', 'legacy', 'blank') ORDER BY id");
  assert.deepEqual(denied.rows.map((row) => row.texto), ['Original', 'Sem email', 'Legado']);

  assert.equal((await patch('a', `clube-sessao=${token('a')}; clube-user-email=b%40example.test`, '  Editado  ')).status, 200);
  assert.equal((await patch('b', `clube-sessao=${token('b', 'colaboradora')}`)).status, 200);
  assert.equal((await patch('c', `clube-sessao=${token('c', 'admin')}`)).status, 200);
  assert.equal((await setup.execute("SELECT texto FROM reflexoes_roda_online WHERE id = 'a'")).rows[0].texto, 'Editado');
  assert.equal((await patch('a', '', '', 'like')).status, 401);
  assert.equal((await patch('a', `clube-sessao=${token('a')}`, '', 'like')).status, 200);
  assert.equal((await setup.execute("SELECT likes FROM reflexoes_roda_online WHERE id = 'a'")).rows[0].likes, 1);

  const remove = (id: string, cookie: string) =>
    route.DELETE(new Request(`http://localhost/api/rodaonline/reflexoes?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { cookie },
    }));
  assert.equal((await remove('a', forged)).status, 401);
  assert.equal((await remove('b', `clube-sessao=${token('a')}`)).status, 403);
  assert.equal((await remove('inexistente', `clube-sessao=${token('a')}`)).status, 404);
  assert.equal((await remove('a', `clube-sessao=${token('a')}`)).status, 200);
  assert.equal((await remove('b', `clube-sessao=${token('c', 'admin')}`)).status, 200);
});
