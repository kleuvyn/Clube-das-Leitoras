import { NextResponse } from 'next/server';
import { and, desc, eq, isNotNull, not, sql } from 'drizzle-orm';
import { client, db } from '@/lib/db';
import { colaboradoras, solicitacoes } from '@/lib/db/schema';
import { contaInativa } from '@/lib/acesso-conta-db';
import { isAuthError, requireMember } from '@/lib/auth';
import { executeCalendarioQuery } from '@/lib/calendario-db';
import { getReadingSummary } from '@/lib/calendario-reading-summary';
import {
  ensureConchinhasSchema,
  getProximoSelo,
  getSeloPorConchinhas,
  saldoPaginasSql,
} from '@/lib/conchinhas';
import { ensureDicasAutorasSchema } from '@/lib/dicas-autoras';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const member = await requireMember(request);
    const { id } = await context.params;
    const rawId = String(id || '').trim();
    const targetId = rawId === 'me' ? member.id : rawId;
    if (!targetId) {
      return NextResponse.json({ error: 'Leitora não informada.' }, { status: 400 });
    }

    await ensureConchinhasSchema();
    const saldoAtual = saldoPaginasSql();

    const [target] = await db
      .select({
        id: colaboradoras.id,
        name: colaboradoras.name,
        email: colaboradoras.email,
        avatarUrl: colaboradoras.avatarUrl,
        tempoClube: colaboradoras.tempoClube,
      })
      .from(colaboradoras)
      .where(
        and(
          eq(colaboradoras.id, targetId),
          eq(colaboradoras.active, true),
          not(contaInativa())
        )
      )
      .limit(1);

    if (!target) {
      return NextResponse.json({ error: 'Perfil da colega não encontrado.' }, { status: 404 });
    }

    const [rankingRows, solFotos] = await Promise.all([
      db
        .select({
          id: colaboradoras.id,
          conchinhas: saldoAtual,
        })
        .from(colaboradoras)
        .where(and(eq(colaboradoras.active, true), not(contaInativa())))
        .orderBy(
          desc(saldoAtual),
          sql`CASE WHEN ${colaboradoras.avatarUrl} IS NOT NULL AND ${colaboradoras.avatarUrl} != '' THEN 0 ELSE 1 END`,
          colaboradoras.name,
          colaboradoras.id
        ),
      target.avatarUrl
        ? Promise.resolve([])
        : db
            .select({ fotoUrl: solicitacoes.fotoUrl })
            .from(solicitacoes)
            .where(
              and(
                sql`LOWER(${solicitacoes.email}) = LOWER(${target.email})`,
                isNotNull(solicitacoes.fotoUrl)
              )
            )
            .orderBy(desc(solicitacoes.createdAt))
            .limit(1),
    ]);

    const posIdx = rankingRows.findIndex((row) => row.id === target.id);
    const totalPaginas = posIdx >= 0 ? rankingRows[posIdx].conchinhas ?? 0 : 0;
    const avatarUrl = target.avatarUrl || solFotos[0]?.fotoUrl || null;
    const selo = getSeloPorConchinhas(totalPaginas);
    const proximoSelo = getProximoSelo(totalPaginas);

    const anoAtual = new Date().getFullYear();
    let resumo = {
      userGoal: 12,
      totalReadThisYear: 0,
      readingNowThisYear: 0,
      plannedThisYear: 0,
    };
    let lendoAtualmente: Array<{
      bookName: string;
      author: string | null;
      coverUrl: string | null;
      progressPercent: number;
      currentPage: number;
      totalPages: number;
    }> = [];
    let ultimosLidos: Array<{
      bookName: string;
      author: string | null;
      coverUrl: string | null;
      rating: number | null;
      endDate: string | null;
    }> = [];
    let ultimasAtualizacoes: Array<{
      id: number;
      bookName: string;
      bookAuthor: string | null;
      postType: string;
      content: string;
      rating: number | null;
      groupTag: string | null;
      createdAt: string;
    }> = [];

    try {
      const [summaryResult, lendoRows, lidosRows, feedRows] = await Promise.all([
        getReadingSummary(target.email, anoAtual),
        executeCalendarioQuery(
          `SELECT book_name, author, cover_url, progress_percent, current_page, total_pages
           FROM reading_data
           WHERE LOWER(email) = LOWER($1)
             AND LOWER(TRIM(COALESCE(status, ''))) IN ('lendo', 'reading', 'in progress', 'em andamento', 'andamento')
           ORDER BY sort_order ASC, created_at DESC
           LIMIT 6`,
          [target.email]
        ),
        executeCalendarioQuery(
          `SELECT book_name, author, cover_url, rating, end_date
           FROM reading_data
           WHERE LOWER(email) = LOWER($1)
             AND (
               LOWER(TRIM(COALESCE(status, ''))) IN ('lido', 'finished', 'concluido', 'concluído', 'read', 'finalizado')
               OR end_date IS NOT NULL
             )
           ORDER BY COALESCE(end_date, created_at) DESC
           LIMIT 8`,
          [target.email]
        ),
        executeCalendarioQuery(
          `SELECT id, book_name, book_author, post_type, content, rating, group_tag, created_at
           FROM reading_feed_posts
           WHERE LOWER(user_email) = LOWER($1)
           ORDER BY created_at DESC
           LIMIT 5`,
          [target.email]
        ),
      ]);

      resumo = summaryResult;
      lendoAtualmente = lendoRows.map((row: any) => ({
        bookName: String(row.book_name || ''),
        author: row.author ? String(row.author) : null,
        coverUrl: row.cover_url ? String(row.cover_url) : null,
        progressPercent: Number(row.progress_percent || 0),
        currentPage: Number(row.current_page || 0),
        totalPages: Number(row.total_pages || 0),
      }));
      ultimosLidos = lidosRows.map((row: any) => ({
        bookName: String(row.book_name || ''),
        author: row.author ? String(row.author) : null,
        coverUrl: row.cover_url ? String(row.cover_url) : null,
        rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : null,
        endDate: row.end_date ? String(row.end_date) : null,
      }));
      ultimasAtualizacoes = feedRows.map((row: any) => ({
        id: Number(row.id),
        bookName: String(row.book_name || ''),
        bookAuthor: row.book_author ? String(row.book_author) : null,
        postType: String(row.post_type || 'progresso'),
        content: String(row.content || ''),
        rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : null,
        groupTag: row.group_tag ? String(row.group_tag) : null,
        createdAt: String(row.created_at || ''),
      }));
    } catch {
      // Tabelas do Caderno Literário podem não existir em ambientes isolados
    }

    let publicacoesBlog: Array<{
      id: string;
      categoria: string;
      titulo: string;
      descricao: string;
      curtidas: number;
      createdAt: number | string | null;
    }> = [];

    try {
      await ensureDicasAutorasSchema();
      const dicasResult = await client.execute({
        sql: `SELECT d.id, d.categoria, d.titulo, d.descricao, COALESCE(d.curtidas, 0) AS curtidas, d.created_at AS createdAt
              FROM dicas d
              INNER JOIN dicas_autoras da ON da.dica_id = d.id
              WHERE da.colaboradora_id = ?
              ORDER BY d.created_at DESC
              LIMIT 6`,
        args: [target.id],
      });
      publicacoesBlog = (dicasResult.rows ?? []).map((row: any) => ({
        id: String(row.id),
        categoria: String(row.categoria || 'Resenha de Livro'),
        titulo: String(row.titulo || ''),
        descricao: String(row.descricao || ''),
        curtidas: Number(row.curtidas || 0),
        createdAt: row.createdAt ?? null,
      }));
    } catch {
      // Tabela dicas pode não existir em testes isolados
    }

    return NextResponse.json({
      leitora: {
        id: target.id,
        nome: target.name || 'Leitora do Clube',
        avatarUrl,
        tempoClube: target.tempoClube || null,
        ehMeuPerfil: member.id === target.id,
      },
      paginas: {
        total: totalPaginas,
        posicao: posIdx >= 0 ? posIdx + 1 : null,
        selo,
        proximoSelo,
      },
      caderno: {
        ano: anoAtual,
        resumo: {
          metaAnual: resumo.userGoal,
          totalLidosAno: resumo.totalReadThisYear,
          lendoAgora: resumo.readingNowThisYear,
          planejadosAno: resumo.plannedThisYear,
        },
        lendoAtualmente,
        ultimosLidos,
        ultimasAtualizacoes,
      },
      publicacoesBlog,
    });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('Erro GET /api/leitoras/[id]:', error);
    return NextResponse.json({ error: 'Erro ao carregar perfil da colega.' }, { status: 500 });
  }
}
