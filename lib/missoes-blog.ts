import { dbWrite } from '@/lib/db';
import { dicas, livroDoMes } from '@/lib/db/schema';
import { diaBrasilia } from '@/lib/paginas-periodo';
import { ensureConchinhasSchema } from '@/lib/conchinhas';
import { concederPremioMissaoTx, ensureMissoesSchema, registrarAtividadesTx } from '@/lib/missoes-participacao';
import { pertenceAoMesAtual } from '@/lib/livro-mes-email';
import { premiarReflexaoRodaTx } from '@/lib/missoes-roda';
import { desc, eq, sql } from 'drizzle-orm';
import { ensureDicasAutorasSchema } from '@/lib/dicas-autoras';

export async function publicarDicaComMissao(
  post: typeof dicas.$inferInsert,
  member: { id: string; email: string },
  agora = new Date(),
  encontro?: { tipo: string; id: string } | null
) {
  const dia = diaBrasilia(agora);
  await ensureDicasAutorasSchema();
  const missao = post.categoria === 'Leituras do Mês'
    ? { acao: 'missao_leituras_mes', titulo: 'Compartilhar leituras do mês' }
    : post.categoria === 'Livros Favoritos'
      ? { acao: 'missao_livros_favoritos', titulo: 'Compartilhar livro favorito' }
      : null;
  if (dia >= '2027-01-01') {
    if (missao) await ensureConchinhasSchema();
    await ensureMissoesSchema();
  }
  const data = new Date(`${dia}T00:00:00Z`);
  const inicio = new Date(data);
  inicio.setUTCDate(inicio.getUTCDate() - ((inicio.getUTCDay() + 6) % 7));
  const fim = new Date(inicio);
  fim.setUTCDate(fim.getUTCDate() + 7);
  const inicioSemana = inicio.toISOString().slice(0, 10);
  const inicioAno = `${dia.slice(0, 4)}-01-01`;
  const inicioContagem = inicioSemana < inicioAno ? inicioAno : inicioSemana;
  const fimSemana = fim.toISOString().slice(0, 10);

  return dbWrite.transaction(async (tx) => {
    const [publicacao] = await tx.insert(dicas).values(post).returning();
    await tx.run(sql`INSERT INTO dicas_autoras (dica_id, colaboradora_id) VALUES (${publicacao.id}, ${member.id})`);
    let pontosBonus = 0;
    let aviso: string | null = null;
    if (missao && dia >= '2027-01-01') {
      const resultado = await tx.run(sql`
        INSERT INTO conchinhas_extrato (id, colaboradora_id, email, acao, descricao, pontos, dia_ref)
        SELECT ${crypto.randomUUID()}, ${member.id}, ${member.email}, ${missao.acao},
          ${missao.titulo}, 20, ${dia}
        WHERE NOT EXISTS (
          SELECT 1 FROM conchinhas_extrato
          WHERE colaboradora_id = ${member.id} AND acao = ${missao.acao}
            AND dia_ref >= ${inicioContagem} AND dia_ref < ${fimSemana}
        )
      `);
      if (resultado.rowsAffected) pontosBonus += 20;
    }
    if (dia >= '2027-01-01' && (post.categoria === 'Livro do Mês' || post.categoria === 'Resenha do Livro do Mês')) {
      const livros = await tx.select({ id: livroDoMes.id, ano: livroDoMes.ano, num: livroDoMes.num, mes: livroDoMes.mes })
        .from(livroDoMes).where(eq(livroDoMes.ano, Number(dia.slice(0, 4))))
        .orderBy(desc(livroDoMes.updatedAt), desc(livroDoMes.id));
      const livroAtual = livros.find((livro) => pertenceAoMesAtual(livro, agora));
      if (!livroAtual) {
        aviso = 'A publicação foi salva, mas o livro do mês ainda não está cadastrado para conceder o bônus.';
      } else {
        const resenha = post.categoria === 'Resenha do Livro do Mês';
        const concedido = await concederPremioMissaoTx(
          tx, member, resenha ? 'missao_resenha_livro' : 'missao_anotacao_livro',
          resenha ? livroAtual.id : dia.slice(0, 7), resenha ? 25 : 15,
          resenha ? 'Resenha do livro do mês' : 'Anotação sobre o livro do mês', dia
        );
        if (concedido) pontosBonus += resenha ? 25 : 15;
      }
    }
    if (dia >= '2027-01-01' && post.categoria === 'Pós-Roda' && encontro) {
      const resultado = await premiarReflexaoRodaTx(tx, member, encontro, agora);
      if (resultado === 'premiado') pontosBonus += 25;
      if (resultado === 'pendente') aviso = 'Reflexão registrada! O bônus será liberado quando a administração confirmar sua participação no encontro.';
      if (resultado === 'sem-fila') aviso = 'Para ganhar o bônus, entre na fila vinculada a este encontro.';
    }
    if (dia >= '2027-01-01') {
      const atividades: Parameters<typeof registrarAtividadesTx>[2] = [{ tipo: 'publicacao', referencia: publicacao.id }];
      if (post.categoria === 'Leituras do Mês') atividades.push({ tipo: 'publicacao_leituras', referencia: publicacao.id });
      if (post.categoria === 'Livros Favoritos') atividades.push({ tipo: 'publicacao_favoritos', referencia: publicacao.id });
      await registrarAtividadesTx(tx, member, atividades, agora);
    }
    return { publicacao, bonus: pontosBonus > 0, pontosBonus, aviso };
  });
}
