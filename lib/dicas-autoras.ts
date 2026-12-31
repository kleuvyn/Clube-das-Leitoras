import { writeClient } from '@/lib/db';

export async function ensureDicasAutorasSchema() {
  await writeClient.execute(`CREATE TABLE IF NOT EXISTS dicas_autoras (
    dica_id TEXT PRIMARY KEY NOT NULL REFERENCES dicas(id) ON DELETE CASCADE,
    colaboradora_id TEXT NOT NULL REFERENCES colaboradoras(id) ON DELETE CASCADE
  )`);
}
