import { NextResponse } from 'next/server';
import { db, dbWrite, writeClient } from '@/lib/db';
import { sorteiosParticipantes, sorteiosHistorico, sorteiosPremios, sorteiosConfig } from '@/lib/db/schema';
import { desc, eq, sql, and } from 'drizzle-orm';
import { getCurrentMonthReference } from '@/lib/utils';
import { requireAdmin, requireMember } from '@/lib/auth';
import { concederConchinhas } from '@/lib/conchinhas';

async function ensureTableExists() {
  try {
    await writeClient.execute(`
      CREATE TABLE IF NOT EXISTS sorteios_participantes (
        id text PRIMARY KEY NOT NULL,
        nome text NOT NULL,
        participante_email text,
        mes_base text NOT NULL,
        created_at integer DEFAULT (cast(strftime('%s', 'now') as int)) NOT NULL
      )
    `);
    await writeClient.execute(`
      CREATE TABLE IF NOT EXISTS sorteios_historico (
        id text PRIMARY KEY NOT NULL,
        nome text NOT NULL,
        premio text NOT NULL,
        mes_base text NOT NULL,
        data_sorteio integer DEFAULT (cast(strftime('%s', 'now') as int)) NOT NULL,
        foto_url text
      )
    `);
    await writeClient.execute(`
      CREATE TABLE IF NOT EXISTS sorteios_premios (
        id text PRIMARY KEY NOT NULL,
        premio text NOT NULL,
        foto_url text,
        mes_base text NOT NULL,
        created_at integer DEFAULT (cast(strftime('%s', 'now') as int)) NOT NULL
      )
    `);
    await writeClient.execute(`
      CREATE TABLE IF NOT EXISTS sorteios_config (
        id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        mes_base text NOT NULL,
        urna_aberta integer NOT NULL DEFAULT 1,
        foto_url text,
        updated_at integer DEFAULT (cast(strftime('%s', 'now') as int)) NOT NULL
      )
    `);

    const configColumns = await writeClient.execute("PRAGMA table_info('sorteios_config')");
    const hasFotoUrl = configColumns.rows.some((row: any) => row?.name === 'foto_url' || row?.[0] === 'foto_url');
    if (!hasFotoUrl) {
      await writeClient.execute('ALTER TABLE sorteios_config ADD COLUMN foto_url text');
    }

    const participantesColumns = await writeClient.execute("PRAGMA table_info('sorteios_participantes')");
    const hasParticipanteEmail = participantesColumns.rows.some((row: any) => row?.name === 'participante_email' || row?.[0] === 'participante_email');
    if (!hasParticipanteEmail) {
      await writeClient.execute('ALTER TABLE sorteios_participantes ADD COLUMN participante_email text');
    }
    const historicoColumns = await writeClient.execute("PRAGMA table_info('sorteios_historico')");
    const hasHistoricoFotoUrl = historicoColumns.rows.some((row: any) => row?.name === 'foto_url' || row?.[0] === 'foto_url');
    if (!hasHistoricoFotoUrl) {
      await writeClient.execute('ALTER TABLE sorteios_historico ADD COLUMN foto_url text');
    }

    const premiosColumns = await writeClient.execute("PRAGMA table_info('sorteios_premios')");
    const hasPremioFotoUrl = premiosColumns.rows.some((row: any) => row?.name === 'foto_url' || row?.[0] === 'foto_url');
    if (!hasPremioFotoUrl) {
      await writeClient.execute('ALTER TABLE sorteios_premios ADD COLUMN foto_url text');
    }
  } catch (err) {
    console.error('Erro ao verificar/criar tabelas de sorteios:', err);
    throw err;
  }
}

async function getActiveSorteioMonthRef() {
  const currentMonthRef = getCurrentMonthReference();
  const currentConfigRows = await db
    .select()
    .from(sorteiosConfig)
    .where(eq(sorteiosConfig.mesBase, currentMonthRef))
    .orderBy(desc(sorteiosConfig.updatedAt))
    .limit(1);

  if (currentConfigRows.length > 0) {
    return { mesBase: currentMonthRef, configRow: currentConfigRows[0] };
  }

  return { mesBase: currentMonthRef, configRow: null };
}

