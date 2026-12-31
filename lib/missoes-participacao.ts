import { sql } from 'drizzle-orm';
import { dbWrite, writeClient } from '@/lib/db';
import { ensureConchinhasSchema } from '@/lib/conchinhas';
import { diaBrasilia } from '@/lib/paginas-periodo';
import { missaoColetiva, progressoColetivo } from '@/lib/missoes-coletivas';

export type TransacaoMissoes = Parameters<Parameters<typeof dbWrite.transaction>[0]>[0];
type TipoAtividade = 'visita' | 'comentario' | 'resposta' | 'publicacao' | 'publicacao_leituras' | 'publicacao_favoritos' | 'fila' | 'curtida';
export type Atividade = { tipo: TipoAtividade; referencia: string };
type Membro = { id: string; email: string };

export async function ensureMissoesSchema() {
  await ensureConchinhasSchema();
  await writeClient.execute(`CREATE TABLE IF NOT EXISTS missoes_atividade (
    colaboradora_id TEXT NOT NULL, tipo TEXT NOT NULL, referencia TEXT NOT NULL,
    dia_ref TEXT NOT NULL, PRIMARY KEY (colaboradora_id, tipo, referencia, dia_ref)
  )`);
  await writeClient.execute(`CREATE TABLE IF NOT EXISTS missoes_premios (
    colaboradora_id TEXT NOT NULL, acao TEXT NOT NULL, periodo TEXT NOT NULL,
    PRIMARY KEY (colaboradora_id, acao, periodo)
  )`);
  await writeClient.execute(`CREATE TABLE IF NOT EXISTS missoes_roda_fila (
    colaboradora_id TEXT NOT NULL, encontro_tipo TEXT NOT NULL, encontro_id TEXT NOT NULL,
    participante_id TEXT NOT NULL, dia_ref TEXT NOT NULL, participante_nome TEXT, confirmada INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (colaboradora_id, encontro_tipo, encontro_id)
  )`);
  const colunasFila = await writeClient.execute("PRAGMA table_info('missoes_roda_fila')");
  for (const [nome, definicao] of [['participante_nome', 'TEXT'], ['confirmada', 'INTEGER NOT NULL DEFAULT 0']] as const) {
    if (colunasFila.rows.some((row) => row.name === nome)) continue;
    try {
      await writeClient.execute(`ALTER TABLE missoes_roda_fila ADD COLUMN ${nome} ${definicao}`);
    } catch (error) {
      const atual = await writeClient.execute("PRAGMA table_info('missoes_roda_fila')");
      if (!atual.rows.some((row) => row.name === nome)) throw error;
    }
  }
  await writeClient.execute(`CREATE TABLE IF NOT EXISTS missoes_roda_reflexoes (
    colaboradora_id TEXT NOT NULL, encontro_tipo TEXT NOT NULL, encontro_id TEXT NOT NULL,
    dia_ref TEXT NOT NULL, PRIMARY KEY (colaboradora_id, encontro_tipo, encontro_id)
  )`);
  await writeClient.execute(`CREATE TABLE IF NOT EXISTS missoes_roda_participantes (
    participante_id TEXT PRIMARY KEY, colaboradora_id TEXT NOT NULL
  )`);
  await writeClient.execute(`CREATE TABLE IF NOT EXISTS missoes_coletivas_comentarios (
    semana TEXT NOT NULL, colaboradora_id TEXT NOT NULL, texto TEXT NOT NULL, criado_em INTEGER NOT NULL,
    PRIMARY KEY (semana, colaboradora_id)
  )`);
}

function inicioSemana(dia: string) {
  const data = new Date(`${dia}T00:00:00Z`);
  data.setUTCDate(data.getUTCDate() - ((data.getUTCDay() + 6) % 7));
  return data.toISOString().slice(0, 10);
}

export async function concederPremioMissaoTx(
  tx: TransacaoMissoes, membro: Membro, acao: string, periodo: string, pontos: number, titulo: string, dia: string
) {
  const resultado = await tx.run(sql`
    INSERT OR IGNORE INTO missoes_premios (colaboradora_id, acao, periodo)
    VALUES (${membro.id}, ${acao}, ${periodo})
  `);
  if (!resultado.rowsAffected) return false;
  await tx.run(sql`
    INSERT INTO conchinhas_extrato (id, colaboradora_id, email, acao, descricao, pontos, dia_ref)
    VALUES (${crypto.randomUUID()}, ${membro.id}, ${membro.email}, ${acao}, ${titulo}, ${pontos}, ${dia})
  `);
  return true;
}

