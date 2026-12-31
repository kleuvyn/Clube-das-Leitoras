import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns } from 'drizzle-orm';
import { colaboradoras, comentarios, configModeracao } from '@/lib/db/schema';

test('somente a autora autenticada altera seu comentário e respostas são preservadas', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-30T12:00:00Z') });
  const dir = await mkdtemp(join(tmpdir(), 'clube-comentarios-test-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.SESSION_SECRET = 'test-session-secret-for-isolated-comments-only';
  const setup = createClient({ url });
  const columns = (table: typeof comentarios | typeof colaboradoras | typeof configModeracao) =>
    Object.values(getTableColumns(table)).map((column) =>
      `"${column.name}" ${column.dataType === 'number' || column.dataType === 'boolean' || column.dataType === 'date' ? 'INTEGER' : 'TEXT'}`).join(', ');
  try {
    await setup.execute(`CREATE TABLE colaboradoras (${columns(colaboradoras)})`);
    await setup.execute('CREATE UNIQUE INDEX colaboradoras_id_test ON colaboradoras (id)');
    await setup.execute(`CREATE TABLE comentarios (${columns(comentarios)})`);
    await setup.execute('CREATE TABLE dicas (id TEXT PRIMARY KEY, categoria TEXT)');
    await setup.execute('CREATE TABLE livro_do_mes (id TEXT PRIMARY KEY)');
    await setup.execute("INSERT INTO dicas VALUES ('dica', 'Resenha de Livro'), ('votacao', 'Minha escolha na votação')");
    await setup.execute('CREATE TABLE votacoes (id TEXT PRIMARY KEY, usuario_email TEXT)');
    await setup.execute(`CREATE TABLE config_moderacao (${columns(configModeracao)})`);
    await setup.execute("INSERT INTO colaboradoras (id, email, role, active) VALUES ('a', 'a@example.test', 'leitora', 1), ('b', 'b@example.test', 'leitora', 1)");
    await setup.execute("INSERT INTO comentarios (id, dica_id, autora_nome, autora_email, texto) VALUES ('parent', 'dica', 'A', 'a@example.test', 'Original')");
    await setup.execute("INSERT INTO comentarios (id, dica_id, autora_nome, autora_email, texto, reply_to_id) VALUES ('reply', 'dica', 'B', 'b@example.test', 'Resposta', 'parent')");
    const { createSessionToken } = await import('@/lib/session-token');
    const route = await import('./route');
    const token = (id: string) => createSessionToken({ id, email: `${id}@example.test`, role: 'leitora' });
    const request = (id: string, method: string, body?: object, cookieEmail = `${id}@example.test`) => new Request('http://localhost/api/comentarios?id=parent', {
      method,
      headers: { cookie: `clube-sessao=${token(id)}; clube-user-email=${cookieEmail}`, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    assert.equal((await route.PATCH(request('b', 'PATCH', { id: 'parent', texto: 'Invadido' }, 'a@example.test'))).status, 403);
    assert.equal((await route.DELETE(request('b', 'DELETE', undefined, 'a@example.test'))).status, 403);
    const staleToken = createSessionToken({ id: 'outra-conta', email: 'a@example.test', role: 'leitora' });
    const staleRequest = new Request('http://localhost/api/comentarios?id=parent', {
      method: 'DELETE', headers: { cookie: `clube-sessao=${staleToken}` },
    });
    assert.equal((await route.DELETE(staleRequest)).status, 401);
    const novo = await route.POST(request('b', 'POST', {
      dicaId: 'dica', autoraNome: 'B', autoraEmail: 'a@example.test', texto: 'Novo comentário',
    }));
    assert.equal(novo.status, 201);
    assert.equal((await novo.json()).autoraEmail, 'b@example.test');
    t.mock.timers.setTime(new Date('2027-01-02T12:00:00Z').getTime());
    assert.equal((await route.PATCH(request('b', 'PATCH', { id: 'parent', action: 'like' }, 'a@example.test'))).status, 200);
    const rewards = await setup.execute("SELECT email FROM conchinhas_extrato WHERE acao = 'curtida_comentario'");
    assert.equal(rewards.rows.length, 1);
    assert.equal(rewards.rows[0].email, 'b@example.test');
    assert.equal((await route.PATCH(request('a', 'PATCH', { id: 'parent', texto: 'Atualizado' }))).status, 200);
    assert.equal((await route.DELETE(request('a', 'DELETE'))).status, 200);
    const rows = await setup.execute("SELECT id, texto, autora_email, deleted_at, reply_to_id FROM comentarios WHERE id IN ('parent', 'reply') ORDER BY id");
    assert.equal(rows.rows[0].texto, '');
    assert.equal(rows.rows[0].autora_email, null);
    assert.notEqual(rows.rows[0].deleted_at, null);
    assert.equal(rows.rows[1].texto, 'Resposta');
    assert.equal(rows.rows[1].reply_to_id, 'parent');
    assert.equal((await route.PATCH(request('a', 'PATCH', { id: 'parent', texto: 'Tentativa' }))).status, 403);
    await setup.execute("INSERT INTO comentarios (id, dica_id, autora_nome, autora_email, texto) VALUES ('outro', 'dica', 'A', 'a@example.test', 'Oi'), ('proprio', 'dica', 'B', 'b@example.test', 'Oi')");
    for (const replyToId of ['outro', 'proprio']) {
      const resposta = await route.POST(request('b', 'POST', { dicaId: 'dica', autoraNome: 'B', texto: 'Resposta', replyToId }));
      assert.equal(resposta.status, 201);
    }
    const bonusRespostas = await setup.execute("SELECT pontos FROM conchinhas_extrato WHERE acao = 'missao_resposta'");
    assert.equal(bonusRespostas.rows.length, 1);
    assert.equal(bonusRespostas.rows[0].pontos, 5);
    await setup.execute("INSERT INTO votacoes VALUES ('voto-1', 'b@example.test')");
    for (let i = 0; i < 2; i++) {
      const comentario = await route.POST(request('b', 'POST', { dicaId: 'votacao', autoraNome: 'B', texto: 'Escolhi este livro' }));
      assert.equal(comentario.status, 201);
    }
    const bonusVoto = await setup.execute("SELECT pontos FROM conchinhas_extrato WHERE acao = 'missao_voto_comentario'");
    assert.equal(bonusVoto.rows.length, 1);
    assert.equal(bonusVoto.rows[0].pontos, 20);
    await setup.execute("INSERT INTO dicas VALUES ('roda', 'Pós-Roda'), ('livro', 'Livro do Mês'), ('encontro', 'Fui ao encontro'), ('outros', 'Outros')");
    await setup.execute("INSERT INTO livro_do_mes VALUES ('mes')");
    await setup.execute(`INSERT INTO comentarios (id, dica_id, livro_do_mes_id, autora_nome, autora_email, texto, foto_url, deleted_at) VALUES
      ('foto-roda', 'roda', NULL, 'A', 'a@example.test', '', '/roda.jpg', NULL),
      ('foto-livro', 'livro', NULL, 'A', 'a@example.test', '', '/livro.jpg', NULL),
      ('foto-encontro', 'encontro', NULL, 'A', 'a@example.test', '', '/encontro.jpg', NULL),
      ('foto-direta', NULL, 'mes', 'A', 'a@example.test', '', '/direta.jpg', NULL),
      ('foto-fora', 'outros', NULL, 'A', 'a@example.test', '', '/fora.jpg', NULL),
      ('foto-apagada', 'roda', NULL, 'A', 'a@example.test', '', '/apagada.jpg', 1)`);
    const galeria = await import('../eventos/galeria/route');
    const fotos = await (await galeria.GET()).json();
    assert.deepEqual(new Set(fotos.fotos.map((foto: { url: string }) => foto.url)), new Set(['/roda.jpg', '/livro.jpg', '/encontro.jpg', '/direta.jpg']));
    const apagarFoto = new Request('http://localhost/api/comentarios?id=foto-roda', {
      method: 'DELETE', headers: { cookie: `clube-sessao=${token('a')}` },
    });
    assert.equal((await route.DELETE(apagarFoto)).status, 200);
    const atualizada = await (await galeria.GET()).json();
    assert.equal(atualizada.fotos.some((foto: { url: string }) => foto.url === '/roda.jpg'), false);

    await setup.execute("INSERT INTO dicas VALUES ('limite1', 'Outros'), ('limite2', 'Outros'), ('limite3', 'Outros'), ('limite4', 'Outros'), ('limite5', 'Outros'), ('limite6', 'Outros')");
    const comentar = (dicaId: string, texto: string) => route.POST(request('a', 'POST', { dicaId, autoraNome: 'A', texto }));
    const primeiro = await comentar('limite1', 'Primeira mensagem');
    assert.equal(primeiro.status, 201);
    const idPrimeiro = (await primeiro.json()).id;
    const apagarPrimeiro = new Request(`http://localhost/api/comentarios?id=${idPrimeiro}`, {
      method: 'DELETE', headers: { cookie: `clube-sessao=${token('a')}` },
    });
    assert.equal((await route.DELETE(apagarPrimeiro)).status, 200);
    assert.equal((await comentar('limite1', 'Outra mensagem')).status, 201);
    assert.equal((await setup.execute("SELECT COUNT(*) AS n FROM conchinhas_extrato WHERE colaboradora_id = 'a' AND acao = 'comentario'")).rows[0].n, 1);
    for (let i = 2; i <= 6; i++) assert.equal((await comentar(`limite${i}`, `Mensagem ${i}`)).status, 201);
    assert.equal((await setup.execute("SELECT COUNT(*) AS n FROM conchinhas_extrato WHERE colaboradora_id = 'a' AND acao = 'comentario'")).rows[0].n, 5);
    assert.equal((await comentar('inexistente', 'Tentativa')).status, 404);
    assert.equal((await route.POST(request('a', 'POST', {
      dicaId: 'limite1', livroDoMesId: 'mes', autoraNome: 'A', texto: 'Tentativa',
    }))).status, 400);
    t.mock.timers.setTime(new Date('2027-01-03T12:00:00Z').getTime());
    assert.equal((await comentar('limite1', 'Comentário no dia seguinte')).status, 201);
    assert.equal((await setup.execute("SELECT COUNT(*) AS n FROM conchinhas_extrato WHERE colaboradora_id = 'a' AND acao = 'comentario'")).rows[0].n, 6);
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
