import { NextResponse } from 'next/server';
import { requireMember } from '@/lib/auth';
import { db, dbWrite } from '@/lib/db';
import { colaboradoras, carteirinhas, solicitacoes } from '@/lib/db/schema';
import { and, eq, desc, sql } from 'drizzle-orm';

export async function GET() {
  try {
    const user = await requireMember();
    if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const [card] = await db
      .select({ url: carteirinhas.url })
      .from(carteirinhas)
      .where(eq(carteirinhas.colaboradoraId, user.id))
      .orderBy(desc(carteirinhas.createdAt))
      .limit(1);

    const [solCarteirinha] = await db
      .select({
        id: solicitacoes.id,
        nome: solicitacoes.nome,
        whatsapp: solicitacoes.whatsapp,
        telefone: solicitacoes.telefone,
        fotoUrl: solicitacoes.fotoUrl,
        carteirinhaUrl: solicitacoes.carteirinhaUrl,
        approvedAt: solicitacoes.approvedAt,
        status: solicitacoes.status,
      })
      .from(solicitacoes)
      .where(
        and(
          eq(solicitacoes.tipo, 'carteirinha'),
          sql`LOWER(${solicitacoes.email}) = LOWER(${user.email})`,
          eq(solicitacoes.status, 'aprovada')
        )
      )
      .orderBy(desc(solicitacoes.createdAt))
      .limit(1);

    const temCarteirinha = Boolean(card?.url || user.carteirinhaUrl || solCarteirinha);
    const resolvedCardUrl = temCarteirinha ? '/carteirinha' : null;

    const carteirinhaData = temCarteirinha
      ? {
          nome: solCarteirinha?.nome || user.name || 'Leitora do Clube',
          whatsapp: solCarteirinha?.whatsapp || solCarteirinha?.telefone || user.phone || '',
          fotoUrl: solCarteirinha?.fotoUrl || user.avatarUrl || '',
          email: user.email,
          approvedAt: solCarteirinha?.approvedAt || user.createdAt || null,
        }
      : null;

    const resolvedAvatarUrl = user.avatarUrl ?? solCarteirinha?.fotoUrl ?? null;

    const { password: _, ...userWithoutPassword } = user;
    const { ensureConchinhasSchema, getSaldoPaginas } = await import('@/lib/conchinhas');
    await ensureConchinhasSchema();
    const saldo = await getSaldoPaginas(user.id);
    return NextResponse.json(
      {
        user: {
          ...userWithoutPassword,
          conchinhas: saldo,
          avatarUrl: resolvedAvatarUrl,
          carteirinhaUrl: resolvedCardUrl,
          carteirinhaData,
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? 'Erro ao buscar dados do usuário' }, { status: error?.status ?? 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireMember();
    if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const body = await request.json();

    const updated = {
      name: body.name ?? user.name,
      phone: body.phone ?? user.phone,
      avatarUrl: body.avatarUrl !== undefined ? body.avatarUrl : user.avatarUrl,
      birthdate: body.birthdate ?? user.birthdate,
      tempoClube: body.tempoClube ?? user.tempoClube,
      enderecoCompleto: body.enderecoCompleto ?? user.enderecoCompleto,
      cartaMimo: typeof body.cartaMimo === 'boolean' ? body.cartaMimo : user.cartaMimo,
      gdprConsentido: typeof body.gdprConsentido === 'boolean' ? body.gdprConsentido : user.gdprConsentido,
      gdprConsentimentoVersao: body.gdprConsentimentoVersao ?? user.gdprConsentimentoVersao,
      gdprConsentimentoFinalidade: body.gdprConsentimentoFinalidade ?? user.gdprConsentimentoFinalidade,
      gdprConsentidoEm: body.gdprConsentido ? new Date() : user.gdprConsentidoEm,
    };

    await dbWrite.update(colaboradoras).set(updated).where(eq(colaboradoras.id, user.id));

    let conchinhas = null;
    if (body.avatarUrl && String(body.avatarUrl).trim()) {
      const { conchinhasExtrato } = await import('@/lib/db/schema');
      const { concederConchinhas } = await import('@/lib/conchinhas');
      const { and } = await import('drizzle-orm');
      const [bonusExistente] = await db
        .select({ id: conchinhasExtrato.id })
        .from(conchinhasExtrato)
        .where(and(eq(conchinhasExtrato.colaboradoraId, user.id), eq(conchinhasExtrato.acao, 'perfil_foto')))
        .limit(1);

      if (!bonusExistente) {
        conchinhas = await concederConchinhas({
          email: user.email,
          acao: 'perfil_foto',
          descricao: 'Foto de perfil adicionada',
        });
      }
    }

    return NextResponse.json({ success: true, message: 'Dados atualizados', conchinhas }, { status: 200 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? 'Erro ao atualizar usuário' }, { status: error?.status ?? 500 });
  }
}

export async function DELETE() {
  try {
    const user = await requireMember();
    if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    // Tratamento do direito ao esquecimento: desativação e anonimização parcial
    await dbWrite.update(colaboradoras).set({
      active: false,
      status: 'excluida',
      email: `${user.id}@deleted.local`,
      name: 'Usuária Excluída',
      phone: null,
      birthdate: null,
      tempoClube: null,
      enderecoCompleto: null,
      cartaMimo: false,
      gdprConsentido: false,
      gdprConsentimentoVersao: null,
      gdprConsentimentoFinalidade: null,
      gdprConsentidoEm: null,
    }).where(eq(colaboradoras.id, user.id));

    return NextResponse.json({ success: true, message: 'Conta desativada e dados pessoais anonimizados' }, { status: 200 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? 'Erro ao excluir usuário' }, { status: error?.status ?? 500 });
  }
}
