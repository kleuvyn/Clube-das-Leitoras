import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  'Privacidade',
  'Conheça a política de privacidade do Clube das Leitoras.',
  '/privacidade',
);

export default function PrivacidadeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
