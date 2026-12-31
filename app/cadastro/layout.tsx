import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  'Cadastro',
  'Faça parte do Clube das Leitoras e comece sua jornada literária com a nossa comunidade.',
  '/cadastro',
);

export default function CadastroLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}