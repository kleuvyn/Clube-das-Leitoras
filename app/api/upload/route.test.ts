import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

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
  };
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_test_fake';
  process.env.VERCEL_BLOB_API_URL = `http://127.0.0.1:${address.port}`;
  process.env.TURSO_DATABASE_URL = `file:${databasePath}`;
  process.env.TURSO_WRITE_URL = `file:${databasePath}`;

  try {
    const { POST } = await import('./route');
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
    })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await rm(databasePath, { force: true });
    await rm(`${databasePath}-wal`, { force: true });
    await rm(`${databasePath}-shm`, { force: true });
    await rmdir(directory);
  }
});
