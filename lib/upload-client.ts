'use client';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/jpg'];
const ALLOWED_DOCUMENT_TYPES = ['application/pdf', 'application/epub+zip'];
const MAX_FILE_SIZE = 6 * 1024 * 1024; // 6 MB
const COMPRESS_THRESHOLD = 1.5 * 1024 * 1024; // Comprime imagens maiores para caber com folga no limite da Vercel

async function compressImageIfNeeded(file: File): Promise<File> {
  if (
    file.size <= COMPRESS_THRESHOLD ||
    file.type === 'image/gif' ||
    typeof document === 'undefined'
  ) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1920;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, '');
          resolve(new File([blob], `${baseName}.webp`, { type: 'image/webp' }));
        },
        'image/webp',
        0.82
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

/**
 * Faz upload de imagem, PDF ou EPUB para o servidor (armazenado no Turso).
 */
export async function uploadFile(file: File): Promise<string> {
  if (file.type.startsWith('audio/') || file.type.startsWith('video/')) {
    throw new Error('Upload de áudio e vídeo não é permitido. Envie apenas imagens (JPG, PNG, WebP, GIF), PDF ou EPUB.');
  }

  const isImage = ALLOWED_IMAGE_TYPES.includes(file.type) || /\.(jpe?g|png|webp|gif)$/i.test(file.name);
  const isDocument = ALLOWED_DOCUMENT_TYPES.includes(file.type) || /\.(pdf|epub)$/i.test(file.name);

  if (!isImage && !isDocument) {
    throw new Error('Tipo de arquivo não suportado. Use JPG, PNG, WebP, GIF, PDF ou EPUB.');
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error('Arquivo muito grande. O limite máximo é de 6 MB.');
  }

  const preparedFile = isImage ? await compressImageIfNeeded(file) : file;

  const formData = new FormData();
  formData.append('file', preparedFile);

  const res = await fetch('/api/upload', {
    method: 'POST',
    credentials: 'include',
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Erro ao enviar arquivo.');
  }

  return data.url;
}

/**
 * Upload direto de áudio/vídeo desativado; orienta o uso de link externo.
 */
export async function uploadAudio(_file: File): Promise<string> {
  throw new Error(
    'Upload de áudio e vídeo está desativado. Cole a URL do Spotify, YouTube ou Google Drive no campo de link abaixo.'
  );
}

