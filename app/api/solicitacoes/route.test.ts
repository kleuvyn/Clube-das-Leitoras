import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns } from 'drizzle-orm';
import { colaboradoras, solicitacoes } from '@/lib/db/schema';

test('aprova e disponibiliza a carteirinha mesmo sem serviço de e-mail configurado', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'clube-carteirinha-test-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.SESSION_SECRET = 'test-session-secret-for-isolated-route-tests-only';
  process.env.BREVO_API_KEY = '';
  process.env.RESEND_API_KEY = '';
  process.env.NEXT_PUBLIC_SITE_URL = 'https://example.test';
  const setup = createClient({ url });

  try {
    await setup.execute(`CREATE TABLE colaboradoras (
      id TEXT PRIMARY KEY, email TEXT, password TEXT, name TEXT, avatar_url TEXT,
      carteirinha_url TEXT, conchinhas INTEGER, role TEXT, must_change_password INTEGER,
      active INTEGER, status TEXT, phone TEXT, birthdate INTEGER, tempo_clube TEXT,
      endereco_completo TEXT, carta_mimo INTEGER, envios_realizados INTEGER,
      ultima_interacao INTEGER, gdpr_consentido INTEGER, gdpr_consentido_em INTEGER,
      gdpr_consentimento_versao TEXT, gdpr_consentimento_finalidade TEXT,
      temp_password_expires_at INTEGER, created_at INTEGER, last_login INTEGER
    )`);
    const requestColumns = Object.values(getTableColumns(solicitacoes))
      .map((column) => `"${column.name}" ${column.dataType === 'date' ? 'INTEGER' : 'TEXT'}`);
    await setup.execute(`CREATE TABLE solicitacoes (${requestColumns.join(', ')})`);
    await setup.execute(`CREATE TABLE carteirinhas (
      id TEXT PRIMARY KEY, solicitacao_id TEXT, colaboradora_id TEXT, url TEXT, created_at INTEGER
    )`);
    await setup.execute({
      sql: 'INSERT INTO colaboradoras (id, email, name, role, active, status) VALUES (?, ?, ?, ?, ?, ?)',
      args: ['admin', 'admin@example.test', 'Admin', 'admin', 1, 'ativa'],
    });
    await setup.execute({
      sql: 'INSERT INTO colaboradoras (id, email, name, role, active, status, phone) VALUES (?, ?, ?, ?, ?, ?, ?)',
      args: ['member', 'member@example.test', 'Leitora', 'leitora', 1, 'ativa', '61999990000'],
    });
    await setup.execute({
      sql: 'INSERT INTO solicitacoes (id, tipo, nome, email, whatsapp, foto_url, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      args: ['card-request', 'carteirinha', 'Leitora', 'member@example.test', '61999990000', 'https://example.test/photo.jpg', 'pendente'],
    });

    const { createSessionToken } = await import('@/lib/session-token');
    const { PATCH } = await import('./route');
    const response = await PATCH(new Request('http://localhost/api/solicitacoes', {
      method: 'PATCH',
      headers: {
        cookie: `clube-sessao=${createSessionToken({ id: 'admin', email: 'admin@example.test', role: 'admin' })}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ id: 'card-request', status: 'aprovada' }),
    }));

    assert.equal(response.status, 200);
    assert.equal((await setup.execute("SELECT status FROM solicitacoes WHERE id = 'card-request'")).rows[0].status, 'aprovada');
    assert.equal((await setup.execute("SELECT carteirinha_url FROM solicitacoes WHERE id = 'card-request'")).rows[0].carteirinha_url, 'https://example.test/carteirinha');
    assert.equal((await setup.execute("SELECT carteirinha_url FROM colaboradoras WHERE id = 'member'")).rows[0].carteirinha_url, 'https://example.test/carteirinha');
    assert.equal((await setup.execute("SELECT COUNT(*) AS count FROM carteirinhas WHERE solicitacao_id = 'card-request'")).rows[0].count, 1);

    const { POST } = await import('./route');
    await setup.execute({
      sql: 'INSERT INTO colaboradoras (id, email, name, role, active, status, phone) VALUES (?, ?, ?, ?, ?, ?, ?)',
      args: ['member-auto', 'auto@example.test', 'Leitora Auto', 'leitora', 1, 'ativa', '61988880000'],
    });
    const autoResponse = await POST(new Request('http://localhost/api/solicitacoes', {
      method: 'POST',
      headers: {
        cookie: `clube-sessao=${createSessionToken({ id: 'member-auto', email: 'auto@example.test', role: 'leitora' })}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        tipo: 'carteirinha',
        nome: 'Leitora Auto',
        email: 'auto@example.test',
        whatsapp: '61988880000',
        fotoUrl: 'https://example.test/auto.jpg',
      }),
    }));
    const autoBody = await autoResponse.json();
    assert.equal(autoResponse.status, 201);
    assert.equal(autoBody.autoApproved, true);
    assert.equal(autoBody.status, 'aprovada');
    assert.equal(autoBody.carteirinhaUrl, 'https://example.test/carteirinha');

    const autoReq = (await setup.execute("SELECT id, status, carteirinha_url, approved_at FROM solicitacoes WHERE email = 'auto@example.test'")).rows[0];
    assert.equal(autoReq.status, 'aprovada');
    assert.equal(autoReq.carteirinha_url, 'https://example.test/carteirinha');
    assert.ok(autoReq.approved_at);
    assert.equal((await setup.execute({ sql: 'SELECT COUNT(*) AS count FROM carteirinhas WHERE solicitacao_id = ?', args: [autoReq.id] })).rows[0].count, 1);
    assert.equal((await setup.execute("SELECT carteirinha_url FROM colaboradoras WHERE id = 'member-auto'")).rows[0].carteirinha_url, 'https://example.test/carteirinha');
    assert.equal((await setup.execute("SELECT avatar_url FROM colaboradoras WHERE id = 'member-auto'")).rows[0].avatar_url, 'https://example.test/auto.jpg');

    // Pedido sem sessão autenticada correspondente deve permanecer pendente
    await setup.execute({
      sql: 'INSERT INTO colaboradoras (id, email, name, role, active, status, phone) VALUES (?, ?, ?, ?, ?, ?, ?)',
      args: ['member-unauth', 'unauth@example.test', 'Leitora Sem Sessao', 'leitora', 1, 'ativa', '61977770000'],
    });
    const unauthResponse = await POST(new Request('http://localhost/api/solicitacoes', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        tipo: 'carteirinha',
        nome: 'Leitora Sem Sessao',
        email: 'unauth@example.test',
        whatsapp: '61977770000',
        fotoUrl: 'https://example.test/unauth.jpg',
      }),
    }));
    const unauthBody = await unauthResponse.json();
    assert.equal(unauthResponse.status, 201);
    assert.equal(unauthBody.autoApproved, undefined);
    const unauthReq = (await setup.execute("SELECT id, status, carteirinha_url FROM solicitacoes WHERE email = 'unauth@example.test'")).rows[0];
    assert.equal(unauthReq.status, 'pendente');
    assert.equal(unauthReq.carteirinha_url, null);
    assert.equal((await setup.execute({ sql: 'SELECT COUNT(*) AS count FROM carteirinhas WHERE solicitacao_id = ?', args: [unauthReq.id] })).rows[0].count, 0);
    assert.equal((await setup.execute("SELECT carteirinha_url FROM colaboradoras WHERE id = 'member-unauth'")).rows[0].carteirinha_url, null);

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
