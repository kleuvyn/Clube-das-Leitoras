import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { NextRequest } from 'next/server';

test('legacy page URLs redirect while private pages and APIs stay protected', async () => {
  const clock = test.mock.method(Date, 'now', () => Date.parse('2027-01-02T03:00:00Z'));
  const dir = await mkdtemp(join(tmpdir(), 'clube-routes-test-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.SESSION_SECRET = 'test-session-secret-for-isolated-route-tests-only';
  const setup = createClient({ url });

  try {
    await setup.execute('CREATE TABLE colaboradoras (id TEXT, email TEXT, active INTEGER, role TEXT, status TEXT)');
    await setup.execute("INSERT INTO colaboradoras VALUES ('active', 'active@example.test', 1, 'admin', 'ativa'), ('inactive', 'inactive@example.test', 0, 'admin', 'ativa'), ('revoked', 'revoked@example.test', 1, 'leitora', 'ativa'), ('blocked', 'blocked@example.test', 1, 'admin', 'bloqueada'), ('deleted', 'deleted@example.test', 1, 'admin', 'excluida')");
    const { createSessionToken } = await import('./lib/session-token');
    const { proxy } = await import('./proxy');
    const token = (id: string) => createSessionToken({ id, email: `${id}@example.test`, role: 'admin' });
    const request = (pathname: string, id = 'active') => new NextRequest(`http://localhost${pathname}`, {
      headers: { cookie: `clube-admin-token=${token(id)}` },
    });

    clock.mock.mockImplementation(() => Date.parse('2027-01-01T02:59:59Z'));
    for (const id of ['revoked', 'inactive']) {
      assert.match(await (await proxy(request('/', id))).text(), /Voltamos em/);
      assert.equal((await proxy(request('/api/eventos', id))).status, 503);
    }
    const memberToken = createSessionToken({ id: 'revoked', email: 'revoked@example.test', role: 'leitora' });
    const memberRequest = new NextRequest('http://localhost/nova-senha', {
      headers: { cookie: `clube-sessao=${memberToken}` },
    });
    assert.match(await (await proxy(memberRequest)).text(), /Voltamos em/);
    assert.equal((await proxy(request('/'))).headers.get('x-middleware-next'), '1');
    assert.equal((await proxy(new NextRequest('http://localhost/login'))).headers.get('x-middleware-next'), '1');
    assert.match(await (await proxy(new NextRequest('http://localhost/'))).text(), /Voltamos em/);
    clock.mock.mockImplementation(() => Date.parse('2027-01-01T03:00:00Z'));
    assert.equal((await proxy(new NextRequest('http://localhost/'))).headers.get('x-middleware-next'), '1');
    assert.equal((await proxy(request('/admin', 'revoked'))).status, 307);
    assert.equal((await proxy(request('/admin', 'active'))).headers.get('x-middleware-next'), '1');
    assert.equal((await proxy(request('/admin', 'active'))).headers.get('x-robots-tag'), 'noindex, nofollow');
    assert.equal((await proxy(new NextRequest('http://localhost/login'))).headers.get('x-robots-tag'), 'noindex, nofollow');
    for (const path of ['/leitura/lobos', '/admin/leitura']) {
      const response = await proxy(request(path));
      assert.equal(response.status, 307);
      assert.equal(response.headers.get('location'), 'http://localhost/');
    }
    for (const path of ['/api/leitura', '/api/leitura/reflexoes']) {
      assert.equal((await proxy(request(path))).status, 404);
      const post = new NextRequest(`http://localhost${path}`, {
        method: 'POST',
        headers: { cookie: `clube-admin-token=${token('active')}` },
      });
      assert.equal((await proxy(post)).status, 404);
    }
    assert.equal((await proxy(request('/leitura/lobos-2'))).status, 307);
    assert.equal((await proxy(request('/api/leitura-extra'))).headers.get('x-middleware-next'), '1');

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
    for (const id of ['blocked', 'deleted']) {
      assert.equal((await proxy(request('/admin', id))).status, 307);
      assert.equal((await proxy(request('/roda-on-line', id))).status, 307);
      assert.equal((await proxy(request('/api/rodaonline', id))).status, 401);
    }
    const database = await import('./lib/db');
    database.client.close();
    database.writeClient.close();
  } finally {
    setup.close();
    await rm(path, { force: true });
    await rm(`${path}-wal`, { force: true });
    await rm(`${path}-shm`, { force: true });
    await rmdir(dir);
    clock.mock.restore();
  }
});
