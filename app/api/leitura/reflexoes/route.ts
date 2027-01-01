import { NextResponse } from 'next/server';
import { isAuthError, requireMember } from '@/lib/auth';
import { db, dbWrite } from '@/lib/db';
import { reflexoesLobos } from '@/lib/db/schema';
import { analyzeContentModeration } from '@/lib/content-moderation';
import { eq, desc, sql } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

async function getOptionalMember(request: Request) {
  try {
    return await requireMember(request);
  } catch (error) {
    if (isAuthError(error)) return null;
    throw error;
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const leituraId = searchParams.get('leituraId');
    const hasPagination = searchParams.has('page') || searchParams.has('limit');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = hasPagination
      ? Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '10')))
      : 1000;
    const offset = hasPagination ? (page - 1) * limit : 0;

    const [rows, countResult] = leituraId
      ? await Promise.all([
          db.select().from(reflexoesLobos)
            .where(eq(reflexoesLobos.leituraId, leituraId))
            .orderBy(desc(reflexoesLobos.createdAt))
            .limit(limit)
            .offset(offset),
          db.select({ count: sql<number>`cast(count(*) as integer)` })
            .from(reflexoesLobos)
            .where(eq(reflexoesLobos.leituraId, leituraId)),
        ])
      : await Promise.all([
          db.select().from(reflexoesLobos)
            .orderBy(desc(reflexoesLobos.createdAt))
            .limit(limit)
            .offset(offset),
          db.select({ count: sql<number>`cast(count(*) as integer)` }).from(reflexoesLobos),
        ]);

    if (!hasPagination) {
      return NextResponse.json(rows);
    }

    const total = countResult[0]?.count || 0;
    const pages = Math.ceil(total / limit);

    return NextResponse.json({
      data: rows,
      pagination: { page, limit, total, pages, hasMore: page < pages },
    });
  } catch (err) {
    console.error('Erro GET /api/leitura/reflexoes:', err);
    return NextResponse.json({ error: 'Erro ao buscar reflexões' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { leituraId, autoraNome, texto } = body;

    if (!leituraId || !autoraNome?.trim() || !texto?.trim()) {
      return NextResponse.json({ error: 'leituraId, autoraNome e texto são obrigatórios' }, { status: 400 });
    }

    const moderation = analyzeContentModeration(`${autoraNome} ${texto}`, []);
    if (moderation.blocked) {
      return NextResponse.json({ error: 'Conteúdo não permitido' }, { status: 422 });
    }

    const member = await getOptionalMember(request);
    const emailBonus = member?.email.trim().toLowerCase() ?? null;

    const [inserted] = await dbWrite.insert(reflexoesLobos).values({
      leituraId,
      autoraNome: autoraNome.trim(),
      autoraEmail: emailBonus,
      texto: texto.trim(),
    }).returning();

    let conchinhas = null;
    if (emailBonus) {
      const { concederConchinhas } = await import('@/lib/conchinhas');
      conchinhas = await concederConchinhas({
        email: emailBonus,
        acao: 'leitura_reflexao',
        descricao: 'Reflexão no Caderno de Leitura',
      });
    }

    return NextResponse.json({ ...inserted, conchinhas }, { status: 201 });
  } catch (err) {
    console.error('Erro POST /api/leitura/reflexoes:', err);
    return NextResponse.json({ error: 'Erro ao salvar reflexão' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, texto } = body;

    if (!id || !texto?.trim()) {
      return NextResponse.json({ error: 'ID e texto são obrigatórios para edição.' }, { status: 400 });
    }

    const member = await requireMember(request);

    const [existing] = await db.select().from(reflexoesLobos).where(eq(reflexoesLobos.id, id)).limit(1);
    if (!existing) {
      return NextResponse.json({ error: 'Reflexão não encontrada.' }, { status: 404 });
    }

    const authorEmail = existing.autoraEmail?.trim().toLowerCase();
    const memberEmail = member.email.trim().toLowerCase();
    const ownsReflection = Boolean(authorEmail && memberEmail && authorEmail === memberEmail);

    if (!ownsReflection) {
      return NextResponse.json({ error: 'Sem permissão para editar esta reflexão.' }, { status: 403 });
    }

    const moderation = analyzeContentModeration(texto.trim(), []);
    if (moderation.blocked) {
      return NextResponse.json({ error: 'Conteúdo não permitido' }, { status: 422 });
    }

    const [updated] = await dbWrite.update(reflexoesLobos)
      .set({ texto: texto.trim() })
      .where(eq(reflexoesLobos.id, id))
      .returning();

    return NextResponse.json(updated);
  } catch (err) {
    if (isAuthError(err)) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error('Erro PATCH /api/leitura/reflexoes:', err);
    return NextResponse.json({ error: 'Erro ao atualizar reflexão.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const member = await requireMember(request);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'ID necessário' }, { status: 400 });

    const [existing] = await db.select().from(reflexoesLobos).where(eq(reflexoesLobos.id, id)).limit(1);
    if (!existing) return NextResponse.json({ error: 'Reflexão não encontrada.' }, { status: 404 });

    const authorEmail = existing.autoraEmail?.trim().toLowerCase();
    const memberEmail = member.email.trim().toLowerCase();
    const ownsReflection = Boolean(authorEmail && memberEmail && authorEmail === memberEmail);
    if (!ownsReflection && member.role !== 'admin' && member.role !== 'colaboradora') {
      return NextResponse.json({ error: 'Sem permissão para excluir esta reflexão.' }, { status: 403 });
    }

    await dbWrite.delete(reflexoesLobos).where(eq(reflexoesLobos.id, id));
    return NextResponse.json({ success: true });
  } catch (err) {
    if (isAuthError(err)) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error('Erro DELETE /api/leitura/reflexoes:', err);
    return NextResponse.json({ error: 'Erro ao excluir' }, { status: 500 });
  }
}
