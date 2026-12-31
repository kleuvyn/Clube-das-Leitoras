import { NextResponse } from 'next/server';
import { isAuthError, requireMember } from '@/lib/auth';
import { CONCHINHAS_REGRAS, ensureConchinhasSchema } from '@/lib/conchinhas';
import { writeClient } from '@/lib/db';
import { diaBrasilia, periodoPaginas } from '@/lib/paginas-periodo';
import { ensureDicasAutorasSchema } from '@/lib/dicas-autoras';
import { ensureDicasSchema } from '../route';

export const dynamic = 'force-dynamic';

async function ensureCurtidasSchema() {
  await writeClient.execute(`CREATE TABLE IF NOT EXISTS dicas_curtidas_unicas (
    dica_id TEXT NOT NULL REFERENCES dicas(id) ON DELETE CASCADE,
    colaboradora_id TEXT NOT NULL REFERENCES colaboradoras(id) ON DELETE CASCADE,
    PRIMARY KEY (dica_id, colaboradora_id)
  )`);
  await writeClient.execute(`CREATE TABLE IF NOT EXISTS dicas_curtidas_premios (
    dica_id TEXT NOT NULL REFERENCES dicas(id) ON DELETE CASCADE,
    colaboradora_id TEXT NOT NULL REFERENCES colaboradoras(id) ON DELETE CASCADE, ano TEXT NOT NULL,
    extrato_id TEXT NOT NULL REFERENCES conchinhas_extrato(id) ON DELETE CASCADE, pontos INTEGER NOT NULL,
    PRIMARY KEY (dica_id, colaboradora_id, ano)
  )`);
  await writeClient.execute(`CREATE TABLE IF NOT EXISTS dicas_curtidas_operacoes (
    id TEXT PRIMARY KEY, ja_curtiu INTEGER NOT NULL, antigas INTEGER NOT NULL,
    pontos_ganhos INTEGER NOT NULL DEFAULT 0, pontos_removidos INTEGER NOT NULL DEFAULT 0
  )`);
}

