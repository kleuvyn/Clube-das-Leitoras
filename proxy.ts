import { type NextRequest, NextResponse } from 'next/server';
import { ADMIN_ROUTE_PREFIX, CONVIDADA_PROTECTED_ROUTES, MEMBER_PROTECTED_API_ROUTES } from '@/lib/access-config';
import { buildMaintenanceHtml, isSiteLockedForPublic } from '@/lib/maintenance';
import { verifySessionToken } from '@/lib/session-token';
import { db } from '@/lib/db';
import { colaboradoras } from '@/lib/db/schema';
import { sql } from 'drizzle-orm';

function matchesRoute(pathname: string, route: string) {
  return pathname === route || pathname.startsWith(`${route}/`);
}

function isAdminAuthenticated(request: NextRequest): boolean {
  const adminToken = request.cookies.get('clube-admin-token')?.value;
  if (!adminToken) return false;
  return verifySessionToken(adminToken)?.role === 'admin';
}

async function isActiveSession(token?: string) {
  const session = token ? verifySessionToken(token) : null;
  if (!session) return false;

  const [user] = await db
    .select({ active: colaboradoras.active })
    .from(colaboradoras)
    .where(
      sql`LOWER(${colaboradoras.email}) = LOWER(${session.email}) AND ${colaboradoras.id} = ${session.id}`,
    )
    .limit(1);

  return Boolean(user && user.active !== false);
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
  '/nova-senha',
  '/api/auth',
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
    const isAdmin = isAdminAuthenticated(request);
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
      !(await isActiveSession(adminToken))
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

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|manifest.webmanifest|offline.html|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|css|js|map|txt|xml|woff|woff2|ttf|eot)$).*)',
  ],
};
