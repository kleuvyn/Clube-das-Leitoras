import type { Client, InStatement } from '@libsql/client';
import { getWhatsAppPhoneVariants } from './whatsapp-phone';

export const CREATE_WHATSAPP_ROSTER = `CREATE TABLE IF NOT EXISTS whatsapp_grupo_lista (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  telefones TEXT NOT NULL
)`;

export function saveWhatsAppRosterStatement(phones: string[]): InStatement {
  return {
    sql: `INSERT INTO whatsapp_grupo_lista (id, telefones) VALUES (1, ?)
          ON CONFLICT(id) DO UPDATE SET telefones = excluded.telefones`,
    args: [JSON.stringify(phones)],
  };
}

export async function checkWhatsAppRoster(client: Client, phone: string) {
  const variants = getWhatsAppPhoneVariants(phone);
  if (variants.length === 0) return 'invalid' as const;

  const tables = await client.execute(
    "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'whatsapp_grupo_lista'",
  );
  if (tables.rows.length === 0) return 'unavailable' as const;

  const placeholders = variants.map(() => '?').join(', ');
  const result = await client.execute({
    sql: `SELECT EXISTS (SELECT 1 FROM json_each(telefones) WHERE value IN (${placeholders})) AS presente
          FROM whatsapp_grupo_lista WHERE id = 1`,
    args: variants,
  });
  if (result.rows.length === 0) return 'unavailable' as const;
  return result.rows[0].presente === 1 ? 'present' as const : 'absent' as const;
}

export function whatsAppRegistrationError(status: Awaited<ReturnType<typeof checkWhatsAppRoster>>) {
  if (status === 'invalid') {
    return { status: 400, error: 'Informe um número de WhatsApp válido com DDD.' };
  }
  if (status === 'unavailable') {
    return { status: 503, error: 'Não foi possível verificar a lista do WhatsApp neste momento. Entre em contato com a curadoria.' };
  }
  if (status === 'absent') {
    return { status: 403, error: 'Você não pode realizar o cadastro neste momento, pois seu número não consta na lista do grupo de WhatsApp. Entre em contato com a curadoria.' };
  }
  return null;
}
