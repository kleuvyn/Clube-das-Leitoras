import { NextResponse } from 'next/server';
import { isAuthError, requireAdminOrColaboradora } from '@/lib/auth';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';

export const dynamic = 'force-dynamic';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/jpg'];
const ALLOWED_DOCUMENT_TYPES = ['application/pdf'];
const ALLOWED_AUDIO_TYPES = ['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/ogg', 'audio/webm', 'audio/x-wav', 'audio/x-m4a', 'audio/aac'];
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;
const MAX_AUDIO_SIZE = 150 * 1024 * 1024;

export async function POST(request: Request) {
  // Vercel Blob client-side upload: o cliente envia JSON com eventos de handshake/conclusão
  const contentType = request.headers.get('content-type') || '';
  if (process.env.BLOB_READ_WRITE_TOKEN && contentType.includes('application/json')) {
    try {
      const { handleUpload } = await import('@vercel/blob/client');
      const body = await request.json();
      const response = await handleUpload({
        body,
        request,
        onBeforeGenerateToken: async (pathname) => {
          if (pathname.startsWith('audios/')) {
            await requireAdminOrColaboradora(request);
            return { allowedContentTypes: ALLOWED_AUDIO_TYPES, maximumSizeInBytes: MAX_AUDIO_SIZE, addRandomSuffix: true };
          }
          return { allowedContentTypes: ALLOWED_IMAGE_TYPES, maximumSizeInBytes: MAX_IMAGE_SIZE, addRandomSuffix: true };
        },
        onUploadCompleted: async ({ blob }) => {
          console.log('Upload concluído:', blob.url);
        },
      });
      return NextResponse.json(response);
    } catch (err) {
      if (isAuthError(err)) return NextResponse.json({ error: err.message }, { status: err.status });
      console.error('Erro handleUpload Blob:', err);
      return NextResponse.json({ error: 'Erro no upload (Blob)' }, { status: 500 });
    }
  }

  // Upload por FormData: local dev (sem Blob) ou fallback server-side
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'Nenhum arquivo enviado' }, { status: 400 });
    }

    const isAudio = ALLOWED_AUDIO_TYPES.includes(file.type);
    const isImage = ALLOWED_IMAGE_TYPES.includes(file.type);
    const isDocument = ALLOWED_DOCUMENT_TYPES.includes(file.type);

    if (!isImage && !isAudio && !isDocument) {
      return NextResponse.json({ error: 'Tipo não permitido. Use JPG/PNG/WebP para imagens, PDF para documentos ou MP3/M4A/WAV para áudio.' }, { status: 400 });
    }

    if (!isImage) {
      try {
        await requireAdminOrColaboradora(request);
      } catch (error) {
        if (isAuthError(error)) return NextResponse.json({ error: error.message }, { status: error.status });
        throw error;
      }
    }

    const maxSize = isAudio ? MAX_AUDIO_SIZE : isDocument ? MAX_DOCUMENT_SIZE : MAX_IMAGE_SIZE;
    if (file.size > maxSize) {
      return NextResponse.json({ error: isAudio ? 'Áudio muito grande. Máximo 150 MB.' : isDocument ? 'PDF muito grande. Máximo 10 MB.' : 'Imagem muito grande. Máximo 10 MB.' }, { status: 400 });
    }

    const extensions: Record<string, string> = {
      'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
      'application/pdf': 'pdf', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/wav': 'wav',
      'audio/ogg': 'ogg', 'audio/webm': 'webm', 'audio/x-wav': 'wav', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac',
    };
    const ext = extensions[file.type];
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    // Vercel Blob server-side (para arquivos menores via FormData, quando o token está disponível)
    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const { put, BlobAccessError } = await import('@vercel/blob');
      try {
        const blob = await put(safeName, file, {
          access: 'public',
          contentType: file.type,
        });
        return NextResponse.json({ url: blob.url }, { status: 201 });
      } catch (error) {
        if (error instanceof BlobAccessError) {
          console.error('Erro de acesso ao Vercel Blob:', error);
          return NextResponse.json(
            { error: 'O armazenamento recusou o acesso. Verifique o token e as permissões do Vercel Blob.' },
            { status: 503 }
          );
        }
        throw error;
      }
    }

    // Fallback: sistema de arquivos local (apenas em desenvolvimento)
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
    await mkdir(uploadsDir, { recursive: true });
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(path.join(uploadsDir, safeName), buffer);

    return NextResponse.json({ url: `/uploads/${safeName}` }, { status: 201 });
  } catch (err: any) {
    console.error('Erro POST /api/upload:', err);
    const msg = process.env.BLOB_READ_WRITE_TOKEN
      ? 'Erro ao salvar arquivo no Blob Storage.'
      : 'Erro ao salvar arquivo. Configure o Vercel Blob Storage (BLOB_READ_WRITE_TOKEN) para uploads em produção.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
