import { eq, sql } from 'drizzle-orm';
import { encontros, rodaonline } from '@/lib/db/schema';
import { concederPremioMissaoTx, registrarAtividadesTx, type TransacaoMissoes } from '@/lib/missoes-participacao';
import { diaBrasilia } from '@/lib/paginas-periodo';

export function interpretarEncontro(chave: unknown) {
  if (typeof chave !== 'string') return null;
  const separador = chave.indexOf(':');
  const tipo = chave.slice(0, separador);
  const id = chave.slice(separador + 1);
  if ((tipo !== 'online' && tipo !== 'presencial') || !id || id.length > 200) return null;
  return { tipo, id };
}

async function dataEncontroTx(tx: TransacaoMissoes, encontro: { tipo: string; id: string }) {
  const [item] = encontro.tipo === 'online'
    ? await tx.select({ data: rodaonline.date }).from(rodaonline).where(eq(rodaonline.id, encontro.id)).limit(1)
    : await tx.select({ data: encontros.data }).from(encontros).where(eq(encontros.id, encontro.id)).limit(1);
  return item?.data ?? null;
}

export async function encontroExisteTx(tx: TransacaoMissoes, encontro: { tipo: string; id: string }) {
  const data = await dataEncontroTx(tx, encontro);
  return Boolean(data && diaBrasilia(data) >= '2027-01-01');
}

export async function encontroNoMesAtualTx(tx: TransacaoMissoes, encontro: { tipo: string; id: string }) {
  const data = await dataEncontroTx(tx, encontro);
  const mesAtual = diaBrasilia().slice(0, 7);
  return Boolean(data && !mesAtual.endsWith('-12') && diaBrasilia(data) >= '2027-01-01' && diaBrasilia(data).slice(0, 7) === mesAtual);
}

export async function registrarFilaEncontroTx(
  tx: TransacaoMissoes, member: { id: string; email: string }, encontro: { tipo: string; id: string }, participanteId: string, nome: string
) {
  await tx.run(sql`
    INSERT INTO missoes_roda_fila (colaboradora_id, encontro_tipo, encontro_id, participante_id, dia_ref, participante_nome)
    VALUES (${member.id}, ${encontro.tipo}, ${encontro.id}, ${participanteId}, ${diaBrasilia()}, ${nome})
    ON CONFLICT (colaboradora_id, encontro_tipo, encontro_id)
    DO UPDATE SET participante_id = excluded.participante_id, dia_ref = excluded.dia_ref, participante_nome = excluded.participante_nome
  `);
  await registrarAtividadesTx(tx, member, [{ tipo: 'fila', referencia: `${encontro.tipo}:${encontro.id}` }]);
}

export async function premiarReflexaoRodaTx(
  tx: TransacaoMissoes, member: { id: string; email: string }, encontro: { tipo: string; id: string }, agora = new Date()
) {
  const dia = diaBrasilia(agora);
  if (dia < '2027-01-01' || !(await encontroExisteTx(tx, encontro))) return 'sem-fila';
  const fila = await tx.all<{ confirmada: number }>(sql`
    SELECT confirmada FROM missoes_roda_fila
    WHERE colaboradora_id = ${member.id} AND encontro_tipo = ${encontro.tipo} AND encontro_id = ${encontro.id}
      AND dia_ref <= ${dia}
  `);
  if (!fila.length) return 'sem-fila';
  await tx.run(sql`
    INSERT OR IGNORE INTO missoes_roda_reflexoes (colaboradora_id, encontro_tipo, encontro_id, dia_ref)
    VALUES (${member.id}, ${encontro.tipo}, ${encontro.id}, ${dia})
  `);
  if (!fila[0].confirmada) return 'pendente';
  return await concederPremioMissaoTx(tx, member, 'missao_roda_reflexao', `${encontro.tipo}:${encontro.id}`, 25, 'Roda e reflexão do encontro', dia)
    ? 'premiado' : 'ja-premiado';
}
