import { NextResponse } from 'next/server';
import { db, dbWrite, writeClient } from '@/lib/db';
import { colaboradoras } from '@/lib/db/schema';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { requireAdmin } from '@/lib/auth';
import { extractWhatsAppPhones, WhatsAppImportError } from '@/lib/whatsapp-import';
import {
  getCanonicalWhatsAppPhone,
  getWhatsAppPhoneVariants,
  normalizeWhatsAppPhone,
  whatsAppPhoneMatches,
} from '@/lib/whatsapp-phone';
import { CREATE_WHATSAPP_ROSTER, saveWhatsAppRosterStatement } from '@/lib/whatsapp-roster';
import {
  buildSuspensionReason,
  selectAccountsForSuspension,
} from '@/lib/whatsapp-sync';
import type { InStatement } from '@libsql/client';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

async function readSyncInput(request: Request, jsonBody?: any) {
  const contentType = request.headers.get('content-type') ?? '';

  if (contentType.includes('multipart/form-data')) {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      throw new WhatsAppImportError('Selecione um arquivo .xlsx, .docx ou .pdf.');
    }
    const rawSelectedIds = formData.get('selectedIds');
    let selectedIds: string[] | undefined;
    if (typeof rawSelectedIds === 'string' && rawSelectedIds.trim()) {
      try {
        const parsed = JSON.parse(rawSelectedIds);
        if (!Array.isArray(parsed)) {
          throw new Error('invalid');
        }
        selectedIds = parsed.map((id) => String(id).trim()).filter(Boolean);
      } catch {
        throw new WhatsAppImportError('Seleção de contas para suspensão inválida.');
      }
    }
    return {
      action: String(formData.get('action') ?? ''),
      participants: await extractWhatsAppPhones(file),
      selectedIds,
    };
  }

  const body = jsonBody === undefined ? await request.json() : jsonBody;
  const values = body?.participantes ?? body?.phones;
  if (!Array.isArray(values)) {
    throw new WhatsAppImportError('Envie uma lista de telefones para conferir.');
  }

  const participants = values.map((value: unknown) =>
    normalizeWhatsAppPhone(String(value ?? '')),
  );
  if (participants.some((phone: string) => !phone)) {
    throw new WhatsAppImportError(
      'Todos os telefones precisam incluir DDD e ter 10 ou 11 dígitos.',
    );
  }
  if (participants.length === 0) {
    throw new WhatsAppImportError('A lista não contém telefones válidos.');
  }

  const selectedIds = Array.isArray(body?.selectedIds)
    ? body.selectedIds.map((id: unknown) => String(id).trim()).filter(Boolean)
    : undefined;

  return {
    action: String(body?.action ?? ''),
    participants: [...new Set(participants)],
    selectedIds,
  };
}

