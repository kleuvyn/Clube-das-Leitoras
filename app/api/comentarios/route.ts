import { NextResponse } from 'next/server';
import { client, db, dbWrite, writeClient } from '@/lib/db';
import { comentarios, configModeracao, dicas, livroDoMes, resenhas, votacoes } from '@/lib/db/schema';
import { eq, desc, sql } from 'drizzle-orm';
import { analyzeContentModeration } from '@/lib/content-moderation';
import { isAuthError, requireMember } from '@/lib/auth';
import { CONCHINHAS_REGRAS, ensureConchinhasSchema } from '@/lib/conchinhas';
import { concederPremioMissaoTx, ensureMissoesSchema, registrarAtividadesTx, type Atividade } from '@/lib/missoes-participacao';
import { diaBrasilia, pontosComentario } from '@/lib/paginas-periodo';
import { garantirColunasFotosComentarios } from '@/lib/comentarios-fotos';
import { curtidasDaUsuaria, curtirConteudo } from '@/lib/curtidas-conteudo';

export const dynamic = 'force-dynamic';

async function getOptionalMember(request: Request) {
  try {
    return await requireMember(request);
  } catch (error) {
    if (isAuthError(error)) return null;
    throw error;
  }
}

async function ensureComentariosLikesColumn() {
  const result = await client.execute("PRAGMA table_info('comentarios')");
  const hasLikes = Array.isArray(result.rows) && result.rows.some((row: any) => row?.name === 'likes');
  if (!hasLikes) {
    await client.execute('ALTER TABLE comentarios ADD COLUMN likes integer DEFAULT 0 NOT NULL');
  }
}

async function ensureComentariosReplyToColumn() {
  const result = await client.execute("PRAGMA table_info('comentarios')");
  const hasReplyTo = Array.isArray(result.rows) && result.rows.some((row: any) => row?.name === 'reply_to_id');
  if (!hasReplyTo) {
    await client.execute('ALTER TABLE comentarios ADD COLUMN reply_to_id text');
  }
}

