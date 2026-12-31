import { NextResponse } from 'next/server';
import { desc, gte, sql } from 'drizzle-orm';
import { isAuthError, requireMember } from '@/lib/auth';
import { dbWrite } from '@/lib/db';
import { encontros, rodaonline } from '@/lib/db/schema';
import { ensureMissoesSchema } from '@/lib/missoes-participacao';
import { garantirEncontrosMensais } from '@/lib/eventos-recorrentes';
import { diaBrasilia } from '@/lib/paginas-periodo';

export async function GET(request: Request) {
  try {
    const member = await requireMember(request);
    await ensureMissoesSchema();
    await garantirEncontrosMensais();
    const inicio = new Date('2027-01-01T03:00:00Z');
    const [online, presenciais, filas] = await Promise.all([
      dbWrite.select({ id: rodaonline.id, titulo: rodaonline.title, data: rodaonline.date })
        .from(rodaonline).where(gte(rodaonline.date, inicio)).orderBy(desc(rodaonline.createdAt)).limit(200),
      dbWrite.select({ id: encontros.id, titulo: encontros.titulo, data: encontros.data })
        .from(encontros).where(sql`${encontros.data} >= ${Math.floor(inicio.getTime() / 1000)} AND ${encontros.id} NOT GLOB 'roda-leitura-[0-9][0-9][0-9][0-9]-12'`).orderBy(desc(encontros.createdAt)).limit(200),
      dbWrite.all<{ encontro_tipo: string; encontro_id: string }>(sql`
        SELECT encontro_tipo, encontro_id FROM missoes_roda_fila
        WHERE colaboradora_id = ${member.id}
      `),
    ]);
    const cadastrados = new Set(filas.map((fila) => `${fila.encontro_tipo}:${fila.encontro_id}`));
    const somenteFila = new URL(request.url).searchParams.get('fila') === '1';
    const mesAtual = diaBrasilia().slice(0, 7);
    const itens = [
      ...online.map((item) => ({ ...item, chave: `online:${item.id}`, tipo: 'On-line' })),
      ...presenciais.map((item) => ({ ...item, chave: `presencial:${item.id}`, tipo: 'Presencial / evento' })),
    ].filter((item) => !somenteFila ||
      (!mesAtual.endsWith('-12') && item.data && diaBrasilia(item.data).slice(0, 7) === mesAtual))
      .map((item) => ({ ...item, naFila: cadastrados.has(item.chave) }));
    return NextResponse.json({ encontros: itens }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    if (isAuthError(error)) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[missoes] Erro ao carregar encontros:', error);
    return NextResponse.json({ error: 'Não foi possível carregar os encontros.' }, { status: 500 });
  }
}
