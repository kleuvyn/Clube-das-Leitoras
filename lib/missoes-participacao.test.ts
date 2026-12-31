import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';

test('missões de participação respeitam dias, semanas e limites', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'clube-participacao-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  const setup = createClient({ url });
  try {
    await setup.execute('CREATE TABLE colaboradoras (id TEXT PRIMARY KEY, conchinhas INTEGER)');
    await setup.execute("INSERT INTO colaboradoras VALUES ('leitora', 0)");
    const { registrarAtividades } = await import('./missoes-participacao');
    const member = { id: 'leitora', email: 'leitora@example.test' };
    const registrar = (dia: string, tipo: 'visita' | 'comentario' | 'resposta', referencia: string) =>
      registrarAtividades(member, [{ tipo, referencia }], new Date(`${dia}T12:00:00Z`));

    assert.deepEqual(await registrar('2026-12-30', 'visita', '/'), []);
    await registrar('2027-01-04', 'visita', '/');
    await registrar('2027-01-04', 'visita', '/');
    await registrar('2027-01-05', 'visita', '/');
    assert.ok((await registrar('2027-01-06', 'visita', '/')).includes('missao_visita_3'));
    await registrar('2027-01-04', 'comentario', 'post-1');
    await registrar('2027-01-05', 'comentario', 'post-2');
    const terceiro = await registrar('2027-01-06', 'comentario', 'post-3');
    assert.ok(terceiro.includes('missao_comentario_dias'));
    assert.ok(terceiro.includes('missao_comentario_posts'));
    for (let i = 0; i < 4; i++) await registrar('2027-01-06', 'resposta', `r${i}`);
    await registrar('2027-01-07', 'visita', '/eventos');
    const quinto = await registrar('2027-01-08', 'visita', '/escritoras');
    assert.ok(quinto.includes('missao_visita_5'));
    assert.ok(quinto.includes('missao_explorar'));
    await registrar('2027-01-11', 'visita', '/');
    assert.ok((await registrar('2027-01-18', 'visita', '/')).includes('missao_tres_semanas'));
    await registrar('2027-01-19', 'visita', '/');

    await setup.execute("INSERT INTO colaboradoras VALUES ('coletiva', 0)");
    const { missaoColetiva } = await import('./missoes-coletivas');
    const { missao } = missaoColetiva(new Date('2027-01-04T12:00:00Z'));
    assert.ok(missao);
    const atividades: { dia: string; tipo: 'visita' | 'comentario' | 'resposta' | 'publicacao_leituras' | 'publicacao_favoritos'; referencia: string }[] = [];
    for (const objetivo of missao.objetivos) {
      for (let i = 0; i < objetivo.quantidade; i++) {
        const tipo = { dias: 'visita', secoes: 'visita', comentarios: 'comentario', respostas: 'resposta', leituras: 'publicacao_leituras', favoritos: 'publicacao_favoritos' }[objetivo.indicador] as typeof atividades[number]['tipo'];
        atividades.push({ dia: objetivo.indicador === 'dias' ? `2027-01-0${4 + i}` : '2027-01-04', tipo, referencia: `${objetivo.indicador}:${i}` });
      }
    }
    const coletiva = { id: 'coletiva', email: 'coletiva@example.test' };
    for (const atividade of atividades) {
      await registrarAtividades(coletiva, [{ tipo: atividade.tipo, referencia: atividade.referencia }], new Date(`${atividade.dia}T12:00:00Z`));
    }
    for (const atividade of atividades) {
      await registrarAtividades(coletiva, [{ tipo: atividade.tipo, referencia: atividade.referencia }], new Date(`${atividade.dia}T12:00:00Z`));
    }

    const resultado = await setup.execute('SELECT acao, pontos FROM conchinhas_extrato');
    const valores = resultado.rows.map((row) => [row.acao, Number(row.pontos)]);
    assert.equal(valores.filter(([acao]) => acao === 'missao_resposta').length, 3);
    assert.equal(valores.filter(([acao]) => acao === 'missao_tres_semanas').length, 1);
    assert.ok(valores.some(([acao, pontos]) => acao === 'missao_tres_semanas' && pontos === 40));
    assert.equal(valores.some(([acao]) => acao === 'missao_tres_semanais'), false);
    assert.equal(valores.filter(([acao]) => acao === 'missao_coletiva').length, 1);
    assert.ok(valores.some(([acao, pontos]) => acao === 'missao_coletiva' && pontos === 30));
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
