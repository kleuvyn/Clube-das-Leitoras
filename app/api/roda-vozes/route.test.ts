import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns, type Table } from 'drizzle-orm';
import { colaboradoras, dicas, participantesRodaVozes, reflexoesRodaOnline, rodaVozes } from '@/lib/db/schema';

test('bônus da roda exige fila vinculada ao mesmo encontro e não duplica', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2027-01-02T12:00:00Z') });
  const dir = await mkdtemp(join(tmpdir(), 'clube-roda-missao-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.SESSION_SECRET = 'test-session-secret-for-isolated-roda-only';
  const setup = createClient({ url });
  const columns = (table: Table) => Object.values(getTableColumns(table)).map((column) =>
    `"${column.name}" ${column.dataType === 'number' || column.dataType === 'boolean' || column.dataType === 'date' ? 'INTEGER' : 'TEXT'}`).join(', ');
  try {
    await setup.execute(`CREATE TABLE colaboradoras (${columns(colaboradoras)})`);
    await setup.execute('CREATE UNIQUE INDEX colaboradoras_roda_id ON colaboradoras (id)');
    await setup.execute(`CREATE TABLE roda_vozes (${columns(rodaVozes)})`);
    await setup.execute('CREATE UNIQUE INDEX roda_vozes_sessao ON roda_vozes (session_id)');
    await setup.execute(`CREATE TABLE participantes_roda_vozes (${columns(participantesRodaVozes)})`);
    await setup.execute(`CREATE TABLE reflexoes_roda_online (${columns(reflexoesRodaOnline)})`);
    await setup.execute(`CREATE TABLE dicas (${columns(dicas)})`);
    await setup.execute('CREATE UNIQUE INDEX dicas_roda_id ON dicas (id)');
    await setup.execute('CREATE TABLE rodaonline (id TEXT PRIMARY KEY, title TEXT, date INTEGER)');
    await setup.execute('CREATE TABLE encontros (id TEXT PRIMARY KEY, titulo TEXT, data INTEGER)');
    await setup.execute("INSERT INTO colaboradoras (id, email, role, active) VALUES ('a', 'a@example.test', 'leitora', 1), ('b', 'b@example.test', 'leitora', 1), ('c', 'c@example.test', 'leitora', 1), ('admin', 'admin@example.test', 'admin', 1)");
    await setup.execute("INSERT INTO roda_vozes (id, session_id, status) VALUES ('fila', 'roda-2027-01', 'ativa')");
    await setup.execute("INSERT INTO rodaonline (id, date) VALUES ('online-1', 1800000000), ('online-2', 1800000000), ('online-3', 1800000000), ('antigo', 1700000000), ('dezembro', 1829826000)");
    await setup.execute("INSERT INTO encontros (id, data) VALUES ('presencial-1', 1800000000)");
    const { createSessionToken } = await import('@/lib/session-token');
    const fila = await import('./route');
    const reflexoes = await import('../rodaonline/reflexoes/route');
    const confirmacoes = await import('./confirmacoes/route');
    const { publicarDicaComMissao } = await import('@/lib/missoes-blog');
    const post = (urlPath: string, id: string | null, body: object) => new Request(`http://localhost${urlPath}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(id ? { cookie: `clube-sessao=${createSessionToken({ id, email: `${id}@example.test`, role: 'leitora' })}` } : {}),
      },
      body: JSON.stringify(body),
    });

    assert.equal((await fila.POST(post('/api/roda-vozes', null, { nome: 'Visitante', encontro: 'online:online-1' }))).status, 401);
    assert.equal((await fila.POST(post('/api/roda-vozes', 'a', { nome: 'Ana', encontro: 'online:ausente' }))).status, 404);
    assert.equal((await fila.POST(post('/api/roda-vozes', 'a', { nome: 'Ana', encontro: 'online:antigo' }))).status, 404);
    assert.equal((await fila.POST(post('/api/roda-vozes', 'a', { nome: 'Ana', encontro: 'online:dezembro' }))).status, 404);
    t.mock.timers.setTime(new Date('2027-12-10T12:00:00Z').getTime());
    assert.equal((await fila.POST(post('/api/roda-vozes', 'a', { nome: 'Ana', encontro: 'online:dezembro' }))).status, 404);
    t.mock.timers.setTime(new Date('2026-12-30T12:00:00Z').getTime());
    assert.equal((await fila.POST(post('/api/roda-vozes', 'a', { nome: 'Ana', encontro: 'online:online-1' }))).status, 404);
    assert.equal((await confirmacoes.POST(post('/api/roda-vozes/confirmacoes', 'admin', { colaboradoraId: 'a', encontro: 'online:online-1' }))).status, 409);
    t.mock.timers.setTime(new Date('2027-01-02T12:00:00Z').getTime());
    assert.equal((await fila.POST(post('/api/roda-vozes', 'a', { nome: 'Ana', encontro: 'online:online-1' }))).status, 200);
    const outroEncontro = await fila.POST(post('/api/roda-vozes', 'a', { nome: 'Ana', encontro: 'online:online-3' }));
    assert.equal(outroEncontro.status, 200);
    assert.equal((await fila.POST(post('/api/roda-vozes', 'b', { nome: 'Ana', encontro: 'online:online-1' }))).status, 409);
    assert.equal((await fila.POST(post('/api/roda-vozes', 'a', { nome: 'Outro nome', encontro: 'online:online-1' }))).status, 409);
    assert.equal((await fila.POST(post('/api/roda-vozes', 'b', { nome: 'Bia', encontro: 'presencial:presencial-1' }))).status, 200);
    const listar = (encontro: string) => fila.GET(new Request(`http://localhost/api/roda-vozes?encontro=${encontro}`));
    const online = await (await listar('online:online-1')).json();
    const presencial = await (await listar('presencial:presencial-1')).json();
    assert.deepEqual(online.participantes.map((item: { nome: string }) => item.nome), ['Ana']);
    assert.deepEqual(presencial.participantes.map((item: { nome: string }) => item.nome), ['Bia']);
    const ausente = await fila.POST(post('/api/roda-vozes', 'b', { nome: 'Beatriz', encontro: 'online:online-3' }));
    const ausenteId = (await ausente.json()).participante.id;
    const remover = (id: string) => new Request('http://localhost/api/roda-vozes', {
      method: 'DELETE', headers: { cookie: `clube-sessao=${createSessionToken({ id, email: `${id}@example.test`, role: 'leitora' })}`, 'content-type': 'application/json' },
      body: JSON.stringify({ participanteId: ausenteId }),
    });
    assert.equal((await fila.DELETE(remover('b'))).status, 403);
    assert.equal((await fila.DELETE(remover('admin'))).status, 200);
    assert.equal((await (await listar('online:online-3')).json()).participantes.length, 1);
    const adminToken = createSessionToken({ id: 'admin', email: 'admin@example.test', role: 'admin' });
    const filaAdmin = await fila.GET(new Request('http://localhost/api/roda-vozes?encontro=online:online-3', {
      headers: { cookie: `clube-sessao=${adminToken}` },
    }));
    const dadosAdmin = await filaAdmin.json();
    assert.deepEqual(dadosAdmin.ausentes.map((item: { nome: string }) => item.nome), ['Beatriz']);
    const adminRequest = (method: string, body: object) => new Request('http://localhost/api/roda-vozes', {
      method, headers: { cookie: `clube-sessao=${adminToken}`, 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    const ausentePresencial = await fila.POST(post('/api/roda-vozes', 'c', { nome: 'Clara', encontro: 'presencial:presencial-1' }));
    const ausentePresencialId = (await ausentePresencial.json()).participante.id;
    assert.equal((await fila.DELETE(adminRequest('DELETE', { participanteId: ausentePresencialId }))).status, 200);
    assert.deepEqual((await (await listar('presencial:presencial-1')).json()).participantes.map((item: { nome: string }) => item.nome), ['Bia']);
    assert.deepEqual((await (await listar('online:online-1')).json()).participantes.map((item: { nome: string }) => item.nome), ['Ana']);
    assert.equal((await fila.PATCH(adminRequest('PATCH', { id: dadosAdmin.roda.id, status: 'pausada' }))).status, 200);
    assert.equal((await fila.POST(post('/api/roda-vozes', 'b', { nome: 'Bia', encontro: 'online:online-3' }))).status, 403);
    assert.equal((await fila.DELETE(adminRequest('DELETE', { id: dadosAdmin.roda.id }))).status, 200);
    assert.equal((await (await listar('online:online-3')).json()).participantes.length, 0);
    assert.equal((await (await listar('online:online-1')).json()).participantes.length, 1);
    assert.equal((await setup.execute({ sql: 'SELECT COUNT(*) AS n FROM missoes_roda_fila WHERE participante_id = ?', args: [ausenteId] })).rows[0].n, 0);

    const enviarReflexao = (id: string | null, rodaId: string) => reflexoes.POST(post('/api/rodaonline/reflexoes', id, {
      rodaId, autoraNome: 'Ana', autoraEmail: 'a@example.test', texto: 'Minha reflexão',
    }));
    assert.equal((await enviarReflexao(null, 'online-1')).status, 201);
    assert.equal((await enviarReflexao('a', 'online-2')).status, 201);
    assert.equal((await enviarReflexao('a', 'online-1')).status, 201);
    assert.equal((await enviarReflexao('a', 'online-1')).status, 201);
    assert.equal((await setup.execute("SELECT COUNT(*) AS n FROM conchinhas_extrato WHERE acao = 'missao_roda_reflexao'")).rows[0].n, 0);

    const confirmar = (id: string, colaboradoraId: string, encontro: string) =>
      confirmacoes.POST(post('/api/roda-vozes/confirmacoes', id, { colaboradoraId, encontro }));
    assert.equal((await confirmar('a', 'a', 'online:online-1')).status, 403);
    const confirmacaoOnline = await confirmar('admin', 'a', 'online:online-1');
    assert.equal(confirmacaoOnline.status, 200);
    assert.equal((await confirmacaoOnline.json()).premiado, true);
    assert.equal((await (await confirmar('admin', 'a', 'online:online-1')).json()).premiado, false);
    assert.equal((await confirmar('admin', 'b', 'presencial:presencial-1')).status, 200);

    const dica = { categoria: 'Pós-Roda', titulo: 'Nossa roda', descricao: 'Minhas impressões' };
    const encontro = { tipo: 'presencial', id: 'presencial-1' };
    assert.equal((await publicarDicaComMissao(dica, { id: 'a', email: 'a@example.test' }, new Date(), encontro)).pontosBonus, 0);
    assert.equal((await publicarDicaComMissao(dica, { id: 'b', email: 'b@example.test' }, new Date(), encontro)).pontosBonus, 25);
    assert.equal((await publicarDicaComMissao(dica, { id: 'b', email: 'b@example.test' }, new Date(), encontro)).pontosBonus, 0);
    const premios = await setup.execute("SELECT colaboradora_id, pontos FROM conchinhas_extrato WHERE acao = 'missao_roda_reflexao' ORDER BY colaboradora_id");
    assert.deepEqual(premios.rows.map((row) => [row.colaboradora_id, row.pontos]), [['a', 25], ['b', 25]]);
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
