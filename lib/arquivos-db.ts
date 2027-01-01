import { eq } from 'drizzle-orm';
import { db, dbWrite, writeClient } from '@/lib/db';
import { arquivos } from '@/lib/db/schema';

let ensureTablePromise: Promise<void> | null = null;

export function ensureArquivosTable(): Promise<void> {
  if (!ensureTablePromise) {
    ensureTablePromise = writeClient
      .execute(
        `CREATE TABLE IF NOT EXISTS arquivos (
          id TEXT PRIMARY KEY NOT NULL,
          nome TEXT NOT NULL,
          mime_type TEXT NOT NULL,
          tamanho INTEGER NOT NULL,
          dados BLOB NOT NULL,
          created_at INTEGER DEFAULT (unixepoch())
        )`
      )
      .then(() => undefined)
      .catch((err) => {
        ensureTablePromise = null;
        throw err;
      });
  }
  return ensureTablePromise;
}

export async function saveArquivo(params: {
  nome: string;
  mimeType: string;
  dados: Buffer;
}): Promise<{ id: string; url: string }> {
  await ensureArquivosTable();
  const id = crypto.randomUUID();
  await dbWrite.insert(arquivos).values({
    id,
    nome: params.nome,
    mimeType: params.mimeType,
    tamanho: params.dados.byteLength,
    dados: params.dados,
  });
  return { id, url: `/api/arquivos/${id}` };
}

export async function getArquivo(id: string) {
  await ensureArquivosTable();
  const rows = await db
    .select({
      id: arquivos.id,
      nome: arquivos.nome,
      mimeType: arquivos.mimeType,
      tamanho: arquivos.tamanho,
      dados: arquivos.dados,
    })
    .from(arquivos)
    .where(eq(arquivos.id, id))
    .limit(1);

  if (rows.length > 0) return rows[0];

  // Fallback para escrita recente em caso de atraso de replicação
  const writeRows = await dbWrite
    .select({
      id: arquivos.id,
      nome: arquivos.nome,
      mimeType: arquivos.mimeType,
      tamanho: arquivos.tamanho,
      dados: arquivos.dados,
    })
    .from(arquivos)
    .where(eq(arquivos.id, id))
    .limit(1);

  return writeRows[0] ?? null;
}
