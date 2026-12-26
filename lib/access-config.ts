export type NavIconKey =
  | 'book'
  | 'bookMarked'
  | 'users'
  | 'calendar'
  | 'vote'
  | 'lightbulb'
  | 'podcast';

export interface NavAccessItem {
  href: string;
  label: string;
  icon: NavIconKey;
  color: string;
}

export const PUBLIC_NAV_ITEMS: NavAccessItem[] = [
  { href: '/', label: 'Início', icon: 'book', color: 'text-slate-400' },
  { href: '/empreendedoras', label: 'Empreendedoras', icon: 'users', color: 'text-blue-300' },
];

export const CONVIDADA_EXTRA_NAV_ITEMS: NavAccessItem[] = [
  { href: '/livros-do-mes', label: 'Livros do Mês', icon: 'bookMarked', color: 'text-rose-300' },
  { href: '/o-livro-deste-mes-sera', label: 'O livro deste mês será:', icon: 'vote', color: 'text-cyan-300' },
  { href: '/a-gente-falou-na-roda', label: 'A gente falou na roda', icon: 'lightbulb', color: 'text-slate-900' },
  { href: '/podcast', label: 'Podcast', icon: 'podcast', color: 'text-orange-300' },
];

export const CONVIDADA_PROTECTED_ROUTES = [
  '/clube',
  '/leitura',
  '/resenhas',
  '/o-livro-deste-mes-sera',
  '/roda-on-line',
  '/cronograma',
  '/podcast',
  '/eventos',
  '/eu-vou-ganhar',
  '/quero-falar-na-roda',
  '/carteirinha',
  '/meu-perfil',
];

export const MEMBER_PROTECTED_API_ROUTES = [
  '/api/clube',
  '/api/leitura',
  '/api/resenhas',
  '/api/votacao',
  '/api/rodaonline',
  '/api/cronograma',
  '/api/podcast',
  '/api/eventos',
  '/api/sorteios',
  '/api/roda-vozes',
  '/api/carteirinha',
  '/api/usuario',
];

export const ADMIN_ROUTE_PREFIX = '/admin';
