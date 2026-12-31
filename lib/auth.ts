import { cookies } from 'next/headers';
import { db } from './db';
import { colaboradoras } from './db/schema';
import { and, eq, sql } from 'drizzle-orm';
import { verifySessionToken } from './session-token';
import { contaPodeAcessar } from './acesso-conta';

type AuthError = { status: number; message: string };

export function isAuthError(error: unknown): error is AuthError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    (error.status === 401 || error.status === 403) &&
    'message' in error &&
    typeof error.message === 'string'
  );
}

function parseCookieHeader(cookieHeader: string | null | undefined) {
  if (!cookieHeader) return {};
  return cookieHeader.split(';').reduce<Record<string, string>>((acc, cookiePart) => {
    const [name, ...rest] = cookiePart.split('=');
    if (!name) return acc;
    const value = rest.join('=').trim();
    try {
      acc[name.trim()] = decodeURIComponent(value);
    } catch {
      acc[name.trim()] = value;
    }
    return acc;
  }, {});
}

async function getTokenFromCookieStore(request?: Request) {
  if (request) {
    const raw = request.headers.get('cookie');
    const parsed = parseCookieHeader(raw);
    return parsed['clube-admin-token'] ?? parsed['clube-sessao'];
  }

  const cookieStore = await cookies();
  return cookieStore.get('clube-admin-token')?.value ?? cookieStore.get('clube-sessao')?.value;
}

async function getAuthenticatedUser(request?: Request) {
  const token = await getTokenFromCookieStore(request);
  if (!token) throw { status: 401, message: 'Não autorizado' } as AuthError;

  const tokenData = verifySessionToken(token);
  if (!tokenData) throw { status: 401, message: 'Token inválido' } as AuthError;

  const [user] = await db
    .select()
    .from(colaboradoras)
    .where(and(eq(colaboradoras.id, tokenData.id), sql`LOWER(${colaboradoras.email}) = LOWER(${tokenData.email})`))
    .limit(1);
  if (!user || !contaPodeAcessar(user)) {
    throw { status: 401, message: 'Não autorizado' } as AuthError;
  }

  return user;
}

export async function requireAdminOrColaboradora(request?: Request) {
  const user = await getAuthenticatedUser(request);
  if (user.role !== 'admin' && user.role !== 'colaboradora') throw { status: 403, message: 'Permissão insuficiente' } as AuthError;

  return user;
}

export async function requireMember(request?: Request) {
  return getAuthenticatedUser(request);
}

export async function requireAdmin(request?: Request) {
  const user = await getAuthenticatedUser(request);
  if (user.role !== 'admin') throw { status: 403, message: 'Permissão insuficiente' } as AuthError;

  return user;
}

export default null;
