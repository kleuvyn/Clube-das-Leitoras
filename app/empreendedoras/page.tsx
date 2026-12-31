import { db } from '@/lib/db';
import { empreendedoras } from '@/lib/db/schema';
import { asc } from 'drizzle-orm';
import EmpreendedorasClient, { type EmpreendedoraItem } from './EmpreendedorasClient';
import { pageMetadata } from '@/lib/seo';

export const revalidate = 120;
export const metadata = pageMetadata(
  'Empreendedoras',
  'Conheça empreendedoras e seus negócios na comunidade do Clube das Leitoras.',
  '/empreendedoras',
);

async function getEmpreendedoras(): Promise<EmpreendedoraItem[]> {
  try {
    const rows = await db
      .select()
      .from(empreendedoras)
      .orderBy(asc(empreendedoras.name));

    return rows.map((row) => ({
      id: row.id,
      negocio: row.name || '',
      nome: row.feitoPor || '',
      frase: row.frase ?? '',
      instagram: row.instagram ?? null,
      fotoUrl: row.logoUrl ?? null,
      categoria: row.categoria ?? null,
    }));
  } catch (err) {
    console.error('Erro ao carregar empreendedoras no servidor:', err);
    return [];
  }
}

export default async function EmpreendedorasPage() {
  const initialEmpreendedoras = await getEmpreendedoras();
  return <EmpreendedorasClient initialEmpreendedoras={initialEmpreendedoras} />;
}
