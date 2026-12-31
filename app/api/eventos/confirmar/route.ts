import { NextResponse } from 'next/server';
import { and, eq, sql } from 'drizzle-orm';
import { isAuthError, requireMember } from '@/lib/auth';
import { ensureConchinhasSchema } from '@/lib/conchinhas';
import { dbWrite } from '@/lib/db';
import { encontros, eventoConfirmacoes } from '@/lib/db/schema';
import { diaBrasilia } from '@/lib/paginas-periodo';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const member = await requireMember(req);
    const eventoId = new URL(req.url).searchParams.get('eventoId');
    if (!eventoId) return NextResponse.json({ error: 'Evento não informado.' }, { status: 400 });
    const [row] = await dbWrite.select().from(eventoConfirmacoes).where(and(
      eq(eventoConfirmacoes.eventoId, eventoId),
      sql`LOWER(${eventoConfirmacoes.usuarioEmail}) = ${member.email.trim().toLowerCase()}`
    )).limit(1);
    return NextResponse.json({ status: row?.status ?? null }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    if (isAuthError(error)) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[eventos] Erro ao consultar confirmação:', error);
    return NextResponse.json({ error: 'Erro ao consultar confirmação.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const member = await requireMember(req);
    const body = await req.json();
    const eventoId = typeof body?.eventoId === 'string' ? body.eventoId.trim() : '';
    const status = body?.status;
    if (!eventoId || !['vou', 'nao_vou'].includes(status)) {
      return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 });
    }
    const email = member.email.trim().toLowerCase();
    const dia = diaBrasilia();
    await ensureConchinhasSchema();
    const resultado = await dbWrite.transaction(async (tx) => {
      const [evento] = await tx.select({ data: encontros.data }).from(encontros).where(eq(encontros.id, eventoId)).limit(1);
      if (!evento) return null;
      const atualizados = await tx.update(eventoConfirmacoes).set({ status }).where(and(
        eq(eventoConfirmacoes.eventoId, eventoId), sql`LOWER(${eventoConfirmacoes.usuarioEmail}) = ${email}`
      )).returning({ id: eventoConfirmacoes.id });
      if (!atualizados.length) await tx.insert(eventoConfirmacoes).values({ eventoId, usuarioEmail: email, status });
      let awarded = false;
      if (status === 'vou' && dia >= '2027-01-01' && diaBrasilia(evento.data) >= '2027-01-01') {
        const descricao = `Confirmou presença no evento [${eventoId}]`;
        const inserido = await tx.run(sql`
          INSERT INTO conchinhas_extrato (id, colaboradora_id, email, acao, descricao, pontos, dia_ref)
          SELECT ${crypto.randomUUID()}, ${member.id}, ${email}, 'evento_rsvp', ${descricao}, 15, ${dia}
          WHERE NOT EXISTS (
            SELECT 1 FROM conchinhas_extrato WHERE colaboradora_id = ${member.id}
              AND acao = 'evento_rsvp' AND descricao = ${descricao}
          ) AND (
            SELECT COUNT(*) FROM conchinhas_extrato WHERE colaboradora_id = ${member.id}
              AND acao = 'evento_rsvp' AND dia_ref = ${dia}
          ) < 3
        `);
        awarded = inserido.rowsAffected > 0;
      }
      return { awarded, pontos: awarded ? 15 : 0 };
    });
    if (!resultado) return NextResponse.json({ error: 'Evento não encontrado.' }, { status: 404 });
    return NextResponse.json({ ok: true, status, conchinhas: resultado });
  } catch (error) {
    if (isAuthError(error)) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[eventos] Erro ao confirmar presença:', error);
    return NextResponse.json({ error: 'Erro ao salvar confirmação.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const member = await requireMember(req);
    const eventoId = new URL(req.url).searchParams.get('eventoId');
    if (!eventoId) return NextResponse.json({ error: 'Evento não informado.' }, { status: 400 });
    await dbWrite.delete(eventoConfirmacoes).where(and(
      eq(eventoConfirmacoes.eventoId, eventoId),
      sql`LOWER(${eventoConfirmacoes.usuarioEmail}) = ${member.email.trim().toLowerCase()}`
    ));
    return NextResponse.json({ ok: true, status: null });
  } catch (error) {
    if (isAuthError(error)) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[eventos] Erro ao remover confirmação:', error);
    return NextResponse.json({ error: 'Erro ao remover confirmação.' }, { status: 500 });
  }
}
