import { type NextRequest, NextResponse } from 'next/server';
import { ADMIN_ROUTE_PREFIX, CONVIDADA_PROTECTED_ROUTES, MEMBER_PROTECTED_API_ROUTES } from '@/lib/access-config';
import { buildMaintenanceHtml, isSiteLockedForPublic } from '@/lib/maintenance';
import { verifySessionToken } from '@/lib/session-token';
import { db } from '@/lib/db';
import { colaboradoras } from '@/lib/db/schema';
import { sql } from 'drizzle-orm';
import { isAuthError, requireMember } from '@/lib/auth';
import { registrarAtividades } from '@/lib/missoes-participacao';
import { secaoMissao } from '@/lib/missoes-secoes';
import { concederConchinhas } from '@/lib/conchinhas';
import { contaPodeAcessar } from '@/lib/acesso-conta';

function matchesRoute(pathname: string, route: string) {
  return pathname === route || pathname.startsWith(`${route}/`);
}

async function isAdminAuthenticated(request: NextRequest): Promise<boolean> {
  const adminToken = request.cookies.get('clube-admin-token')?.value;
  if (!adminToken) return false;
  const session = verifySessionToken(adminToken);
  if (session?.role !== 'admin') return false;
  const [user] = await db.select({ role: colaboradoras.role, active: colaboradoras.active, status: colaboradoras.status })
    .from(colaboradoras)
    .where(sql`LOWER(${colaboradoras.email}) = LOWER(${session.email}) AND ${colaboradoras.id} = ${session.id}`)
    .limit(1);
  return Boolean(user && contaPodeAcessar(user) && user.role === 'admin');
}

async function isActiveSession(token?: string, requireStaff = false) {
  const session = token ? verifySessionToken(token) : null;
  if (!session) return false;

  const [user] = await db
    .select({ active: colaboradoras.active, role: colaboradoras.role, status: colaboradoras.status })
    .from(colaboradoras)
    .where(
      sql`LOWER(${colaboradoras.email}) = LOWER(${session.email}) AND ${colaboradoras.id} = ${session.id}`,
    )
    .limit(1);

  return Boolean(user && contaPodeAcessar(user) &&
    (!requireStaff || user.role === 'admin' || user.role === 'colaboradora'));
}

async function hasValidSession(request: NextRequest) {
  const adminToken = request.cookies.get('clube-admin-token')?.value;
  const memberToken = request.cookies.get('clube-sessao')?.value;
  return (await isActiveSession(adminToken)) || (await isActiveSession(memberToken));
}

const PRE_LAUNCH_ALLOWED_ROUTES = [
  '/login',
  '/admin/login',
  '/recuperar-senha',
  '/api/auth',
  '/api/cron/livro-do-mes',
];

const PRE_LAUNCH_ALLOWED_ASSETS = [
  '/manutencao.png',
  '/og-image.png',
  '/manifest.webmanifest',
  '/favicon.ico',
];

