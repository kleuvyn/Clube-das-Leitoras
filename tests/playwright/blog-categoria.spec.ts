import { expect, test } from '@playwright/test';

test('leitora pode publicar e filtrar livros que não gostou', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'clube-user-email', value: 'teste@example.test', url: baseURL! }]);
  await page.addInitScript(() => localStorage.setItem('clube-tutorial-nova-versao-2027', 'visto'));

  const posts: Array<{ id: string; categoria: string; titulo: string; descricao: string }> = [];
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname !== '/api/dicas') {
      await route.fulfill({ status: 401, json: { error: 'Não autorizado' } });
      return;
    }
    if (request.method() === 'POST') {
      const post = { ...request.postDataJSON(), id: 'post-1' };
      posts.push(post);
      await route.fulfill({ status: 201, json: { success: true, data: post } });
      return;
    }
    const categoria = url.searchParams.get('categoria');
    const data = categoria ? posts.filter((post) => post.categoria === categoria) : posts;
    await route.fulfill({
      json: {
        data,
        pagination: { total: data.length, pages: 1, hasMore: false },
        categorias: posts.map((post) => ({ categoria: post.categoria, total: 1 })),
      },
    });
  });

  await page.goto('/a-gente-falou-na-roda');
  await page.getByRole('button', { name: 'Livros que não gostei' }).click();
  await expect(page.getByText('Nenhuma publicação encontrada nesta categoria ainda.')).toBeVisible();
  await page.getByRole('button', { name: 'Escrever no Blog' }).click();
  await page.locator('form select').first().selectOption('Livros que não gostei');
  await page.getByPlaceholder('Ex: Minhas impressões sobre o livro do mês...').fill('Minha leitura');
  await page.getByPlaceholder('Uma breve introdução para aparecer no card do blog...').fill('Não funcionou para mim.');
  await page.getByRole('button', { name: 'Publicar no Blog' }).click();
  await expect(page.getByText('Minha leitura').first()).toBeVisible();
  expect(posts[0].categoria).toBe('Livros que não gostei');
  await page.getByRole('button', { name: 'Todas', exact: true }).click();
  const filteredRequest = page.waitForRequest((request) =>
    new URL(request.url()).searchParams.get('categoria') === 'Livros que não gostei'
  );
  await page.getByRole('button', { name: 'Livros que não gostei' }).click();
  await filteredRequest;
  await expect(page.getByText('Minha leitura').first()).toBeVisible();
});
