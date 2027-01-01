import { NextResponse } from 'next/server';
import { isAuthError, requireAdminOrColaboradora } from '@/lib/auth';
import { saveArquivo } from '@/lib/arquivos-db';

export const dynamic = 'force-dynamic';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/jpg'];
const ALLOWED_DOCUMENT_TYPES = ['application/pdf', 'application/epub+zip'];
const MAX_FILE_SIZE = 6 * 1024 * 1024; // 6 MB

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get('content-type') || '';
    if (!contentType.includes('multipart/form-data')) {
      return NextResponse.json(
        { error: 'Envie o arquivo via multipart/form-data. Upload direto para Blob foi desativado.' },
        { status: 400 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'Nenhum arquivo enviado' }, { status: 400 });
    }

    const rawMimeType = (file.type || '').toLowerCase();
    const lowerName = (file.name || '').toLowerCase();
    const isMissingOrGenericMime = !rawMimeType || rawMimeType === 'application/octet-stream';
    const imageMimeByExtension: Array<[RegExp, string]> = [
      [/\.jpe?g$/, 'image/jpeg'],
      [/\.png$/, 'image/png'],
      [/\.webp$/, 'image/webp'],
      [/\.gif$/, 'image/gif'],
    ];
    const matchedImageMime = isMissingOrGenericMime
      ? imageMimeByExtension.find(([pattern]) => pattern.test(lowerName))?.[1]
      : undefined;
    const isEpubByExtension = lowerName.endsWith('.epub') && (isMissingOrGenericMime || rawMimeType === 'application/epub+zip');
    const mimeType = isEpubByExtension ? 'application/epub+zip' : (matchedImageMime || rawMimeType);
    const isImage = ALLOWED_IMAGE_TYPES.includes(mimeType);
    const isDocument = ALLOWED_DOCUMENT_TYPES.includes(mimeType);

    if (!isImage && !isDocument) {
      return NextResponse.json(
        { error: 'Tipo não permitido. Áudio e vídeo não são aceitos; envie apenas imagens (JPG, PNG, WebP, GIF), PDF ou EPUB.' },
        { status: 400 }
      );
    }

    if (!isImage) {
      try {
        await requireAdminOrColaboradora(request);
      } catch (error) {
        if (isAuthError(error)) return NextResponse.json({ error: error.message }, { status: error.status });
        throw error;
      }
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'Arquivo muito grande. O limite máximo é de 6 MB.' },
        { status: 400 }
      );
    }

    const extensions: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif',
      'application/pdf': 'pdf',
      'application/epub+zip': 'epub',
    };
    const ext = extensions[mimeType] || 'bin';
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { url } = await saveArquivo({
      nome: safeName,
      mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
      dados: buffer,
    });

    return NextResponse.json({ url }, { status: 201 });
  } catch (err: any) {
    console.error('Erro POST /api/upload:', err);
    return NextResponse.json({ error: 'Erro ao salvar arquivo no banco de dados.' }, { status: 500 });
  }
}
