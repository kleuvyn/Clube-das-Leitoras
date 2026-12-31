import { writeClient } from '@/lib/db';
import { CONCHINHAS_REGRAS, ensureConchinhasSchema } from '@/lib/conchinhas';
import { diaBrasilia } from '@/lib/paginas-periodo';

type TipoConteudo = 'comentario' | 'reflexao';

async function ensureCurtidasSchema() {
  await writeClient.execute(`CREATE TABLE IF NOT EXISTS curtidas_conteudo (
    tipo TEXT NOT NULL,
    conteudo_id TEXT NOT NULL,
    usuaria_id TEXT NOT NULL REFERENCES colaboradoras(id) ON DELETE CASCADE,
    PRIMARY KEY (tipo, conteudo_id, usuaria_id)
  )`);
  const foreignKeys = await writeClient.execute("PRAGMA foreign_key_list('curtidas_conteudo')");
  if (!foreignKeys.rows.some((row) =>
    row.from === 'usuaria_id' && row.table === 'colaboradoras' && row.to === 'id' && row.on_delete === 'CASCADE')) {
    // Atualiza tabelas criadas antes da FK, mantendo apenas usuárias que ainda existem.
    await writeClient.batch([
      `CREATE TABLE curtidas_conteudo_com_fk (
        tipo TEXT NOT NULL,
        conteudo_id TEXT NOT NULL,
        usuaria_id TEXT NOT NULL REFERENCES colaboradoras(id) ON DELETE CASCADE,
        PRIMARY KEY (tipo, conteudo_id, usuaria_id)
      )`,
      `INSERT INTO curtidas_conteudo_com_fk (tipo, conteudo_id, usuaria_id)
        SELECT c.tipo, c.conteudo_id, c.usuaria_id FROM curtidas_conteudo c
        WHERE EXISTS (SELECT 1 FROM colaboradoras u WHERE u.id = c.usuaria_id)`,
      'DROP TABLE curtidas_conteudo',
      'ALTER TABLE curtidas_conteudo_com_fk RENAME TO curtidas_conteudo',
    ], 'write');
  }
}

export async function curtidasDaUsuaria(tipo: TipoConteudo, usuariaId: string, ids: string[]) {
  if (!ids.length) return new Set<string>();
  await ensureCurtidasSchema();
  const curtidas = new Set<string>();
  for (let offset = 0; offset < ids.length; offset += 900) {
    const bloco = ids.slice(offset, offset + 900);
    const result = await writeClient.execute({
      sql: `SELECT conteudo_id FROM curtidas_conteudo
        WHERE tipo = ? AND usuaria_id = ? AND conteudo_id IN (${bloco.map(() => '?').join(', ')})`,
      args: [tipo, usuariaId, ...bloco],
    });
    for (const row of result.rows) curtidas.add(String(row.conteudo_id));
  }
  return curtidas;
}

export async function curtirConteudo(
  tipo: TipoConteudo,
  id: string,
  member: { id: string; email: string },
) {
  await ensureCurtidasSchema();
  const dia = diaBrasilia();
  const premiar = tipo === 'comentario' && dia >= '2027-01-01';
  if (premiar) await ensureConchinhasSchema();

  const tabela = tipo === 'comentario' ? 'comentarios' : 'reflexoes_roda_online';
  const disponivel = tipo === 'comentario' ? ' AND deleted_at IS NULL' : '';
  const statements: Parameters<typeof writeClient.batch>[0] = [
    {
      sql: `INSERT INTO curtidas_conteudo (tipo, conteudo_id, usuaria_id)
        SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM ${tabela} WHERE id = ?${disponivel})
        ON CONFLICT DO NOTHING`,
      args: [tipo, id, member.id, id],
    },
    {
      sql: `UPDATE ${tabela} SET likes = COALESCE(likes, 0) + 1
        WHERE id = ?${disponivel} AND changes() = 1`,
      args: [id],
    },
  ];
  if (premiar) {
    const regra = CONCHINHAS_REGRAS.find((item) => item.acao === 'curtida_comentario')!;
    statements.push({
      sql: `INSERT INTO conchinhas_extrato (id, colaboradora_id, email, acao, descricao, pontos, dia_ref)
        SELECT ?, ?, ?, 'curtida_comentario', 'Curtiu comentário de ' || autora_nome || ' [' || id || ']', ?, ?
        FROM comentarios WHERE id = ? AND changes() = 1
        AND autora_email IS NOT NULL AND TRIM(autora_email) <> ''
        AND LOWER(TRIM(autora_email)) <> LOWER(TRIM(?))
        AND NOT EXISTS (SELECT 1 FROM conchinhas_extrato
          WHERE LOWER(email) = LOWER(?) AND acao = 'curtida_comentario'
            AND substr(descricao, -length(?)) = ?)
        AND (SELECT COUNT(*) FROM conchinhas_extrato
          WHERE colaboradora_id = ? AND acao = 'curtida_comentario' AND dia_ref = ?) < ?`,
      args: [crypto.randomUUID(), member.id, member.email, regra.pontos, dia, id,
        member.email, member.email.trim(), `[${id}]`, `[${id}]`, member.id, dia, regra.limiteDiario ?? 2147483647],
    });
  }
  statements.push({
    sql: `SELECT id FROM ${tabela} WHERE id = ?${disponivel}`,
    args: [id],
  });
  const results = await writeClient.batch(statements, 'write');
  return results[results.length - 1].rows.length > 0;
}
