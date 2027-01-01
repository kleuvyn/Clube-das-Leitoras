import { NextResponse } from 'next/server';
import { isAuthError, requireMember } from '@/lib/auth';
import { db, dbWrite, client } from '@/lib/db';
import { dicas, dicasCurtidas } from '@/lib/db/schema';
import { eq, desc, sql } from 'drizzle-orm';
import { notificarLeitoras } from '@/lib/notificacao-email';
import { analyzeContentModeration } from '@/lib/content-moderation';
import { concederConchinhas } from '@/lib/conchinhas';
import { publicarDicaComMissao } from '@/lib/missoes-blog';
import { interpretarEncontro } from '@/lib/missoes-roda';
import { ensureDicasAutorasSchema } from '@/lib/dicas-autoras';

const ADMIN_PRINCIPAL_EMAIL = 'clubedasleitorasbsb@gmail.com';

export const dynamic = 'force-dynamic';

export async function ensureDicasSchema() {
  try {
    const result = await client.execute("PRAGMA table_info('dicas')");
    const cols = new Set(
      Array.isArray(result.rows) ? result.rows.map((row: any) => String(row?.name || '')) : []
    );
    if (!cols.has('imagem')) {
      await client.execute('ALTER TABLE dicas ADD COLUMN imagem text');
    }
    if (!cols.has('texto_completo')) {
      await client.execute('ALTER TABLE dicas ADD COLUMN texto_completo text');
    }
    if (!cols.has('icon_name')) {
      await client.execute("ALTER TABLE dicas ADD COLUMN icon_name text DEFAULT 'BookOpen'");
    }
    if (!cols.has('autora_nome')) {
      await client.execute('ALTER TABLE dicas ADD COLUMN autora_nome text');
    }
    if (!cols.has('curtidas')) {
      await client.execute('ALTER TABLE dicas ADD COLUMN curtidas integer NOT NULL DEFAULT 0');
    }
    await client.execute(`
      CREATE TABLE IF NOT EXISTS dicas_curtidas (
        id text PRIMARY KEY NOT NULL,
        dica_id text NOT NULL REFERENCES dicas(id) ON DELETE CASCADE,
        usuario_email text NOT NULL,
        created_at integer DEFAULT (unixepoch())
      )
    `);
  } catch {
    // ignore
  }
}

