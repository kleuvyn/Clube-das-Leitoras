import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { desc } from 'drizzle-orm';

test('saldo anual preserva o extrato e as regras de concessão', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-31T12:00:00Z') });
  const dir = await mkdtemp(join(tmpdir(), 'clube-paginas-test-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  const setup = createClient({ url });
  try {
    await setup.execute('CREATE TABLE colaboradoras (id TEXT PRIMARY KEY, email TEXT, conchinhas INTEGER)');
    await setup.execute("INSERT INTO colaboradoras VALUES ('leitora', 'leitora@example.test', 999), ('outra', 'outra@example.test', 0)");
    await setup.execute(`CREATE TABLE conchinhas_extrato (
      id TEXT PRIMARY KEY, colaboradora_id TEXT, email TEXT, acao TEXT, descricao TEXT,
      pontos INTEGER, dia_ref TEXT, created_at INTEGER
    )`);
    await setup.execute(`INSERT INTO conchinhas_extrato VALUES
      ('old', 'leitora', 'leitora@example.test', 'comentario', '', 99, '2026-12-31', 0),
      ('new', 'leitora', 'leitora@example.test', 'comentario', '', 10, '2027-01-31', 0),
      ('next', 'leitora', 'leitora@example.test', 'comentario', '', 5, '2028-01-01', 0),
      ('outra', 'outra', 'outra@example.test', 'comentario', '', 20, '2027-01-01', 0)`);
    const { CONCHINHAS_REGRAS, concederConchinhas, getSaldoPaginas, saldoPaginasSql } = await import('./conchinhas');
    const { db } = await import('./db');
    const { colaboradoras } = await import('./db/schema');
    const saldo = saldoPaginasSql(new Date('2027-06-01T12:00:00Z'));
    const ranking = await db.select({ id: colaboradoras.id, saldo }).from(colaboradoras).orderBy(desc(saldo));
    assert.deepEqual(ranking, [{ id: 'outra', saldo: 20 }, { id: 'leitora', saldo: 10 }]);
    assert.equal(await getSaldoPaginas('leitora', new Date('2027-06-01T12:00:00Z')), 10);
    assert.equal(await getSaldoPaginas('leitora', new Date('2028-01-01T03:00:00Z')), 5);
    assert.equal((await concederConchinhas({ email: 'leitora@example.test', acao: 'comentario' })).awarded, false);
    assert.equal((await setup.execute('SELECT COUNT(*) AS n FROM conchinhas_extrato')).rows[0].n, 4);
    t.mock.timers.setTime(new Date('2027-02-28T12:00:00Z').getTime());
    assert.equal(CONCHINHAS_REGRAS.some((regra) => regra.acao === 'leitura_reflexao'), false);
    assert.equal((await concederConchinhas({ email: 'leitora@example.test', acao: 'leitura_reflexao' })).awarded, false);
    for (let i = 0; i < 5; i++) {
      const resultado = await concederConchinhas({ email: 'leitora@example.test', acao: 'comentario' });
      assert.equal(resultado.pontos, 10);
      assert.equal(resultado.awarded, true);
    }
    assert.equal((await concederConchinhas({ email: 'leitora@example.test', acao: 'comentario' })).awarded, false);
    assert.equal(await getSaldoPaginas('leitora'), 60);
    t.mock.timers.setTime(new Date('2027-03-01T12:00:00Z').getTime());
    const simultaneos = await Promise.all(Array.from({ length: 10 }, () =>
      concederConchinhas({ email: 'leitora@example.test', acao: 'comentario' })));
    assert.equal(simultaneos.filter((resultado) => resultado.awarded).length, 5);
    assert.equal(await getSaldoPaginas('leitora'), 85);
    t.mock.timers.setTime(new Date('2028-01-01T03:00:00Z').getTime());
    assert.equal(await getSaldoPaginas('leitora'), 5);
    assert.equal((await setup.execute('SELECT COUNT(*) AS n FROM conchinhas_extrato')).rows[0].n, 14);
    t.mock.timers.setTime(new Date('2027-04-04T12:00:00Z').getTime());
    const fila = await Promise.all(Array.from({ length: 5 }, () =>
      concederConchinhas({ email: 'leitora@example.test', acao: 'roda_vozes' })));
    assert.equal(fila.filter((item) => item.awarded).length, 1);
    t.mock.timers.setTime(new Date('2027-04-05T12:00:00Z').getTime());
    assert.equal((await concederConchinhas({ email: 'leitora@example.test', acao: 'roda_vozes' })).awarded, false);
    t.mock.timers.setTime(new Date('2027-05-01T12:00:00Z').getTime());
    assert.equal((await concederConchinhas({ email: 'leitora@example.test', acao: 'roda_vozes' })).awarded, true);
    t.mock.timers.setTime(new Date('2027-05-02T12:00:00Z').getTime());
    const primeiroPost = await concederConchinhas({ email: 'leitora@example.test', acao: 'post_blog' });
    assert.equal(primeiroPost.awarded, true);
    assert.equal(primeiroPost.pontos, 30);
    const segundoPostMesmoDia = await concederConchinhas({ email: 'leitora@example.test', acao: 'post_blog' });
    assert.equal(segundoPostMesmoDia.awarded, false);
    t.mock.timers.setTime(new Date('2027-05-03T12:00:00Z').getTime());
    const postDiaSeguinte = await concederConchinhas({ email: 'leitora@example.test', acao: 'post_blog' });
    assert.equal(postDiaSeguinte.awarded, true);
    assert.equal(postDiaSeguinte.pontos, 30);
    const database = await import('./db');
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
