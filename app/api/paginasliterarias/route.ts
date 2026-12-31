import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { colaboradoras, conchinhasExtrato, solicitacoes } from '@/lib/db/schema';
import { and, desc, eq, gte, isNotNull, lt, not, sql } from 'drizzle-orm';
import { contaInativa } from '@/lib/acesso-conta-db';
import { periodoPaginas } from '@/lib/paginas-periodo';
import { isAuthError, requireAdmin, requireMember } from '@/lib/auth';
import {
  CONCHINHAS_REGRAS,
  CONCHINHAS_SELOS,
  concederConchinhas,
  ensureConchinhasSchema,
  getProximoSelo,
  getSeloPorConchinhas,
  getSaldoPaginas,
  saldoPaginasSql,
} from '@/lib/conchinhas';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await ensureConchinhasSchema();
    const { inicio, fim } = periodoPaginas();
    const saldoAtual = saldoPaginasSql();

    const [rankingRows, solFotos] = await Promise.all([
      db
        .select({
          id: colaboradoras.id,
          name: colaboradoras.name,
          email: colaboradoras.email,
          avatarUrl: colaboradoras.avatarUrl,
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
      db
        .select({
          email: solicitacoes.email,
          fotoUrl: solicitacoes.fotoUrl,
        })
        .from(solicitacoes)
        .where(isNotNull(solicitacoes.fotoUrl))
        .orderBy(desc(solicitacoes.createdAt)),
    ]);

    const fotoPorEmail = new Map<string, string>();
    for (const s of solFotos) {
      const em = (s.email || '').trim().toLowerCase();
      if (em && s.fotoUrl && !fotoPorEmail.has(em)) {
        fotoPorEmail.set(em, s.fotoUrl);
      }
    }

    const ranking = rankingRows.map((row, idx) => {
      const saldo = row.conchinhas ?? 0;
      const selo = getSeloPorConchinhas(saldo);
      const em = (row.email || '').trim().toLowerCase();
      return {
        posicao: idx + 1,
        id: row.id,
        nome: row.name || 'Leitora do Clube',
        avatarUrl: row.avatarUrl || fotoPorEmail.get(em) || null,
        conchinhas: saldo,
        selo,
      };
    });

    let meuPerfil: {
      id: string;
      nome: string;
      email: string;
      conchinhas: number;
      selo: ReturnType<typeof getSeloPorConchinhas>;
      proximoSelo: ReturnType<typeof getProximoSelo>;
      posicao: number | null;
      extrato: Array<{
        id: string;
        acao: string;
        descricao: string;
        pontos: number;
        createdAt: string | number | Date | null;
      }>;
    } | null = null;

    let isAdmin = false;
    try {
      const member = await requireMember(request);
      isAdmin = member.role === 'admin';
      const saldo = await getSaldoPaginas(member.id);
      const extratoRows = await db
        .select({
          id: conchinhasExtrato.id,
          acao: conchinhasExtrato.acao,
          descricao: conchinhasExtrato.descricao,
          pontos: conchinhasExtrato.pontos,
          createdAt: conchinhasExtrato.createdAt,
        })
        .from(conchinhasExtrato)
        .where(and(eq(conchinhasExtrato.colaboradoraId, member.id), gte(conchinhasExtrato.diaRef, inicio), lt(conchinhasExtrato.diaRef, fim)))
        .orderBy(desc(conchinhasExtrato.createdAt))
        .limit(30);

      const posIdx = ranking.findIndex((r) => r.id === member.id);
      meuPerfil = {
        id: member.id,
        nome: member.name || 'Leitora do Clube',
        email: member.email,
        conchinhas: saldo,
        selo: getSeloPorConchinhas(saldo),
        proximoSelo: getProximoSelo(saldo),
        posicao: posIdx >= 0 ? posIdx + 1 : null,
        extrato: extratoRows,
      };
    } catch (error) {
      if (!isAuthError(error)) throw error;
    }

    return NextResponse.json({
      regras: CONCHINHAS_REGRAS,
      selos: CONCHINHAS_SELOS,
      ranking,
      meuPerfil,
      isAdmin,
    });
  } catch (err) {
    console.error('Erro GET /api/paginasliterarias:', err);
    return NextResponse.json({ error: 'Erro ao carregar Conchinhas Literárias.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    const { email, pontos, descricao } = body;

    if (!email || typeof pontos !== 'number' || pontos === 0) {
      return NextResponse.json({ error: 'Informe o e-mail e a quantidade de Conchinhas.' }, { status: 400 });
    }

    const res = await concederConchinhas({
      email,
      acao: 'bonus_admin',
      pontosCustom: Math.trunc(pontos),
      descricao: descricao?.trim() || 'Ajuste manual da curadoria',
    });

    if (!res.awarded) {
      return NextResponse.json({ error: 'Não foi possível aplicar o ajuste. Confira o saldo, a usuária e o início da temporada em 2027.' }, { status: 400 });
    }

    return NextResponse.json({ success: true, ...res });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erro ao atualizar Conchinhas.' },
      { status: err?.status || 500 }
    );
  }
}
