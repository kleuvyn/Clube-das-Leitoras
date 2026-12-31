import { NextResponse } from 'next/server';
import { db, dbWrite, writeClient } from '@/lib/db';
import { rodaVozes, participantesRodaVozes } from '@/lib/db/schema';
import { eq, sql } from 'drizzle-orm';
import { isAuthError, requireAdmin, requireMember } from '@/lib/auth';
import { concederConchinhas } from '@/lib/conchinhas';
import { ensureMissoesSchema } from '@/lib/missoes-participacao';
import { encontroExisteTx, encontroNoMesAtualTx, interpretarEncontro, registrarFilaEncontroTx } from '@/lib/missoes-roda';

export const dynamic = 'force-dynamic';

async function getOrCreateRoda(encontro: { tipo: string; id: string }) {
  const sessionId = `encontro:${encontro.tipo}:${encontro.id}`;
  return dbWrite.transaction(async (tx) => {
    if (!(await encontroNoMesAtualTx(tx, encontro))) return null;
    await tx.insert(rodaVozes).values({ sessionId, titulo: 'Roda de Vozes', status: 'ativa' })
      .onConflictDoNothing({ target: rodaVozes.sessionId });
    const [roda] = await tx.select().from(rodaVozes).where(eq(rodaVozes.sessionId, sessionId)).limit(1);
    if (!roda) throw new Error('Não foi possível criar a fila do encontro.');
    return roda;
  });
}

