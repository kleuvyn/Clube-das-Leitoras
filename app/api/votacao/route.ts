import { NextResponse } from 'next/server';
import { requireAdmin, requireMember } from '@/lib/auth';
import { db, dbWrite, writeClient } from '@/lib/db';
import { livros, votacoes, votacaoConfig, votacoesHistorico } from '@/lib/db/schema';
import { eq, desc, sql, inArray } from 'drizzle-orm';
import { notificarLeitoras } from '@/lib/notificacao-email';
import { concederConchinhas } from '@/lib/conchinhas';

export const dynamic = 'force-dynamic';

// --- BUSCAR DADOS (URNA + HISTÓRICO) ---
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const hasPagination = searchParams.has('page') || searchParams.has('limit');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = hasPagination
      ? Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '10')))
      : 1000;
    const offset = hasPagination ? (page - 1) * limit : 0;

    const cfgRows = await db.select().from(votacaoConfig).orderBy(desc(votacaoConfig.createdAt)).limit(1);
    const cfg = cfgRows[0] ?? null;
    const config = {
      ativa: Boolean(cfg?.ativa ?? false),
      prazo: cfg?.prazo ?? '',
      permitirSugestoes: false,
    };

    const [allLivros, countResult] = await Promise.all([
      db.select().from(livros)
        .where(eq(livros.tipo, 'candidato'))
        .orderBy(desc(livros.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ count: sql<number>`cast(count(*) as integer)` })
        .from(livros)
        .where(eq(livros.tipo, 'candidato')),
    ]);
      
    const livroIds = allLivros.map((l) => l.id);
    const votosAgrupados = livroIds.length > 0
      ? await db
          .select({
            livroId: votacoes.livro_id,
            total: sql<number>`cast(count(*) as integer)`,
          })
          .from(votacoes)
          .where(inArray(votacoes.livro_id, livroIds))
          .groupBy(votacoes.livro_id)
      : [];

    const votosPorLivro = new Map<string, number>();
    votosAgrupados.forEach((v) => {
      votosPorLivro.set(v.livroId, v.total || 0);
    });

    const total = countResult[0]?.count || 0;
    const pages = Math.ceil(total / limit);

    const livrosComVotos = allLivros
      .map(l => ({
        id: l.id,
        titulo: l.titulo,
        autor: l.autor,
        capaUrl: l.capaUrl,
        indicadoPor: l.indicadoPor ?? null,
        linkCompra: l.linkCompra ?? null,
        votos: votosPorLivro.get(l.id) || 0,
      }))
      .sort((a, b) => b.votos - a.votos);

    const historico = await db
      .select()
      .from(votacoesHistorico)
      .orderBy(desc(votacoesHistorico.encerradoEm));

    let isLogged = false;
    let votoUsuario: string | null = null;
    try {
      const member = await requireMember(request);
      isLogged = true;
      const [meuVoto] = await db
        .select({ livroId: votacoes.livro_id })
        .from(votacoes)
        .where(sql`LOWER(${votacoes.usuario_email}) = LOWER(${member.email})`)
        .limit(1);
      votoUsuario = meuVoto?.livroId ?? null;
    } catch {
      isLogged = false;
      votoUsuario = null;
    }

    if (!hasPagination) {
      return NextResponse.json({
        ...config,
        isLogged,
        votoUsuario,
        livros: livrosComVotos,
        historico,
      }, { status: 200 });
    }

    return NextResponse.json({
      ...config,
      isLogged,
      votoUsuario,
      livros: livrosComVotos,
      historico,
      pagination: { page, limit, total, pages, hasMore: page < pages }
    }, { status: 200 });
  } catch (err) {
    return NextResponse.json({ error: 'Erro ao buscar votação' }, { status: 500 });
  }
}

