import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns } from 'drizzle-orm';
import { getPayloadFromClientToken } from '@vercel/blob/client';
import { colaboradoras } from '@/lib/db/schema';

test('image uploads report denied Blob access and allow successful uploads', async () => {
  let denyAccess = true;
  const server = createServer((request, response) => {
    request.resume();
    response.setHeader('content-type', 'application/json');
    if (denyAccess) {
      response.writeHead(403);
      response.end(JSON.stringify({ error: { code: 'forbidden' } }));
    } else {
      response.writeHead(200);
      response.end(JSON.stringify({ url: 'https://example.test/cover.png' }));
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const directory = await mkdtemp(join(tmpdir(), 'clube-upload-test-'));
  const databasePath = join(directory, 'test.db');

  const previous = {
    blobToken: process.env.BLOB_READ_WRITE_TOKEN,
    blobUrl: process.env.VERCEL_BLOB_API_URL,
    databaseUrl: process.env.TURSO_DATABASE_URL,
    writeUrl: process.env.TURSO_WRITE_URL,
    sessionSecret: process.env.SESSION_SECRET,
  };
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_test_fake';
  process.env.VERCEL_BLOB_API_URL = `http://127.0.0.1:${address.port}`;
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
    const { createSessionToken } = await import('@/lib/session-token');
    const tokenRequest = (pathname: string, cookie: string) => POST(new Request('http://localhost/api/upload', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ type: 'blob.generate-client-token', payload: { pathname, multipart: false } }),
    }));
    const deniedAudio = await tokenRequest('audios/audio.mp3', 'clube-sessao=invalido');
    assert.equal(deniedAudio.status, 401);
    const memberToken = createSessionToken({ id: 'leitora', email: 'leitora@example.test', role: 'leitora' });
    assert.equal((await tokenRequest('audios/audio.mp3', `clube-sessao=${memberToken}`)).status, 403);
    const imageToken = await tokenRequest('imagem.png', '');
    assert.equal(imageToken.status, 200);
    const imagePolicy = getPayloadFromClientToken((await imageToken.json()).clientToken);
    assert.equal(imagePolicy.maximumSizeInBytes, 10 * 1024 * 1024);
    assert.ok(imagePolicy.allowedContentTypes?.includes('image/png'));
    assert.ok(!imagePolicy.allowedContentTypes?.includes('audio/mpeg'));
    const adminToken = createSessionToken({ id: 'admin', email: 'admin@example.test', role: 'admin' });
    const audioToken = await tokenRequest('audios/audio.mp3', `clube-admin-token=${adminToken}`);
    assert.equal(audioToken.status, 200);
    const audioPolicy = getPayloadFromClientToken((await audioToken.json()).clientToken);
    assert.equal(audioPolicy.maximumSizeInBytes, 150 * 1024 * 1024);
    assert.ok(audioPolicy.allowedContentTypes?.includes('audio/mpeg'));
    assert.ok(!audioPolicy.allowedContentTypes?.includes('image/png'));
    const upload = () => {
      const body = new FormData();
      body.append('file', new Blob(['image'], { type: 'image/png' }), 'cover.png');
      return POST(new Request('http://localhost/api/upload', { method: 'POST', body }));
    };

    const denied = await upload();
    assert.equal(denied.status, 503);
    assert.match((await denied.json()).error, /token e as permissões/);

    denyAccess = false;
    const uploaded = await upload();
    assert.equal(uploaded.status, 201);
    assert.equal((await uploaded.json()).url, 'https://example.test/cover.png');

    const database = await import('@/lib/db');
    database.client.close();
    database.writeClient.close();
  } finally {
    server.close();
    await once(server, 'close');
    for (const [key, value] of Object.entries({
      BLOB_READ_WRITE_TOKEN: previous.blobToken,
      VERCEL_BLOB_API_URL: previous.blobUrl,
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
