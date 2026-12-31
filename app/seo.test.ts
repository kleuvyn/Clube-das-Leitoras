import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { renderToStaticMarkup } from 'react-dom/server';

test('sitemap, robots e publicação usam URLs públicas e metadados próprios', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'clube-seo-test-'));
  const path = join(dir, 'test.db');
  const url = `file:${path}`;
  process.env.TURSO_DATABASE_URL = url;
  process.env.TURSO_WRITE_URL = url;
  process.env.NEXT_PUBLIC_SITE_URL = 'https://example.test/';
  const setup = createClient({ url });
  try {
    await setup.execute(`CREATE TABLE dicas (
      id TEXT PRIMARY KEY, categoria TEXT, titulo TEXT NOT NULL, descricao TEXT NOT NULL,
      imagem TEXT, texto_completo TEXT, icon_name TEXT, autora_nome TEXT,
      curtidas INTEGER NOT NULL DEFAULT 0, created_at INTEGER
    )`);
    await setup.execute('CREATE TABLE dicas_curtidas (id TEXT PRIMARY KEY, dica_id TEXT, usuario_email TEXT, created_at INTEGER)');
    await setup.execute({
      sql: 'INSERT INTO dicas VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      args: ['post & 1', 'Leitura', 'Livro <especial>', 'Uma conversa sobre leitura.', '/capa.png', 'Texto completo da publicação.', 'BookOpen', 'Ana', 0, 1800000000],
    });

    const sitemap = await import('./sitemap.xml/route');
    const response = await sitemap.GET();
    assert.equal(response.status, 200);
    const xml = await response.text();
    assert.match(xml, /https:\/\/example\.test\/a-gente-falou-na-roda\/post%20%26%201/);
    assert.doesNotMatch(xml, /localhost|\/admin|\/login|\/resenhas|\/eventos|<lastmod>/);
    const robots = (await import('./robots')).default();
    assert.equal(robots.sitemap, 'https://example.test/sitemap.xml');

    const page = await import('./a-gente-falou-na-roda/[id]/page');
    const params = Promise.resolve({ id: 'post & 1' });
    const metadata = await page.generateMetadata({ params });
    assert.equal(metadata.title, 'Livro <especial>');
    assert.equal(metadata.alternates?.canonical, '/a-gente-falou-na-roda/post%20%26%201');
    assert.equal(metadata.openGraph?.description, 'Uma conversa sobre leitura.');
    const html = renderToStaticMarkup(await page.default({ params: Promise.resolve({ id: 'post & 1' }) }));
    assert.match(html, /Livro &lt;especial&gt;/);
    assert.match(html, /Texto completo da publicação/);
    assert.match(html, /\\u003cespecial>/);
    assert.deepEqual((await page.generateMetadata({ params: Promise.resolve({ id: 'inexistente' }) })).robots,
      { index: false, follow: false });

    await setup.execute(`INSERT INTO dicas (id, categoria, titulo, descricao, created_at) VALUES
      ('favorito-1', 'Livros Favoritos', 'Favorito 1', 'Resumo', 1800000001),
      ('favorito-2', 'Livros Favoritos', 'Favorito 2', 'Resumo', 1800000002),
      ('leituras', 'Leituras do Mês', 'Leituras', 'Resumo', 1800000003)`);
    const dicasApi = await import('./api/dicas/route');
    const categoria = encodeURIComponent('Livros Favoritos');
    const primeiraPagina = await dicasApi.GET(new Request(`https://example.test/api/dicas?page=1&limit=1&categoria=${categoria}`));
    const primeira = await primeiraPagina.json();
    assert.equal(primeira.pagination.total, 2);
    assert.equal(primeira.pagination.hasMore, true);
    assert.equal(primeira.data[0].id, 'favorito-2');
    assert.ok(primeira.categorias.some((item: { categoria: string; total: number }) =>
      item.categoria === 'Leituras do Mês' && item.total === 1));
    const segundaPagina = await dicasApi.GET(new Request(`https://example.test/api/dicas?page=2&limit=1&categoria=${categoria}`));
    const segunda = await segundaPagina.json();
    assert.equal(segunda.data[0].id, 'favorito-1');
    assert.equal(segunda.pagination.hasMore, false);

    for (const column of ['imagem', 'texto_completo', 'icon_name', 'autora_nome', 'curtidas']) {
      await setup.execute(`ALTER TABLE dicas DROP COLUMN ${column}`);
    }
    await setup.execute("INSERT INTO dicas (id, categoria, titulo, descricao, created_at) VALUES ('antigo', 'Leitura', 'Post antigo', 'Resumo antigo', 1800000000)");
    const legacyHtml = renderToStaticMarkup(await page.default({ params: Promise.resolve({ id: 'antigo' }) }));
    assert.match(legacyHtml, /Post antigo/);
    assert.match(legacyHtml, /Resumo antigo/);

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
