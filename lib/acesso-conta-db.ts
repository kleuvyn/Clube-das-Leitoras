import { eq, inArray, sql } from 'drizzle-orm';
import { colaboradoras } from '@/lib/db/schema';

export function contaInativa() {
  const statusRestrito = inArray(sql<string>`lower(trim(coalesce(${colaboradoras.status}, '')))`, [
    'bloqueada', 'bloqueado', 'bloqueda', 'excluida', 'excluido', 'excluída', 'excluído',
  ]);
  return sql`(${eq(colaboradoras.active, false)} OR ${statusRestrito})`;
}
