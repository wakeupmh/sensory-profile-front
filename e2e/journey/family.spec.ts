import { test, expect, CHILD } from './fixtures';

test.describe('family journey', () => {
  test('dashboard → logs → create log → monthly recap → language toggle', async ({ page, api }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: new RegExp(CHILD.name.split(' ')[0]) }).first()).toBeVisible();

    await page.getByRole('navigation', { name: 'Navegação inferior' }).getByRole('link', { name: 'Contar' }).click();
    await expect(page.getByRole('heading', { name: 'Conta pra Vela', level: 1 })).toBeVisible();
    await page.getByRole('link', { name: 'Ver o que já contei' }).click();
    await expect(page.getByRole('heading', { name: 'Diário', level: 1 })).toBeVisible();
    await page.getByRole('link', { name: /Ver todos os registros/ }).click();
    await expect(page.getByRole('heading', { name: 'Registros', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Nenhum registro ainda' })).toBeVisible();

    // One place to tell: the empty list sends back to Contar, where a tap saves at once.
    await page.getByRole('main').getByRole('link', { name: 'Contar' }).click();
    const posted = page.waitForResponse((r) => r.url().endsWith('/api/logs') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Humor' }).click();
    await page.getByRole('button', { name: 'Bem', exact: true }).click();
    const req = (await posted).request();

    expect(req.headers()['authorization']).toMatch(/^Bearer \S+/);
    expect(api.createdLogs).toHaveLength(1);
    expect(api.createdLogs[0]).toMatchObject({ childId: CHILD.id, logType: 'mood', data: { level: 4 } });
    expect(Number.isNaN(Date.parse(api.createdLogs[0].occurredAt))).toBe(false);

    // The answer offers details: the full form opens on that entry and saves a note.
    await page.getByRole('link', { name: 'Adicionar detalhes' }).click();
    const form = page.getByRole('dialog');
    await form.getByPlaceholder('Anotações adicionais (opcional)…').fill('Dia tranquilo no parque');
    await form.getByRole('button', { name: 'Salvar' }).click();
    await expect.poll(() => api.updatedLogs.length).toBe(1);
    expect(api.updatedLogs[0]).toMatchObject({ notes: 'Dia tranquilo no parque' });
    expect(api.createdLogs).toHaveLength(1);
    await expect(form).toBeHidden();
    await expect(page.getByText('Dia tranquilo no parque')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Hoje', level: 2 })).toBeVisible();

    await page.goto('/monthly-recap');
    await expect(page.getByRole('heading', { name: 'Resumo do mês', level: 1 })).toBeVisible();
    await expect(page.getByText('1 registro no mês')).toBeVisible();

    await page.goto('/settings');
    // Language waits folded: open it first.
    await page.locator('summary', { hasText: 'Idioma' }).click();
    const lang = page.getByRole('group', { name: 'Idioma do aplicativo' });
    await lang.getByRole('button', { name: 'Inglês (EUA)' }).click();
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', /^en/);

    await page.goto('/monthly-recap');
    await expect(page.getByText('1 log this month')).toBeVisible();

    await page.goto('/settings');
    await page.locator('summary', { hasText: 'Language' }).click();
    await page.getByRole('group', { name: 'App language' }).getByRole('button', { name: /Portuguese/ }).click();
    await expect(page.getByRole('heading', { name: 'Configurações', level: 1 })).toBeVisible();
  });
});

test('the child tab opens one screen with only what has content', async ({ page, api }) => {
  void api;
  const shelf = { logs: 12, assessments: 0, medications: 1, conditions: 0, appointments: 0, therapySessions: 0, educationPlans: 0, schoolMessages: 0, goals: 0, learnings: 0, milestones: 0, documents: 2, forms: 0 };
  const stats = { assessmentCount: 0, logCount: 0, therapySessionCount: 0, activeMedicationCount: 0, achievedMilestoneCount: 0, educationPlanCount: 0 };
  await page.route(`http://localhost:3000/api/children/${CHILD.id}/profile*`, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { child: { ...CHILD, notes: null }, stats, shelf } }) }));
  await page.goto('/dashboard');
  const nav = page.getByRole('navigation', { name: 'Navegação inferior' });
  await nav.getByRole('link', { name: 'Lia' }).click();
  await expect(page.getByRole('heading', { name: CHILD.name, level: 1 })).toBeVisible();
  const list = page.getByRole('region', { name: `O que ${CHILD.name} já tem` });
  await expect(list.getByRole('link')).toHaveText([/Registros/, /Saúde/, /Papéis/]);
  await list.getByRole('link', { name: /Saúde/ }).click();
  await expect(page).toHaveURL(/\/medical/);
  await expect(nav.getByRole('link', { name: 'Lia' })).toHaveAttribute('aria-current', 'page');
  // What used to be "Mais" is at the top.
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Configurações' }).click();
  await expect(page.getByRole('heading', { name: 'Configurações', level: 1 })).toBeVisible();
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
    await expect(page.getByRole('heading', { name: new RegExp(CHILD.name.split(' ')[0]) }).first()).toBeVisible();
  });

  test('Pular is offered on every stop and ends the tour', async ({ page, api }) => {
    void api;
    await page.goto('/dashboard');
    const popover = page.locator('.driver-popover.vela-tour');
    await expect(popover).toBeVisible({ timeout: 10_000 });
    await expect(popover.getByRole('button', { name: 'Pular' })).toBeVisible();
    await popover.getByRole('button', { name: 'Seguir' }).click();
    await expect(popover.getByRole('button', { name: 'Pular' })).toBeVisible();
    await popover.getByRole('button', { name: 'Pular' }).click();
    await expect(popover).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('vela.tour.v1'))).toBe('done');
  });
});

test.describe('legacy evolution links', () => {
  test('/goals opens the Metas tab of Evolução', async ({ page, api }) => {
    void api;
    await page.goto('/goals');
    await expect(page).toHaveURL(/\/evolucao\?aba=metas$/);
    await expect(page.getByRole('tab', { name: 'Metas' })).toHaveAttribute('aria-selected', 'true');
  });
});
