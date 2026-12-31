import type { Metadata } from 'next';

const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://clubedasleitoras.com.br';
const parsedUrl = new URL(configuredUrl);
if (!['http:', 'https:'].includes(parsedUrl.protocol) || parsedUrl.username || parsedUrl.password) {
  throw new Error('NEXT_PUBLIC_SITE_URL deve ser uma URL HTTP(S) sem credenciais.');
}

export const SITE_URL = parsedUrl.origin;
export const SITE_NAME = 'Clube das Leitoras';
export const DEFAULT_DESCRIPTION = 'Clube de leitura em Brasília: livros do mês, encontros, rodas de conversa e histórias compartilhadas.';
export const DEFAULT_OG_IMAGE = '/og-image.png?v=2027';

export function pageMetadata(title: string, description: string, path: string): Metadata {
  const socialTitle = `${title} | ${SITE_NAME}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      locale: 'pt_BR',
      siteName: SITE_NAME,
      title: socialTitle,
      description,
      url: path,
      images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: SITE_NAME }],
    },
    twitter: { card: 'summary_large_image', title: socialTitle, description, images: [DEFAULT_OG_IMAGE] },
  };
}

export function jsonLd(value: object): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