async function compareParticipants(
  participants: string[],
  apply: boolean,
  selectedIds?: string[],
) {
  const listaGrupo = new Set(participants.map(normalizeWhatsAppPhone).filter(Boolean));
  const listaGrupoVariants = new Set<string>();
  for (const phone of listaGrupo) {
    for (const variant of getWhatsAppPhoneVariants(phone)) {
      listaGrupoVariants.add(variant);
    }
  }
  const estaNaLista = (phone?: string | null) =>
    getWhatsAppPhoneVariants(phone).some((variant) => listaGrupoVariants.has(variant));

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

  const elegiveis = leitorasAtivas.filter(
    (leitora) => leitora.role !== 'admin' && normalizeWhatsAppPhone(leitora.phone),
  );
  const semTelefone = leitorasAtivas.filter(
    (leitora) => leitora.role !== 'admin' && !normalizeWhatsAppPhone(leitora.phone),
  ).length;
  const removidas = elegiveis.filter((leitora) => !estaNaLista(leitora.phone));
  const { aSuspender, mantidasAtivasCount } = selectAccountsForSuspension(
    removidas,
    selectedIds,
  );
  const retornadas = await db
    .select({
      id: colaboradoras.id,
      name: colaboradoras.name,
      email: colaboradoras.email,
      phone: colaboradoras.phone,
    })
    .from(colaboradoras)
    .where(
      and(
        eq(colaboradoras.active, false),
        eq(colaboradoras.status, 'saiu_grupo'),
      ),
    );
  const encontradasNovamente = retornadas.filter((pessoa) => estaNaLista(pessoa.phone));

  if (apply) {
    const statements: InStatement[] = [
      CREATE_WHATSAPP_ROSTER,
      saveWhatsAppRosterStatement([...listaGrupo]),
      ...aSuspender.map((leitora) => ({
        sql: "UPDATE colaboradoras SET active = 0, status = 'saiu_grupo' WHERE id = ? AND active = 1 AND (role IS NULL OR role != 'admin')",
        args: [leitora.id],
      })),
      ...encontradasNovamente.map((pessoa) => ({
        sql: "UPDATE colaboradoras SET status = 'retornou_grupo' WHERE id = ? AND active = 0 AND status = 'saiu_grupo'",
        args: [pessoa.id],
      })),
    ];
    await writeClient.batch(statements, 'write');
  }

  return {
    totalVerificadas: elegiveis.length,
    participantesImportados: listaGrupo.size,
    encontradasCount: elegiveis.length - removidas.length,
    semTelefone,
    removidasCount: apply ? aSuspender.length : removidas.length,
    mantidasAtivasCount: apply ? mantidasAtivasCount : 0,
    retornaramCount: encontradasNovamente.length,
    removidas: removidas.map(({ id, email, name, phone }) => ({
      id,
      email,
      name,
      phone,
      motivo: buildSuspensionReason(phone, listaGrupo.size),
    })),
    retornaram: encontradasNovamente.map(({ email, name, phone }) => ({ email, name, phone })),
  };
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
    const { searchParams } = new URL(request.url);

    if (searchParams.get('export') === 'xlsx') {
      const todasLeitoras = await db
        .select({
          name: colaboradoras.name,
          email: colaboradoras.email,
          phone: colaboradoras.phone,
          role: colaboradoras.role,
          active: colaboradoras.active,
          status: colaboradoras.status,
        })
        .from(colaboradoras);

      let rosterPhones: string[] = [];
      try {
        const rosterResult = await writeClient.execute(
          'SELECT telefones FROM whatsapp_grupo_lista WHERE id = 1',
        );
        const raw = rosterResult.rows?.[0]?.telefones;
        if (typeof raw === 'string') {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            rosterPhones = parsed.map((p) => normalizeWhatsAppPhone(String(p))).filter(Boolean);
          }
        }
      } catch {
        // Tabela ainda não criada
      }

      const rosterCanonical = new Set(rosterPhones.map(getCanonicalWhatsAppPhone).filter(Boolean));
      const inativasStatusLabel = (status?: string | null) => {
        const s = (status ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (s === 'saiu_grupo') return 'Saiu do grupo';
        if (s === 'retornou_grupo') return 'Retornou ao grupo (aguardando reativação)';
        if (['bloqueada', 'bloqueado', 'bloqueda'].includes(s)) return 'Bloqueada no site';
        if (['excluida', 'excluido'].includes(s)) return 'Excluída no site';
        return 'Inativa no site';
      };
      const isStatusRestrito = (status?: string | null) => {
        const s = (status ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        return ['bloqueada', 'bloqueado', 'bloqueda', 'excluida', 'excluido', 'saiu_grupo'].includes(s);
      };

      const linhasPorTelefone = new Map<
        string,
        { telefone: string; nome: string; email: string; origem: string; noGrupo: string }
      >();
      const linhasExcluidas: Array<{
        telefone: string;
        nome: string;
        email: string;
        origem: string;
        noGrupo: string;
      }> = [];

      for (const phone of rosterPhones) {
        const key = getCanonicalWhatsAppPhone(phone);
        if (!key) continue;
        linhasPorTelefone.set(key, {
          telefone: phone,
          nome: '',
          email: '',
          origem: 'Sem cadastro no site',
          noGrupo: 'Sim',
        });
      }

      for (const leitora of todasLeitoras) {
        if (leitora.role === 'admin') continue;
        const phone = normalizeWhatsAppPhone(leitora.phone);
        const key = getCanonicalWhatsAppPhone(leitora.phone);
        const noGrupo = key && rosterCanonical.has(key) ? 'Sim' : 'Não';

        if (!leitora.active || isStatusRestrito(leitora.status)) {
          linhasExcluidas.push({
            telefone: phone || leitora.phone || '',
            nome: leitora.name || '',
            email: leitora.email || '',
            origem: inativasStatusLabel(leitora.status),
            noGrupo,
          });
          if (key) {
            linhasPorTelefone.delete(key);
          }
          continue;
        }

        if (!key || !phone) continue;
        linhasPorTelefone.set(key, {
          telefone: phone,
          nome: leitora.name || '',
          email: leitora.email || '',
          origem: 'Ativa no site',
          noGrupo,
        });
      }

      const excelMod = await import('exceljs');
      const ExcelJS = (excelMod as any).default ?? excelMod;
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Lista Grupo WhatsApp');
      sheet.columns = [
        { header: 'Telefone (com DDD)', key: 'telefone', width: 22 },
        { header: 'Nome', key: 'nome', width: 30 },
        { header: 'E-mail', key: 'email', width: 32 },
        { header: 'Situação no Site', key: 'origem', width: 26 },
        { header: 'Na última lista do grupo', key: 'noGrupo', width: 24 },
      ];
      sheet.getRow(1).font = { bold: true };

      const linhasOrdenadas = Array.from(linhasPorTelefone.values()).sort((a, b) =>
        (a.nome || a.telefone).localeCompare(b.nome || b.telefone, 'pt-BR'),
      );
      for (const linha of linhasOrdenadas) {
        sheet.addRow(linha);
      }

      const excluidasSheet = workbook.addWorksheet('Excluídas e Inativas');
      excluidasSheet.columns = [
        { header: 'Telefone (com DDD)', key: 'telefone', width: 22 },
        { header: 'Nome', key: 'nome', width: 30 },
        { header: 'E-mail', key: 'email', width: 32 },
        { header: 'Situação no Site', key: 'origem', width: 36 },
        { header: 'Na última lista do grupo', key: 'noGrupo', width: 24 },
      ];
      excluidasSheet.getRow(1).font = { bold: true };

      const excluidasOrdenadas = linhasExcluidas.sort((a, b) =>
        (a.nome || a.email || a.telefone).localeCompare(b.nome || b.email || b.telefone, 'pt-BR'),
      );
      for (const linha of excluidasOrdenadas) {
        excluidasSheet.addRow(linha);
      }

      const buffer = await workbook.xlsx.writeBuffer();
      const hoje = new Date().toISOString().slice(0, 10);
      return new NextResponse(Buffer.from(buffer), {
        status: 200,
        headers: {
          'Content-Type':
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="clube-whatsapp-atualizado-${hoje}.xlsx"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    const exIntegrantes = await db
      .select({
        id: colaboradoras.id,
        name: colaboradoras.name,
        email: colaboradoras.email,
        phone: colaboradoras.phone,
        status: colaboradoras.status,
      })
      .from(colaboradoras)
      .where(inArray(colaboradoras.status, ['saiu_grupo', 'retornou_grupo']));

    return NextResponse.json({
      success: true,
      webhookConfigured: Boolean(process.env.WHATSAPP_WEBHOOK_SECRET),
      exIntegrantes,
    });
  } catch (err: any) {
    console.error('[whatsapp/sync][GET] erro:', err);
    const status = err?.status === 401 || err?.status === 403 ? err.status : 500;
    return NextResponse.json(
      { error: err?.message || (status >= 500 ? 'Erro ao gerar planilha do WhatsApp' : 'Não autorizado') },
      { status }
    );
  }
}

export async function POST(request: Request) {
  try {
    await authorizeWebhookOrAdmin(request);
    const contentType = request.headers.get('content-type') ?? '';
    const body = contentType.includes('multipart/form-data')
      ? null
      : await request.json();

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
        await writeClient.execute(CREATE_WHATSAPP_ROSTER);
        for (const numero of participantesEvento) {
          const variants = getWhatsAppPhoneVariants(String(numero));
          if (variants.length > 0) {
            const placeholders = variants.map(() => '?').join(', ');
            await writeClient.execute({
              sql: `UPDATE whatsapp_grupo_lista
                    SET telefones = (SELECT json_group_array(value) FROM json_each(telefones) WHERE value NOT IN (${placeholders}))
                    WHERE id = 1`,
              args: variants,
            });
          }
        }
        const ativas = await db
          .select({ id: colaboradoras.id, email: colaboradoras.email, phone: colaboradoras.phone, role: colaboradoras.role })
          .from(colaboradoras)
          .where(eq(colaboradoras.active, true));

        for (const pessoa of ativas) {
          if (pessoa.role === 'admin') continue;
          const saiu = participantesEvento.some((jid) => {
            const numero = String(jid).split('@')[0];
            return whatsAppPhoneMatches(pessoa.phone, numero);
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

    // Reativação manual pela Admin caso volte ao grupo
    if (body?.action === 'reativar' && body?.email) {
      await requireAdmin(request);
      const emailLimpo = String(body.email).trim().toLowerCase();
      const [user] = await db
        .select({ id: colaboradoras.id, status: colaboradoras.status })
        .from(colaboradoras)
        .where(sql`LOWER(${colaboradoras.email}) = ${emailLimpo}`);
      if (!user) {
        return NextResponse.json({ error: 'Usuária não encontrada.' }, { status: 404 });
      }
      await dbWrite
        .update(colaboradoras)
        .set({
          active: true,
          status: user.status === 'saiu_grupo' || user.status === 'retornou_grupo'
            ? 'retornou_grupo'
            : 'aprovada',
        })
        .where(eq(colaboradoras.id, user.id));
      return NextResponse.json({ success: true });
    }

    const { action, participants, selectedIds } = await readSyncInput(request, body);
    if (action === 'preview' || action === 'sync') {
      if (action === 'preview') {
        await requireAdmin(request);
      }
      const result = await compareParticipants(
        participants,
        action === 'sync',
        action === 'sync' ? selectedIds : undefined,
      );
      return NextResponse.json({ success: true, ...result });
    }

    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erro ao sincronizar WhatsApp' },
      {
        status: err instanceof WhatsAppImportError
          ? 400
          : err?.status || 500,
      }
    );
  }
}