export async function GET() {
  try {
    await ensureTableExists();
    const { mesBase: mesAtualRef, configRow } = await getActiveSorteioMonthRef();
    const participantes = await db
      .select()
      .from(sorteiosParticipantes)
      .where(eq(sorteiosParticipantes.mesBase, mesAtualRef))
      .orderBy(desc(sorteiosParticipantes.createdAt));
    const historico = await db.select().from(sorteiosHistorico).orderBy(desc(sorteiosHistorico.dataSorteio)).limit(20);
    const premios = await db
      .select()
      .from(sorteiosPremios)
      .where(eq(sorteiosPremios.mesBase, mesAtualRef))
      .orderBy(sorteiosPremios.createdAt);
    const urnaAberta = configRow ? configRow.urnaAberta === 1 : true;
    let isAdmin = false;
    try {
      await requireAdmin();
      isAdmin = true;
    } catch {
      isAdmin = false;
    }
    return NextResponse.json({
      isAdmin,
      participantes,
      historico,
      premios,
      urnaAberta,
      roda: { status: urnaAberta ? 'ativa' : 'pausada' },
      activeMesBase: mesAtualRef,
      sorteioFotoUrl: configRow?.fotoUrl ?? null,
    });
  } catch (error: any) {
    console.error("Erro interno GET sorteios:", error);
    return NextResponse.json({ error: 'Erro ao carregar dados', details: error?.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureTableExists();
    const { action, payload } = await req.json();

    if (['salvarHistorico', 'addPremio', 'updatePremio', 'setUrnaStatus', 'removePremio', 'removeParticipante', 'setSorteioFoto', 'updatePremioFoto', 'resetUrna'].includes(action)) {
      await requireAdmin();
    }

    const { mesBase: activeMesBase } = await getActiveSorteioMonthRef();

    if (action === 'addParticipante') {
      const user = await requireMember(req);
      const configRows = await db
        .select()
        .from(sorteiosConfig)
        .where(eq(sorteiosConfig.mesBase, activeMesBase))
        .orderBy(desc(sorteiosConfig.updatedAt))
        .limit(1);
      const urnaAberta = configRows.length === 0 || configRows[0].urnaAberta === 1;
      if (!urnaAberta) {
        return NextResponse.json({ error: 'A urna está fechada para novos nomes.' }, { status: 403 });
      }

      const participanteEmail = user.email.trim().toLocaleLowerCase('pt-BR');
      const nomeNormalizado = String(payload?.nome || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
      if (!nomeNormalizado) return NextResponse.json({ error: 'Informe seu nome para participar.' }, { status: 400 });

      const duplicate = await db
        .select()
        .from(sorteiosParticipantes)
        .where(
          and(
            eq(sorteiosParticipantes.mesBase, activeMesBase),
            sql`LOWER(${sorteiosParticipantes.participanteEmail}) = ${participanteEmail}`
          )
        )
        .limit(1);

      if (duplicate.length > 0) {
        return NextResponse.json({ error: 'Você já colocou seu nome na urna. É permitido apenas 1 nome por participante.' }, { status: 409 });
      }

      const jaGanhou = await db
        .select()
        .from(sorteiosHistorico)
        .where(
          and(
            eq(sorteiosHistorico.mesBase, activeMesBase),
            sql`LOWER(TRIM(${sorteiosHistorico.nome})) = ${nomeNormalizado}`
          )
        )
        .limit(1);

      if (jaGanhou.length > 0) {
        return NextResponse.json({ error: 'Você já ganhou 1 prêmio neste sorteio (1 prêmio por participante).' }, { status: 409 });
      }

      try {
        const id = crypto.randomUUID();
        const result = await writeClient.execute({
          sql: `INSERT INTO sorteios_participantes (id, nome, participante_email, mes_base)
            SELECT ?, ?, ?, ?
            WHERE NOT EXISTS (
              SELECT 1 FROM sorteios_participantes
              WHERE mes_base = ? AND LOWER(TRIM(participante_email)) = ?
            ) AND NOT EXISTS (
              SELECT 1 FROM sorteios_historico
              WHERE mes_base = ? AND LOWER(TRIM(nome)) = ?
            ) AND COALESCE((
              SELECT urna_aberta FROM sorteios_config WHERE mes_base = ?
              ORDER BY updated_at DESC LIMIT 1
            ), 1) = 1
            RETURNING id`,
          args: [id, String(payload.nome).trim(), participanteEmail, activeMesBase, activeMesBase, participanteEmail, activeMesBase, nomeNormalizado, activeMesBase],
        });
        if (!result.rows.length) {
          return NextResponse.json({ error: 'Você já está na urna deste mês ou ela foi fechada.' }, { status: 409 });
        }
        await concederConchinhas({
          email: participanteEmail,
          acao: 'sorteio',
          descricao: 'Participação na urna de Eu vou ganhar',
        });
        const [participante] = await dbWrite.select().from(sorteiosParticipantes).where(eq(sorteiosParticipantes.id, id)).limit(1);
        if (!participante) throw new Error('Participante inserida não encontrada.');
        return NextResponse.json(participante);
      } catch (error: any) {
        if (String(error?.message || '').toLowerCase().includes('unique')) {
          return NextResponse.json({ error: 'Você já está na urna deste mês.' }, { status: 409 });
        }
        throw error;
      }
    }

    if (action === 'removeParticipante') {
      if (payload.id) {
        await dbWrite.delete(sorteiosParticipantes).where(eq(sorteiosParticipantes.id, payload.id));
      } else {
        await dbWrite.delete(sorteiosParticipantes).where(
          and(
            eq(sorteiosParticipantes.nome, payload.nome),
            eq(sorteiosParticipantes.mesBase, activeMesBase)
          )
        );
      }
      return NextResponse.json({ success: true });
    }

    if (action === 'salvarHistorico') {
      const result = await dbWrite.insert(sorteiosHistorico).values({
        nome: payload.nome,
        premio: payload.premio,
        mesBase: activeMesBase,
        fotoUrl: payload.fotoUrl ?? null,
      }).returning();

      // Remove apenas o vencedor atual da urna, assim ele não pode ser sorteado novamente (1 prêmio por participante)
      if (payload.id) {
        await dbWrite.delete(sorteiosParticipantes).where(eq(sorteiosParticipantes.id, payload.id));
      } else {
        await dbWrite.delete(sorteiosParticipantes).where(
          and(
            eq(sorteiosParticipantes.nome, payload.nome),
            eq(sorteiosParticipantes.mesBase, activeMesBase)
          )
        );
      }

      // Remove o prêmio já sorteado da fila de prêmios disponíveis
      if (payload.premioId) {
        await dbWrite.delete(sorteiosPremios).where(eq(sorteiosPremios.id, payload.premioId));
      }

      return NextResponse.json(result[0]);
    }

    if (action === 'addPremio') {
      const result = await dbWrite.insert(sorteiosPremios).values({
        premio: payload.premio,
        fotoUrl: payload.fotoUrl || null,
        mesBase: activeMesBase,
      }).returning();
      return NextResponse.json(result[0]);
    }

    if (action === 'updatePremioFoto') {
      const updated = await dbWrite.update(sorteiosPremios)
        .set({ fotoUrl: payload.fotoUrl || null })
        .where(eq(sorteiosPremios.id, payload.id))
        .returning();
      return NextResponse.json(updated[0] || { success: true });
    }

    if (action === 'updatePremio') {
      const updated = await dbWrite.update(sorteiosPremios)
        .set({ premio: payload.premio })
        .where(eq(sorteiosPremios.id, payload.id))
        .returning();
      return NextResponse.json(updated[0] || { success: true });
    }

    if (action === 'setUrnaStatus') {
      const updated = await dbWrite.update(sorteiosConfig)
        .set({
          urnaAberta: payload.urnaAberta ? 1 : 0,
          updatedAt: new Date(),
        })
        .where(eq(sorteiosConfig.mesBase, activeMesBase))
        .returning();

      if (!updated.length) {
        await dbWrite.insert(sorteiosConfig).values({
          mesBase: activeMesBase,
          urnaAberta: payload.urnaAberta ? 1 : 0,
          updatedAt: new Date(),
        });
      }

      return NextResponse.json({ success: true, urnaAberta: payload.urnaAberta });
    }

    if (action === 'resetUrna') {
      const currentMonthRef = getCurrentMonthReference();
      const configRows = await db
        .select()
        .from(sorteiosConfig)
        .where(eq(sorteiosConfig.mesBase, currentMonthRef))
        .orderBy(desc(sorteiosConfig.updatedAt))
        .limit(1);

      if (configRows.length === 0) {
        await dbWrite.insert(sorteiosConfig).values({
          mesBase: currentMonthRef,
          urnaAberta: 1,
          updatedAt: new Date(),
        });
      } else {
        await dbWrite.update(sorteiosConfig)
          .set({ urnaAberta: 1, updatedAt: new Date() })
          .where(eq(sorteiosConfig.mesBase, currentMonthRef));
      }

      await dbWrite.delete(sorteiosParticipantes).where(eq(sorteiosParticipantes.mesBase, currentMonthRef));

      return NextResponse.json({ success: true, activeMesBase: currentMonthRef });
    }

    if (action === 'setSorteioFoto') {
      const updated = await dbWrite.update(sorteiosConfig)
        .set({
          fotoUrl: payload.fotoUrl,
          updatedAt: new Date(),
        })
        .where(eq(sorteiosConfig.mesBase, activeMesBase))
        .returning();

      if (!updated.length) {
        await dbWrite.insert(sorteiosConfig).values({
          mesBase: activeMesBase,
          urnaAberta: 1,
          fotoUrl: payload.fotoUrl,
          updatedAt: new Date(),
        });
      }

      return NextResponse.json({ success: true, fotoUrl: payload.fotoUrl });
    }

    if (action === 'removePremio') {
      await dbWrite.delete(sorteiosPremios).where(eq(sorteiosPremios.id, payload.id));
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Ação não reconhecida' }, { status: 400 });
  } catch (error: any) {
    console.error('Erro interno POST sorteios:', error);
    return NextResponse.json(
      { error: error?.message || 'Erro ao salvar' },
      { status: error?.status || 500 }
    );
  }
}
