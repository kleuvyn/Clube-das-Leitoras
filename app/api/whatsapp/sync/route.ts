import { NextResponse } from 'next/server';
import { db, dbWrite } from '@/lib/db';
import { colaboradoras } from '@/lib/db/schema';
import { eq, sql } from 'drizzle-orm';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

function normalizeDigits(value?: string | null) {
  return (value || '').replace(/\D/g, '');
}

function phoneMatches(a?: string | null, b?: string | null) {
  const da = normalizeDigits(a);
  const dbDigits = normalizeDigits(b);
  if (da.length < 8 || dbDigits.length < 8) return false;
  return da.slice(-8) === dbDigits.slice(-8);
}

async function authorizeWebhookOrAdmin(request: Request) {
  const secret = process.env.WHATSAPP_WEBHOOK_SECRET?.trim();
  const headerSecret = request.headers.get('x-whatsapp-secret')?.trim();
  if (secret && headerSecret && headerSecret === secret) {
    return { mode: 'webhook' as const };
  }
  await requireAdmin(request);
  return { mode: 'admin' as const };
}

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const exIntegrantes = await db
      .select({
        id: colaboradoras.id,
        name: colaboradoras.name,
        email: colaboradoras.email,
        phone: colaboradoras.phone,
        status: colaboradoras.status,
      })
      .from(colaboradoras)
      .where(eq(colaboradoras.status, 'saiu_grupo'));

    return NextResponse.json({
      success: true,
      webhookConfigured: Boolean(process.env.WHATSAPP_WEBHOOK_SECRET),
      exIntegrantes,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Não autorizado' },
      { status: err?.status || 401 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await authorizeWebhookOrAdmin(request);
    const body = await request.json();

    // Suporte a webhook estilo Evolution API / Z-API (saída de participante do grupo)
    const rawEvent = String(body?.event || body?.action || '').toLowerCase();
    const webhookAction = String(body?.data?.action || body?.action || '').toLowerCase();

    if (
      rawEvent === 'saiu' ||
      (rawEvent.includes('group-participants') && webhookAction === 'remove')
    ) {
      const participantesEvento: string[] = Array.isArray(body?.data?.participants)
        ? body.data.participants
        : body?.telefone
          ? [String(body.telefone)]
          : [];

      const removidos: string[] = [];
      if (participantesEvento.length > 0) {
        const ativas = await db
          .select({ id: colaboradoras.id, email: colaboradoras.email, phone: colaboradoras.phone, role: colaboradoras.role })
          .from(colaboradoras)
          .where(eq(colaboradoras.active, true));

        for (const pessoa of ativas) {
          if (pessoa.role === 'admin') continue;
          const saiu = participantesEvento.some((jid) => {
            const numero = String(jid).split('@')[0];
            return phoneMatches(pessoa.phone, numero);
          });
          if (saiu) {
            await dbWrite
              .update(colaboradoras)
              .set({ active: false, status: 'saiu_grupo' })
              .where(eq(colaboradoras.id, pessoa.id));
            removidos.push(pessoa.email);
          }
        }
      }

      return NextResponse.json({ success: true, removidos });
    }

    // Sincronização em lote: recebe lista de telefones atualmente no grupo do WhatsApp
    if (body?.action === 'sync' && Array.isArray(body?.participantes)) {
      const listaGrupo: string[] = body.participantes.map((p: unknown) => String(p || ''));
      const leitorasAtivas = await db
        .select({
          id: colaboradoras.id,
          email: colaboradoras.email,
          name: colaboradoras.name,
          phone: colaboradoras.phone,
          role: colaboradoras.role,
        })
        .from(colaboradoras)
        .where(eq(colaboradoras.active, true));

      const removidas: Array<{ email: string; name: string | null; phone: string | null }> = [];
      for (const leitora of leitorasAtivas) {
        if (leitora.role === 'admin' || !leitora.phone) continue;
        const estaNoGrupo = listaGrupo.some((num) => phoneMatches(leitora.phone, num));
        if (!estaNoGrupo) {
          await dbWrite
            .update(colaboradoras)
            .set({ active: false, status: 'saiu_grupo' })
            .where(eq(colaboradoras.id, leitora.id));
          removidas.push({
            email: leitora.email,
            name: leitora.name,
            phone: leitora.phone,
          });
        }
      }

      return NextResponse.json({
        success: true,
        totalVerificadas: leitorasAtivas.length,
        removidasCount: removidas.length,
        removidas,
      });
    }

    // Reativação manual pela Admin caso volte ao grupo
    if (body?.action === 'reativar' && body?.email) {
      await requireAdmin(request);
      const emailLimpo = String(body.email).trim().toLowerCase();
      await dbWrite
        .update(colaboradoras)
        .set({ active: true, status: 'aprovada' })
        .where(sql`LOWER(${colaboradoras.email}) = ${emailLimpo}`);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erro ao sincronizar WhatsApp' },
      { status: err?.status || 500 }
    );
  }
}
