import { NextResponse } from 'next/server';
import { enviarLivroDoMesSeDevido } from '@/lib/livro-mes-email';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: 'CRON_SECRET não configurado.' }, { status: 503 });
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }
  try {
    const resultado = await enviarLivroDoMesSeDevido();
    return NextResponse.json(resultado, { status: resultado.falhas ? 500 : 200 });
  } catch (error) {
    console.error('[cron/livro-do-mes] Falha ao enviar:', error);
    return NextResponse.json({ error: 'Falha ao enviar o livro do mês.' }, { status: 500 });
  }
}
