import 'next/dist/server/node-environment-baseline';
import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { hash } from 'bcryptjs';
import { getTableColumns } from 'drizzle-orm';
import { NextRequest } from 'next/server';
import { createRequestStoreForAPI } from 'next/dist/server/async-storage/request-store';
import { createWorkStore } from 'next/dist/server/async-storage/work-store';
import { workAsyncStorage } from 'next/dist/server/app-render/work-async-storage.external';
import { workUnitAsyncStorage } from 'next/dist/server/app-render/work-unit-async-storage.external';
import { colaboradoras } from '@/lib/db/schema';
import { SESSION_DURATION_SECONDS, verifySessionToken } from '@/lib/session-token';

test('login mantém os cookies do celular ou usa cookies de sessão conforme a opção', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2027-01-02T12:00:00Z') });
  const dir = await mkdtemp(join(tmpdir(), 'clube-login-persistencia-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.SESSION_SECRET = 'test-session-secret-for-isolated-route-tests-only';
  const setup = createClient({ url });

  try {
    const columns = Object.values(getTableColumns(colaboradoras))
      .map((column) => `"${column.name}" ${column.dataType === 'number' || column.dataType === 'boolean' || column.dataType === 'date' ? 'INTEGER' : 'TEXT'}${column.primary ? ' PRIMARY KEY' : ''}`);
    await setup.execute(`CREATE TABLE colaboradoras (${columns.join(', ')})`);
    await setup.execute({
      sql: 'INSERT INTO colaboradoras (id, email, password, name, role, active, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      args: ['reader', 'reader@example.test', await hash('senha-de-teste', 4), 'Leitora', 'leitora', 1, 'ativa'],
    });

    const { POST } = await import('./route');
    for (const manterConectada of [true, false, undefined]) {
      const request = new NextRequest('http://localhost/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'reader@example.test', password: 'senha-de-teste', manterConectada }),
      });
      const store = createRequestStoreForAPI(
        request, { pathname: '/api/auth/login' },
        { tags: [], expirationsByCacheKind: new Map() }, undefined, undefined,
      );
      const workStore = createWorkStore({
        page: '/api/auth/login/route',
        buildId: 'test',
        deploymentId: 'test',
        previouslyRevalidatedTags: [],
        renderOpts: {
          cacheComponents: false,
          experimental: { authInterrupts: false },
          supportsDynamicResponse: true,
          waitUntil: undefined,
          onClose: () => {},
          onAfterTaskError: undefined,
        },
      });
      const response = await workAsyncStorage.run(workStore, () =>
        workUnitAsyncStorage.run(store, () => POST(request)),
      );
      assert.equal(response.status, 200);
      const session = store.mutableCookies.get('clube-sessao');
      const email = store.mutableCookies.get('clube-user-email');
      const name = store.mutableCookies.get('clube-user-name');
      assert.ok(session && email && name);
      assert.equal(verifySessionToken(session.value)?.id, 'reader');
      assert.equal(session.httpOnly, true);
      assert.equal(session.maxAge, manterConectada === false ? undefined : SESSION_DURATION_SECONDS);
      assert.equal(email.maxAge, manterConectada === true ? SESSION_DURATION_SECONDS : undefined);
      assert.equal(name.maxAge, manterConectada === true ? SESSION_DURATION_SECONDS : undefined);
    }

    const { POST: logout } = await import('../logout/route');
    const response = await logout();
    for (const name of ['clube-sessao', 'clube-admin-token', 'clube-user-email', 'clube-user-name']) {
      assert.equal(response.cookies.get(name)?.value, '');
      assert.equal(new Date(response.cookies.get(name)?.expires ?? NaN).getTime(), 0);
    }

    const database = await import('@/lib/db');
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
