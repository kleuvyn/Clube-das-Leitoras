import { type NextRequest, NextResponse } from 'next/server';
import { ADMIN_ROUTE_PREFIX, CONVIDADA_PROTECTED_ROUTES } from '@/lib/access-config';
import { buildMaintenanceHtml, isSiteLockedForPublic } from '@/lib/maintenance';
import { verifySessionToken } from '@/lib/session-token';

function matchesRoute(pathname: string, route: string) {
  return pathname === route || pathname.startsWith(`${route}/`);
}

function isAdminAuthenticated(request: NextRequest): boolean {
  const adminToken = request.cookies.get('clube-admin-token')?.value;
  if (!adminToken) return false;
  return verifySessionToken(adminToken)?.role === 'admin';
}

function hasValidSession(request: NextRequest): boolean {
  const adminToken = request.cookies.get('clube-admin-token')?.value;
  const memberToken = request.cookies.get('clube-sessao')?.value;
  return Boolean(
    (adminToken && verifySessionToken(adminToken)) ||
    (memberToken && verifySessionToken(memberToken))
  );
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

export function proxy(request: NextRequest) {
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

  if (matchesRoute(pathname, '/conchinhas')) {
    return NextResponse.redirect(new URL('/folhasliterarias', request.url));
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

  if (isAdminRoute) {
    const adminToken = request.cookies.get('clube-admin-token')?.value;
    const session = adminToken ? verifySessionToken(adminToken) : null;
    if (!session || (session.role !== 'admin' && session.role !== 'colaboradora')) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
  }

  if (pathname === '/nova-senha') {
    if (!hasValidSession(request)) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
  }

  if (isConvidadaProtectedRoute) {
    if (!hasValidSession(request)) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|robots.txt|manifest.webmanifest|offline.html|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|css|js|map|txt|xml|woff|woff2|ttf|eot)$).*)',
  ],
};
