import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns, type Table } from 'drizzle-orm';
import { colaboradoras, dicas } from '@/lib/db/schema';

test('POST /api/dicas notifica leitoras por e-mail apenas quando publicado pela admin principal (Gabi)', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'clube-dicas-notify-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  const prevBrevoKey = process.env.BREVO_API_KEY;

  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.SESSION_SECRET = 'test-session-secret-for-dicas-notify';
  process.env.BREVO_API_KEY = 'test-brevo-key';

  const setup = createClient({ url });
  const columns = (table: Table) => Object.values(getTableColumns(table)).map((column) =>
    `"${column.name}" ${column.dataType === 'number' || column.dataType === 'boolean' || column.dataType === 'date' ? 'INTEGER' : 'TEXT'}`).join(', ');

  const emailCalls: string[] = [];
  const fetchMock = t.mock.method(globalThis, 'fetch', async (input: unknown) => {
    emailCalls.push(String(input));
    return new Response(JSON.stringify({ messageId: 'msg-1' }), {
      status: 201,
      headers: { 'content-type': 'application/json' },
    });
  });

  try {
    await setup.execute(`CREATE TABLE colaboradoras (${columns(colaboradoras)})`);
    await setup.execute('CREATE UNIQUE INDEX dicas_colaboradora_id ON colaboradoras (id)');
    await setup.execute(`CREATE TABLE dicas (${columns(dicas)})`);
    await setup.execute('CREATE UNIQUE INDEX dicas_id ON dicas (id)');
    await setup.execute(`
      INSERT INTO colaboradoras (id, name, email, role, active) VALUES
        ('leitora-1', 'Leitora Comum', 'leitora@example.test', 'leitora', 1),
        ('admin-secundaria', 'Outra Admin', 'outra-admin@example.test', 'admin', 1),
        ('admin-gabi', 'Gabi Admin', 'clubedasleitorasbsb@gmail.com', 'admin', 1)
    `);

    const { createSessionToken } = await import('@/lib/session-token');
    const { POST } = await import('./route');

    const leitoraToken = createSessionToken({ id: 'leitora-1', email: 'leitora@example.test', role: 'leitora' });
    const resLeitora = await POST(new Request('http://localhost/api/dicas', {
      method: 'POST',
      headers: {
        cookie: `clube-sessao=${leitoraToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        categoria: 'Resenha de Livro',
        titulo: 'Post da leitora',
        descricao: 'Resumo do post da leitora',
      }),
    }));
    assert.equal(resLeitora.status, 201);
    const dataLeitora = await resLeitora.json();
    assert.equal(dataLeitora.notificationSent, false);
    assert.equal(emailCalls.length, 0);

    const outraAdminToken = createSessionToken({ id: 'admin-secundaria', email: 'outra-admin@example.test', role: 'admin' });
    const resOutraAdmin = await POST(new Request('http://localhost/api/dicas', {
      method: 'POST',
      headers: {
        cookie: `clube-admin-token=${outraAdminToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        categoria: 'Resenha de Livro',
        titulo: 'Post de outra admin',
        descricao: 'Resumo do post de outra admin',
      }),
    }));
    assert.equal(resOutraAdmin.status, 201);
    const dataOutraAdmin = await resOutraAdmin.json();
    assert.equal(dataOutraAdmin.notificationSent, false);
    assert.equal(emailCalls.length, 0);

    const gabiToken = createSessionToken({ id: 'admin-gabi', email: 'clubedasleitorasbsb@gmail.com', role: 'admin' });
    const resGabi = await POST(new Request('http://localhost/api/dicas', {
      method: 'POST',
      headers: {
        cookie: `clube-admin-token=${gabiToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        categoria: 'Resenha de Livro',
        titulo: 'Post da Gabi Admin',
        descricao: 'Resumo do post da admin',
      }),
    }));
    assert.equal(resGabi.status, 201);
    const dataGabi = await resGabi.json();
    assert.equal(dataGabi.notificationSent, true);
    assert.ok(emailCalls.length > 0);
  } finally {
    fetchMock.mock.restore();
    if (prevBrevoKey === undefined) {
      delete process.env.BREVO_API_KEY;
    } else {
      process.env.BREVO_API_KEY = prevBrevoKey;
    }
    setup.close();
    await rm(path, { force: true });
    await rmdir(dir);
  }
});
