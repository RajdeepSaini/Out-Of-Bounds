import { expect, test } from '@playwright/test';

interface DebugHook {
  levelId: string;
  windowMode: 'popups' | 'simulated';
  renderCount: number;
  pausedOverlap: boolean;
  levelCleared: boolean;
  player: { x: number; y: number };
  windows: Array<{
    pieceIndex: number;
    outerX: number;
    outerY: number;
    outerW: number;
    outerH: number;
    viewX: number;
    viewY: number;
    viewW: number;
    viewH: number;
    open: boolean;
  }>;
  flagsmith: {
    initialized: boolean;
    connectedToServer: boolean;
    environmentId: string;
    showDemoButton: boolean;
    physicsVariant: string;
    maxPlatformsAllowed: number;
    hazardLasersEnabled: boolean;
    cohortRevealed: boolean;
  };
}

test.describe('Out of Bounds — Full Overhaul E2E', () => {
  test('shows clean Mario Title & Level Select upfront, evaluates Flagsmith live, and opens level into clean Sky Background', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByText('OUT OF')).toBeVisible();
    await expect(page.getByRole('button', { name: 'PLAY' })).toBeVisible();

    // No developer Flagsmith / Cohort jargon cluttered on Title Screen
    await expect(page.getByText(/FLAGSMITH/i)).toHaveCount(0);
    await expect(page.getByText(/COHORT/i)).toHaveCount(0);

    // Wait for live Flagsmith init
    await page.waitForFunction(() => {
      const fs = (window as unknown as { __OOB_FLAGSMITH__?: DebugHook['flagsmith'] })
        .__OOB_FLAGSMITH__;
      return Boolean(fs?.initialized);
    });
    const fsInit = await page.evaluate(
      () => (window as unknown as { __OOB_FLAGSMITH__: DebugHook['flagsmith'] }).__OOB_FLAGSMITH__,
    );
    expect(fsInit.environmentId).toBe('DQBHRkhsB7vqL4yxGwmzyN');
    expect(fsInit.connectedToServer).toBe(true);

    // Enter World 1 Select and start 1-1
    await page.getByRole('button', { name: 'PLAY' }).click();
    await expect(page.getByText('WORLD 1 SELECT')).toBeVisible();
    await page.getByRole('button', { name: /THE FIRST GAP/i }).click();

    await page.waitForFunction(() => Boolean((window as unknown as { __OOB_DEBUG__?: DebugHook }).__OOB_DEBUG__));
    expect(errors).toEqual([]);
  });

  test('enforces Pause-on-Overlap, runs lag-free without 60Hz React re-renders, clears 1-1, and reveals cohort after rating', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.getByRole('button', { name: 'PLAY' }).click();
    await page.getByRole('button', { name: /THE FIRST GAP/i }).click();

    // Switch to In-Page Sim for deterministic drag & traversal check
    await page.getByRole('button', { name: /POPUPS|IN-PAGE/i }).click();
    await page.bringToFront();
    await expect(page.getByTestId('sim-window-0')).toBeVisible();

    const beforeRenders = await page.evaluate(
      () => (window as unknown as { __OOB_DEBUG__: DebugHook }).__OOB_DEBUG__.renderCount,
    );
    await page.waitForTimeout(500);
    const afterRenders = await page.evaluate(
      () => (window as unknown as { __OOB_DEBUG__: DebugHook }).__OOB_DEBUG__.renderCount,
    );
    // Zero 60Hz full-UI React re-renders (only ~4Hz timer ticks)
    expect(afterRenders - beforeRenders).toBeLessThan(8);

    // Drag PIECE 2 (GOAL) directly on top of START to test Pause-on-Overlap
    const startBox = await page.getByTestId('sim-window-0').boundingBox();
    const goalTitleBar = page.getByTestId('sim-titlebar-2');
    const goalTitleBox = await goalTitleBar.boundingBox();
    expect(startBox).not.toBeNull();
    expect(goalTitleBox).not.toBeNull();

    if (startBox && goalTitleBox) {
      const gx = goalTitleBox.x + goalTitleBox.width / 2;
      const gy = goalTitleBox.y + goalTitleBox.height / 2;
      await page.mouse.move(gx, gy);
      await page.mouse.down();
      await page.mouse.move(startBox.x + startBox.width / 2, startBox.y + 40, { steps: 12 });
      await page.mouse.up();

      await page.waitForTimeout(100);
      const afterOverlapDrag = await page.evaluate(
        () => (window as unknown as { __OOB_DEBUG__: DebugHook }).__OOB_DEBUG__,
      );
      expect(
        afterOverlapDrag.pausedOverlap,
        `Windows after overlap drag: ${JSON.stringify(afterOverlapDrag.windows.map((w) => ({ i: w.pieceIndex, x: Math.round(w.outerX), y: Math.round(w.outerY), w: w.outerW, h: w.outerH })))}`,
      ).toBe(true);
      await expect(page.getByText('OVERLAP DETECTED — GAME PAUSED!')).toBeVisible();

      // Separate GOAL cleanly below COIN LEDGE and right of START (no overlap with either window)
      const movedGoalBox = await goalTitleBar.boundingBox();
      if (movedGoalBox) {
        const grabX = movedGoalBox.x + movedGoalBox.width / 2;
        const grabY = movedGoalBox.y + movedGoalBox.height / 2;
        await page.mouse.move(grabX, grabY);
        await page.mouse.down();
        await page.mouse.move(startBox.x + startBox.width + movedGoalBox.width / 2 + 12, startBox.y + 100, {
          steps: 12,
        });
        await page.mouse.up();
      }
      await expect(page.getByText('OVERLAP DETECTED — GAME PAUSED!')).toHaveCount(0);

      // Walk & jump Pip right off START onto GOAL flagpole
      await page.keyboard.down('KeyD');
      await page.waitForTimeout(450);
      await page.keyboard.down('Space');
      await page.waitForTimeout(220);
      await page.keyboard.up('Space');
      await page.waitForTimeout(1300);
      await page.keyboard.up('KeyD');

      await expect(page.getByText('COURSE CLEAR!')).toBeVisible({ timeout: 6000 });
      await page.getByRole('button', { name: '5' }).click();
      await expect(page.getByText(/COHORT REVEALED!/i)).toBeVisible();
    }

    expect(errors).toEqual([]);
  });

  test('opens 3 distinct Real OS Popup windows with isolated titles and forwards WASD across popups', async ({
    page,
    context,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.getByRole('button', { name: 'PLAY' }).click();

    const popupPages: import('@playwright/test').Page[] = [];
    context.on('page', (p) => popupPages.push(p));
    await page.getByRole('button', { name: /THE FIRST GAP/i }).click();

    await expect.poll(() => popupPages.length, { timeout: 5000 }).toBe(3);
    const [p1, p2, p3] = popupPages;
    await Promise.all([
      p1.waitForFunction(() => document.title.includes('::')),
      p2.waitForFunction(() => document.title.includes('::')),
      p3.waitForFunction(() => document.title.includes('::')),
    ]);

    const titles = await Promise.all([p1.title(), p2.title(), p3.title()]);
    expect(titles.some((t) => t.includes('1-1 :: START'))).toBe(true);
    expect(titles.some((t) => t.includes('1-1 :: COIN LEDGE'))).toBe(true);
    expect(titles.some((t) => t.includes('1-1 :: GOAL'))).toBe(true);

    // Focus GOAL popup and send clean POPUP_RECT spacing if headless Chrome stacked popups at (0,0)
    await p3.bringToFront();
    await p3.evaluate(() => {
      const params = new URLSearchParams(window.location.search);
      const session = params.get('session') ?? 'default';
      const ch = new BroadcastChannel(`out-of-bounds-${session}`);
      [
        { idx: 0, x: 20, y: 120, w: 264, h: 204 },
        { idx: 1, x: 340, y: 120, w: 240, h: 196 },
        { idx: 2, x: 640, y: 120, w: 264, h: 216 },
      ].forEach((r) => {
        ch.postMessage({
          type: 'POPUP_RECT',
          pieceIndex: r.idx,
          rect: {
            pieceIndex: r.idx,
            outerX: r.x,
            outerY: r.y,
            outerW: r.w + 16,
            outerH: r.h + 68,
            viewX: r.x + 8,
            viewY: r.y + 60,
            viewW: r.w,
            viewH: r.h,
            velX: 0,
            velY: 0,
          },
          ts: performance.now(),
        });
      });
      ch.close();
    });
    await page.waitForTimeout(150);

    const beforeX = await page.evaluate(
      () => (window as unknown as { __OOB_DEBUG__: DebugHook }).__OOB_DEBUG__.player.x,
    );
    await p3.keyboard.down('KeyD');
    await page.waitForTimeout(450);
    await p3.keyboard.up('KeyD');

    const afterX = await page.evaluate(
      () => (window as unknown as { __OOB_DEBUG__: DebugHook }).__OOB_DEBUG__.player.x,
    );
    expect(afterX).toBeGreaterThan(beforeX);

    await p1.close();
    await p2.close();
    await p3.close();
    expect(errors).toEqual([]);
  });
});
