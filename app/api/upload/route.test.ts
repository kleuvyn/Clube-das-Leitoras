import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns } from 'drizzle-orm';
import { colaboradoras } from '@/lib/db/schema';

test('uploads save to Turso, reject audio/video and >6MB, and serve via /api/arquivos/[id]', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'clube-upload-test-'));
  const databasePath = join(directory, 'test.db');

  const previous = {
    databaseUrl: process.env.TURSO_DATABASE_URL,
    writeUrl: process.env.TURSO_WRITE_URL,
    sessionSecret: process.env.SESSION_SECRET,
  };
  process.env.TURSO_DATABASE_URL = `file:${databasePath}`;
  process.env.TURSO_WRITE_URL = `file:${databasePath}`;
  process.env.SESSION_SECRET = 'test-session-secret-for-isolated-upload-only';
  const setup = createClient({ url: `file:${databasePath}` });

  try {
    const columns = Object.values(getTableColumns(colaboradoras)).map((column) =>
      `"${column.name}" ${column.dataType === 'number' || column.dataType === 'boolean' || column.dataType === 'date' ? 'INTEGER' : 'TEXT'}`).join(', ');
    await setup.execute(`CREATE TABLE colaboradoras (${columns})`);
    await setup.execute("INSERT INTO colaboradoras (id, email, role, active) VALUES ('admin', 'admin@example.test', 'admin', 1), ('leitora', 'leitora@example.test', 'leitora', 1)");

    const { POST } = await import('./route');
    const { GET } = await import('../arquivos/[id]/route');
    const { createSessionToken } = await import('@/lib/session-token');

    const uploadForm = (file: File, cookie = '') => {
      const body = new FormData();
      body.append('file', file);
      return POST(new Request('http://localhost/api/upload', {
        method: 'POST',
        headers: cookie ? { cookie } : undefined,
        body,
      }));
    };

    // Rejeita áudio e vídeo
    const audioRes = await uploadForm(new File(['audio'], 'som.mp3', { type: 'audio/mpeg' }));
    assert.equal(audioRes.status, 400);
    assert.match((await audioRes.json()).error, /Áudio e vídeo não são aceitos/);

    const videoRes = await uploadForm(new File(['video'], 'clip.mp4', { type: 'video/mp4' }));
    assert.equal(videoRes.status, 400);
    assert.match((await videoRes.json()).error, /Áudio e vídeo não são aceitos/);

    // Rejeita arquivo maior que 6 MB
    const bigBuffer = new Uint8Array(6 * 1024 * 1024 + 1);
    const bigRes = await uploadForm(new File([bigBuffer], 'grande.png', { type: 'image/png' }));
    assert.equal(bigRes.status, 400);
    assert.match((await bigRes.json()).error, /6 MB/);

    // PDF exige admin/colaboradora
    const pdfFile = new File(['%PDF-1.4'], 'doc.pdf', { type: 'application/pdf' });
    const deniedPdf = await uploadForm(pdfFile);
    assert.equal(deniedPdf.status, 401);

    const memberToken = createSessionToken({ id: 'leitora', email: 'leitora@example.test', role: 'leitora' });
    const forbiddenPdf = await uploadForm(pdfFile, `clube-sessao=${memberToken}`);
    assert.equal(forbiddenPdf.status, 403);

    const adminToken = createSessionToken({ id: 'admin', email: 'admin@example.test', role: 'admin' });
    const adminPdf = await uploadForm(pdfFile, `clube-admin-token=${adminToken}`);
    assert.equal(adminPdf.status, 201);

    const epubFile = new File(['PK\x03\x04'], 'livro.epub', { type: 'application/epub+zip' });
    const deniedEpub = await uploadForm(epubFile);
    assert.equal(deniedEpub.status, 401);

    const adminEpub = await uploadForm(epubFile, `clube-admin-token=${adminToken}`);
    assert.equal(adminEpub.status, 201);

    // Upload válido de imagem salva no Turso e serve em /api/arquivos/[id]
    const payload = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const uploaded = await uploadForm(new File([payload], 'cover.png', { type: 'image/png' }));
    assert.equal(uploaded.status, 201);
    const { url } = await uploaded.json();
    assert.match(url, /^\/api\/arquivos\/[0-9a-f-]+$/i);

    const id = url.split('/').pop()!;
    const served = await GET(new Request(`http://localhost${url}`), { params: Promise.resolve({ id }) });
    assert.equal(served.status, 200);
    assert.equal(served.headers.get('content-type'), 'image/png');
    assert.match(served.headers.get('cache-control') || '', /immutable/);
    const servedBytes = new Uint8Array(await served.arrayBuffer());
    assert.deepEqual(servedBytes, payload);

    const database = await import('@/lib/db');
    database.client.close();
    database.writeClient.close();
  } finally {
    for (const [key, value] of Object.entries({
      TURSO_DATABASE_URL: previous.databaseUrl,
      TURSO_WRITE_URL: previous.writeUrl,
      SESSION_SECRET: previous.sessionSecret,
    })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    setup.close();
    await rm(databasePath, { force: true });
    await rm(`${databasePath}-wal`, { force: true });
    await rm(`${databasePath}-shm`, { force: true });
    await rmdir(directory);
  }
});
