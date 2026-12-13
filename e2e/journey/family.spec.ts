import { test, expect, CHILD } from './fixtures';

test.describe('family journey', () => {
  test('dashboard → logs → create log → monthly recap → language toggle', async ({ page, api }) => {
    await page.goto('/dashboard');
    const children = page.getByRole('region', { name: 'Suas crianças' });
    await expect(children.getByRole('heading', { name: CHILD.name })).toBeVisible();

    await page.getByRole('navigation', { name: 'Navegação inferior' }).getByRole('link', { name: 'Registros' }).click();
    await expect(page.getByRole('heading', { name: 'Registros Diários', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Nenhum registro encontrado' })).toBeVisible();

    await page.getByRole('button', { name: 'Novo registro' }).click();
    const sheet = page.getByRole('dialog');
    await sheet.getByRole('button', { name: /Humor/ }).click();
    const calm = sheet.getByRole('radio', { name: '🙂 Calmo' });
    await calm.click();
    await expect(calm).toBeChecked();
    await sheet.getByPlaceholder('Anotações adicionais (opcional)...').fill('Dia tranquilo no parque');
    const posted = page.waitForRequest((r) => r.url().endsWith('/api/logs') && r.method() === 'POST');
    // The tide scale commits its value a beat after the tap; if Save lands
    // first the form asks for the level again, so press until it posts.
    await expect(async () => {
      await sheet.getByRole('button', { name: 'Salvar' }).click();
      expect(api.createdLogs.length).toBeGreaterThan(0);
    }).toPass({ timeout: 10_000 });
    const req = await posted;

    expect(req.headers()['authorization']).toMatch(/^Bearer \S+/);
    expect(api.createdLogs).toHaveLength(1);
    expect(api.createdLogs[0]).toMatchObject({
      childId: CHILD.id,
      logType: 'mood',
      data: { level: 4 },
      notes: 'Dia tranquilo no parque',
    });
    expect(Number.isNaN(Date.parse(api.createdLogs[0].occurredAt))).toBe(false);

    await expect(sheet).toBeHidden();
    await expect(page.getByText('Dia tranquilo no parque')).toBeVisible();

    await page.goto('/monthly-recap');
    await expect(page.getByRole('heading', { name: 'Resumo do mês', level: 1 })).toBeVisible();
    await expect(page.getByText('1 registro no mês')).toBeVisible();

    await page.goto('/settings');
    const lang = page.getByRole('group', { name: 'Idioma do aplicativo' });
    await lang.getByRole('button', { name: 'Inglês (EUA)' }).click();
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', /^en/);

    await page.goto('/monthly-recap');
    await expect(page.getByText('1 log this month')).toBeVisible();

    await page.goto('/settings');
    await page.getByRole('group', { name: 'App language' }).getByRole('button', { name: /Portuguese/ }).click();
    await expect(page.getByRole('heading', { name: 'Configurações', level: 1 })).toBeVisible();
  });
});

test.describe('guided tour', () => {
  test.use({ tourDone: false });

  test('shows on first visit and can be closed', async ({ page, api }) => {
    void api;
    await page.goto('/dashboard');
    const popover = page.locator('.driver-popover.vela-tour');
    await expect(popover).toBeVisible({ timeout: 10_000 });
    await popover.getByRole('button', { name: 'Fechar o tour' }).click();
    await expect(popover).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('vela.tour.v1'))).toBe('done');
    await expect(page.getByRole('heading', { name: CHILD.name })).toBeVisible();
  });
});
