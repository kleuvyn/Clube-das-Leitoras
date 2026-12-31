import { db } from '@/lib/db';
import { dicas } from '@/lib/db/schema';
import { SITE_URL } from '@/lib/seo';

export const revalidate = 3600;

const publicPaths = [
  '/',
  '/livros-do-mes',
  '/a-gente-falou-na-roda',
  '/empreendedoras',
  '/escritoras',
  '/nossas-parcerias',
  '/cadastro',
  '/privacidade',
];

function escapeXml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

export async function GET() {
  try {
    const posts = await db.select({ id: dicas.id }).from(dicas);
    if (posts.length + publicPaths.length > 50000) {
      throw new Error('Sitemap excede 50.000 URLs e precisa ser dividido.');
    }
    const paths = [...publicPaths, ...posts.map((post) => `/a-gente-falou-na-roda/${encodeURIComponent(post.id)}`)];
    const entries = paths.map((path) => `  <url><loc>${escapeXml(`${SITE_URL}${path}`)}</loc></url>`).join('\n');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>`;
    return new Response(xml, {
      headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 's-maxage=3600, stale-while-revalidate=86400' },
    });
  } catch (error) {
    console.error('Erro ao gerar sitemap:', error);
    return new Response('Sitemap temporariamente indisponível.', { status: 503 });
  }
}
