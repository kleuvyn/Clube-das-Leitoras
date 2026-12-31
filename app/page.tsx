import { pageMetadata } from '@/lib/seo';
import HomeClient from './HomeClient';

export const metadata = pageMetadata(
  'Clube de leitura em Brasília',
  'Venha ler e conversar com o Clube das Leitoras em Brasília: livros do mês, encontros e uma comunidade apaixonada por histórias.',
  '/',
);

export default function HomePage() {
  return <HomeClient />;
}