async function ensureRodaVozesSchema() {
  try {
    await writeClient.execute(
      `CREATE TABLE IF NOT EXISTS roda_vozes (
        id text PRIMARY KEY,
        session_id text NOT NULL UNIQUE,
        titulo text DEFAULT 'Roda de Vozes',
        status text DEFAULT 'ativa',
        created_at integer DEFAULT (strftime('%s','now')),
        updated_at integer DEFAULT (strftime('%s','now'))
      )`
    );
    await writeClient.execute(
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
    await writeClient.execute(
      `CREATE TABLE IF NOT EXISTS roda_vozes_ausencias (
        id text PRIMARY KEY, roda_id text NOT NULL, nome text NOT NULL,
        created_at integer NOT NULL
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
export async function GET(request: Request) {
  try {
    await ensureRodaVozesSchema();
    const encontro = interpretarEncontro(new URL(request.url).searchParams.get('encontro'));
    if (!encontro) return NextResponse.json({ error: 'Selecione um encontro.' }, { status: 400 });
    const roda = await getOrCreateRoda(encontro);
    if (!roda) return NextResponse.json({ error: 'A fila fica disponível no mês do encontro, a partir de 2027.' }, { status: 404 });

    let isAdmin = false;
    try {
      await requireAdmin(request);
      isAdmin = true;
    } catch {
      isAdmin = false;
    }

    const participantes = await db
      .select()
      .from(participantesRodaVozes)
      .where(eq(participantesRodaVozes.rodaId, roda.id))
      .orderBy(participantesRodaVozes.ordem);
    const ausentes = isAdmin
      ? await dbWrite.all<{ id: string; nome: string }>(sql`
        SELECT id, nome FROM roda_vozes_ausencias WHERE roda_id = ${roda.id} ORDER BY created_at
      `)
      : [];

    return NextResponse.json({
      success: true,
      isAdmin,
      roda,
      ausentes,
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

    let member: Awaited<ReturnType<typeof requireMember>> | null = null;
    try {
      member = await requireMember(request);
    } catch (error) {
      if (!isAuthError(error)) throw error;
    }
    const encontro = interpretarEncontro(body.encontro);
    if (!encontro) {
      return NextResponse.json({ success: false, error: 'Selecione o encontro para entrar na fila.' }, { status: 400 });
    }
    if (encontro && !member) {
      return NextResponse.json({ success: false, error: 'Entre na sua conta para vincular uma missão.' }, { status: 401 });
    }
    if (member) await ensureMissoesSchema();

    const roda = await getOrCreateRoda(encontro);
    if (!roda) return NextResponse.json({ success: false, error: 'A fila fica disponível no mês do encontro, a partir de 2027.' }, { status: 404 });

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
    const jaInscrito = existingList.find(
      (p) => (p.nome || '').trim().toLowerCase() === nomeNormalizado
    );

    if (jaInscrito) {
      if (member && encontro) {
        const resultado = await dbWrite.transaction(async (tx) => {
          const vinculo = await tx.all<{ colaboradora_id: string }>(sql`
            SELECT colaboradora_id FROM missoes_roda_participantes WHERE participante_id = ${jaInscrito.id}
          `);
          if (vinculo[0]?.colaboradora_id !== member.id) return 'sem-vinculo';
          if (!(await encontroExisteTx(tx, encontro))) return 'encontro-invalido';
          await registrarFilaEncontroTx(tx, member, encontro, jaInscrito.id, jaInscrito.nome);
          return 'ok';
        });
        if (resultado === 'ok') return NextResponse.json({ success: true, participante: jaInscrito, jaInscrita: true });
        if (resultado === 'encontro-invalido') {
          return NextResponse.json({ success: false, error: 'Encontro não encontrado.' }, { status: 404 });
        }
      }
      return NextResponse.json(
        {
          success: false,
          error: 'Este nome já está inscrito na roda. É permitida apenas 1 inscrição por participante.',
        },
        { status: 409 }
      );
    }

    const ordem = existingList.reduce((maior, item) => Math.max(maior, item.ordem), 0) + 1;

    // Adicionar participante
    const novoParticipante = {
      rodaId: roda.id,
      nome: nome.trim(),
      ordem,
      falou: false,
      tempoUtilizado: 0,
      minutosAdicionaisUsados: 0,
    };

    const resultado = await dbWrite.transaction(async (tx) => {
      if (encontro && !(await encontroExisteTx(tx, encontro))) return null;
      const duplicada = await tx.all(sql`
        SELECT p.id FROM participantes_roda_vozes p
        LEFT JOIN missoes_roda_participantes m ON m.participante_id = p.id
        WHERE p.roda_id = ${roda.id} AND
          (LOWER(TRIM(p.nome)) = ${nomeNormalizado} OR m.colaboradora_id = ${member?.id ?? ''})
        LIMIT 1
      `);
      if (duplicada.length) return 'duplicada' as const;
      const [participante] = await tx.insert(participantesRodaVozes).values(novoParticipante).returning();
      if (member) {
        await tx.run(sql`
          INSERT INTO missoes_roda_participantes (participante_id, colaboradora_id)
          VALUES (${participante.id}, ${member.id})
        `);
        if (encontro) await registrarFilaEncontroTx(tx, member, encontro, participante.id, participante.nome);
      }
      return participante;
    });
    if (!resultado) {
      return NextResponse.json({ success: false, error: 'Encontro não encontrado.' }, { status: 404 });
    }
    if (resultado === 'duplicada') {
      return NextResponse.json({ success: false, error: 'Você ou este nome já está na fila deste encontro.' }, { status: 409 });
    }
    const participante = resultado;

    if (member) {
      await concederConchinhas({
        email: member.email,
        acao: 'roda_vozes',
        descricao: 'Participação na roda',
      });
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

    const updated = await dbWrite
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

    if (body.participanteId) {
      if (typeof body.participanteId !== 'string') return NextResponse.json({ error: 'Participante inválida.' }, { status: 400 });
      await ensureMissoesSchema();
      const resultado = await dbWrite.transaction(async (tx) => {
        const confirmada = await tx.all(sql`
          SELECT 1 FROM missoes_roda_fila WHERE participante_id = ${body.participanteId} AND confirmada = 1
        `);
        if (confirmada.length) return 'confirmada';
        const [removida] = await tx.delete(participantesRodaVozes)
          .where(eq(participantesRodaVozes.id, body.participanteId)).returning({
            id: participantesRodaVozes.id, nome: participantesRodaVozes.nome, rodaId: participantesRodaVozes.rodaId,
          });
        if (!removida) return 'ausente';
        await tx.run(sql`
          INSERT INTO roda_vozes_ausencias (id, roda_id, nome, created_at)
          VALUES (${crypto.randomUUID()}, ${removida.rodaId}, ${removida.nome}, ${Math.floor(Date.now() / 1000)})
        `);
        await tx.run(sql`DELETE FROM missoes_roda_fila WHERE participante_id = ${body.participanteId}`);
        await tx.run(sql`DELETE FROM missoes_roda_participantes WHERE participante_id = ${body.participanteId}`);
        return 'ok';
      });
      if (resultado === 'confirmada') return NextResponse.json({ error: 'A participação já foi confirmada e não pode ser marcada como ausência.' }, { status: 409 });
      if (resultado === 'ausente') return NextResponse.json({ error: 'Participante não encontrada.' }, { status: 404 });
      return NextResponse.json({ success: true });
    }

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

    const participantes = await dbWrite
      .delete(participantesRodaVozes)
      .where(eq(participantesRodaVozes.rodaId, id))
      .returning({ id: participantesRodaVozes.id });

    const updated = await dbWrite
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
