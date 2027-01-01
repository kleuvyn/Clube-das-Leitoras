import { NextResponse } from 'next/server';
import { getArquivo } from '@/lib/arquivos-db';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id || id.length > 100) {
      return NextResponse.json({ error: 'Arquivo inválido' }, { status: 400 });
    }

    const arquivo = await getArquivo(id);
    if (!arquivo) {
      return NextResponse.json({ error: 'Arquivo não encontrado' }, { status: 404 });
    }

    const buffer = Buffer.isBuffer(arquivo.dados)
      ? arquivo.dados
      : Buffer.from(arquivo.dados as ArrayBuffer);

    const contentType =
      arquivo.mimeType?.toLowerCase() === 'image/jpg'
        ? 'image/jpeg'
        : arquivo.mimeType;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(buffer.byteLength),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    console.error('Erro GET /api/arquivos/[id]:', err);
    return NextResponse.json({ error: 'Erro ao carregar arquivo' }, { status: 500 });
  }
}
