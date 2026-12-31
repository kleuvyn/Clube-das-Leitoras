import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { isAuthError, requireAdmin } from '@/lib/auth';
import { dbWrite } from '@/lib/db';
import { concederPremioMissaoTx, ensureMissoesSchema } from '@/lib/missoes-participacao';
import { encontroExisteTx, interpretarEncontro } from '@/lib/missoes-roda';
import { diaBrasilia } from '@/lib/paginas-periodo';

const inicio2027 = Math.floor(Date.parse('2027-01-01T03:00:00Z') / 1000);

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    await ensureMissoesSchema();
    const pendentes = await dbWrite.all(sql`
      SELECT f.colaboradora_id AS colaboradoraId, f.encontro_tipo AS tipo,
        f.encontro_id AS encontroId, COALESCE(f.participante_nome, c.name, c.email) AS nome,
        COALESCE(o.title, e.titulo, 'Encontro removido') AS titulo
      FROM missoes_roda_fila f
      JOIN colaboradoras c ON c.id = f.colaboradora_id
      LEFT JOIN rodaonline o ON f.encontro_tipo = 'online' AND o.id = f.encontro_id
      LEFT JOIN encontros e ON f.encontro_tipo = 'presencial' AND e.id = f.encontro_id
      WHERE f.confirmada = 0 AND (
        (f.encontro_tipo = 'online' AND o.date >= ${inicio2027})
        OR (f.encontro_tipo = 'presencial' AND e.data >= ${inicio2027})
      )
      ORDER BY f.dia_ref, f.participante_nome
    `);
    return NextResponse.json({ pendentes }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    if (isAuthError(error)) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[roda] Erro ao carregar confirmações:', error);
    return NextResponse.json({ error: 'Não foi possível carregar as confirmações.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    const encontro = interpretarEncontro(body?.encontro);
    if (!encontro || typeof body?.colaboradoraId !== 'string' || !body.colaboradoraId) {
      return NextResponse.json({ error: 'Participante ou encontro inválido.' }, { status: 400 });
    }
    if (diaBrasilia() < '2027-01-01') {
      return NextResponse.json({ error: 'As confirmações de participação começam em 2027.' }, { status: 409 });
    }
    await ensureMissoesSchema();
    const resultado = await dbWrite.transaction(async (tx) => {
      if (!(await encontroExisteTx(tx, encontro))) return null;
      const membros = await tx.all<{ id: string; email: string }>(sql`
        SELECT c.id, c.email FROM missoes_roda_fila f
        JOIN colaboradoras c ON c.id = f.colaboradora_id
        WHERE f.colaboradora_id = ${body.colaboradoraId}
          AND f.encontro_tipo = ${encontro.tipo} AND f.encontro_id = ${encontro.id}
      `);
      if (!membros.length) return null;
      await tx.run(sql`
        UPDATE missoes_roda_fila SET confirmada = 1
        WHERE colaboradora_id = ${membros[0].id} AND encontro_tipo = ${encontro.tipo} AND encontro_id = ${encontro.id}
      `);
      const reflexoes = await tx.all(sql`
        SELECT 1 FROM missoes_roda_reflexoes
        WHERE colaboradora_id = ${membros[0].id} AND encontro_tipo = ${encontro.tipo} AND encontro_id = ${encontro.id}
      `);
      const dia = diaBrasilia();
      const premiado = reflexoes.length > 0 && dia >= '2027-01-01'
        ? await concederPremioMissaoTx(tx, membros[0], 'missao_roda_reflexao', `${encontro.tipo}:${encontro.id}`, 25, 'Roda e reflexão do encontro', dia)
        : false;
      return { premiado };
    });
    if (!resultado) return NextResponse.json({ error: 'Inscrição não encontrada.' }, { status: 404 });
    return NextResponse.json(resultado);
  } catch (error) {
    if (isAuthError(error)) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[roda] Erro ao confirmar participação:', error);
    return NextResponse.json({ error: 'Não foi possível confirmar a participação.' }, { status: 500 });
  }
}
