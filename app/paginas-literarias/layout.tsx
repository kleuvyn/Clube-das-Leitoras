import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Páginas Literárias',
  robots: { index: false, follow: false },
};

export default function PaginasLiterariasLayout({ children }: { children: React.ReactNode }) {
  return children;
}
