export const SECOES_MISSOES = [
  '/', '/a-gente-falou-na-roda', '/livros-do-mes', '/o-livro-deste-mes-sera',
  '/roda-on-line', '/quero-falar-na-roda', '/eventos',
  '/eu-vou-ganhar', '/escritoras', '/empreendedoras', '/paginas-literarias',
  '/meu-perfil', '/nossas-parcerias',
] as const;

export function secaoMissao(pathname: string): string | null {
  return SECOES_MISSOES.find((secao) =>
    secao === '/' ? pathname === '/' : pathname === secao || pathname.startsWith(`${secao}/`)
  ) ?? null;
}
