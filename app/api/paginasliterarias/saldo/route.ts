import { NextResponse } from 'next/server';
import { isAuthError, requireMember } from '@/lib/auth';
import { ensureConchinhasSchema, getSaldoPaginas } from '@/lib/conchinhas';

export async function GET(request: Request) {
  try {
    const member = await requireMember(request);
    await ensureConchinhasSchema();
    const saldo = await getSaldoPaginas(member.id);
    return NextResponse.json({ saldo }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    if (isAuthError(error)) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[paginas] Erro ao carregar saldo:', error);
    return NextResponse.json({ error: 'Não foi possível carregar seu saldo.' }, { status: 500 });
  }
}