export async function registrarAtividadesTx(
  tx: TransacaoMissoes, membro: Membro, atividades: Atividade[], agora = new Date()
) {
  const dia = diaBrasilia(agora);
  if (dia < '2027-01-01') return [];
  const segunda = inicioSemana(dia);
  const inicio = segunda < `${dia.slice(0, 4)}-01-01` ? `${dia.slice(0, 4)}-01-01` : segunda;
  const proximaSegunda = new Date(`${segunda}T00:00:00Z`);
  proximaSegunda.setUTCDate(proximaSegunda.getUTCDate() + 7);
  const fim = proximaSegunda.toISOString().slice(0, 10);
  const mes = dia.slice(0, 7);
  const premios: string[] = [];

  async function premiar(acao: string, periodo: string, pontos: number, titulo: string) {
    if (await concederPremioMissaoTx(tx, membro, acao, periodo, pontos, titulo, dia)) premios.push(acao);
  }

  for (const atividade of atividades) {
    const inserido = await tx.run(sql`
      INSERT OR IGNORE INTO missoes_atividade (colaboradora_id, tipo, referencia, dia_ref)
      VALUES (${membro.id}, ${atividade.tipo}, ${atividade.referencia}, ${dia})
    `);
    if (atividade.tipo === 'resposta' && inserido.rowsAffected) {
      const respostas = await tx.all<{ total: number }>(sql`
        SELECT COUNT(*) AS total FROM missoes_premios
        WHERE colaboradora_id = ${membro.id} AND acao = 'missao_resposta' AND periodo LIKE ${`${dia}:%`}
      `);
      if (Number(respostas[0].total) < 3) {
        await premiar('missao_resposta', `${dia}:${atividade.referencia}`, 5, 'Resposta a outra leitora');
      }
    }
  }

  const eventos = await tx.all<{ tipo: string; referencia: string; dia_ref: string }>(sql`
    SELECT tipo, referencia, dia_ref FROM missoes_atividade
    WHERE colaboradora_id = ${membro.id} AND dia_ref >= ${inicio} AND dia_ref < ${fim}
  `);
  const diasVisita = new Set(eventos.filter((e) => e.tipo === 'visita').map((e) => e.dia_ref)).size;
  const comentarios = eventos.filter((e) => e.tipo === 'comentario');
  if (diasVisita >= 3) await premiar('missao_visita_3', inicio, 15, 'Entrar 3 dias na semana');
  if (diasVisita >= 5) await premiar('missao_visita_5', inicio, 30, 'Entrar 5 dias na semana');
  if (new Set(comentarios.map((e) => e.dia_ref)).size >= 3) {
    await premiar('missao_comentario_dias', inicio, 20, 'Comentar em 3 dias diferentes');
  }
  if (new Set(comentarios.map((e) => e.referencia)).size >= 3) {
    await premiar('missao_comentario_posts', inicio, 20, 'Comentar em 3 publicações diferentes');
  }
  if (new Set(eventos.filter((e) => e.tipo === 'visita').map((e) => e.referencia)).size >= 3) {
    await premiar('missao_explorar', inicio, 10, 'Explorar 3 seções do site');
  }

  const coletiva = missaoColetiva(agora);
  if (coletiva.missao && progressoColetivo(coletiva.missao, eventos).every((item) => item.atual >= item.quantidade)) {
    await premiar('missao_coletiva', coletiva.semana, 30, 'Missão coletiva da semana');
  }

  const diasMes = await tx.all<{ dia_ref: string }>(sql`
    SELECT DISTINCT dia_ref FROM missoes_atividade
    WHERE colaboradora_id = ${membro.id} AND dia_ref >= ${`${mes}-01`} AND dia_ref <= ${dia}
  `);
  if (new Set(diasMes.map((e) => inicioSemana(e.dia_ref))).size >= 3) {
    await premiar('missao_tres_semanas', mes, 40, 'Participar em 3 semanas do mês');
  }
  return premios;
}

export async function registrarAtividades(membro: Membro, atividades: Atividade[], agora = new Date()) {
  if (diaBrasilia(agora) < '2027-01-01') return [];
  await ensureMissoesSchema();
  return dbWrite.transaction((tx) => registrarAtividadesTx(tx, membro, atividades, agora));
}
