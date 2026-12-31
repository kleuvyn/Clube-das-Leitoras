import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns } from 'drizzle-orm';
import { colaboradoras, comentarios, dicas, reflexoesRodaOnline } from '@/lib/db/schema';

test('curtidas autenticadas são únicas, atômicas e visíveis por usuária', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2027-01-02T12:00:00Z') });
  const path = resolve(`curtidas-test-${randomUUID()}.db`);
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
  process.env.SESSION_SECRET = 'test-secret-for-isolated-content-likes-only';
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
  const columns = (table: typeof colaboradoras | typeof comentarios | typeof reflexoesRodaOnline | typeof dicas) =>
    Object.values(getTableColumns(table)).map((column) =>
      `"${column.name}" ${column.dataType === 'number' || column.dataType === 'boolean' || column.dataType === 'date' ? 'INTEGER' : 'TEXT'}`).join(', ');
  for (const table of [colaboradoras, comentarios, reflexoesRodaOnline]) {
    const name = table === colaboradoras ? 'colaboradoras' : table === comentarios ? 'comentarios' : 'reflexoes_roda_online';
    await setup.execute(`CREATE TABLE ${name} (${columns(table)})`);
  }
  await setup.execute('CREATE UNIQUE INDEX colaboradoras_id_test ON colaboradoras (id)');
  await setup.execute(`CREATE TABLE dicas (${columns(dicas)})`);
  await setup.execute('CREATE UNIQUE INDEX dicas_id_test ON dicas (id)');
  await setup.execute(`INSERT INTO colaboradoras (id, email, role, active, conchinhas) VALUES
    ('a', 'a@example.test', 'leitora', 1, 0), ('b', 'b@example.test', 'admin', 1, 0),
    ('c', 'c@example.test', 'leitora', 1, 0),
    ('inactive', 'inactive@example.test', 'leitora', 0, 0)`);
  await setup.execute(`INSERT INTO comentarios (id, dica_id, autora_nome, texto, likes, deleted_at) VALUES
    ('shared', 'dica', 'A', 'Original', 3, NULL),
    ('deleted', 'dica', 'A', '', 0, 1),
    ('c1', 'dica', 'A', 'Original', 0, NULL), ('c2', 'dica', 'A', 'Original', 0, NULL),
    ('c3', 'dica', 'A', 'Original', 0, NULL), ('c4', 'dica', 'A', 'Original', 0, NULL),
    ('c5', 'dica', 'A', 'Original', 0, NULL)`);
  await setup.execute("UPDATE comentarios SET autora_email = 'c@example.test'");
  await setup.execute("INSERT INTO reflexoes_roda_online (id, roda_id, autora_nome, texto, likes) VALUES ('shared', 'roda', 'A', 'Original', 4)");
  await setup.execute(`CREATE TABLE curtidas_conteudo (
    tipo TEXT NOT NULL, conteudo_id TEXT NOT NULL, usuaria_id TEXT NOT NULL,
    PRIMARY KEY (tipo, conteudo_id, usuaria_id))`);
  await setup.execute("INSERT INTO curtidas_conteudo VALUES ('comentario', 'migrada', 'a'), ('comentario', 'orfao', 'removida')");
  const { createSessionToken } = await import('@/lib/session-token');
  const comentariosRoute = await import('@/app/api/comentarios/route');
  const reflexoesRoute = await import('@/app/api/rodaonline/reflexoes/route');
  database = await import('@/lib/db');
  const cookie = (id: string) => `clube-sessao=${createSessionToken({ id, email: `${id}@example.test`, role: 'leitora' })}`;
  const patch = (route: typeof comentariosRoute | typeof reflexoesRoute, id: string, auth = '') =>
    route.PATCH(new Request('http://localhost/api/test', {
      method: 'PATCH',
      headers: { cookie: auth, 'content-type': 'application/json' },
      body: JSON.stringify({ id, action: 'like' }),
    }));
  for (const route of [comentariosRoute, reflexoesRoute]) {
    assert.equal((await patch(route, 'shared', 'clube-user-email=a%40example.test')).status, 401);
    assert.equal((await patch(route, 'shared', 'clube-sessao=invalido')).status, 401);
    assert.equal((await patch(route, 'shared', cookie('inactive'))).status, 401);
    const results = await Promise.all(Array.from({ length: 16 }, (_, i) =>
      patch(route, 'shared', cookie(i % 2 ? 'a' : 'b'))));
    assert.deepEqual(results.map((result) => result.status), Array(16).fill(200));
    for (const result of results) assert.equal((await result.json()).curtiu, true);
    assert.equal((await patch(route, 'missing', cookie('a'))).status, 404);
  }
  await setup.execute("SELECT sql FROM sqlite_master WHERE name = 'curtidas_conteudo'");
  const fk = await setup.execute("PRAGMA foreign_key_list('curtidas_conteudo')");
  assert.ok(fk.rows.some((row) => row.from === 'usuaria_id' && row.table === 'colaboradoras' && row.on_delete === 'CASCADE'), JSON.stringify(fk.rows));
  assert.equal((await setup.execute("SELECT COUNT(*) AS n FROM curtidas_conteudo WHERE conteudo_id = 'migrada' AND usuaria_id = 'a'")).rows[0].n, 1);
  assert.equal((await setup.execute("SELECT COUNT(*) AS n FROM curtidas_conteudo WHERE conteudo_id = 'orfao'")).rows[0].n, 0);
  assert.equal((await patch(comentariosRoute, 'deleted', cookie('a'))).status, 404);
  assert.equal((await setup.execute("SELECT likes FROM comentarios WHERE id = 'shared'")).rows[0].likes, 5);
  assert.equal((await setup.execute("SELECT likes FROM reflexoes_roda_online WHERE id = 'shared'")).rows[0].likes, 6);
  const rewards = await setup.execute("SELECT colaboradora_id, pontos FROM conchinhas_extrato WHERE acao = 'curtida_comentario' ORDER BY colaboradora_id");
  assert.deepEqual(rewards.rows.map((row) => [row.colaboradora_id, row.pontos]), [['a', 2], ['b', 2]]);
  const more = await Promise.all(['c1', 'c2', 'c3', 'c4', 'c5'].map((id) => patch(comentariosRoute, id, cookie('a'))));
  assert.deepEqual(more.map((result) => result.status), Array(5).fill(200));
  assert.equal((await setup.execute("SELECT count(*) AS n FROM conchinhas_extrato WHERE colaboradora_id = 'a' AND acao = 'curtida_comentario'")).rows[0].n, 5);

  await setup.execute("INSERT INTO comentarios (id, dica_id, autora_nome, autora_email, texto, likes) VALUES ('rollback', 'dica', 'A', 'c@example.test', 'Original', 0)");
  await setup.execute(`CREATE TRIGGER falha_premio BEFORE INSERT ON conchinhas_extrato
    WHEN instr(NEW.descricao, '[rollback]') > 0 BEGIN SELECT RAISE(ABORT, 'falha de teste'); END`);
  const originalError = console.error;
  try {
    console.error = () => {};
    assert.equal((await patch(comentariosRoute, 'rollback', cookie('b'))).status, 500);
  } finally {
    console.error = originalError;
  }
  assert.equal((await setup.execute("SELECT likes FROM comentarios WHERE id = 'rollback'")).rows[0].likes, 0);
  assert.equal((await setup.execute("SELECT count(*) AS n FROM curtidas_conteudo WHERE conteudo_id = 'rollback'")).rows[0].n, 0);
  await setup.execute('DROP TRIGGER falha_premio');
  assert.equal((await patch(comentariosRoute, 'rollback', cookie('b'))).status, 200);
  await setup.execute("INSERT INTO comentarios (id, dica_id, autora_nome, autora_email, texto, likes) VALUES ('historico', 'dica', 'A', 'c@example.test', 'Original', 1)");
  await setup.execute(`INSERT INTO conchinhas_extrato (id, colaboradora_id, email, acao, descricao, pontos, dia_ref)
    VALUES ('antigo', 'b', 'b@example.test', 'curtida_comentario', 'Curtiu comentário de A [historico]', 2, '2027-01-01')`);
  assert.equal((await patch(comentariosRoute, 'historico', cookie('b'))).status, 200);
  assert.equal((await setup.execute("SELECT count(*) AS n FROM conchinhas_extrato WHERE descricao LIKE '%[historico]%'")).rows[0].n, 1);
  await setup.execute(`INSERT INTO comentarios (id, dica_id, autora_nome, autora_email, texto, likes) VALUES
    ('proprio', 'dica', 'B', '  B@EXAMPLE.TEST ', 'Original', 0),
    ('colega', 'dica', 'A', 'a@example.test', 'Original', 0),
    ('anonimo', 'dica', 'A', NULL, 'Original', 0)`);
  const ownResults = await Promise.all(Array.from({ length: 10 }, () => patch(comentariosRoute, 'proprio', cookie('b'))));
  assert.ok(ownResults.every((response) => response.status === 200));
  assert.equal((await setup.execute("SELECT likes FROM comentarios WHERE id = 'proprio'")).rows[0].likes, 1);
  assert.equal((await setup.execute("SELECT count(*) AS n FROM conchinhas_extrato WHERE descricao LIKE '%[proprio]%'")).rows[0].n, 0);
  const otherResults = await Promise.all(Array.from({ length: 10 }, () => patch(comentariosRoute, 'colega', cookie('b'))));
  assert.ok(otherResults.every((response) => response.status === 200));
  assert.equal((await setup.execute("SELECT likes FROM comentarios WHERE id = 'colega'")).rows[0].likes, 1);
  assert.equal((await setup.execute("SELECT count(*) AS n FROM conchinhas_extrato WHERE descricao LIKE '%[colega]%'")).rows[0].n, 1);
  assert.equal((await patch(comentariosRoute, 'anonimo', cookie('b'))).status, 200);
  assert.equal((await setup.execute("SELECT count(*) AS n FROM conchinhas_extrato WHERE descricao LIKE '%[anonimo]%'")).rows[0].n, 0);

  for (const [route, query] of [[comentariosRoute, 'dicaId=dica'], [reflexoesRoute, 'rodaId=roda']] as const) {
    const get = (auth: string, pagination = '') => route.GET(new Request(`http://localhost/api/test?${query}${pagination}`, { headers: { cookie: auth } }));
    const a = await get(cookie('a'));
    assert.equal(a.headers.get('cache-control'), 'private, no-store');
    assert.equal((await a.json()).find((row: { id: string }) => row.id === 'shared').curtiu, true);
    const anonymous = await (await get('')).json();
    assert.equal(anonymous.find((row: { id: string }) => row.id === 'shared').curtiu, false);
    const b = await (await get(cookie('b'), '&page=1&limit=50')).json();
    assert.equal(b.data.find((row: { id: string }) => row.id === 'shared').curtiu, true);
    if (route === comentariosRoute) {
      assert.equal(b.data.find((row: { id: string }) => row.id === 'c1').curtiu, false);
      assert.equal(b.data.find((row: { id: string }) => row.id === 'proprio').curtiu, true);
      assert.equal(b.data.find((row: { id: string }) => row.id === 'colega').curtiu, true);
    }
  }

  await setup.execute(`WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < 999)
    INSERT INTO comentarios (id, dica_id, autora_nome, texto, likes)
    SELECT 'bulk-' || i, 'bulk', 'A', 'Texto', 0 FROM n`);
  await setup.execute(`INSERT INTO curtidas_conteudo VALUES
    ('comentario', 'bulk-0', 'a'), ('comentario', 'bulk-999', 'a')`);
  const executeSpy = t.mock.method(database.writeClient, 'execute');
  const bulkResponse = await comentariosRoute.GET(new Request('http://localhost/api/test?dicaId=bulk', { headers: { cookie: cookie('a') } }));
  const queries = executeSpy.mock.calls.map((call) => call.arguments[0] as unknown)
    .filter((statement): statement is { sql: string; args: unknown[] } =>
      typeof statement === 'object' && statement !== null && 'sql' in statement &&
      typeof statement.sql === 'string' && statement.sql.includes('conteudo_id IN') &&
      'args' in statement && Array.isArray(statement.args));
  assert.equal(queries.length, 2);
  assert.ok(queries.every((query) => query.args.length <= 999));
  executeSpy.mock.restore();
  assert.equal(bulkResponse.status, 200);
  const bulk = await bulkResponse.json();
  assert.equal(bulk.length, 1000);
  assert.deepEqual(new Set(bulk.filter((row: { curtiu: boolean }) => row.curtiu).map((row: { id: string }) => row.id)), new Set(['bulk-0', 'bulk-999']));

  await setup.execute("INSERT INTO dicas (id, titulo, descricao, curtidas) VALUES ('post', 'Post', 'Texto', 0)");
  const { ensureDicasAutorasSchema } = await import('@/lib/dicas-autoras');
  await ensureDicasAutorasSchema();
  await setup.execute("INSERT INTO dicas_autoras (dica_id, colaboradora_id) VALUES ('post', 'a')");
  const postLikes = await import('@/app/api/dicas/curtir/route');
  const posts = await import('@/app/api/dicas/route');
  const likePost = () => postLikes.POST(new Request('http://localhost/api/dicas/curtir', {
    method: 'POST',
    headers: { cookie: cookie('b'), 'content-type': 'application/json' },
    body: JSON.stringify({ dicaId: 'post' }),
  }));
  const postResults = await Promise.all(Array.from({ length: 7 }, likePost));
  assert.ok(postResults.every((response) => response.status === 200));
  assert.equal((await setup.execute("SELECT curtidas FROM dicas WHERE id = 'post'")).rows[0].curtidas, 1);
  const postReward = await setup.execute("SELECT count(*) AS n, sum(pontos) AS pontos FROM conchinhas_extrato WHERE colaboradora_id = 'b' AND acao = 'curtida_blog'");
  assert.equal(postReward.rows[0].n, 1);
  assert.equal(postReward.rows[0].pontos, 5);
  const postGet = await posts.GET(new Request('http://localhost/api/dicas?id=post', { headers: { cookie: cookie('b') } }));
  assert.equal(postGet.status, 200);
  assert.equal((await postGet.json()).curtiu, true);
  assert.equal((await likePost()).status, 200);
  const postAfterUnlike = await posts.GET(new Request('http://localhost/api/dicas?id=post', { headers: { cookie: cookie('b') } }));
  const postState = await postAfterUnlike.json();
  assert.equal(postState.curtiu, false);
  assert.equal(postState.curtidas, 0);
  assert.equal((await setup.execute("SELECT SUM(pontos) AS pontos FROM conchinhas_extrato WHERE colaboradora_id = 'b' AND acao = 'curtida_blog'")).rows[0].pontos, 0);

  await setup.execute("DELETE FROM colaboradoras WHERE id = 'b'");
  assert.equal((await setup.execute("SELECT COUNT(*) AS n FROM curtidas_conteudo WHERE usuaria_id = 'b'")).rows[0].n, 0);
  assert.ok(Number((await setup.execute("SELECT COUNT(*) AS n FROM curtidas_conteudo WHERE usuaria_id = 'a'")).rows[0].n) > 0);
});
