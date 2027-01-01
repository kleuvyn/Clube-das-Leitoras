import { NextResponse } from 'next/server';
import { isAuthError, requireMember } from '@/lib/auth';
import { db, dbWrite, writeClient } from '@/lib/db';
import { reflexoesRodaOnline, rodaonline } from '@/lib/db/schema';
import { analyzeContentModeration } from '@/lib/content-moderation';
import { concederConchinhas } from '@/lib/conchinhas';
import { ensureMissoesSchema, registrarAtividadesTx, type Atividade } from '@/lib/missoes-participacao';
import { premiarReflexaoRodaTx } from '@/lib/missoes-roda';
import { diaBrasilia } from '@/lib/paginas-periodo';
import { curtidasDaUsuaria, curtirConteudo } from '@/lib/curtidas-conteudo';
import { eq, desc, sql } from 'drizzle-orm';

async function ensureReflexoesLikesColumn() {
  const result = await writeClient.execute("PRAGMA table_info('reflexoes_roda_online')");
  const hasLikes = Array.isArray(result.rows) && result.rows.some((row: any) => row?.name === 'likes');
  if (!hasLikes) {
    await writeClient.execute('ALTER TABLE reflexoes_roda_online ADD COLUMN likes integer DEFAULT 0 NOT NULL');
  }
}