const RETIRED_PUBLIC_ROUTES = ['/cronograma', '/resenhas'];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isSiteLockedForPublic()) {
    const isAdmin = await isAdminAuthenticated(request);
    const isAllowedRoute = PRE_LAUNCH_ALLOWED_ROUTES.some((route) =>
      matchesRoute(pathname, route)
    );
    const isAllowedAsset =
      PRE_LAUNCH_ALLOWED_ASSETS.includes(pathname) ||
      pathname.startsWith('/_next/') ||
      pathname.startsWith('/icon-') ||
      pathname.startsWith('/logo');

    if (!isAdmin && !isAllowedRoute && !isAllowedAsset) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json(
          { error: 'Site em pré-estreia. Liberação em 01/01 às 00h.' },
          { status: 503 }
        );
      }
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? request.nextUrl.origin;
      return new NextResponse(buildMaintenanceHtml(siteUrl), {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    }
  }

  if (matchesRoute(pathname, '/api/leitura')) {
    return NextResponse.json({ error: 'Caderno de Leitura indisponível no momento.' }, { status: 404 });
  }
  if (matchesRoute(pathname, '/leitura') || matchesRoute(pathname, '/admin/leitura')) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  if (request.method === 'HEAD' && request.headers.get('X-Missao-Visita') === '1') {
    const secao = secaoMissao(pathname);
    if (!secao) return new NextResponse(null, { status: 404 });
    try {
      const member = await requireMember(request);
      const premios = await registrarAtividades(member, [{ tipo: 'visita', referencia: secao }]);
      const checkin = await concederConchinhas({
        email: member.email, acao: 'login_diario', descricao: 'Check-in diário no Clube das Leitoras',
      });
      return new NextResponse(null, {
        status: 204,
        headers: { 'Cache-Control': 'no-store', 'X-Missoes-Concluidas': premios.length || checkin.awarded ? '1' : '0' },
      });
    } catch (error) {
      if (isAuthError(error)) return new NextResponse(null, { status: 401 });
      console.error('[missoes] Erro ao registrar visita:', error);
      return new NextResponse(null, { status: 503 });
    }
  }

  if (RETIRED_PUBLIC_ROUTES.some((route) => matchesRoute(pathname, route))) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  for (const [oldPath, newPath] of [
    ['/admin/cronograma/eventos', '/admin/eventos'],
    ['/admin/livro-do-mes', '/admin/livros-do-mes'],
    ['/admin/dicas', '/admin/a-gente-falou-na-roda'],
    ['/admin/parcerias', '/admin/nossas-parcerias'],
    ['/admin/sorteios', '/admin/eu-vou-ganhar'],
    ['/admin/roda-vozes', '/admin/quero-falar-na-roda'],
    ['/admin/rodaonline', '/admin/roda-on-line'],
    ['/admin/votacao', '/admin/o-livro-deste-mes-sera'],
    ['/livro-do-mes', '/livros-do-mes'],
    ['/dicas', '/a-gente-falou-na-roda'],
    ['/parcerias', '/nossas-parcerias'],
    ['/sorteios', '/eu-vou-ganhar'],
    ['/roda-vozes', '/quero-falar-na-roda'],
    ['/rodaonline', '/roda-on-line'],
    ['/votacao', '/o-livro-deste-mes-sera'],
    ['/paginasliterarias', '/paginas-literarias'],
    ['/usuario', '/meu-perfil'],
    ['/folhasliterarias', '/paginas-literarias'],
    ['/api/folhasliterarias', '/api/paginasliterarias'],
  ] as const) {
    if (matchesRoute(pathname, oldPath)) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = pathname.replace(oldPath, newPath);
      return NextResponse.redirect(redirectUrl, 308);
    }
  }

  if (matchesRoute(pathname, '/conchinhas')) {
    return NextResponse.redirect(new URL('/paginas-literarias', request.url));
  }

  if (matchesRoute(pathname, '/lojinha')) {
    return NextResponse.redirect('https://umapenca.com/clubedasleitoras/');
  }

  if (pathname === '/admin/login') {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  const isAdminRoute = matchesRoute(pathname, ADMIN_ROUTE_PREFIX);
  const isConvidadaProtectedRoute = CONVIDADA_PROTECTED_ROUTES.some((route) =>
    matchesRoute(pathname, route)
  );
  const isConvidadaProtectedApiRoute = MEMBER_PROTECTED_API_ROUTES.some((route) =>
    matchesRoute(pathname, route)
  );

  if (isAdminRoute) {
    const adminToken = request.cookies.get('clube-admin-token')?.value;
    const session = adminToken ? verifySessionToken(adminToken) : null;
    if (
      !session ||
      (session.role !== 'admin' && session.role !== 'colaboradora') ||
      !(await isActiveSession(adminToken, true))
    ) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
  }

  if (pathname === '/nova-senha') {
    if (!(await hasValidSession(request))) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
  }

  if (isConvidadaProtectedRoute) {
    if (!(await hasValidSession(request))) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
  }

  if (isConvidadaProtectedApiRoute && !(await hasValidSession(request))) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const response = NextResponse.next();
  if (
    isAdminRoute || isConvidadaProtectedRoute || isConvidadaProtectedApiRoute ||
    ['/login', '/recuperar-senha', '/nova-senha', '/paginas-literarias'].some((route) => matchesRoute(pathname, route))
  ) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|manifest.webmanifest|offline.html|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|css|js|map|txt|xml|woff|woff2|ttf|eot)$).*)',
  ],
};