// --- REGISTRAR VOTO (1 VOTO POR PERFIL) ---
export async function POST(request: Request) {
  try {
    const member = await requireMember(request);
    const body = await request.json();
    const { opcaoId } = body;

    if (!opcaoId) {
      return NextResponse.json({ error: 'Opção de livro não informada.' }, { status: 400 });
    }

    // 1. Verifica se a votação está aberta
    const cfg = await db.select().from(votacaoConfig).orderBy(desc(votacaoConfig.createdAt)).limit(1);
    if (!cfg[0]?.ativa) {
      return NextResponse.json({ error: 'A votação está encerrada.' }, { status: 403 });
    }

    // 2. Verifica se este perfil já votou nesta rodada
    const emailPerfil = member.email.trim().toLowerCase();
    const jaVotou = await db
      .select()
      .from(votacoes)
      .where(sql`LOWER(${votacoes.usuario_email}) = LOWER(${emailPerfil})`)
      .limit(1);
    if (jaVotou.length > 0) {
      return NextResponse.json({ error: 'Seu perfil já registrou 1 voto nesta rodada.' }, { status: 409 });
    }

    const [livro] = await db.select({ id: livros.id }).from(livros)
      .where(sql`${livros.id} = ${opcaoId} AND ${livros.tipo} = 'candidato'`).limit(1);
    if (!livro) return NextResponse.json({ error: 'Opção de livro inválida.' }, { status: 400 });

    const voto = await writeClient.execute({
      sql: `INSERT INTO votacoes (id, livro_id, usuario_email, created_at)
        SELECT ?, ?, ?, unixepoch()
        WHERE EXISTS (SELECT 1 FROM votacao_config WHERE id = ? AND ativa = 1)
          AND EXISTS (SELECT 1 FROM livros WHERE id = ? AND tipo = 'candidato')
          AND NOT EXISTS (SELECT 1 FROM votacoes WHERE LOWER(usuario_email) = ?)
        RETURNING id`,
      args: [crypto.randomUUID(), opcaoId, emailPerfil, cfg[0].id, opcaoId, emailPerfil],
    });
    if (!voto.rows.length) {
      return NextResponse.json({ error: 'O voto já foi registrado ou a votação foi encerrada.' }, { status: 409 });
    }

    const conchinhas = await concederConchinhas({
      email: emailPerfil,
      acao: 'votacao',
      descricao: 'Voto registrado em "O livro deste mês será:"',
    });

    return NextResponse.json({ success: true, votoUsuario: opcaoId, conchinhas }, { status: 200 });
  } catch (err: any) {
    if (err?.status === 401 || err?.status === 403) {
      return NextResponse.json({ error: 'Faça login no seu perfil para registrar seu voto.' }, { status: err.status });
    }
    console.error('Erro no POST /api/votacao:', err);
    return NextResponse.json({ error: 'Erro ao registrar voto' }, { status: 500 });
  }
}

// --- ADMINISTRAÇÃO (ENCERRAR / REINICIAR) ---
export async function PATCH(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json();

    if (body.permitirSugestoes !== undefined) {
      return NextResponse.json({ error: 'As indicações de leitura não estão disponíveis.' }, { status: 400 });
    }

    if (body.encerrar) {
      const allLivros = await db.select().from(livros).where(eq(livros.tipo, 'candidato'));
      const allVotacoes = await db.select().from(votacoes);
      
      const votosPorLivro = new Map();
      allVotacoes.forEach(v => {
        votosPorLivro.set(v.livro_id, (votosPorLivro.get(v.livro_id) || 0) + 1);
      });

      const ranking = allLivros
        .map(l => ({ ...l, votos: votosPorLivro.get(l.id) || 0 }))
        .sort((a, b) => b.votos - a.votos);

      const vencedor = ranking[0];

      if (vencedor) {
        await dbWrite.insert(votacoesHistorico).values({
          vencedorTitulo: vencedor.titulo,
          vencedorAutor: vencedor.autor,
          vencedorVotos: vencedor.votos,
          totalVotos: allVotacoes.length,
          porcentagem: allVotacoes.length > 0 ? Math.round((vencedor.votos / allVotacoes.length) * 100) : 0,
          periodo: body.periodo || 'Mês Atual',
        });

        for (const livro of allLivros) {
          await dbWrite.update(livros).set({ tipo: 'arquivado' }).where(eq(livros.id, livro.id));
        }
      }

      await dbWrite.delete(votacoes);
      await dbWrite.update(votacaoConfig).set({ ativa: false });
      return NextResponse.json({ success: true });
    }

    if (body.novaVotacao) {
      await dbWrite.delete(votacoes);
      await dbWrite.update(livros).set({ tipo: 'arquivado' }).where(eq(livros.tipo, 'candidato'));
      await dbWrite.update(votacaoConfig).set({ ativa: true, prazo: '' });
      return NextResponse.json({ success: true });
    }

    const ativa = body.ativa !== undefined ? Boolean(body.ativa) : undefined;
    const prazo = body.prazo;
    
    await dbWrite.update(votacaoConfig).set({ 
      ...(ativa !== undefined && { ativa }),
      ...(prazo !== undefined && { prazo }),
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: 'Erro no servidor' }, { status: 500 });
  }
}