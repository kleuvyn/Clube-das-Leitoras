import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  'A gente falou na roda',
  'Leia resenhas, dicas e conversas literárias compartilhadas pelas leitoras do clube.',
  '/a-gente-falou-na-roda',
);

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return children;
}
