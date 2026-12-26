import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { NextRequest } from 'next/server';

test('legacy page URLs redirect while private pages and APIs stay protected', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'clube-routes-test-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.SESSION_SECRET = 'test-session-secret-for-isolated-route-tests-only';
  const setup = createClient({ url });

  try {
    await setup.execute('CREATE TABLE colaboradoras (id TEXT, email TEXT, active INTEGER)');
    await setup.execute("INSERT INTO colaboradoras VALUES ('active', 'active@example.test', 1), ('inactive', 'inactive@example.test', 0)");
    const { createSessionToken } = await import('./lib/session-token');
    const { proxy } = await import('./proxy');
    const token = (id: string) => createSessionToken({ id, email: `${id}@example.test`, role: 'admin' });
    const request = (pathname: string, id = 'active') => new NextRequest(`http://localhost${pathname}`, {
      headers: { cookie: `clube-admin-token=${token(id)}` },
    });

    for (const [oldPath, newPath] of [
      ['/dicas/123?origem=menu', '/a-gente-falou-na-roda/123?origem=menu'],
      ['/livro-do-mes', '/livros-do-mes'],
      ['/parcerias', '/nossas-parcerias'],
      ['/sorteios', '/eu-vou-ganhar'],
      ['/roda-vozes', '/quero-falar-na-roda'],
      ['/rodaonline', '/roda-on-line'],
      ['/votacao', '/o-livro-deste-mes-sera'],
      ['/admin/cronograma/eventos', '/admin/eventos'],
      ['/admin/livro-do-mes', '/admin/livros-do-mes'],
      ['/admin/dicas', '/admin/a-gente-falou-na-roda'],
      ['/admin/parcerias', '/admin/nossas-parcerias'],
      ['/admin/sorteios', '/admin/eu-vou-ganhar'],
      ['/admin/roda-vozes', '/admin/quero-falar-na-roda'],
      ['/admin/rodaonline', '/admin/roda-on-line'],
      ['/admin/votacao', '/admin/o-livro-deste-mes-sera'],
      ['/folhasliterarias', '/paginas-literarias'],
      ['/paginasliterarias', '/paginas-literarias'],
      ['/usuario', '/meu-perfil'],
    ]) {
      const response = await proxy(request(oldPath));
      assert.equal(response.status, 308);
      assert.equal(response.headers.get('location'), `http://localhost${newPath}`);
    }

    assert.equal((await proxy(request('/roda-on-line'))).headers.get('x-middleware-next'), '1');
    assert.equal((await proxy(request('/roda-on-line', 'inactive'))).status, 307);
    assert.equal((await proxy(request('/api/rodaonline', 'inactive'))).status, 401);
    assert.equal((await proxy(request('/api/votacao', 'inactive'))).status, 401);
    const database = await import('./lib/db');
    database.client.close();
    database.writeClient.close();
  } finally {
    setup.close();
    await rm(path, { force: true });
    await rm(`${path}-wal`, { force: true });
    await rm(`${path}-shm`, { force: true });
    await rmdir(dir);
  }
});
