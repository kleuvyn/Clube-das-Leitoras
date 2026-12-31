import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';

test('missões do blog premiam uma vez por semana, categoria e leitora', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'clube-missoes-test-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  const setup = createClient({ url });
  try {
    await setup.execute('CREATE TABLE colaboradoras (id TEXT PRIMARY KEY, conchinhas INTEGER)');
    await setup.execute("INSERT INTO colaboradoras VALUES ('leitora', 0), ('outra', 0)");
    await setup.execute(`CREATE TABLE dicas (
      id TEXT PRIMARY KEY, categoria TEXT, titulo TEXT NOT NULL, descricao TEXT NOT NULL,
      imagem TEXT, texto_completo TEXT, icon_name TEXT, autora_nome TEXT,
      curtidas INTEGER NOT NULL DEFAULT 0, created_at INTEGER
    )`);
    await setup.execute('CREATE TABLE livro_do_mes (id TEXT PRIMARY KEY, ano INTEGER, num INTEGER, mes TEXT, updated_at INTEGER)');
    await setup.execute("INSERT INTO livro_do_mes VALUES ('livro-jan', 2027, 1, 'Janeiro', 1)");
    const { publicarDicaComMissao } = await import('./missoes-blog');
    const member = { id: 'leitora', email: 'leitora@example.test' };
    const post = { categoria: 'Leituras do Mês', titulo: 'Meu livro', descricao: 'Minhas impressões' };
    const publicar = (date: string, categoria = post.categoria, pessoa = member) =>
      publicarDicaComMissao({ ...post, categoria }, pessoa, new Date(date));

    const anterior = await publicar('2026-12-31T12:00:00Z');
    assert.equal(anterior.bonus, false);
    const autora = await setup.execute({ sql: 'SELECT colaboradora_id FROM dicas_autoras WHERE dica_id = ?', args: [anterior.publicacao.id] });
    assert.equal(autora.rows[0].colaboradora_id, member.id);
    assert.equal((await publicar('2027-01-01T12:00:00Z')).bonus, true);
    assert.equal((await publicar('2027-01-03T12:00:00Z')).bonus, false);
    assert.equal((await publicar('2027-01-03T12:00:00Z', 'Livros Favoritos')).bonus, true);
    assert.equal((await publicar('2027-01-03T12:00:00Z', 'Livro do Mês')).pontosBonus, 15);
    assert.equal((await publicar('2027-01-03T12:00:00Z', 'Livro do Mês')).pontosBonus, 0);
    assert.equal((await publicar('2027-01-03T12:00:00Z', 'Resenha do Livro do Mês')).pontosBonus, 25);
    assert.equal((await publicar('2027-01-03T12:00:00Z', 'Resenha do Livro do Mês')).pontosBonus, 0);
    assert.ok((await publicar('2027-02-02T12:00:00Z', 'Livro do Mês')).aviso);
    assert.equal((await publicar('2027-01-03T12:00:00Z', 'Leituras do Mês', { id: 'outra', email: 'outra@example.test' })).bonus, true);
    assert.equal((await publicar('2027-01-04T12:00:00Z')).bonus, true);
    assert.equal((await publicar('2027-01-04T12:00:00Z', 'Outros')).bonus, false);
    assert.equal((await publicar('2027-12-31T12:00:00Z')).bonus, true);
    assert.equal((await publicar('2028-01-01T03:00:00Z')).bonus, true);
    const premios = await setup.execute('SELECT acao, pontos FROM conchinhas_extrato');
    assert.equal(premios.rows.length, 8);
    assert.equal(premios.rows.filter((row) => row.pontos === 20).length, 6);
    const antes = await setup.execute('SELECT COUNT(*) AS n FROM dicas');
    await setup.execute('DROP TABLE conchinhas_extrato');
    await assert.rejects(publicar('2028-01-03T12:00:00Z'));
    const depois = await setup.execute('SELECT COUNT(*) AS n FROM dicas');
    assert.equal(depois.rows[0].n, antes.rows[0].n);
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
