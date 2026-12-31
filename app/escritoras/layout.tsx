import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  'Escritoras',
  'Conheça escritoras e suas obras na comunidade literária do Clube das Leitoras.',
  '/escritoras',
);

export default function EscritorasLayout({ children }: { children: React.ReactNode }) {
  return children;
}
