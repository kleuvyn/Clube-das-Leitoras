import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { getTableColumns } from 'drizzle-orm';
import { livroDoMes } from '@/lib/db/schema';
import type { EmailMessage } from '@/lib/email-client';

test('envia no horário correto e repete somente destinatárias com falha', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'clube-email-test-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.BREVO_API_KEY = 'test-only';
  const setup = createClient({ url });
  try {
    const columns = Object.values(getTableColumns(livroDoMes)).map((column) =>
      `"${column.name}" ${column.dataType === 'number' || column.dataType === 'boolean' || column.dataType === 'date' ? 'INTEGER' : 'TEXT'}`).join(', ');
    await setup.execute(`CREATE TABLE livro_do_mes (${columns})`);
    await setup.execute('CREATE TABLE colaboradoras (id TEXT, email TEXT, name TEXT, active INTEGER)');
    await setup.execute("INSERT INTO colaboradoras VALUES ('a', 'a@example.test', 'A', 1), ('b', 'b@example.test', 'B', 1), ('c', 'c@example.test', 'C', 0)");
    await setup.execute("INSERT INTO livro_do_mes (id, ano, num, mes, livro, autora, updated_at) VALUES ('jan', 2027, 1, 'Janeiro', 'Leitura de janeiro', 'Autora', 1)");
    const { enviarLivroDoMesSeDevido, pertenceAoMesAtual } = await import('./livro-mes-email');
    const emails: string[] = [];
    let falhar = true;
    const enviar = async (email: EmailMessage) => {
      emails.push(email.to);
      if (email.to === 'b@example.test' && falhar) throw new Error('falha simulada');
    };
    const antes = new Date('2027-01-01T11:59:59Z');
    const hora = new Date('2027-01-01T12:00:00Z');
    assert.equal(pertenceAoMesAtual({ ano: 2027, num: null, mes: 'Janeiro' }, hora), true);
    assert.deepEqual(await enviarLivroDoMesSeDevido(antes, enviar), { enviados: 0, falhas: 0 });
    assert.deepEqual(emails, []);
    assert.deepEqual(await enviarLivroDoMesSeDevido(hora, enviar), { enviados: 1, falhas: 1 });
    falhar = false;
    assert.deepEqual(await enviarLivroDoMesSeDevido(new Date('2027-01-02T12:00:00Z'), enviar), { enviados: 1, falhas: 0 });
    assert.deepEqual(emails, ['a@example.test', 'b@example.test', 'b@example.test']);
    assert.deepEqual(await enviarLivroDoMesSeDevido(hora, enviar), { enviados: 0, falhas: 0 });
    const fevereiro = new Date('2027-02-05T12:00:00Z');
    assert.deepEqual(await enviarLivroDoMesSeDevido(fevereiro, enviar), { enviados: 0, falhas: 0 });
    await setup.execute("INSERT INTO livro_do_mes (id, ano, num, mes, livro, autora, updated_at) VALUES ('fev', 2027, NULL, 'Fevereiro', 'Leitura de fevereiro', 'Autora', 2)");
    await Promise.all([enviarLivroDoMesSeDevido(fevereiro, enviar), enviarLivroDoMesSeDevido(fevereiro, enviar)]);
    assert.equal(emails.filter((email) => email === 'a@example.test').length, 2);
    assert.equal(emails.filter((email) => email === 'b@example.test').length, 3);
    await setup.execute({
      sql: "INSERT INTO livro_mes_notificacoes VALUES ('2027-02', 'interrompido@example.test', 'enviando', ?)",
      args: [Date.now() - 21 * 60 * 1000],
    });
    assert.deepEqual(await enviarLivroDoMesSeDevido(fevereiro, enviar), { enviados: 0, falhas: 1 });
    const cron = await import('@/app/api/cron/livro-do-mes/route');
    delete process.env.CRON_SECRET;
    assert.equal((await cron.GET(new Request('http://localhost/api/cron/livro-do-mes'))).status, 503);
    process.env.CRON_SECRET = 'test-secret';
    assert.equal((await cron.GET(new Request('http://localhost/api/cron/livro-do-mes'))).status, 401);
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
