import { NextResponse, NextRequest } from 'next/server';
import { db, dbWrite } from '@/lib/db';
import { conchinhasExtrato, eventoConfirmacoes } from '@/lib/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { concederConchinhas } from '@/lib/conchinhas';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const eventoId = searchParams.get('eventoId');
  const email = searchParams.get('email')?.trim().toLowerCase();
  if (!eventoId || !email) return NextResponse.json({ status: null });
  try {
    const [row] = await db
      .select()
      .from(eventoConfirmacoes)
      .where(
        and(
          eq(eventoConfirmacoes.eventoId, eventoId),
          sql`LOWER(${eventoConfirmacoes.usuarioEmail}) = ${email}`
        )
      )
      .limit(1);
    return NextResponse.json({ status: row?.status ?? null });
  } catch {
    return NextResponse.json({ status: null });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const eventoId = String(body?.eventoId || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const status = String(body?.status || '').trim();

    if (!eventoId || !email || !['vou', 'nao_vou'].includes(status)) {
      return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 });
    }

    const [existing] = await db
      .select({ id: eventoConfirmacoes.id })
      .from(eventoConfirmacoes)
      .where(
        and(
          eq(eventoConfirmacoes.eventoId, eventoId),
          sql`LOWER(${eventoConfirmacoes.usuarioEmail}) = ${email}`
        )
      )
      .limit(1);

    if (existing) {
      await dbWrite
        .update(eventoConfirmacoes)
        .set({ status })
        .where(eq(eventoConfirmacoes.id, existing.id));
    } else {
      await dbWrite.insert(eventoConfirmacoes).values({
        eventoId,
        usuarioEmail: email,
        status,
      });
    }

    let conchinhas = null;
    if (status === 'vou') {
      const descBonus = `Confirmou presença no evento [${eventoId}]`;
      const [jaGanhou] = await db
        .select({ id: conchinhasExtrato.id })
        .from(conchinhasExtrato)
        .where(
          and(
            sql`LOWER(${conchinhasExtrato.email}) = ${email}`,
            eq(conchinhasExtrato.acao, 'evento_rsvp'),
            eq(conchinhasExtrato.descricao, descBonus)
          )
        )
        .limit(1);

      if (!jaGanhou) {
        conchinhas = await concederConchinhas({
          email,
          acao: 'evento_rsvp',
          descricao: descBonus,
        });
      }
    }

    return NextResponse.json({ ok: true, status, conchinhas });
  } catch (err: any) {
    console.error('Erro ao confirmar presença:', err);
    return NextResponse.json({ error: 'Erro ao salvar confirmação.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const eventoId = searchParams.get('eventoId');
    const email = searchParams.get('email')?.trim().toLowerCase();
    if (!eventoId || !email) return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 });

    await dbWrite.delete(eventoConfirmacoes).where(
      and(
        eq(eventoConfirmacoes.eventoId, eventoId),
        sql`LOWER(${eventoConfirmacoes.usuarioEmail}) = ${email}`
      )
    );
    return NextResponse.json({ ok: true, status: null });
  } catch {
    return NextResponse.json({ error: 'Erro ao remover confirmação.' }, { status: 500 });
  }
}
