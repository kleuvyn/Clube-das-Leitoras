import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { garantirColunasFotosComentarios } from '@/lib/comentarios-fotos';
import { dbWrite } from '@/lib/db';

export async function GET() {
  try {
    await garantirColunasFotosComentarios();
    const fotos = await dbWrite.all<{ id: string; url: string; autora: string }>(sql`
      SELECT c.id, c.foto_url AS url, c.autora_nome AS autora
      FROM comentarios c
      LEFT JOIN dicas d ON d.id = c.dica_id
      LEFT JOIN livro_do_mes l ON l.id = c.livro_do_mes_id
      WHERE c.deleted_at IS NULL AND c.foto_url IS NOT NULL AND TRIM(c.foto_url) <> ''
        AND (d.categoria IN ('Pós-Roda', 'Livro do Mês', 'Fui ao encontro') OR l.id IS NOT NULL)
      ORDER BY c.created_at DESC, c.id DESC LIMIT 200
    `);
    return NextResponse.json({ fotos }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[eventos] Erro ao carregar fotos da galeria:', error);
    return NextResponse.json({ error: 'Não foi possível carregar as fotos da galeria.' }, { status: 500 });
  }
}
