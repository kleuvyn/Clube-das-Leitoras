import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 } });

test('tutorial aparece uma vez e pode ser aberto novamente', async ({ page }) => {
  await page.goto('/');
  const tutorial = page.getByRole('dialog');
  await expect(tutorial.getByRole('heading', { name: 'Bem-vinda à nova versão!' })).toBeVisible();
  for (const titulo of ['Explore o clube', 'Participe das leituras', 'Seu espaço de leitora']) {
    await tutorial.getByRole('button', { name: 'Próximo' }).click();
    await expect(tutorial.getByRole('heading', { name: titulo })).toBeVisible();
  }
  await tutorial.getByRole('button', { name: 'Começar a explorar' }).click();
  await page.reload();
  await expect(tutorial).toHaveCount(0);
  await page.getByRole('button', { name: 'Abrir tutorial do site' }).click();
  await expect(tutorial.getByRole('heading', { name: 'Bem-vinda à nova versão!' })).toBeVisible();
});

test('menu de leitora coloca Início entre Carteirinha e Páginas', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'clube-user-email', value: 'teste@example.test', url: baseURL! }]);
  await page.route('**/api/**', (route) => route.fulfill({ status: 401, json: { error: 'Não autorizado' } }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Agora não' }).click();
  const menu = page.getByRole('navigation', { name: 'Navegação rápida' });
  await expect(menu.locator('a, button')).toHaveText([
    'Perfil', 'Carteirinha', 'Início', 'Páginas', 'Livros', 'Na Roda', 'Parcerias',
    'Empreendedoras', 'Escritoras', 'Eventos', 'Falar na Roda', 'Roda On-line',
    'Votação', 'Sorteios', 'Loja', 'Sair', 'Mais',
  ]);
  await menu.getByRole('button', { name: 'Mais' }).click();
  await expect(page.getByRole('dialog', { name: 'Menu de navegação' }).getByRole('button', { name: 'Sair' })).toBeVisible();
});

test('Mais fica acessível sem rolar e oferece acesso ao login', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Agora não' }).click();
  const menu = page.getByRole('navigation', { name: 'Navegação rápida' });
  const mais = menu.getByRole('button', { name: 'Mais' });
  const bounds = await mais.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
  await mais.click();
  const dialog = page.getByRole('dialog', { name: 'Menu de navegação' });
  await expect(dialog.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/login');
});