async function getExtras(): Promise<string[]> {
  try {
    const rows = await db.select().from(configModeracao).limit(1);
    if (!rows.length || !rows[0].palavrasExtras) return [];
    return rows[0].palavrasExtras.split(',').map(p => p.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

export async function GET(request: Request) {
  try {
    await Promise.all([
      ensureComentariosLikesColumn(),
      ensureComentariosReplyToColumn(),
      garantirColunasFotosComentarios(),
    ]);
    const { searchParams } = new URL(request.url);
    const livroDoMesId = searchParams.get('livroDoMesId');
    const resenhaId = searchParams.get('resenhaId');
    const dicaId = searchParams.get('dicaId');
    const hasPagination = searchParams.has('page') || searchParams.has('limit');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = hasPagination
      ? Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '10')))
      : 1000;
    const offset = hasPagination ? (page - 1) * limit : 0;

    let rows;
    let countResult;
    if (livroDoMesId) {
      [rows, countResult] = await Promise.all([
        db.select().from(comentarios)
          .where(eq(comentarios.livroDoMesId, livroDoMesId))
          .orderBy(desc(comentarios.createdAt))
          .limit(limit)
          .offset(offset),
        db.select({ count: sql<number>`cast(count(*) as integer)` }).from(comentarios).where(eq(comentarios.livroDoMesId, livroDoMesId)),
      ]);
    } else if (resenhaId) {
      [rows, countResult] = await Promise.all([
        db.select().from(comentarios)
          .where(eq(comentarios.resenhaId, resenhaId))
          .orderBy(desc(comentarios.createdAt))
          .limit(limit)
          .offset(offset),
        db.select({ count: sql<number>`cast(count(*) as integer)` }).from(comentarios).where(eq(comentarios.resenhaId, resenhaId)),
      ]);
    } else if (dicaId) {
      [rows, countResult] = await Promise.all([
        db.select().from(comentarios)
          .where(eq(comentarios.dicaId, dicaId))
          .orderBy(desc(comentarios.createdAt))
          .limit(limit)
          .offset(offset),
        db.select({ count: sql<number>`cast(count(*) as integer)` }).from(comentarios).where(eq(comentarios.dicaId, dicaId)),
      ]);
    } else {
      [rows, countResult] = await Promise.all([
        db.select().from(comentarios)
          .orderBy(desc(comentarios.createdAt))
          .limit(limit)
          .offset(offset),
        db.select({ count: sql<number>`cast(count(*) as integer)` }).from(comentarios),
      ]);
    }

    const member = await getOptionalMember(request);
    const curtidas = member ? await curtidasDaUsuaria('comentario', member.id, rows.map((row) => row.id)) : new Set<string>();
    const rowsComCurtida = rows.map((row) => ({ ...row, curtiu: curtidas.has(row.id) }));
    const headers = { 'Cache-Control': 'private, no-store' };
    if (!hasPagination) {
      return NextResponse.json(rowsComCurtida, { headers });
    }

    const total = countResult?.[0]?.count || 0;
    const pages = Math.ceil(total / limit);
    return NextResponse.json({
      data: rowsComCurtida,
      pagination: { page, limit, total, pages, hasMore: page < pages },
    }, { headers });
  } catch (err) {
    console.error('GET /api/comentarios:', err);
    return NextResponse.json({ error: 'Erro ao carregar comentários.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await Promise.all([
      ensureComentariosLikesColumn(),
      ensureComentariosReplyToColumn(),
      garantirColunasFotosComentarios(),
    ]);
    const body = await request.json();
    const { livroDoMesId, resenhaId, dicaId, autoraNome, texto, fotoUrl, replyToId } = body;

    const textoLimpo = typeof texto === 'string' ? texto.trim() : '';
    const fotoLimpa = typeof fotoUrl === 'string' ? fotoUrl.trim() : '';

    if (!autoraNome?.trim() || (!textoLimpo && !fotoLimpa)) {
      return NextResponse.json({ error: 'Nome e comentário (ou foto) são obrigatórios.' }, { status: 400 });
    }
    const destinos = [
      { tipo: 'livro', id: livroDoMesId },
      { tipo: 'resenha', id: resenhaId },
      { tipo: 'dica', id: dicaId },
    ].filter((destino) => destino.id != null && destino.id !== '');
    if (destinos.length !== 1 || typeof destinos[0].id !== 'string' || !destinos[0].id.trim() || destinos[0].id !== destinos[0].id.trim()) {
      return NextResponse.json({ error: 'Informe um único identificador de conteúdo válido.' }, { status: 400 });
    }
    if (livroDoMesId) {
      const [livro] = await db.select({ id: livroDoMes.id }).from(livroDoMes).where(eq(livroDoMes.id, livroDoMesId)).limit(1);
      if (!livro) return NextResponse.json({ error: 'Livro não encontrado.' }, { status: 404 });
    } else if (resenhaId) {
      const [resenha] = await db.select({ id: resenhas.id }).from(resenhas).where(eq(resenhas.id, resenhaId)).limit(1);
      if (!resenha) return NextResponse.json({ error: 'Resenha não encontrada.' }, { status: 404 });
    } else {
      const [dica] = await db.select({ id: dicas.id }).from(dicas).where(eq(dicas.id, dicaId)).limit(1);
      if (!dica) return NextResponse.json({ error: 'Publicação não encontrada.' }, { status: 404 });
    }

    let emailComentarioPai: string | null = null;
    if (replyToId) {
      const [parent] = await db.select().from(comentarios).where(eq(comentarios.id, replyToId)).limit(1);
      if (!parent) {
        return NextResponse.json({ error: 'Comentário pai não encontrado.' }, { status: 404 });
      }
      if (parent.deletedAt) {
        return NextResponse.json({ error: 'Este comentário foi removido.' }, { status: 400 });
      }
      emailComentarioPai = parent.autoraEmail;
      if (resenhaId && parent.resenhaId !== resenhaId) {
        return NextResponse.json({ error: 'Comentário pai não pertence a esta resenha.' }, { status: 400 });
      }
      if (livroDoMesId && parent.livroDoMesId !== livroDoMesId) {
        return NextResponse.json({ error: 'Comentário pai não pertence a este conteúdo.' }, { status: 400 });
      }
      if (dicaId && parent.dicaId !== dicaId) {
        return NextResponse.json({ error: 'Comentário pai não pertence a este post.' }, { status: 400 });
      }
    }

    const extras = await getExtras();
    const moderation = analyzeContentModeration(`${autoraNome} ${textoLimpo}`, extras);
    if (moderation.blocked) {
      return NextResponse.json({
        error: 'Comentário bloqueado: identificamos linguagem imprópria.',
        details: moderation.triggers,
      }, { status: 400 });
    }

    const member = await getOptionalMember(request);
    const valores = {
      livroDoMesId: livroDoMesId || null,
      resenhaId: resenhaId || null,
      dicaId: dicaId || null,
      autoraNome: autoraNome.trim(),
      autoraEmail: member?.email ?? null,
      texto: textoLimpo,
      fotoUrl: fotoLimpa || null,
      replyToId: replyToId || null,
    };

    let inserted: typeof comentarios.$inferSelect;
    let premiosMissao: string[] = [];
    let avisoMissao: string | null = null;
    const agora = new Date();
    const dia = diaBrasilia(agora);
    if (member && dia >= '2027-01-01') {
      const [post] = dicaId
        ? await db.select({ id: dicas.id, categoria: dicas.categoria }).from(dicas).where(eq(dicas.id, dicaId)).limit(1)
        : [null];
      if (dicaId && !post) return NextResponse.json({ error: 'Publicação não encontrada.' }, { status: 404 });
      if (post) await ensureMissoesSchema();
      else await ensureConchinhasSchema();
      await writeClient.execute(`CREATE TABLE IF NOT EXISTS premios_comentarios_diarios (
        colaboradora_id TEXT NOT NULL REFERENCES colaboradoras(id) ON DELETE CASCADE,
        tipo TEXT NOT NULL, conteudo_id TEXT NOT NULL, dia_ref TEXT NOT NULL,
        PRIMARY KEY (colaboradora_id, tipo, conteudo_id, dia_ref)
      )`);
      const regra = CONCHINHAS_REGRAS.find((item) => item.acao === 'comentario');
      if (!regra?.limiteDiario) throw new Error('Regra de comentário sem limite diário.');
      inserted = await dbWrite.transaction(async (tx) => {
        const [comentario] = await tx.insert(comentarios).values(valores).returning();
        const premio = await tx.run(sql`
          INSERT OR IGNORE INTO premios_comentarios_diarios (colaboradora_id, tipo, conteudo_id, dia_ref)
          SELECT ${member.id}, ${destinos[0].tipo}, ${destinos[0].id}, ${dia}
          WHERE (SELECT COUNT(*) FROM conchinhas_extrato
            WHERE colaboradora_id = ${member.id} AND acao = 'comentario' AND dia_ref = ${dia}) < ${regra.limiteDiario}
        `);
        if (premio.rowsAffected) {
          await tx.run(sql`
            INSERT INTO conchinhas_extrato (id, colaboradora_id, email, acao, descricao, pontos, dia_ref)
            VALUES (${crypto.randomUUID()}, ${member.id}, ${member.email}, 'comentario',
              'Comentário publicado na comunidade', ${pontosComentario(agora)}, ${dia})
          `);
        }
        if (post) {
          const atividades: Atividade[] = [{ tipo: 'comentario', referencia: `blog:${post.id}` }];
          if (replyToId && emailComentarioPai && emailComentarioPai.trim().toLowerCase() !== member.email.trim().toLowerCase()) {
            atividades.push({ tipo: 'resposta', referencia: `blog:${replyToId}` });
          }
          premiosMissao = await registrarAtividadesTx(tx, member, atividades, agora);
          if (post.categoria === 'Minha escolha na votação') {
            const [voto] = await tx.select({ id: votacoes.id }).from(votacoes)
              .where(sql`LOWER(${votacoes.usuario_email}) = ${member.email.trim().toLowerCase()}`).limit(1);
            if (voto && textoLimpo) {
              if (await concederPremioMissaoTx(tx, member, 'missao_voto_comentario', voto.id, 20, 'Votou e comentou sua escolha', dia)) {
                premiosMissao.push('missao_voto_comentario');
              }
            } else {
              avisoMissao = 'Para ganhar o bônus da votação, vote antes e escreva um comentário sobre sua escolha.';
            }
          }
        }
        return comentario;
      });
    } else {
      [inserted] = await dbWrite.insert(comentarios).values(valores).returning();
    }

    return NextResponse.json({ ...inserted, premiosMissao, avisoMissao }, { status: 201 });
  } catch (err) {
    console.error('POST /api/comentarios:', err);
    return NextResponse.json({ error: 'Erro ao publicar comentário.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await Promise.all([
      ensureComentariosLikesColumn(), ensureComentariosReplyToColumn(),
      garantirColunasFotosComentarios(),
    ]);
    const body = await request.json();
    const { id, texto, action } = body;
    if (!id || (!texto?.trim() && action !== 'like')) {
      return NextResponse.json({ error: 'ID e texto são obrigatórios para edição.' }, { status: 400 });
    }

    if (action === 'like') {
      const member = await requireMember(request);
      if (!await curtirConteudo('comentario', id, member)) {
        return NextResponse.json({ error: 'Comentário não encontrado.' }, { status: 404 });
      }
      const [updated] = await dbWrite.select().from(comentarios).where(eq(comentarios.id, id)).limit(1);
      return NextResponse.json({ ...updated, curtiu: true });
    }

    const member = await requireMember(request);

    const [existing] = await db.select().from(comentarios).where(eq(comentarios.id, id)).limit(1);
    if (!existing) {
      return NextResponse.json({ error: 'Comentário não encontrado.' }, { status: 404 });
    }

    const ownsComment = !existing.deletedAt && existing.autoraEmail?.trim().toLowerCase() === member.email.trim().toLowerCase();

    if (!ownsComment) {
      return NextResponse.json({ error: 'Sem permissão para editar este comentário.' }, { status: 403 });
    }

    const moderation = analyzeContentModeration(texto.trim(), await getExtras());
    if (moderation.blocked) {
      return NextResponse.json({ error: 'Comentário bloqueado: identificamos linguagem imprópria.' }, { status: 400 });
    }
    const [updated] = await dbWrite.update(comentarios).set({ texto: texto.trim() }).where(eq(comentarios.id, id)).returning();
    return NextResponse.json(updated);
  } catch (err) {
    if (isAuthError(err)) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error('PATCH /api/comentarios:', err);
    return NextResponse.json({ error: 'Erro ao atualizar comentário.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    await Promise.all([
      ensureComentariosLikesColumn(), ensureComentariosReplyToColumn(),
      garantirColunasFotosComentarios(),
    ]);
    const member = await requireMember(request);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'ID obrigatório.' }, { status: 400 });

    const [existing] = await db.select().from(comentarios).where(eq(comentarios.id, id)).limit(1);
    if (!existing || existing.deletedAt) return NextResponse.json({ error: 'Comentário não encontrado.' }, { status: 404 });
    const ownsComment = existing.autoraEmail?.trim().toLowerCase() === member.email.trim().toLowerCase();
    if (!ownsComment && member.role !== 'admin' && member.role !== 'colaboradora') {
      return NextResponse.json({ error: 'Sem permissão para remover este comentário.' }, { status: 403 });
    }
    await dbWrite.update(comentarios).set({
      texto: '',
      fotoUrl: null,
      autoraNome: 'Comentário removido',
      autoraEmail: null,
      deletedAt: new Date(),
    }).where(eq(comentarios.id, id));
    return NextResponse.json({ success: true });
  } catch (err) {
    if (isAuthError(err)) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error('DELETE /api/comentarios:', err);
    return NextResponse.json({ error: 'Erro ao remover comentário.' }, { status: 500 });
  }
}
