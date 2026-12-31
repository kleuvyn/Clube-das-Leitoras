import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  'Nossas parcerias',
  'Conheça as parcerias que fazem parte da comunidade do Clube das Leitoras.',
  '/nossas-parcerias',
);

export default function ParceriasLayout({ children }: { children: React.ReactNode }) {
  return children;
}
