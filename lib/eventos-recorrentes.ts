import { sql } from 'drizzle-orm';
import { dbWrite, writeClient } from '@/lib/db';
import { diaBrasilia } from '@/lib/paginas-periodo';

export function ultimoDomingo(year: number, month: number): Date {
  const dia = new Date(Date.UTC(year, month, 0));
  dia.setUTCDate(dia.getUTCDate() - dia.getUTCDay());
  const meioDiaUtc = new Date(Date.UTC(year, month - 1, dia.getUTCDate(), 12));
  const horaBrasilia = Number(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23',
  }).format(meioDiaUtc));
  return new Date(Date.UTC(year, month - 1, dia.getUTCDate(), 12 + 10 - horaBrasilia));
}

export async function garantirEncontrosMensais(agora = new Date()) {
  const mesAtual = diaBrasilia(agora).slice(0, 7);
  const primeiro = mesAtual < '2027-01' ? '2027-01' : mesAtual;
  const [ano, mes] = primeiro.split('-').map(Number);
  await writeClient.execute(`CREATE TABLE IF NOT EXISTS encontros_recorrentes (
    mes TEXT PRIMARY KEY, encontro_id TEXT NOT NULL
  )`);
  const existentes = await writeClient.execute('SELECT mes FROM encontros_recorrentes');
  const meses = new Set(existentes.rows.map((row) => row.mes));
  for (let offset = 0; offset < 12; offset++) {
    const dataMes = new Date(Date.UTC(ano, mes - 1 + offset, 1));
    const y = dataMes.getUTCFullYear();
    const m = dataMes.getUTCMonth() + 1;
    if (m === 12) continue;
    const referencia = `${y}-${String(m).padStart(2, '0')}`;
    if (meses.has(referencia)) continue;
    const id = `roda-leitura-${referencia}`;
    const data = Math.floor(ultimoDomingo(y, m).getTime() / 1000);
    await dbWrite.transaction(async (tx) => {
      const resultado = await tx.run(sql`
        INSERT OR IGNORE INTO encontros_recorrentes (mes, encontro_id) VALUES (${referencia}, ${id})
      `);
      if (!resultado.rowsAffected) return;
      await tx.run(sql`
        INSERT INTO encontros (id, titulo, descricao, local, data, hora_inicio, slug, created_at)
        VALUES (${id}, 'Roda de leitura presencial', 'Encontro mensal de leitura no último domingo do mês.',
          'Biblioteca Nacional de Brasília', ${data}, '10:00', ${id}, unixepoch())
      `);
    });
  }
}
