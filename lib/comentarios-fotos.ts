import { writeClient } from '@/lib/db';

export async function garantirColunasFotosComentarios() {
  const colunas = await writeClient.execute("PRAGMA table_info('comentarios')");
  for (const [nome, tipo] of [['foto_url', 'text'], ['deleted_at', 'integer'], ['dica_id', 'text']] as const) {
    if (colunas.rows.some((row) => row.name === nome)) continue;
    try {
      await writeClient.execute(`ALTER TABLE comentarios ADD COLUMN ${nome} ${tipo}`);
    } catch (error) {
      const atual = await writeClient.execute("PRAGMA table_info('comentarios')");
      if (!atual.rows.some((row) => row.name === nome)) throw error;
    }
  }
}
