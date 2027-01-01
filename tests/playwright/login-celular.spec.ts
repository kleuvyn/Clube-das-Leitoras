import { expect, test } from '@playwright/test';

for (const { mobile, manter } of [
  { mobile: true, manter: true },
  { mobile: true, manter: false },
  { mobile: false, manter: undefined },
]) {
  test(`login ${mobile ? `no celular com opção ${manter ? 'marcada' : 'desmarcada'}` : 'no computador'}`, async ({ page }) => {
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 });
    await page.route('**/api/auth/login', (route) =>
      route.fulfill({ status: 401, json: { error: 'Teste de login' } }),
    );
    await page.goto('/login');
    const opcao = page.getByRole('checkbox', { name: /Manter conectada neste celular/ });
    if (mobile) {
      await expect(opcao).toBeVisible();
      await expect(opcao).toBeChecked();
      if (!manter) await opcao.uncheck();
    } else {
      await expect(opcao).toBeHidden();
    }
    await page.getByPlaceholder('exemplo@clube.com').fill('leitora@example.test');
    await page.locator('input[type="password"]').fill('senha-de-teste');
    await page.getByRole('button', { name: /Aceito florescer/ }).click();
    const request = page.waitForRequest((req) => req.url().endsWith('/api/auth/login') && req.method() === 'POST');
    await page.getByRole('button', { name: /Entrar no Clube/ }).click();
    const payload = (await request).postDataJSON();
    if (mobile) expect(payload.manterConectada).toBe(manter);
    else expect(payload).not.toHaveProperty('manterConectada');
  });
}
