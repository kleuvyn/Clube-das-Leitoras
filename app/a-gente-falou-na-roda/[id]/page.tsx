import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { eq, sql } from 'drizzle-orm';
import { client, db } from '@/lib/db';
import { dicas } from '@/lib/db/schema';
import { DEFAULT_OG_IMAGE, jsonLd, pageMetadata, SITE_NAME, SITE_URL } from '@/lib/seo';
import DicaPostClient from './DicaPostClient';

export const dynamic = 'force-dynamic';

const getDica = cache(async (id: string) => {
  const info = await client.execute("PRAGMA table_info('dicas')");
  const columns = new Set(info.rows.map((row) => row.name));
  const [post] = await db.select({
    id: dicas.id,
    categoria: dicas.categoria,
    titulo: dicas.titulo,
    descricao: dicas.descricao,
    imagem: columns.has('imagem') ? dicas.imagem : sql<string | null>`NULL`,
    textoCompleto: columns.has('texto_completo') ? dicas.textoCompleto : sql<string | null>`NULL`,
    iconName: columns.has('icon_name') ? dicas.iconName : sql<string | null>`NULL`,
    autoraNome: columns.has('autora_nome') ? dicas.autoraNome : sql<string | null>`NULL`,
    curtidas: columns.has('curtidas') ? dicas.curtidas : sql<number>`0`,
    createdAt: dicas.createdAt,
  }).from(dicas).where(eq(dicas.id, id)).limit(1);
  return post ?? null;
});

function imageUrl(image: string | null): string | null {
  if (!image) return null;
  try {
    const url = new URL(image, SITE_URL);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const post = await getDica(id);
  if (!post) return { title: 'Publicação não encontrada', robots: { index: false, follow: false } };

  const path = `/a-gente-falou-na-roda/${encodeURIComponent(post.id)}`;
  const description = post.descricao.replace(/\s+/g, ' ').trim().slice(0, 160);
  const image = imageUrl(post.imagem) ?? DEFAULT_OG_IMAGE;
  const socialTitle = `${post.titulo} | ${SITE_NAME}`;
  return {
    ...pageMetadata(post.titulo, description, path),
    openGraph: {
      type: 'article', locale: 'pt_BR', siteName: SITE_NAME, title: socialTitle,
      description, url: path, images: [{ url: image, alt: post.titulo }],
      ...(post.createdAt && !Number.isNaN(post.createdAt.getTime()) ? { publishedTime: post.createdAt.toISOString() } : {}),
      ...(post.autoraNome ? { authors: [post.autoraNome] } : {}),
    },
    twitter: { card: 'summary_large_image', title: socialTitle, description, images: [image] },
  };
}

export default async function DicaPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = await getDica(id);
  if (!post) notFound();

  const url = `${SITE_URL}/a-gente-falou-na-roda/${encodeURIComponent(post.id)}`;
  const published = post.createdAt && !Number.isNaN(post.createdAt.getTime()) ? post.createdAt.toISOString() : undefined;
  const image = imageUrl(post.imagem);
  const article = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.titulo,
    description: post.descricao,
    mainEntityOfPage: url,
    publisher: { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: SITE_NAME },
    ...(post.autoraNome ? { author: { '@type': 'Person', name: post.autoraNome } } : {}),
    ...(published ? { datePublished: published } : {}),
    ...(image ? { image } : {}),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(article) }} />
      <DicaPostClient initialPost={{ ...post, categoria: post.categoria ?? 'Leitura', iconName: post.iconName ?? undefined, createdAt: published }} />
    </>
  );
}
