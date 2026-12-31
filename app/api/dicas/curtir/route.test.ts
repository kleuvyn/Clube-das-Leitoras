import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns, type Table } from 'drizzle-orm';
import { colaboradoras, dicas } from '@/lib/db/schema';

test('curtidas concorrentes e descurtidas preservam o limite e o saldo', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2027-01-05T12:00:00Z') });
  const dir = await mkdtemp(join(tmpdir(), 'clube-curtidas-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.SESSION_SECRET = 'test-session-secret-for-isolated-likes';
  const setup = createClient({ url });
  const columns = (table: Table) => Object.values(getTableColumns(table)).map((column) =>
    `"${column.name}" ${column.dataType === 'number' || column.dataType === 'boolean' || column.dataType === 'date' ? 'INTEGER' : 'TEXT'}`).join(', ');
  try {
    await setup.execute(`CREATE TABLE colaboradoras (${columns(colaboradoras)})`);
    await setup.execute('CREATE UNIQUE INDEX curtidas_colaboradora_id ON colaboradoras (id)');
    await setup.execute(`CREATE TABLE dicas (${columns(dicas)})`);
    await setup.execute('CREATE UNIQUE INDEX curtidas_dica_id ON dicas (id)');
    await setup.execute("INSERT INTO colaboradoras (id, email, role, active) VALUES ('a', 'a@example.test', 'leitora', 1), ('b', 'b@example.test', 'leitora', 1), ('c', 'c@example.test', 'leitora', 1), ('d', 'd@example.test', 'leitora', 1), ('e', 'e@example.test', 'leitora', 1)");
    for (let i = 1; i <= 20; i++) {
      await setup.execute({ sql: 'INSERT INTO dicas (id, titulo, curtidas) VALUES (?, ?, 0)', args: [`d${i}`, `Post ${i}`] });
    }

    const { createSessionToken } = await import('@/lib/session-token');
    const { ensureDicasAutorasSchema } = await import('@/lib/dicas-autoras');
    await ensureDicasAutorasSchema();
    for (let i = 1; i <= 19; i++) {
      await setup.execute({
        sql: 'INSERT INTO dicas_autoras (dica_id, colaboradora_id) VALUES (?, ?)',
        args: [`d${i}`, i === 8 ? 'a' : i === 19 ? 'e' : 'c'],
      });
    }
    const { POST } = await import('./route');
    const request = (user: string, dicaId: string) => new Request('http://localhost/api/dicas/curtir', {
      method: 'POST',
      headers: {
        cookie: `clube-sessao=${createSessionToken({ id: user, email: `${user}@example.test`, role: 'leitora' })}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ dicaId }),
    });

    for (let i = 1; i <= 5; i++) {
      const response = await POST(request('a', `d${i}`));
      assert.equal(response.status, 200);
      assert.equal((await response.json()).conchinhas.pontos, 5);
    }
    const unlike = await (await POST(request('a', 'd1'))).json();
    assert.equal(unlike.pontosRemovidos, 5);
    const sixth = await (await POST(request('a', 'd6'))).json();
    assert.equal(sixth.conchinhas.awarded, false);
    const relike = await (await POST(request('a', 'd1'))).json();
    assert.equal(relike.conchinhas.pontos, 5);
    assert.equal((await setup.execute("SELECT COUNT(*) AS n FROM conchinhas_extrato WHERE colaboradora_id = 'a' AND acao = 'curtida_blog'")).rows[0].n, 5);
    assert.equal((await setup.execute("SELECT SUM(pontos) AS n FROM conchinhas_extrato WHERE colaboradora_id = 'a' AND acao = 'curtida_blog'")).rows[0].n, 25);

    await setup.execute("UPDATE dicas SET curtidas = 2 WHERE id = 'd8'");
    await setup.execute("INSERT INTO dicas_curtidas (id, dica_id, usuario_email) VALUES ('antiga1', 'd8', 'C@example.test'), ('antiga2', 'd8', 'c@example.test')");
    await setup.execute("INSERT INTO conchinhas_extrato (id, colaboradora_id, email, acao, descricao, pontos, dia_ref) VALUES ('premio-antigo', 'c', 'c@example.test', 'curtida_blog', 'Curtiu post: Post 8 [d8]', 5, '2027-01-05')");
    const respostaAntiga = await POST(request('c', 'd8'));
    assert.equal(respostaAntiga.status, 200, await respostaAntiga.clone().text());
    const antigaRemovida = await respostaAntiga.json();
    assert.equal(antigaRemovida.pontosRemovidos, 5);
    assert.equal(antigaRemovida.curtidas, 0);
    const antigaRestaurada = await (await POST(request('c', 'd8'))).json();
    assert.equal(antigaRestaurada.conchinhas.pontos, 5);
    assert.equal(antigaRestaurada.curtidas, 1);
    assert.equal((await setup.execute("SELECT COUNT(*) AS n FROM conchinhas_extrato WHERE colaboradora_id = 'c' AND acao = 'curtida_blog'")).rows[0].n, 1);

    const simultaneous = await Promise.all(Array.from({ length: 7 }, () => POST(request('b', 'd7'))));
    const sucesso = simultaneous.filter((res) => res.status === 200).length;
    assert.equal(sucesso, 7);
    if (sucesso % 2 === 0) assert.equal((await POST(request('b', 'd7'))).status, 200);
    assert.equal((await setup.execute("SELECT COUNT(*) AS n FROM dicas_curtidas WHERE dica_id = 'd7'")).rows[0].n, 1);
    assert.equal((await setup.execute("SELECT curtidas FROM dicas WHERE id = 'd7'")).rows[0].curtidas, 1);
    assert.equal((await setup.execute("SELECT COUNT(*) AS n, SUM(pontos) AS total FROM conchinhas_extrato WHERE colaboradora_id = 'b' AND acao = 'curtida_blog'")).rows[0].n, 1);
    assert.equal((await setup.execute("SELECT SUM(pontos) AS total FROM conchinhas_extrato WHERE colaboradora_id = 'b' AND acao = 'curtida_blog'")).rows[0].total, 5);
    const aposConcorrencia = await POST(request('c', 'd8'));
    assert.equal(aposConcorrencia.status, 200, await aposConcorrencia.clone().text());
    const variasDicas = await Promise.all(Array.from({ length: 10 }, (_, i) => POST(request('d', `d${i + 9}`))));
    assert.ok(variasDicas.every((response) => response.status === 200));
    const limite = (await setup.execute("SELECT COUNT(*) AS n, SUM(pontos) AS total FROM conchinhas_extrato WHERE colaboradora_id = 'd' AND acao = 'curtida_blog'")).rows[0];
    assert.equal(limite.n, 5);
    assert.equal(limite.total, 25);
    for (const id of ['d19', 'd20']) {
      const resultado = await (await POST(request('b', id))).json();
      assert.equal(resultado.conchinhas.awarded, id === 'd19');
    }
    const propria = await (await POST(request('e', 'd19'))).json();
    assert.equal(propria.conchinhas.awarded, false);
    await setup.execute("INSERT INTO conchinhas_extrato (id, colaboradora_id, email, acao, descricao, pontos, dia_ref) VALUES ('premio-sem-autora', 'b', 'b@example.test', 'curtida_blog', 'Curtiu post: Post 20 [d20]', 5, '2027-01-05')");
    assert.equal((await (await POST(request('b', 'd20'))).json()).pontosRemovidos, 5);
    assert.equal((await (await POST(request('b', 'd20'))).json()).conchinhas.awarded, false);
    assert.equal((await setup.execute("SELECT pontos FROM conchinhas_extrato WHERE id = 'premio-sem-autora'")).rows[0].pontos, 0);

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
