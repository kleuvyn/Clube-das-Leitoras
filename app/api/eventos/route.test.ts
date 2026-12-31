import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns, type Table } from 'drizzle-orm';
import { colaboradoras, encontros, eventoConfirmacoes, livroDoMes } from '@/lib/db/schema';

test('encontros mensais e confirmações respeitam o calendário e a conta', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-30T12:00:00Z') });
  const dir = await mkdtemp(join(tmpdir(), 'clube-eventos-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.SESSION_SECRET = 'test-session-secret-for-isolated-events';
  const setup = createClient({ url });
  const columns = (table: Table) => Object.values(getTableColumns(table)).map((column) =>
    `"${column.name}" ${column.dataType === 'number' || column.dataType === 'boolean' || column.dataType === 'date' ? 'INTEGER' : 'TEXT'}`).join(', ');
  try {
    await setup.execute(`CREATE TABLE colaboradoras (${columns(colaboradoras)})`);
    await setup.execute('CREATE UNIQUE INDEX evento_membro_id ON colaboradoras (id)');
    await setup.execute(`CREATE TABLE encontros (${columns(encontros)})`);
    await setup.execute('CREATE UNIQUE INDEX evento_id ON encontros (id)');
    await setup.execute(`CREATE TABLE evento_confirmacoes (${columns(eventoConfirmacoes)})`);
    await setup.execute(`CREATE TABLE livro_do_mes (${columns(livroDoMes)})`);
    await setup.execute("INSERT INTO colaboradoras (id, email, role, active) VALUES ('a', 'a@example.test', 'leitora', 1), ('b', 'b@example.test', 'leitora', 1), ('admin', 'admin@example.test', 'admin', 1)");
    await setup.execute("INSERT INTO encontros (id, titulo, data) VALUES ('antigo', 'Antigo', 1700000000), ('manual-futuro', 'Evento manual', 1830000000)");
    const { garantirEncontrosMensais } = await import('@/lib/eventos-recorrentes');
    await garantirEncontrosMensais();
    await garantirEncontrosMensais();
    const eventos = await setup.execute("SELECT id, data, hora_inicio, local FROM encontros WHERE id LIKE 'roda-leitura-%' ORDER BY id");
    assert.equal(eventos.rows.length, 11);
    assert.equal(eventos.rows.some((evento) => evento.id === 'roda-leitura-2027-12'), false);
    for (const evento of eventos.rows) {
      const data = new Date(Number(evento.data) * 1000);
      assert.equal(data.getUTCDay(), 0);
      assert.equal(new Date(data.getTime() + 7 * 86400000).getUTCMonth() === data.getUTCMonth(), false);
      assert.equal(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(data), '10:00');
      assert.equal(evento.local, 'Biblioteca Nacional de Brasília');
    }
    await setup.execute("DELETE FROM encontros WHERE id = 'roda-leitura-2027-11'");
    await garantirEncontrosMensais();
    assert.equal((await setup.execute("SELECT COUNT(*) AS n FROM encontros WHERE id = 'roda-leitura-2027-11'")).rows[0].n, 0);
    await garantirEncontrosMensais(new Date('2027-12-01T12:00:00Z'));
    const fevereiro = await setup.execute("SELECT data FROM encontros WHERE id = 'roda-leitura-2028-02'");
    assert.equal(new Date(Number(fevereiro.rows[0].data) * 1000).toISOString(), '2028-02-27T13:00:00.000Z');

    const { createSessionToken } = await import('@/lib/session-token');
    const rsvp = await import('./confirmar/route');
    const agenda = await import('./route');
    assert.equal((await agenda.GET(new Request('http://localhost/api/eventos?gestao=1'))).status, 401);
    const leitoraToken = createSessionToken({ id: 'a', email: 'a@example.test', role: 'leitora' });
    assert.equal((await agenda.GET(new Request('http://localhost/api/eventos?gestao=1', {
      headers: { cookie: `clube-sessao=${leitoraToken}` },
    }))).status, 403);
    const antes = await (await agenda.GET(new Request('http://localhost/api/eventos'))).json();
    assert.equal(antes.some((evento: { id: string }) => evento.id.startsWith('roda-leitura-')), false);
    const request = (id: string | null, eventoId: string, status = 'vou') => new Request('http://localhost/api/eventos/confirmar', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(id ? { cookie: `clube-sessao=${createSessionToken({ id, email: `${id}@example.test`, role: 'leitora' })}` } : {}) },
      body: JSON.stringify({ eventoId, email: 'b@example.test', status }),
    });
    assert.equal((await rsvp.POST(request(null, 'roda-leitura-2027-01'))).status, 401);
    assert.equal((await rsvp.POST(request('a', 'roda-leitura-2027-01'))).status, 200);
    assert.equal((await setup.execute('SELECT COUNT(*) AS n FROM conchinhas_extrato')).rows[0].n, 0);
    t.mock.timers.setTime(new Date('2027-01-01T02:59:59Z').getTime());
    const antesDoAno = await (await agenda.GET(new Request('http://localhost/api/eventos'))).json();
    assert.equal(antesDoAno.some((evento: { id: string }) => evento.id.startsWith('roda-leitura-')), false);
    t.mock.timers.setTime(new Date('2027-01-01T03:00:00Z').getTime());
    await setup.execute("INSERT INTO livro_do_mes (id, ano, num, mes, livro, autora, foto) VALUES ('livro-jan', 2027, 1, 'Janeiro', 'Livro de janeiro', 'Autora', '/capa.jpg'), ('livro-fev', 2027, 2, 'Fevereiro', 'Livro de fevereiro', 'Autora', '/outra.jpg')");
    const janeiro = await (await agenda.GET(new Request('http://localhost/api/eventos'))).json();
    assert.ok(janeiro.some((evento: { id: string }) => evento.id === 'manual-futuro'));
    const rodasJaneiro = janeiro.filter((evento: { id: string }) => evento.id.startsWith('roda-leitura-'));
    assert.equal(rodasJaneiro.length, 1);
    assert.equal(rodasJaneiro[0].id, 'roda-leitura-2027-01');
    assert.equal(rodasJaneiro[0].title, 'Roda de leitura · Livro de janeiro');
    assert.equal(rodasJaneiro[0].imageUrl, '/capa.jpg');
    const pagina = await (await agenda.GET(new Request('http://localhost/api/eventos?page=1&limit=1'))).json();
    assert.equal(pagina.pagination.total, 3);
    const adminToken = createSessionToken({ id: 'admin', email: 'admin@example.test', role: 'admin' });
    const gestao = await (await agenda.GET(new Request('http://localhost/api/eventos?gestao=1', {
      headers: { cookie: `clube-sessao=${adminToken}` },
    }))).json();
    assert.ok(gestao.some((evento: { id: string }) => evento.id === 'roda-leitura-2027-02'));
    assert.equal((await rsvp.POST(request('a', 'antigo'))).status, 200);
    assert.equal((await rsvp.POST(request('a', 'inexistente'))).status, 404);
    assert.equal((await rsvp.POST(request('a', 'roda-leitura-2027-01'))).status, 200);
    assert.equal((await rsvp.POST(request('a', 'roda-leitura-2027-01', 'nao_vou'))).status, 200);
    assert.equal((await rsvp.POST(request('a', 'roda-leitura-2027-01'))).status, 200);
    const pontos = await setup.execute("SELECT email, pontos FROM conchinhas_extrato WHERE acao = 'evento_rsvp'");
    assert.deepEqual(pontos.rows.map((row) => [row.email, row.pontos]), [['a@example.test', 15]]);
    t.mock.timers.setTime(new Date('2027-02-01T02:59:59Z').getTime());
    const antesDaVirada = await (await agenda.GET(new Request('http://localhost/api/eventos'))).json();
    assert.ok(antesDaVirada.some((evento: { id: string }) => evento.id === 'roda-leitura-2027-01'));
    t.mock.timers.setTime(new Date('2027-02-01T03:00:00Z').getTime());
    const fevereiroPublico = await (await agenda.GET(new Request('http://localhost/api/eventos'))).json();
    const rodasFevereiro = fevereiroPublico.filter((evento: { id: string }) => evento.id.startsWith('roda-leitura-'));
    assert.equal(rodasFevereiro.length, 1);
    assert.equal(rodasFevereiro[0].id, 'roda-leitura-2027-02');
    assert.equal(rodasFevereiro[0].title, 'Roda de leitura · Livro de fevereiro');
    t.mock.timers.setTime(new Date('2027-03-01T03:00:00Z').getTime());
    const marco = await (await agenda.GET(new Request('http://localhost/api/eventos'))).json();
    assert.equal(marco.find((evento: { id: string }) => evento.id === 'roda-leitura-2027-03').title, 'Roda de leitura presencial');
    t.mock.timers.setTime(new Date('2027-12-01T03:00:00Z').getTime());
    const dezembro = await (await agenda.GET(new Request('http://localhost/api/eventos'))).json();
    assert.equal(dezembro.some((evento: { id: string }) => evento.id.startsWith('roda-leitura-')), false);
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
