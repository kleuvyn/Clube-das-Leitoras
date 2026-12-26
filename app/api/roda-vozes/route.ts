import { NextResponse } from 'next/server';
import { db, dbWrite, client } from '@/lib/db';
import { rodaVozes, participantesRodaVozes } from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';
import { requireAdmin, requireMember } from '@/lib/auth';
import { normalizeDateValue } from '@/lib/utils';
import { concederConchinhas } from '@/lib/conchinhas';

export const dynamic = 'force-dynamic';

function getMonthKeyBrasilia(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? String(date.getFullYear());
  const month = parts.find((p) => p.type === 'month')?.value ?? String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

async function getOrRotateMonthlyRoda() {
  const currentMonthKey = getMonthKeyBrasilia();
  const expectedSessionId = `roda-${currentMonthKey}`;

  const ultimaRoda = await db
    .select()
    .from(rodaVozes)
    .orderBy(desc(rodaVozes.createdAt))
    .limit(1);

  let roda = ultimaRoda[0];

  const isSameMonth = Boolean(
    roda &&
      (roda.sessionId === expectedSessionId ||
        (roda.createdAt && getMonthKeyBrasilia(normalizeDateValue(roda.createdAt)) === currentMonthKey))
  );

  if (!roda || !isSameMonth) {
    // Virada de mês: limpa o histórico de participantes da roda anterior
    await dbWrite.delete(participantesRodaVozes);

    const existingCurrent = await db
      .select()
      .from(rodaVozes)
      .where(eq(rodaVozes.sessionId, expectedSessionId))
      .limit(1);

    if (existingCurrent[0]) {
      roda = existingCurrent[0];
    } else {
      const insert = await dbWrite
        .insert(rodaVozes)
        .values({
          sessionId: expectedSessionId,
          titulo: `Roda de Vozes · ${currentMonthKey}`,
          status: 'ativa',
        })
        .returning();
      roda = insert[0];
    }
  }

  return roda;
}

async function ensureRodaVozesSchema() {
  try {
    await client.execute(
      `CREATE TABLE IF NOT EXISTS roda_vozes (
        id text PRIMARY KEY,
        session_id text NOT NULL UNIQUE,
        titulo text DEFAULT 'Roda de Vozes',
        status text DEFAULT 'ativa',
        created_at integer DEFAULT (strftime('%s','now')),
        updated_at integer DEFAULT (strftime('%s','now'))
      )`
    );
    await client.execute(
      `CREATE TABLE IF NOT EXISTS participantes_roda_vozes (
        id text PRIMARY KEY,
        roda_id text NOT NULL REFERENCES roda_vozes(id) ON DELETE CASCADE,
        nome text NOT NULL,
        ordem integer NOT NULL,
        falou integer DEFAULT 0,
        tempo_utilizado integer DEFAULT 0,
        minutos_adicionais_usados integer DEFAULT 0,
        created_at integer DEFAULT (strftime('%s','now'))
      )`
    );
  } catch (error: any) {
    console.error('Erro ao garantir schema de roda_vozess:', error);
    throw error;
  }
}

/**
 * GET /api/roda-vozes
 * Retorna todos os participantes da roda de vozes ativa
 */
export async function GET() {
  try {
    await ensureRodaVozesSchema();

    const roda = await getOrRotateMonthlyRoda();

    let isAdmin = false;
    try {
      await requireAdmin();
      isAdmin = true;
    } catch {
      isAdmin = false;
    }

    const participantes = await db
      .select()
      .from(participantesRodaVozes)
      .where(eq(participantesRodaVozes.rodaId, roda.id))
      .orderBy(participantesRodaVozes.ordem);

    return NextResponse.json({
      success: true,
      isAdmin,
      roda,
      participantes: participantes.map((p) => ({
        id: p.id,
        nome: p.nome,
        ordem: p.ordem,
        falou: Boolean(p.falou),
        tempoUtilizado: p.tempoUtilizado,
        minutosAdicionaisUsados: p.minutosAdicionaisUsados,
      })),
    });
  } catch (error) {
    console.error('Erro ao buscar roda de vozes:', error);
    return NextResponse.json(
      { success: false, error: 'Erro ao buscar participantes' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/roda-vozes
 * Adiciona um novo participante à roda de vozes
 * Body: { nome: string }
 */
export async function POST(request: Request) {
  try {
    await ensureRodaVozesSchema();
    const body = await request.json();
    const { nome } = body;

    if (!nome || typeof nome !== 'string' || nome.trim() === '') {
      return NextResponse.json(
        { success: false, error: 'Nome é obrigatório' },
        { status: 400 }
      );
    }

    const roda = await getOrRotateMonthlyRoda();

    if (roda.status !== 'ativa') {
      return NextResponse.json(
        { success: false, error: 'A roda está desativada e não aceita novas inscrições.' },
        { status: 403 }
      );
    }

    // Verificar se o mesmo nome já está inscrito na roda atual
    const existingList = await db
      .select()
      .from(participantesRodaVozes)
      .where(eq(participantesRodaVozes.rodaId, roda.id));

    const nomeNormalizado = nome.trim().toLowerCase();
    const jaInscrito = existingList.some(
      (p) => (p.nome || '').trim().toLowerCase() === nomeNormalizado
    );

    if (jaInscrito) {
      return NextResponse.json(
        {
          success: false,
          error: 'Este nome já está inscrito na roda. É permitida apenas 1 inscrição por participante.',
        },
        { status: 409 }
      );
    }

    const ordem = existingList.length + 1;

    // Adicionar participante
    const novoParticipante = {
      rodaId: roda.id,
      nome: nome.trim(),
      ordem,
      falou: false,
      tempoUtilizado: 0,
      minutosAdicionaisUsados: 0,
    };

    const result = await db
      .insert(participantesRodaVozes)
      .values(novoParticipante)
      .returning();

    const participante = result[0];

    try {
      const member = await requireMember(request);
      if (member?.email) {
        await concederConchinhas({
          email: member.email,
          acao: 'roda_vozes',
          descricao: 'Participação na roda',
        });
      }
    } catch {
      // Usuária não autenticada por cookie não recebe conchinhas
    }

    return NextResponse.json({
      success: true,
      participante: {
        id: participante.id,
        nome: participante.nome,
        ordem: participante.ordem,
        falou: Boolean(participante.falou),
        tempoUtilizado: participante.tempoUtilizado,
        minutosAdicionaisUsados: participante.minutosAdicionaisUsados,
      },
    });
  } catch (error) {
    console.error('Erro ao adicionar participante:', error);
    return NextResponse.json(
      { success: false, error: 'Erro ao adicionar participante' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureRodaVozesSchema();
    await requireAdmin(request);

    const body = await request.json();
    const { id, status } = body;

    if (!id || !status || typeof status !== 'string') {
      return NextResponse.json(
        { success: false, error: 'ID e status são obrigatórios' },
        { status: 400 }
      );
    }

    const normalizedStatus = status.toLowerCase();
    const allowedStatuses = ['ativa', 'pausada', 'encerrada'];
    if (!allowedStatuses.includes(normalizedStatus)) {
      return NextResponse.json(
        { success: false, error: 'Status inválido' },
        { status: 400 }
      );
    }

    const updated = await db
      .update(rodaVozes)
      .set({ status: normalizedStatus, updatedAt: new Date() })
      .where(eq(rodaVozes.id, id))
      .returning();

    if (!updated.length) {
      return NextResponse.json(
        { success: false, error: 'Roda não encontrada' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, roda: updated[0] });
  } catch (error: any) {
    console.error('Erro ao atualizar status da roda:', error);
    if (error?.status && error?.message) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { success: false, error: 'Erro ao atualizar status da roda' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureRodaVozesSchema();
    await requireAdmin(request);

    const body = await request.json();
    const { id } = body;

    if (!id || typeof id !== 'string') {
      return NextResponse.json(
        { success: false, error: 'ID da roda é obrigatório' },
        { status: 400 }
      );
    }

    const [roda] = await db
      .select({ id: rodaVozes.id })
      .from(rodaVozes)
      .where(eq(rodaVozes.id, id))
      .limit(1);

    if (!roda) {
      return NextResponse.json(
        { success: false, error: 'Roda não encontrada' },
        { status: 404 }
      );
    }

    const participantes = await db
      .delete(participantesRodaVozes)
      .where(eq(participantesRodaVozes.rodaId, id))
      .returning({ id: participantesRodaVozes.id });

    const updated = await db
      .update(rodaVozes)
      .set({ status: 'ativa', updatedAt: new Date() })
      .where(eq(rodaVozes.id, id))
      .returning();

    return NextResponse.json({
      success: true,
      removedCount: participantes.length,
      roda: updated[0] ?? null,
    });
  } catch (error: any) {
    console.error('Erro ao limpar participantes da roda:', error);
    if (error?.status && error?.message) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { success: false, error: 'Erro ao limpar participantes da roda' },
      { status: 500 }
    );
  }
}