async function ensureReflexoesReplyToColumn() {
  const result = await writeClient.execute("PRAGMA table_info('reflexoes_roda_online')");
  const hasReplyTo = Array.isArray(result.rows) && result.rows.some((row: any) => row?.name === 'reply_to_id');
  if (!hasReplyTo) {
    await writeClient.execute('ALTER TABLE reflexoes_roda_online ADD COLUMN reply_to_id text');
  }
}

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await Promise.all([ensureReflexoesLikesColumn(), ensureReflexoesReplyToColumn()]);
    const { searchParams } = new URL(request.url);
    const rodaId = searchParams.get('rodaId');
    const hasPagination = searchParams.has('page') || searchParams.has('limit');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = hasPagination
      ? Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '10')))
      : 1000;
    const offset = hasPagination ? (page - 1) * limit : 0;

    const [rows, countResult] = rodaId
      ? await Promise.all([
          db.select().from(reflexoesRodaOnline)
            .where(eq(reflexoesRodaOnline.rodaId, rodaId))
            .orderBy(desc(reflexoesRodaOnline.createdAt))
            .limit(limit)
            .offset(offset),
          db.select({ count: sql<number>`cast(count(*) as integer)` })
            .from(reflexoesRodaOnline)
            .where(eq(reflexoesRodaOnline.rodaId, rodaId)),
        ])
      : await Promise.all([
          db.select().from(reflexoesRodaOnline)
            .orderBy(desc(reflexoesRodaOnline.createdAt))
            .limit(limit)
            .offset(offset),
          db.select({ count: sql<number>`cast(count(*) as integer)` }).from(reflexoesRodaOnline),
        ]);

    let member: Awaited<ReturnType<typeof requireMember>> | null = null;
    try {
      member = await requireMember(request);
    } catch (error) {
      if (!isAuthError(error)) throw error;
    }
    const curtidas = member ? await curtidasDaUsuaria('reflexao', member.id, rows.map((row) => row.id)) : new Set<string>();
    const rowsComCurtida = rows.map((row) => ({ ...row, curtiu: curtidas.has(row.id) }));
    const headers = { 'Cache-Control': 'private, no-store' };
    if (!hasPagination) {
      return NextResponse.json(rowsComCurtida, { headers });
    }

    const total = countResult[0]?.count || 0;
    const pages = Math.ceil(total / limit);

    return NextResponse.json({
      data: rowsComCurtida,
      pagination: { page, limit, total, pages, hasMore: page < pages },
    }, { headers });
  } catch (err) {
    console.error('Erro GET /api/rodaonline/reflexoes:', err);
    return NextResponse.json({ error: 'Erro ao buscar reflexões' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await Promise.all([ensureReflexoesLikesColumn(), ensureReflexoesReplyToColumn()]);
    const body = await request.json();
    const { rodaId, autoraNome, texto, replyToId } = body;

    if (!rodaId || !autoraNome?.trim() || !texto?.trim()) {
      return NextResponse.json({ error: 'rodaId, autoraNome e texto são obrigatórios' }, { status: 400 });
    }

    const moderation = analyzeContentModeration(`${autoraNome} ${texto}`, []);
    if (moderation.blocked) {
      return NextResponse.json({ error: 'Conteúdo não permitido' }, { status: 422 });
    }

    let emailComentarioPai: string | null = null;
    if (replyToId) {
      const [pai] = await db.select().from(reflexoesRodaOnline).where(eq(reflexoesRodaOnline.id, replyToId)).limit(1);
      if (!pai || pai.rodaId !== rodaId) {
        return NextResponse.json({ error: 'Comentário original não encontrado neste encontro.' }, { status: 400 });
      }
      emailComentarioPai = pai.autoraEmail;
    }

    let member: Awaited<ReturnType<typeof requireMember>> | null = null;
    try {
      member = await requireMember(request);
    } catch (error) {
      if (!isAuthError(error)) throw error;
    }
    const valores = {
      rodaId,
      autoraNome: autoraNome.trim(),
      autoraEmail: member?.email.trim().toLowerCase() || null,
      texto: texto.trim(),
      replyToId: replyToId || null,
    };
    let inserted: typeof reflexoesRodaOnline.$inferSelect;
    let premiosMissao: string[] = [];
    if (member && diaBrasilia() >= '2027-01-01') {
      const [encontro] = await dbWrite.select({ id: rodaonline.id }).from(rodaonline).where(eq(rodaonline.id, rodaId)).limit(1);
      if (!encontro) return NextResponse.json({ error: 'Encontro não encontrado.' }, { status: 404 });
      await ensureMissoesSchema();
      inserted = await dbWrite.transaction(async (tx) => {
        const [reflexao] = await tx.insert(reflexoesRodaOnline).values(valores).returning();
        const atividades: Atividade[] = [{ tipo: 'comentario', referencia: `online:${rodaId}` }];
        if (replyToId && emailComentarioPai && emailComentarioPai.trim().toLowerCase() !== member.email.trim().toLowerCase()) {
          atividades.push({ tipo: 'resposta', referencia: `online:${replyToId}` });
        }
        premiosMissao = await registrarAtividadesTx(tx, member, atividades);
        if (!replyToId) {
          const resultado = await premiarReflexaoRodaTx(tx, member, { tipo: 'online', id: rodaId });
          if (resultado === 'premiado') premiosMissao.push('missao_roda_reflexao');
        }
        return reflexao;
      });
    } else {
      [inserted] = await dbWrite.insert(reflexoesRodaOnline).values(valores).returning();
    }

    let conchinhas = null;
    if (member) {
      conchinhas = await concederConchinhas({
        email: member.email,
        acao: 'roda_online_reflexao',
        descricao: `Reflexão na Roda On-line`,
      });
    }

    return NextResponse.json({ ...inserted, conchinhas, premiosMissao }, { status: 201 });
  } catch (err) {
    console.error('Erro POST /api/rodaonline/reflexoes:', err);
    return NextResponse.json({ error: 'Erro ao salvar reflexão' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureReflexoesLikesColumn();
    const body = await request.json();
    const { id, texto, action } = body;

    if (!id || (!texto?.trim() && action !== 'like')) {
      return NextResponse.json({ error: 'ID e texto são obrigatórios para edição.' }, { status: 400 });
    }

    if (action === 'like') {
      const member = await requireMember(request);
      if (!await curtirConteudo('reflexao', id, member)) {
        return NextResponse.json({ error: 'Reflexão não encontrada.' }, { status: 404 });
      }
      const [updated] = await dbWrite.select().from(reflexoesRodaOnline).where(eq(reflexoesRodaOnline.id, id)).limit(1);
      return NextResponse.json({ ...updated, curtiu: true });
    }

    let member: Awaited<ReturnType<typeof requireMember>>;
    try {
      member = await requireMember(request);
    } catch (error) {
      if (!isAuthError(error)) throw error;
      return NextResponse.json({ error: 'Autenticação necessária para editar reflexão.' }, { status: error.status });
    }

    const [existing] = await db.select().from(reflexoesRodaOnline).where(eq(reflexoesRodaOnline.id, id)).limit(1);
    if (!existing) {
      return NextResponse.json({ error: 'Reflexão não encontrada.' }, { status: 404 });
    }

    const authorEmail = existing.autoraEmail?.trim().toLowerCase();
    const memberEmail = member.email.trim().toLowerCase();
    const ownsReflection = Boolean(authorEmail && memberEmail && authorEmail === memberEmail);

    if (!ownsReflection) {
      return NextResponse.json({ error: 'Sem permissão para editar esta reflexão.' }, { status: 403 });
    }

    const [updated] = await dbWrite.update(reflexoesRodaOnline)
      .set({ texto: texto.trim() })
      .where(eq(reflexoesRodaOnline.id, id))
      .returning();

    return NextResponse.json(updated);
  } catch (err) {
    if (isAuthError(err)) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error('Erro PATCH /api/rodaonline/reflexoes:', err);
    return NextResponse.json({ error: 'Erro ao atualizar reflexão.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const member = await requireMember(request);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'ID necessário' }, { status: 400 });

    const [existing] = await db.select().from(reflexoesRodaOnline).where(eq(reflexoesRodaOnline.id, id)).limit(1);
    if (!existing) return NextResponse.json({ error: 'Reflexão não encontrada.' }, { status: 404 });

    const authorEmail = existing.autoraEmail?.trim().toLowerCase();
    const memberEmail = member.email.trim().toLowerCase();
    const ownsReflection = Boolean(authorEmail && memberEmail && authorEmail === memberEmail);
    if (!ownsReflection && member.role !== 'admin' && member.role !== 'colaboradora') {
      return NextResponse.json({ error: 'Sem permissão para excluir esta reflexão.' }, { status: 403 });
    }

    await dbWrite.delete(reflexoesRodaOnline).where(eq(reflexoesRodaOnline.id, id));
    return NextResponse.json({ success: true });
  } catch (err) {
    if (isAuthError(err)) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error('Erro DELETE /api/rodaonline/reflexoes:', err);
    return NextResponse.json({ error: 'Erro ao excluir' }, { status: 500 });
  }
}
