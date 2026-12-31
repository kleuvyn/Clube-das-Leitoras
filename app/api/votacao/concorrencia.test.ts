import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns, type Table } from 'drizzle-orm';
import { colaboradoras, livros, votacaoConfig, votacoes, votacoesHistorico } from '@/lib/db/schema';

test('requisições simultâneas não duplicam voto nem inscrição na urna', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2027-01-05T12:00:00Z') });
  const dir = await mkdtemp(join(tmpdir(), 'clube-votos-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.SESSION_SECRET = 'test-session-secret-for-isolated-votes';
  const setup = createClient({ url });
  const columns = (table: Table) => Object.values(getTableColumns(table)).map((column) =>
    `"${column.name}" ${column.dataType === 'number' || column.dataType === 'boolean' || column.dataType === 'date' ? 'INTEGER' : 'TEXT'}`).join(', ');
  try {
    for (const [name, table] of [['colaboradoras', colaboradoras], ['livros', livros], ['votacao_config', votacaoConfig], ['votacoes', votacoes], ['votacoes_historico', votacoesHistorico]] as const) {
      await setup.execute(`CREATE TABLE ${name} (${columns(table)})`);
    }
    await setup.execute('CREATE UNIQUE INDEX colaboradoras_votos_id ON colaboradoras (id)');
    await setup.execute("INSERT INTO colaboradoras (id, email, role, active) VALUES ('a', 'a@example.test', 'leitora', 1)");
    await setup.execute("INSERT INTO livros (id, tipo) VALUES ('livro', 'candidato')");
    await setup.execute("INSERT INTO votacao_config (id, ativa, permitir_sugestoes, created_at) VALUES ('cfg', 1, 1, 1)");
    const { createSessionToken } = await import('@/lib/session-token');
    const voto = await import('./route');
    const sorteio = await import('../sorteios/route');
    const config = await voto.GET(new Request('http://localhost/api/votacao'));
    assert.equal(config.status, 200);
    assert.equal((await config.json()).permitirSugestoes, false);
    await sorteio.GET();
    const token = createSessionToken({ id: 'a', email: 'a@example.test', role: 'leitora' });
    const request = (path: string, body: object) => new Request(`http://localhost${path}`, {
      method: 'POST',
      headers: { cookie: `clube-sessao=${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const votos = await Promise.all(Array.from({ length: 8 }, () => voto.POST(request('/api/votacao', { opcaoId: 'livro' }))));
    assert.equal(votos.filter((res) => res.status === 200).length, 1);
    assert.equal(votos.filter((res) => res.status === 409).length, 7);
    assert.equal((await setup.execute('SELECT COUNT(*) AS n FROM votacoes')).rows[0].n, 1);
    await setup.execute('DELETE FROM votacoes');
    assert.equal((await voto.POST(request('/api/votacao', { opcaoId: 'livro' }))).status, 200);

    const inscricoes = await Promise.all(Array.from({ length: 8 }, () => sorteio.POST(request('/api/sorteios', {
      action: 'addParticipante', payload: { nome: 'Ana' },
    }))));
    assert.equal(inscricoes.filter((res) => res.status === 200).length, 1);
    assert.equal(inscricoes.filter((res) => res.status === 409).length, 7);
    assert.equal((await setup.execute('SELECT COUNT(*) AS n FROM sorteios_participantes')).rows[0].n, 1);
    const premios = await setup.execute("SELECT acao, COUNT(*) AS n FROM conchinhas_extrato GROUP BY acao");
    assert.equal(premios.rows.length, 2);
    assert.equal(premios.rows.find((row) => row.acao === 'votacao')?.n, 2);
    assert.equal(premios.rows.find((row) => row.acao === 'sorteio')?.n, 1);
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
