import { NextResponse } from 'next/server';
import { db, dbWrite, client, isWriteBlockedError } from '@/lib/db';
import { colaboradoras } from '@/lib/db/schema';
import { sql, eq } from 'drizzle-orm';
import * as bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { concederConchinhas } from '@/lib/conchinhas';
import { createSessionToken, SESSION_DURATION_SECONDS, SessionConfigurationError } from '@/lib/session-token';
import { isSiteLockedForPublic } from '@/lib/maintenance';
import { contaPodeAcessar } from '@/lib/acesso-conta';

async function ensureTempPasswordExpiresAtColumn() {
  try {
    await client.execute("ALTER TABLE colaboradoras ADD COLUMN temp_password_expires_at integer");
  } catch (error) {
    // Ignora o erro se a coluna já existir (LibSQL não suporta IF NOT EXISTS no ADD COLUMN)
  }
}

export async function POST(request: Request) {
  try {
    let body: any;
    try {
      body = await request.json();
    } catch (err) {
      console.error('Erro ao parsear JSON no login:', err);
      return NextResponse.json({ error: 'Requisição inválida' }, { status: 400 });
    }

    const email = String(body.email ?? '').toLowerCase().trim();
    const password = String(body.password ?? '');

    if (!email || !password) {
      return NextResponse.json({ error: 'E-mail e senha são obrigatórios' }, { status: 400 });
    }

    await ensureTempPasswordExpiresAtColumn();

    const [user] = await db
      .select()
      .from(colaboradoras)
      .where(sql`LOWER(${colaboradoras.email}) = ${email}`)
      .limit(1);

    if (!user || !contaPodeAcessar(user) || !user.password) {
      return NextResponse.json({ error: 'Credenciais inválidas ou conta desativada' }, { status: 401 });
    }

    let passwordMatch = false;
    try {
      passwordMatch = await bcrypt.compare(password, user.password);
    } catch (err) {
      console.warn('Falha ao comparar senha no login:', err);
    }

    if (!passwordMatch) {
      return NextResponse.json({ error: 'Credenciais inválidas ou expirada' }, { status: 401 });
    }

    if (isSiteLockedForPublic() && user.role !== 'admin') {
      return NextResponse.json({ error: 'Voltamos em 1º de janeiro de 2027!', maintenance: true }, { status: 403 });
    }

    if (body.consentimento === true) {
      try {
        await dbWrite.update(colaboradoras).set({
          gdprConsentido: true,
          gdprConsentidoEm: new Date(),
          gdprConsentimentoVersao: body.consentimentoVersao ?? '1.0',
          gdprConsentimentoFinalidade: body.consentimentoFinalidade ?? 'Acesso e uso do serviço',
        }).where(eq(colaboradoras.id, user.id));
      } catch (err) {
        if (isWriteBlockedError(err)) {
          console.info('Consentimento não gravado: banco em modo somente leitura');
        } else {
          console.warn('Falha ao gravar consentimento:', err);
        }
      }
    }
    const currentTime = new Date();
    const expiresAt = user.tempPasswordExpiresAt ? new Date(user.tempPasswordExpiresAt) : null;
    const expiresAtValid = expiresAt && !Number.isNaN(expiresAt.getTime());

    if (user.mustChangePassword && expiresAtValid && expiresAt! < currentTime) {
      return NextResponse.json({ error: 'Credenciais inválidas ou expirada' }, { status: 401 });
    }

    if (user.mustChangePassword && expiresAtValid && expiresAt! >= currentTime) {
      try {
        await dbWrite.update(colaboradoras).set({ tempPasswordExpiresAt: new Date(0) }).where(eq(colaboradoras.id, user.id));
      } catch (err) {
        if (isWriteBlockedError(err)) {
          console.info('Não foi possível limpar tempPasswordExpiresAt: banco em modo somente leitura');
        } else {
          console.warn('Falha ao limpar tempPasswordExpiresAt:', err);
        }
      }
    }

    const { password: _, ...userWithoutPassword } = user;
    const sessionToken = createSessionToken({
      id: user.id,
      email,
      role: user.role ?? 'leitora',
    });

    const cookieStore = await cookies();
    const isAdminOrColaboradora = user.role === 'admin' || user.role === 'colaboradora';

    if (isAdminOrColaboradora) {
      cookieStore.set('clube-admin-token', sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        ...(body.manterConectada === false ? {} : { maxAge: SESSION_DURATION_SECONDS }),
      });
      cookieStore.delete('clube-sessao');
    } else {
      cookieStore.set('clube-sessao', sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        ...(body.manterConectada === false ? {} : { maxAge: SESSION_DURATION_SECONDS }),
      });
      cookieStore.delete('clube-admin-token');
    }

    cookieStore.set('clube-user-email', user.email, {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      ...(body.manterConectada === true ? { maxAge: SESSION_DURATION_SECONDS } : {}),
    });

    cookieStore.set('clube-user-name', user.name ?? '', {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      ...(body.manterConectada === true ? { maxAge: SESSION_DURATION_SECONDS } : {}),
    });

    try {
      await dbWrite
        .update(colaboradoras)
        .set({ lastLogin: new Date() })
        .where(eq(colaboradoras.id, user.id));
      await concederConchinhas({
        email: user.email,
        acao: 'login_diario',
        descricao: 'Check-in diário no Clube das Leitoras',
      });
    } catch (err) {
      if (isWriteBlockedError(err)) {
        console.info('Não foi possível gravar lastLogin: banco em modo somente leitura');
      }
    }

    return NextResponse.json({
      status: 'SUCCESS',
      user: userWithoutPassword,
    }, { status: 200 });

  } catch (error) {
    if (error instanceof SessionConfigurationError) {
      console.error('Login indisponível: chave de sessão não configurada');
      return NextResponse.json(
        { error: 'O acesso administrativo está temporariamente indisponível.' },
        { status: 503 },
      );
    }
    console.error('Erro interno no Login Clube das Leitoras:', error);
    return NextResponse.json({ error: 'Erro interno no servidor' }, { status: 500 });
  }
}