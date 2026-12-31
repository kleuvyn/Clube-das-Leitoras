import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { isAuthError, requireMember } from '@/lib/auth';
import { analyzeContentModeration } from '@/lib/content-moderation';
import { dbWrite } from '@/lib/db';
import { missaoColetiva, progressoColetivo } from '@/lib/missoes-coletivas';
import { ensureMissoesSchema } from '@/lib/missoes-participacao';
import { diaBrasilia } from '@/lib/paginas-periodo';

export async function GET(request: Request) {
  try {
    const member = await requireMember(request);
    await ensureMissoesSchema();
    const atual = missaoColetiva();
    if (!atual.missao) return NextResponse.json(atual, { headers: { 'Cache-Control': 'private, no-store' } });
    const dia = diaBrasilia();
    const inicio = atual.semana < `${dia.slice(0, 4)}-01-01` ? `${dia.slice(0, 4)}-01-01` : atual.semana;
    const [eventos, premios, comentarios] = await Promise.all([
      dbWrite.all<{ tipo: string; referencia: string; dia_ref: string }>(sql`
        SELECT tipo, referencia, dia_ref FROM missoes_atividade
        WHERE colaboradora_id = ${member.id} AND dia_ref >= ${inicio} AND dia_ref <= ${dia}
      `),
      dbWrite.all(sql`
        SELECT 1 FROM missoes_premios
        WHERE colaboradora_id = ${member.id} AND acao = 'missao_coletiva' AND periodo = ${atual.semana}
      `),
      dbWrite.all<{ colaboradoraId: string; nome: string; texto: string }>(sql`
        SELECT c.colaboradora_id AS colaboradoraId, COALESCE(NULLIF(u.name, ''), 'Leitora') AS nome, c.texto
        FROM missoes_coletivas_comentarios c JOIN colaboradoras u ON u.id = c.colaboradora_id
        WHERE c.semana = ${atual.semana} ORDER BY c.criado_em DESC LIMIT 200
      `),
    ]);
    return NextResponse.json({
      ...atual,
      progresso: progressoColetivo(atual.missao, eventos),
      concluida: premios.length > 0,
      comentarios: comentarios.map((comentario) => ({
        nome: comentario.nome, texto: comentario.texto, meu: comentario.colaboradoraId === member.id,
      })),
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    if (isAuthError(error)) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[missoes] Erro ao carregar missão coletiva:', error);
    return NextResponse.json({ error: 'Não foi possível carregar a missão da semana.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const member = await requireMember(request);
    const body = await request.json();
    const texto = typeof body?.texto === 'string' ? body.texto.trim() : '';
    const atual = missaoColetiva();
    if (!atual.missao || body?.semana !== atual.semana) {
      return NextResponse.json({ error: 'A missão desta semana não está mais disponível.' }, { status: 409 });
    }
    if (!texto || texto.length > 1000) return NextResponse.json({ error: 'Escreva até 1000 caracteres.' }, { status: 400 });
    if (analyzeContentModeration(texto, []).blocked) {
      return NextResponse.json({ error: 'Comentário bloqueado por linguagem imprópria.' }, { status: 400 });
    }
    await ensureMissoesSchema();
    await dbWrite.run(sql`
      INSERT INTO missoes_coletivas_comentarios (semana, colaboradora_id, texto, criado_em)
      VALUES (${atual.semana}, ${member.id}, ${texto}, ${Date.now()})
      ON CONFLICT (semana, colaboradora_id) DO UPDATE SET texto = excluded.texto, criado_em = excluded.criado_em
    `);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (isAuthError(error)) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[missoes] Erro ao publicar comentário:', error);
    return NextResponse.json({ error: 'Não foi possível publicar o comentário.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const member = await requireMember(request);
    const atual = missaoColetiva();
    if (!atual.missao) return NextResponse.json({ error: 'Não há missão disponível.' }, { status: 409 });
    await ensureMissoesSchema();
    await dbWrite.run(sql`
      DELETE FROM missoes_coletivas_comentarios WHERE semana = ${atual.semana} AND colaboradora_id = ${member.id}
    `);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (isAuthError(error)) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[missoes] Erro ao apagar comentário:', error);
    return NextResponse.json({ error: 'Não foi possível apagar o comentário.' }, { status: 500 });
  }
}
