import { expect, test, type Page } from '@playwright/test';

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true });
}

async function selectCards(page: Page, ...names: string[]) {
  for (const name of names) await button(page, name).click();
}

test('不重复发牌，精确计算皇家同花顺及平局底池权益', async ({ page }) => {
  await page.goto('/poker');
  await expect(page.getByRole('heading', { name: '德州扑克胜率计算器' })).toBeVisible();
  const calculate = button(page, '计算胜率');
  await button(page, '黑桃A').click();
  await expect(calculate).toBeDisabled();
  await expect(button(page, '黑桃A')).toBeDisabled();
  await selectCards(page, '红桃2', '黑桃K', '黑桃Q', '黑桃J', '黑桃10', '梅花2');
  await expect(page.getByText('河牌', { exact: true })).toBeVisible();
  await calculate.click();
  await expect(page.locator('.poker-method')).toHaveText('精确枚举 · 990 次');
  await expect(page.locator('.poker-chart strong')).toHaveText('100.00%');

  // Moving the ace to the board makes the best five cards common to all players.
  await button(page, '手牌 1，黑桃A，点击移除').click();
  await expect(page.locator('.poker-results')).toHaveCount(0);
  await expect(button(page, '黑桃A')).toBeEnabled();
  await selectCards(page, '红桃3', '公共牌 5，梅花2，点击移除', '黑桃A');
  await calculate.click();
  await expect(page.locator('.poker-chart strong')).toHaveText('0.00%');
  await expect(page.locator('.poker-results dd')).toHaveText(['100.00%', '0.00%', '50.00%']);

  await button(page, '增加人数').click();
  await expect(page.locator('.poker-results')).toHaveCount(0);
  await calculate.click();
  await expect(page.locator('.poker-method')).toHaveText('精确枚举 · 893,970 次');
  await expect(page.locator('.poker-results dd').last()).toHaveText('33.33%');
});

test('多人翻牌前采用蒙特卡洛模拟，重置后恢复空牌桌', async ({ page }) => {
  await page.goto('/poker');
  await expect(button(page, '减少人数')).toBeDisabled();
  for (let i = 2; i < 10; i++) await button(page, '增加人数').click();
  await expect(page.getByLabel('玩家人数', { exact: true })).toHaveText('10');
  await expect(button(page, '增加人数')).toBeEnabled();
  await selectCards(page, '梅花Q', '红桃K', '计算胜率');
  await expect(page.locator('.poker-method')).toHaveText('蒙特卡洛模拟 · 200,000 次');
  const winRate = parseFloat(await page.locator('.poker-chart strong').innerText());
  expect(winRate).toBeGreaterThan(0);
  expect(winRate).toBeLessThan(100);

  await button(page, '重置').click();
  await expect(page.locator('.poker-results')).toHaveCount(0);
  await expect(page.getByLabel('玩家人数', { exact: true })).toHaveText('2');
  await expect(button(page, '计算胜率')).toBeDisabled();
  await expect(page.locator('.poker-ranks button:enabled')).toHaveCount(52);
});

test('窄屏使用花色切换器，可指定翻牌并查看计算结果', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 720 });
  await page.goto('/poker');
  await selectCards(page, '黑桃A', '红桃', '红桃A', '方块', '方块10', '方块2', '梅花', '梅花3');
  await expect(page.getByText('翻牌', { exact: true })).toBeVisible();
  await button(page, '计算胜率').click();
  await expect(page.locator('.poker-method')).toContainText('精确枚举');
  await expect(page.locator('.poker-method')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('不完整翻牌不能开始计算，补齐三张后才进入翻牌阶段', async ({ page }) => {
  await page.goto('/poker');
  await selectCards(page, '黑桃A', '黑桃K', '红桃2', '红桃3');
  await expect(page.getByText('请选择完整翻牌', { exact: true })).toBeVisible();
  await expect(button(page, '计算胜率')).toBeDisabled();
  await button(page, '红桃4').click();
  await expect(page.getByText('翻牌', { exact: true })).toBeVisible();
  await expect(button(page, '计算胜率')).toBeEnabled();
});

test('高级场支持窄范围，并让弃牌玩家消耗牌但不参与胜负', async ({ page }) => {
  await page.goto('/poker/advanced');
  const calculate = button(page, '计算高级场胜率');
  await expect(calculate).toBeVisible();
  await expect(calculate).toBeDisabled();
  await selectCards(page, '黑桃A', '黑桃K', '黑桃Q', '黑桃J', '黑桃10');
  const seat = page.locator('.advanced-seat').first();
  await seat.getByRole('button', { name: '编辑对手 1' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('select')).toHaveCount(0);
  await dialog.getByRole('group', { name: '范围类型' }).getByRole('button', { name: '窄范围' }).click();
  await expect(dialog.getByLabel('第一张点数起点')).toBeVisible();
  await expect(dialog.getByLabel('第一张点数终点')).toBeVisible();
  await dialog.getByRole('group', { name: '第一张点数花色' }).getByRole('button', { name: '梅花' }).click();
  await dialog.getByRole('group', { name: '第二张点数花色' }).getByRole('button', { name: '方块' }).click();
  await dialog.getByRole('group', { name: '状态' }).getByRole('button', { name: '离场' }).click();
  await dialog.getByRole('button', { name: '完成设置' }).click();
  await expect(seat.getByText('已离场')).toBeVisible();
  await calculate.click();
  await expect(page.locator('.poker-method')).toHaveText('蒙特卡洛模拟 · 200,000 次');
  await expect(page.locator('.poker-chart strong')).toHaveText('100.00%');
  await expect(page.locator('.poker-results dd').last()).toHaveText('100.00%');
});
