import { NextResponse } from 'next/server';
import { requireMember } from '@/lib/auth';
import { db, dbWrite } from '@/lib/db';
import { colaboradoras, conchinhasExtrato, dicas, dicasCurtidas } from '@/lib/db/schema';
import { and, eq, like, sql } from 'drizzle-orm';
import { ensureDicasSchema } from '../route';
import { concederConchinhas } from '@/lib/conchinhas';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    await ensureDicasSchema();
    const member = await requireMember(request);
    const body = await request.json();
    const dicaId = String(body?.dicaId || '').trim();

    if (!dicaId) {
      return NextResponse.json({ error: 'ID da publicação é obrigatório' }, { status: 400 });
    }

    const email = member.email.toLowerCase();

    const [post] = await db.select().from(dicas).where(eq(dicas.id, dicaId)).limit(1);
    if (!post) {
      return NextResponse.json({ error: 'Publicação não encontrada' }, { status: 404 });
    }

    const [existing] = await db
      .select()
      .from(dicasCurtidas)
      .where(and(eq(dicasCurtidas.dicaId, dicaId), eq(dicasCurtidas.usuarioEmail, email)))
      .limit(1);

    let curtiu = false;
    let conchinhas: Awaited<ReturnType<typeof concederConchinhas>> | null = null;
    let pontosRemovidos = 0;
    const tagPost = `%[${dicaId}]%`;

    if (existing) {
      await dbWrite.delete(dicasCurtidas).where(eq(dicasCurtidas.id, existing.id));
      await dbWrite
        .update(dicas)
        .set({ curtidas: sql`MAX(0, COALESCE(${dicas.curtidas}, 0) - 1)` })
        .where(eq(dicas.id, dicaId));
      curtiu = false;

      // Remove os pontos ganhos nessa curtida se a pessoa descurtir
      const [bonusDado] = await db
        .select({ id: conchinhasExtrato.id, pontos: conchinhasExtrato.pontos })
        .from(conchinhasExtrato)
        .where(
          and(
            eq(conchinhasExtrato.colaboradoraId, member.id),
            eq(conchinhasExtrato.acao, 'curtida_blog'),
            like(conchinhasExtrato.descricao, tagPost)
          )
        )
        .limit(1);

      if (bonusDado) {
        await dbWrite.delete(conchinhasExtrato).where(eq(conchinhasExtrato.id, bonusDado.id));
        await dbWrite
          .update(colaboradoras)
          .set({
            conchinhas: sql`MAX(0, COALESCE(${colaboradoras.conchinhas}, 0) - ${bonusDado.pontos})`,
          })
          .where(eq(colaboradoras.id, member.id));
        pontosRemovidos = bonusDado.pontos;
      }
    } else {
      await dbWrite.insert(dicasCurtidas).values({
        dicaId,
        usuarioEmail: email,
      });
      await dbWrite
        .update(dicas)
        .set({ curtidas: sql`COALESCE(${dicas.curtidas}, 0) + 1` })
        .where(eq(dicas.id, dicaId));
      curtiu = true;

      const [jaGanhouNessePost] = await db
        .select({ id: conchinhasExtrato.id })
        .from(conchinhasExtrato)
        .where(
          and(
            eq(conchinhasExtrato.colaboradoraId, member.id),
            eq(conchinhasExtrato.acao, 'curtida_blog'),
            like(conchinhasExtrato.descricao, tagPost)
          )
        )
        .limit(1);

      if (!jaGanhouNessePost) {
        conchinhas = await concederConchinhas({
          email,
          acao: 'curtida_blog',
          descricao: `Curtiu post: ${post.titulo} [${dicaId}]`,
        });
      }
    }

    const [updated] = await db
      .select({ curtidas: dicas.curtidas })
      .from(dicas)
      .where(eq(dicas.id, dicaId))
      .limit(1);

    return NextResponse.json({
      success: true,
      curtiu,
      curtidas: updated?.curtidas ?? 0,
      conchinhas,
      pontosRemovidos,
    });
  } catch (err: any) {
    if (err?.status === 401 || err?.status === 403) {
      return NextResponse.json(
        { error: err.message || 'Faça login para curtir as publicações.' },
        { status: err.status }
      );
    }
    console.error('Erro POST /api/dicas/curtir:', err);
    return NextResponse.json({ error: 'Erro ao registrar curtida' }, { status: 500 });
  }
}