export async function POST(request: Request) {
  try {
    const member = await requireMember(request);
    const body = await request.json();
    const dicaId = typeof body?.dicaId === 'string' ? body.dicaId.trim() : '';
    if (!dicaId) return NextResponse.json({ error: 'ID da publicação é obrigatório' }, { status: 400 });

    await ensureDicasSchema();
    await ensureConchinhasSchema();
    await ensureCurtidasSchema();
    await ensureDicasAutorasSchema();

    const email = member.email.trim().toLowerCase();
    const dia = diaBrasilia();
    const { inicio, fim } = periodoPaginas();
    const ano = inicio.slice(0, 4);
    const operacaoId = crypto.randomUUID();
    const curtidaId = crypto.randomUUID();
    const extratoId = crypto.randomUUID();
    const regra = CONCHINHAS_REGRAS.find((item) => item.acao === 'curtida_blog');
    if (!regra?.limiteDiario) throw new Error('Regra de curtida sem limite diário.');
    const tag = `[${dicaId}]`;

    // O lote é uma única transação: estado anterior, curtida e prêmio não podem divergir.
    const resultados = await writeClient.batch([
      {
        sql: `INSERT INTO dicas_curtidas_operacoes (id, ja_curtiu, antigas)
          SELECT ?, (EXISTS (SELECT 1 FROM dicas_curtidas_unicas WHERE dica_id = ? AND colaboradora_id = ?)
            OR EXISTS (SELECT 1 FROM dicas_curtidas WHERE dica_id = ? AND LOWER(TRIM(usuario_email)) = ?)),
            (SELECT COUNT(*) FROM dicas_curtidas WHERE dica_id = ? AND LOWER(TRIM(usuario_email)) = ?)
          FROM dicas WHERE id = ?`,
        args: [operacaoId, dicaId, member.id, dicaId, email, dicaId, email, dicaId],
      },
      {
        sql: `INSERT OR IGNORE INTO dicas_curtidas_premios (dica_id, colaboradora_id, ano, extrato_id, pontos)
          SELECT ?, ?, ?, id, pontos FROM conchinhas_extrato
          WHERE colaboradora_id = ? AND acao = 'curtida_blog' AND dia_ref >= ? AND dia_ref < ?
            AND substr(descricao, -length(?)) = ? AND pontos > 0
            AND EXISTS (SELECT 1 FROM dicas_curtidas_operacoes WHERE id = ?)
          ORDER BY dia_ref, id LIMIT 1`,
        args: [dicaId, member.id, ano, member.id, inicio, fim, tag, tag, operacaoId],
      },
      {
        sql: `UPDATE dicas_curtidas_operacoes SET pontos_removidos = COALESCE((
          SELECT e.pontos FROM dicas_curtidas_premios p JOIN conchinhas_extrato e ON e.id = p.extrato_id
          WHERE p.dica_id = ? AND p.colaboradora_id = ? AND p.ano = ? AND e.pontos > 0
        ), 0) WHERE id = ? AND ja_curtiu = 1`,
        args: [dicaId, member.id, ano, operacaoId],
      },
      {
        sql: `UPDATE dicas_curtidas_operacoes SET pontos_ganhos = COALESCE((
          SELECT p.pontos FROM dicas_curtidas_premios p JOIN conchinhas_extrato e ON e.id = p.extrato_id
          WHERE p.dica_id = ? AND p.colaboradora_id = ? AND p.ano = ? AND e.pontos = 0
        ), 0) WHERE id = ? AND ja_curtiu = 0 AND ? >= '2027-01-01'
          AND EXISTS (SELECT 1 FROM dicas_autoras WHERE dica_id = ? AND colaboradora_id <> ?)`,
        args: [dicaId, member.id, ano, operacaoId, dia, dicaId, member.id],
      },
      {
        sql: `UPDATE conchinhas_extrato SET pontos = CASE
          WHEN (SELECT ja_curtiu FROM dicas_curtidas_operacoes WHERE id = ?) = 1 THEN 0
          ELSE (SELECT pontos FROM dicas_curtidas_premios WHERE dica_id = ? AND colaboradora_id = ? AND ano = ?)
          END
          WHERE id = (SELECT extrato_id FROM dicas_curtidas_premios WHERE dica_id = ? AND colaboradora_id = ? AND ano = ?)
          AND EXISTS (SELECT 1 FROM dicas_curtidas_operacoes WHERE id = ? AND
            (ja_curtiu = 1 OR (? >= '2027-01-01' AND EXISTS (
              SELECT 1 FROM dicas_autoras WHERE dica_id = ? AND colaboradora_id <> ?
            ))))`,
        args: [operacaoId, dicaId, member.id, ano, dicaId, member.id, ano, operacaoId, dia, dicaId, member.id],
      },
      {
        sql: `INSERT INTO conchinhas_extrato (id, colaboradora_id, email, acao, descricao, pontos, dia_ref)
          SELECT ?, ?, ?, 'curtida_blog', 'Curtiu post: ' || dicas.titulo || ' [' || dicas.id || ']', ?, ?
          FROM dicas JOIN dicas_curtidas_operacoes o ON o.id = ?
          WHERE dicas.id = ? AND o.ja_curtiu = 0 AND ? >= '2027-01-01'
            AND EXISTS (SELECT 1 FROM dicas_autoras WHERE dica_id = ? AND colaboradora_id <> ?)
            AND NOT EXISTS (SELECT 1 FROM dicas_curtidas_premios WHERE dica_id = ? AND colaboradora_id = ? AND ano = ?)
            AND (SELECT COUNT(*) FROM conchinhas_extrato
              WHERE colaboradora_id = ? AND acao = 'curtida_blog' AND dia_ref = ?) < ?`,
        args: [extratoId, member.id, email, regra.pontos, dia, operacaoId, dicaId, dia,
          dicaId, member.id, dicaId, member.id, ano, member.id, dia, regra.limiteDiario],
      },
      {
        sql: `INSERT INTO dicas_curtidas_premios (dica_id, colaboradora_id, ano, extrato_id, pontos)
          SELECT ?, ?, ?, id, pontos FROM conchinhas_extrato WHERE id = ?`,
        args: [dicaId, member.id, ano, extratoId],
      },
      {
        sql: `UPDATE dicas_curtidas_operacoes SET pontos_ganhos = ?
          WHERE id = ? AND EXISTS (SELECT 1 FROM conchinhas_extrato WHERE id = ?)`,
        args: [regra.pontos, operacaoId, extratoId],
      },
      {
        sql: `DELETE FROM dicas_curtidas_unicas WHERE dica_id = ? AND colaboradora_id = ?
          AND EXISTS (SELECT 1 FROM dicas_curtidas_operacoes WHERE id = ? AND ja_curtiu = 1)`,
        args: [dicaId, member.id, operacaoId],
      },
      {
        sql: `DELETE FROM dicas_curtidas WHERE dica_id = ? AND LOWER(TRIM(usuario_email)) = ?
          AND EXISTS (SELECT 1 FROM dicas_curtidas_operacoes WHERE id = ? AND ja_curtiu = 1)`,
        args: [dicaId, email, operacaoId],
      },
      {
        sql: `INSERT INTO dicas_curtidas_unicas (dica_id, colaboradora_id)
          SELECT ?, ? FROM dicas_curtidas_operacoes WHERE id = ? AND ja_curtiu = 0`,
        args: [dicaId, member.id, operacaoId],
      },
      {
        sql: `INSERT INTO dicas_curtidas (id, dica_id, usuario_email)
          SELECT ?, ?, ? FROM dicas_curtidas_operacoes WHERE id = ? AND ja_curtiu = 0`,
        args: [curtidaId, dicaId, email, operacaoId],
      },
      {
        sql: `UPDATE dicas SET curtidas = MAX(0, COALESCE(curtidas, 0) +
          (SELECT CASE WHEN ja_curtiu = 1 THEN -antigas ELSE 1 END FROM dicas_curtidas_operacoes WHERE id = ?))
          WHERE id = ? AND EXISTS (SELECT 1 FROM dicas_curtidas_operacoes WHERE id = ?)`,
        args: [operacaoId, dicaId, operacaoId],
      },
      {
        sql: `SELECT o.ja_curtiu, o.pontos_ganhos, o.pontos_removidos, d.curtidas
          FROM dicas_curtidas_operacoes o JOIN dicas d ON d.id = ? WHERE o.id = ?`,
        args: [dicaId, operacaoId],
      },
      { sql: 'DELETE FROM dicas_curtidas_operacoes WHERE id = ?', args: [operacaoId] },
    ], 'write');

    const resultado = resultados[resultados.length - 2].rows[0];
    if (!resultado) return NextResponse.json({ error: 'Publicação não encontrada' }, { status: 404 });
    const pontosGanhos = Number(resultado.pontos_ganhos);
    return NextResponse.json({
      success: true,
      curtiu: Number(resultado.ja_curtiu) === 0,
      curtidas: Number(resultado.curtidas),
      conchinhas: pontosGanhos ? { awarded: true, pontos: pontosGanhos } : { awarded: false, pontos: 0 },
      pontosRemovidos: Number(resultado.pontos_removidos),
    });
  } catch (error) {
    if (isAuthError(error)) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('Erro POST /api/dicas/curtir:', error);
    return NextResponse.json({ error: 'Erro ao registrar curtida. Tente novamente.' }, { status: 500 });
  }
}
