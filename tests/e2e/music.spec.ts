import { expect, test } from '@playwright/test';

test.use({ timezoneId: 'Asia/Shanghai' });

test('音乐室跟随本地时间，手动配色和粒子开关在刷新及切页后保留', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-06-01T01:00:00+08:00'));
  await page.goto('/music');
  const room = page.locator('.music-room');
  const menu = page.getByRole('button', { name: '音乐室外观' });
  await expect(room).toHaveAttribute('data-phase', 'night');
  await expect(page.locator('.light-dust')).toBeVisible();

  await page.clock.setFixedTime(new Date('2026-06-01T12:00:00+08:00'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(room).toHaveAttribute('data-phase', 'day');
  await menu.click();
  await expect(page.locator('.appearance-auto time')).toHaveText('12:00');
  await page.getByRole('button', { name: '暮色' }).click();
  await page.getByRole('switch', { name: '粒子效果' }).click();
  await expect(page.locator('.light-dust')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();

  await page.locator('.site-nav').getByRole('link', { name: '节拍器' }).click();
  await expect(page.locator('.staff-stage')).toBeVisible();
  await page.reload();
  await expect(room).toHaveAttribute('data-phase', 'dusk');
  await expect(room).toHaveAttribute('data-particles', 'off');
  await menu.click();
  await page.getByRole('button', { name: /跟随本地时间/ }).click();
  await expect(room).toHaveAttribute('data-phase', 'day');
  await expect(page.locator('.click-note')).toHaveCount(0);
});

test('播放时 BPM 即时生效，下一帧开始切换谱面并保留移动', async ({ page }) => {
  await page.goto('/metronome');
  await expect(page.locator('.staff-stage.is-font-ready')).toBeVisible();
  await page.getByRole('button', { name: '开始', exact: true }).click();
  await expect(page.locator('.staff-stage.is-live')).toBeVisible();
  const input = page.getByRole('spinbutton', { name: 'BPM（每分钟拍数）' });
  await input.fill('180');
  await expect(page.locator('.transport-status')).toContainText('180');
  await expect(input).toBeFocused();
  await expect(page.locator('.staff-burst').first()).toBeAttached();

  const triplets = page.getByRole('button', { name: '三连音' });
  const nextFrame = await triplets.evaluate((button: HTMLButtonElement) => {
    button.click();
    return new Promise<boolean>(resolve => requestAnimationFrame(() => resolve(
      !!document.querySelector('.staff-track:not(.is-retiring) .staff-tuplet') &&
      !!document.querySelector('.staff-track.is-retiring'),
    )));
  });
  expect(nextFrame).toBe(true);
  await expect(page.locator('.staff-track')).toHaveCount(1);
  const belt = page.locator('.staff-belt');
  const start = await belt.evaluate(el => getComputedStyle(el).transform);
  await expect(belt).not.toHaveCSS('transform', start);
  await expect(page.getByRole('button', { name: '停止', exact: true })).toBeVisible();
});

test('快速连切时值时，较亮的谱层保持原来的亮度直到平滑淡出', async ({ page }) => {
  await page.goto('/metronome');
  await expect(page.locator('.staff-stage.is-font-ready')).toBeVisible();
  const strip = page.getByRole('group', { name: '每拍音符时值' });
  const result = await strip.evaluate(async el => {
    const buttons = el.querySelectorAll('button');
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    buttons[1].click();
    await frame();
    const tracks = Array.from(document.querySelectorAll('.staff-track'));
    // Interrupt the fade at a reproducible point regardless of device speed.
    for (const track of tracks) {
      for (const animation of track.getAnimations()) {
        animation.pause();
        animation.currentTime = 32;
      }
    }
    const original = tracks.find(track => track.classList.contains('is-retiring'))!;
    const before = Number(getComputedStyle(original).opacity);
    buttons[2].click();
    await frame();
    // By this frame the new fade has already advanced. Compare its first keyframe.
    const handoff = original.getAnimations()[0]?.effect as KeyframeEffect | undefined;
    return {
      before,
      retained: original.isConnected,
      after: Number(handoff?.getKeyframes()[0].opacity),
      layers: document.querySelectorAll('.staff-track').length,
    };
  });
  expect(result.before).toBeGreaterThan(.5);
  expect(result.before).toBeLessThan(.95);
  expect(result.retained).toBe(true);
  expect(result.after).toBeCloseTo(result.before, 2);
  expect(result.layers).toBe(2);
  await expect(page.locator('.staff-track')).toHaveCount(1);
  await expect(page.locator('.staff-tuplet').first()).toBeVisible();
});

test('手机调整节奏时能看到谱面，减弱动态时不生成粒子和过渡层', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/metronome');
  await page.getByRole('button', { name: '开始', exact: true }).click();
  await page.getByRole('button', { name: '三连音' }).click();
  await expect(page.locator('.staff-stage.is-live')).toBeInViewport({ ratio: 0.99 });
  await expect(page.locator('.staff-tuplet').first()).toBeVisible();
  await expect(page.locator('.staff-track')).toHaveCount(1);
  await expect(page.locator('.light-dust')).toBeHidden();
  await expect(page.locator('.staff-burst, .click-note')).toHaveCount(0);
});

test('连续缩放后保留练习进度和当前小节', async ({ page }) => {
  await page.goto('/songs/practice-004');
  await page.getByRole('button', { name: '开始练习' }).click();
  await expect(page.locator('.score-spark').first()).toBeAttached();
  const progress = () => page.locator('.score-progress').evaluate((el: HTMLProgressElement) => el.value);
  await expect.poll(progress).toBeGreaterThan(0);
  const before = await progress();
  for (const name of ['放大', '放大', '缩小']) {
    await page.getByRole('button', { name, exact: true }).click();
  }
  await expect(page.locator('.zoom-label')).toHaveText('110%');
  await expect(page.locator('.score-canvas svg').first()).toBeVisible();
  await expect(page.locator('.score-highlight')).toBeVisible();
  await expect(page.getByRole('button', { name: '暂停' })).toBeVisible();
  await expect.poll(progress).toBeGreaterThan(before);
});
