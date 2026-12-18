import { expect, test, type Page } from '@playwright/test';

/**
 * 生产构建冒烟测试：覆盖路由、深链刷新、字体与静态资源加载。
 * 任何 4xx/5xx 响应或页面运行时报错都会让用例失败。
 */
function trackProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('response', (response) => {
    const url = response.url();
    if (response.status() >= 400 && !url.endsWith('/favicon.ico')) {
      problems.push(`${response.status()} ${url}`);
    }
  });
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  return problems;
}

const routes = [
  { path: '/', text: '实时昼夜' },
  { path: '/music', text: '练习曲库' },
  { path: '/poker', text: '德州扑克胜率计算器' },
  { path: '/songs', text: '搜索歌曲' },
  { path: '/metronome', text: '独立节拍器' },
  { path: '/nope', text: '页面不存在' },
];

for (const route of routes) {
  test(`路由 ${route.path} 可访问且无资源错误`, async ({ page }) => {
    const problems = trackProblems(page);

    const response = await page.goto(route.path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('body')).toContainText(route.text);
    expect(problems).toEqual([]);
  });
}

test('曲谱深链直接打开并在刷新后正常渲染', async ({ page }) => {
  const problems = trackProblems(page);

  await page.goto('/songs/practice-001');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('C 大调音阶练习');

  // 音乐字体来自 /font/，加载失败时谱面无法渲染。
  await expect.poll(() => page.evaluate(() => document.fonts.check('16px Bravura'))).toBe(true);

  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('C 大调音阶练习');

  expect(problems).toEqual([]);
});

test('节拍器可以开始播放', async ({ page }) => {
  const problems = trackProblems(page);

  await page.goto('/metronome');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('独立节拍器');

  await page.getByRole('button', { name: /开始/ }).first().click();
  await expect(page.getByRole('button', { name: /停止/ }).first()).toBeVisible();

  expect(problems).toEqual([]);
});

test('空格键只在没有聚焦控件时切换播放', async ({ page }) => {
  await page.goto('/songs/practice-001');

  const play = page.getByRole('button', { name: '开始练习' });
  await expect(play).toBeEnabled();

  // A focused button owns the space key: it activates that button instead of
  // toggling playback (the "回到开头" button is a harmless no-op here).
  await page.getByRole('button', { name: '回到开头' }).focus();
  await page.keyboard.press('Space');
  await expect(play).toBeVisible();

  // With focus outside any control, the global shortcut still works.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: '暂停' })).toBeVisible();
});

test('音乐页面使用同一个顶栏并高亮当前页', async ({ page }) => {
  const pages = [
    { path: '/music', active: '音乐室' },
    { path: '/songs', active: '歌曲' },
    { path: '/songs/practice-001', active: '歌曲' },
    { path: '/metronome', active: '节拍器' },
  ];

  for (const { path, active } of pages) {
    await page.goto(path);
    const header = page.locator('header.site-header');
    await expect(header).toBeVisible();
    await expect(header.locator('.site-brand')).toHaveAttribute('href', '/');
    await expect(header.locator('nav a')).toHaveText(['音乐室', '歌曲', '节拍器']);
    // Exactly one link carries the current-page marker, whatever the route.
    await expect(header.locator('[aria-current="page"]')).toHaveText(active);
  }
});

test('音乐导航居中并可从顶栏切换城市', async ({ page }) => {
  await page.goto('/music');

  await expect(page.locator('.site-nav')).toBeVisible();
  const offset = await page.evaluate(() => {
    const header = document.querySelector('header.site-header');
    const nav = header?.querySelector('nav');
    if (!header || !nav) return 999;
    const h = header.getBoundingClientRect();
    const n = nav.getBoundingClientRect();
    return Math.abs(n.left + n.width / 2 - (h.left + h.width / 2));
  });
  expect(offset).toBeLessThan(2);

  await page.getByRole('button', { name: '切换城市' }).click();
  await page.getByRole('link', { name: /拉斯维加斯/ }).click();
  await expect(page).toHaveURL(/\/poker$/);
  await expect(page.locator('.click-notes')).toHaveCount(0);
  await page.locator('.site-brand').click();
  await expect(page.locator('.atlas')).toBeVisible();
});

test('音乐室按谱种筛选，专注练习不中断进度，并能回到最近的乐谱', async ({ page }) => {
  await page.goto('/music');
  await expect(page.locator('.music-piece')).toHaveCount(4);
  await page.getByRole('button', { name: '六线谱' }).click();
  await expect(page.locator('.music-piece')).toHaveCount(1);
  await page.locator('.music-piece').click();
  await expect(page).toHaveURL(/practice-002$/);
  await page.getByRole('button', { name: '开始练习' }).click();
  await page.getByRole('button', { name: '专注练习' }).click();
  await expect(page.locator('.songs-sidebar')).toBeHidden();
  await expect.poll(() => page.locator('.score-progress').evaluate((el: HTMLProgressElement) => el.value)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.songs-sidebar')).toBeVisible();
  await page.getByRole('button', { name: '暂停' }).click();
  await page.getByRole('link', { name: '音乐室' }).click();
  await expect(page.getByRole('link', { name: '继续练习' })).toHaveAttribute('href', '/songs/practice-002');
});

test('点击页面会飘出随机音符并淡出', async ({ page }) => {
  await page.goto('/music');
  // Wait until the click layer is mounted (its effect attaches the listener).
  await expect(page.locator('.click-note-preload')).toBeAttached();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(200);

  await page.mouse.click(200, 170);

  const note = page.locator('.click-note');
  await expect(note.first()).toBeVisible();
  await expect(note).toHaveCount(0, { timeout: 3000 });
});

test('音乐室有持续滚动的随机乐谱', async ({ page }) => {
  await page.goto('/music');

  const staff = page.locator('.home-staff');
  await expect(staff).toBeVisible();
  await expect(staff.locator('.home-staff-head').first()).toBeVisible();

  const track = page.locator('.home-staff-track');
  const started = await track.evaluate((el) => getComputedStyle(el).transform);
  await expect
    .poll(async () => track.evaluate((el) => getComputedStyle(el).transform), { timeout: 4000 })
    .not.toBe(started);

  // Consecutive notes are beamed, and notes that reached the invisible hit
  // line switch to a bright colour derived from their pitch.
  await expect(staff.locator('.home-staff-beam').first()).toBeVisible();
  const lit = staff.locator('.home-staff-note.is-hit .home-staff-head').first();
  await expect(lit).toBeVisible();
  // The colour transition takes ~160ms, so poll instead of sampling once.
  await expect
    .poll(async () =>
      lit
        .evaluate((el) => (el.parentElement ? getComputedStyle(el.parentElement).color : ''))
        .catch(() => ''),
    )
    .not.toBe('rgb(224, 239, 255)');
});

test('D 大调卡农出现在曲库且可以直接打开', async ({ page }) => {
  const problems = trackProblems(page);

  await page.goto('/songs');
  await expect(page.locator('.song-list')).toContainText('D 大调卡农');

  await page.goto('/songs/practice-004');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('D 大调卡农');
  await expect(page.getByRole('button', { name: '开始练习' })).toBeEnabled();
  await expect.poll(() => page.evaluate(() => document.fonts.check('16px Bravura'))).toBe(true);

  expect(problems).toEqual([]);
});