export async function GET(request: Request) {
  try {
    await ensureDicasSchema();
    const { searchParams } = new URL(request.url);
    const idParam = searchParams.get('id');

    let likedIds = new Set<string>();
    let authoredIds = new Set<string>();
    let isAdmin = false;
    try {
      const member = await requireMember(request);
      isAdmin = member.role === 'admin';
      if (member?.email) {
        const likes = await db
          .select({ dicaId: dicasCurtidas.dicaId })
          .from(dicasCurtidas)
          .where(eq(dicasCurtidas.usuarioEmail, member.email.toLowerCase()));
        likedIds = new Set(likes.map((l) => l.dicaId));
      }
      if (!isAdmin && member?.id) {
        await ensureDicasAutorasSchema();
        const authored = await client.execute({
          sql: 'SELECT dica_id FROM dicas_autoras WHERE colaboradora_id = ?',
          args: [member.id],
        });
        authoredIds = new Set(
          (authored.rows ?? []).map((row: any) => String(row?.dica_id ?? ''))
        );
      }
    } catch {
      // visitante não autenticado
    }

    if (idParam) {
      const [row] = await db.select().from(dicas).where(eq(dicas.id, idParam)).limit(1);
      if (!row) return NextResponse.json(null, { headers: { 'Cache-Control': 'no-store' } });
      return NextResponse.json(
        {
          ...row,
          curtidas: row.curtidas ?? 0,
          curtiu: likedIds.has(row.id),
          podeEditar: isAdmin || authoredIds.has(row.id),
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const hasPagination = searchParams.has('page') || searchParams.has('limit');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = hasPagination
      ? Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '10')))
      : 1000;
    const offset = hasPagination ? (page - 1) * limit : 0;
    const categoria = searchParams.get('categoria')?.trim();
    const filtroCategoria = categoria ? eq(dicas.categoria, categoria) : undefined;

    const [rows, countResult, categorias] = await Promise.all([
      db.select().from(dicas).where(filtroCategoria).orderBy(desc(dicas.createdAt)).limit(limit).offset(offset),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(dicas).where(filtroCategoria),
      db.select({
        categoria: dicas.categoria,
        total: sql<number>`cast(count(*) as integer)`,
      }).from(dicas).groupBy(dicas.categoria),
    ]);

    const enrichedRows = rows.map((r) => ({
      ...r,
      curtidas: r.curtidas ?? 0,
      curtiu: likedIds.has(r.id),
      podeEditar: isAdmin || authoredIds.has(r.id),
    }));

    const total = countResult[0]?.count || 0;
    const pages = Math.ceil(total / limit);

    if (!hasPagination) {
      return NextResponse.json(enrichedRows, {
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    return NextResponse.json(
      {
        data: enrichedRows,
        pagination: { page, limit, total, pages, hasMore: page < pages },
        categorias,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    if (!new URL(request.url).searchParams.has('categoria') &&
        (err.message?.includes('column') || err.message?.includes('does not exist'))) {
      try {
        const rows = await client.execute(
          `SELECT id, categoria, titulo, descricao, created_at as "createdAt" FROM dicas ORDER BY created_at DESC`
        );
        return NextResponse.json({ data: rows.rows ?? [], pagination: { page: 1, limit: 50, total: (rows.rows ?? []).length, pages: 1, hasMore: false } }, {
          headers: {
            'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
          },
        });
      } catch (e2: any) {
        console.error('Erro fallback GET /api/dicas:', e2);
      }
    }
    console.error('Erro GET /api/dicas:', err);
    return NextResponse.json({ error: 'Erro ao carregar as dicas' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureDicasSchema();
    const member = await requireMember(request);
    const body = await request.json();

    if (!body.titulo?.trim() || !body.descricao?.trim()) {
      return NextResponse.json({ error: 'Título e resumo são obrigatórios' }, { status: 400 });
    }
    const encontroMissao = body.encontroMissao ? interpretarEncontro(body.encontroMissao) : null;
    if (body.encontroMissao && (!encontroMissao || body.categoria !== 'Pós-Roda')) {
      return NextResponse.json({ error: 'Encontro inválido para esta publicação.' }, { status: 400 });
    }

    const moderation = analyzeContentModeration(
      `${body.titulo} ${body.descricao} ${body.textoCompleto || ''}`
    );
    if (moderation.blocked) {
      return NextResponse.json(
        { error: 'Publicação bloqueada: identificamos linguagem imprópria.' },
        { status: 400 }
      );
    }

    const { publicacao: inserted, pontosBonus, aviso } = await publicarDicaComMissao({
      categoria: body.categoria?.trim() || 'Resenha de Livro',
      titulo: body.titulo.trim(),
      descricao: body.descricao.trim(),
      imagem: body.imagem?.trim() || null,
      textoCompleto: body.textoCompleto?.trim() || null,
      iconName: body.iconName ?? 'BookOpen',
      autoraNome: body.autoraNome?.trim() || member.name || 'Leitora do Clube',
    }, member, new Date(), encontroMissao);

    // Notifica leitoras apenas quando a publicação for feita pela admin principal (Gabi)
    const isAdminPrincipal =
      member.role === 'admin' &&
      member.email?.trim().toLowerCase() === ADMIN_PRINCIPAL_EMAIL;
    const notificationSent = isAdminPrincipal
      ? await notificarLeitoras({
          secao: 'dicas',
          tituloConteudo: body.titulo,
          descricaoConteudo: body.descricao,
        }).catch((err) => {
          console.error('[dicas] Falha na notificação de leitoras:', err);
          return false;
        })
      : false;

    const conchinhas = await concederConchinhas({
      email: member.email,
      acao: 'post_blog',
      descricao: `Publicação no blog: ${body.titulo.trim()}`,
    });

    return NextResponse.json({ success: true, data: inserted, notificationSent, conchinhas, bonusMissao: pontosBonus, avisoMissao: aviso }, { status: 201 });
  } catch (err: any) {
    if (err?.status === 401 || err?.status === 403) {
      return NextResponse.json({ error: err.message || 'Faça login para publicar no blog.' }, { status: err.status });
    }
    console.error('Erro POST /api/dicas:', err);
    return NextResponse.json({ error: 'Erro ao criar publicação' }, { status: 500 });
  }
}

async function podeGerenciarDica(dicaId: string, member: { id: string; role: string | null }) {
  if (member.role === 'admin') return true;
  await ensureDicasAutorasSchema();
  const result = await client.execute({
    sql: 'SELECT 1 FROM dicas_autoras WHERE dica_id = ? AND colaboradora_id = ? LIMIT 1',
    args: [dicaId, member.id],
  });
  return Boolean(result.rows?.length);
}

export async function PATCH(request: Request) {
  try {
    await ensureDicasSchema();
    const member = await requireMember(request);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const body = await request.json();

    if (!id) return NextResponse.json({ error: 'ID necessário' }, { status: 400 });

    const [existing] = await db.select().from(dicas).where(eq(dicas.id, id)).limit(1);
    if (!existing) return NextResponse.json({ error: 'Dica não encontrada' }, { status: 404 });

    if (!await podeGerenciarDica(id, member)) {
      return NextResponse.json({ error: 'Sem permissão para editar esta publicação.' }, { status: 403 });
    }

    const updateData: Record<string, any> = {};
    if (body.categoria !== undefined) updateData.categoria = String(body.categoria).trim() || existing.categoria;
    if (body.titulo !== undefined) updateData.titulo = String(body.titulo).trim();
    if (body.descricao !== undefined) updateData.descricao = String(body.descricao).trim();
    if (body.imagem !== undefined) updateData.imagem = body.imagem ? String(body.imagem).trim() : null;
    if (body.textoCompleto !== undefined) updateData.textoCompleto = body.textoCompleto ? String(body.textoCompleto).trim() : null;
    if (body.iconName !== undefined) updateData.iconName = body.iconName;

    if (updateData.titulo === '' || updateData.descricao === '') {
      return NextResponse.json({ error: 'Título e resumo são obrigatórios.' }, { status: 400 });
    }

    const moderation = analyzeContentModeration(
      `${updateData.titulo ?? existing.titulo} ${updateData.descricao ?? existing.descricao} ${updateData.textoCompleto ?? existing.textoCompleto ?? ''}`
    );
    if (moderation.blocked) {
      return NextResponse.json(
        { error: 'Publicação bloqueada: identificamos linguagem imprópria.' },
        { status: 400 }
      );
    }

    const updated = await dbWrite.update(dicas)
      .set(updateData)
      .where(eq(dicas.id, id))
      .returning();

    if (!updated.length) return NextResponse.json({ error: 'Dica não encontrada' }, { status: 404 });

    return NextResponse.json({ success: true, data: { ...updated[0], podeEditar: true } });
  } catch (err: any) {
    if (isAuthError(err)) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error('Erro PATCH /api/dicas:', err);
    return NextResponse.json({ error: 'Erro ao atualizar dica' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureDicasSchema();
    const member = await requireMember(request);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) return NextResponse.json({ error: 'ID é obrigatório' }, { status: 400 });

    const [existing] = await db.select({ id: dicas.id }).from(dicas).where(eq(dicas.id, id)).limit(1);
    if (!existing) return NextResponse.json({ error: 'Dica não encontrada' }, { status: 404 });

    if (!await podeGerenciarDica(id, member)) {
      return NextResponse.json({ error: 'Sem permissão para excluir esta publicação.' }, { status: 403 });
    }

    const result = await dbWrite.delete(dicas)
      .where(eq(dicas.id, id))
      .returning();

    if (!result.length) return NextResponse.json({ error: 'Dica não encontrada' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    if (isAuthError(err)) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error('Erro DELETE /api/dicas:', err);
    return NextResponse.json({ error: 'Erro ao remover dica' }, { status: 500 });
  }
}