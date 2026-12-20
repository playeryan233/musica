import { expect, test } from '@playwright/test';

test('地球可拖动、缩放、复位，标记随球面转动，城市可直达工具', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', e => errors.push(e));
  await page.goto('/');
  const earth = page.locator('.atlas-earth.ready');
  await expect(earth).toBeVisible();
  const vegas = page.locator('.atlas-pin[href="/poker"]');
  const vienna = page.locator('.atlas-pin[href="/music"]');
  await expect(vegas).toBeVisible();
  await expect(vienna).toBeVisible();
  const box = (await earth.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + box.width * .49, y - 12, { steps: 5 });
  await page.mouse.up();
  await expect(vienna).toHaveCount(0);
  await expect(page.locator('.city-link[href="/music"]')).toBeVisible();
  await page.getByRole('button', { name: '放大地球' }).click();
  await expect.poll(async () => (await earth.boundingBox())!.width).toBeGreaterThan(box.width);
  await page.getByRole('button', { name: '复位地球' }).click();
  await expect(vienna).toBeVisible();
  await vienna.locator('.pin-label').click();
  await expect(page.getByRole('heading', { name: 'Musica' })).toBeVisible();
  await page.locator('.site-brand').click();
  await vegas.click();
  await expect(page.getByRole('heading', { name: '德州扑克胜率计算器' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('同一时刻显示本地和两座城市的时钟，光照会随时间变化', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-06-21T12:00:00Z'));
  await page.goto('/');
  const clock = page.locator('.atlas-time time');
  await expect(clock).toHaveAttribute('datetime', '2026-06-21T12:00:00.000Z');
  await expect(page.locator('.city-time')).toHaveText(['14:00', '05:00']);
  const earth = page.locator('.atlas-earth.ready');
  await expect(earth).toBeVisible();
  // Compare only the middle of the Earth, away from DOM label animations.
  const { x, y, width } = (await earth.boundingBox())!;
  const clip = { x: x + width * .48, y: y + width * .48, width: 50, height: 50 };
  await expect(earth).toHaveCSS('opacity', '1');
  const day = await page.screenshot({ clip });
  await page.clock.setFixedTime(new Date('2026-06-22T00:00:00Z'));
  await expect(page.locator('.city-time')).toHaveText(['02:00', '17:00']);
  const night = await page.screenshot({ clip });
  expect(day.equals(night)).toBe(false);
});

test('窄屏可从城市列表导航，禁用 WebGL 时仍能旋转', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return type === 'webgl2' ? null : Reflect.apply(original, this, [type, ...args]);
      },
    });
  });
  await page.goto('/');
  const earth = page.locator('.atlas-earth.ready');
  await expect(earth).toBeVisible();
  await expect(page.locator('.atlas-pin')).toHaveCount(2);
  for (let i = 0; i < 5; i++) await earth.press('ArrowRight');
  await expect(page.locator('.atlas-pin')).toHaveCount(1);
  await earth.press('Home');
  await expect(page.locator('.atlas-pin')).toHaveCount(2);
  await page.locator('.city-link[href="/poker"]').click();
  await expect(page.locator('.poker-table')).toBeVisible();
});

test('首页旅行入口会展开旅游城市并显示导览信息', async ({ page }) => {
  await page.goto('/');
  await expect.poll(() => page.locator('.atlas-travel-pin').count()).toBeGreaterThan(0);
  await page.getByRole('link', { name: /旅行导览/ }).click();

  const panel = page.getByRole('complementary', { name: '旅游导览' });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('heading', { name: '旅行导览' })).toBeVisible();
  await expect(panel.locator('.travel-city-item')).toHaveCount(10);

  await panel.getByRole('button', { name: /北京/ }).click();
  await expect(panel.getByText('值得去看')).toBeVisible();
  await expect(panel.getByRole('link', { name: /查看完整导览/ })).toHaveAttribute('href', /\/travel\//);

  await panel.getByRole('link', { name: /查看完整导览/ }).click();
  await expect(page.getByRole('heading', { name: '北京' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '必打卡景点' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '当地美食' })).toBeVisible();

  await page.getByRole('link', { name: '返回地球', exact: true }).click();
  await expect(page.getByRole('complementary', { name: '旅游导览' })).toBeVisible();
  await page.getByRole('button', { name: '关闭旅游导览' }).click();
  await expect(page.getByRole('complementary', { name: '旅游导览' })).toHaveCount(0);
});
