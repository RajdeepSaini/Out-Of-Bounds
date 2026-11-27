import { expect, test } from '@playwright/test';

interface DebugHook {
  levelId: string;
  windowMode: 'popups' | 'simulated';
  renderCount: number;
  pausedOverlap: boolean;
  levelCleared: boolean;
  player: { x: number; y: number; groundedPieceIndex: number | null };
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

test.describe('Out of Bounds — In-Page Windows, Anti-Cheese Puzzles & Flagsmith E2E', () => {
  test.beforeEach(async ({ page }) => {
    // Keep E2E test runs from polluting live Flagsmith experiment conversion metrics
    await page.route('https://events.api.flagsmith.com/v1/events', async (route) => {
      await route.fulfill({
        status: 202,
        contentType: 'application/json',
        body: JSON.stringify({ accepted: 1, rejected: [] }),
      });
    });
    await page.addInitScript(() => {
      if (!window.localStorage.getItem('oob_player_id')) {
        window.localStorage.setItem('oob_player_id', 'e2e_playwright_runner');
      }
    });
  });

  test('starts in clean Mario Title -> World 1 Select -> in-page draggable windows with Flagsmith live', async ({
    page,
    context,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const extraPopups: import('@playwright/test').Page[] = [];
    context.on('page', (p) => extraPopups.push(p));

    await page.goto('/');
    await expect(page.getByText('OUT OF')).toBeVisible();
    await expect(page.getByRole('button', { name: 'PLAY' })).toBeVisible();

    // No developer/Flagsmith jargon on Title screen
    await expect(page.getByText(/FLAGSMITH/i)).toHaveCount(0);
    await expect(page.getByText(/COHORT/i)).toHaveCount(0);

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

    // Pick Level 1-1 -> should stay inside main web page (0 OS popups opened)
    await page.getByRole('button', { name: 'PLAY' }).click();
    await expect(page.getByText('WORLD 1 SELECT')).toBeVisible();
    await page.getByRole('button', { name: /THE COIN LOCK/i }).click();

    await expect(page.getByTestId('sim-window-0')).toBeVisible();
    await expect(page.getByTestId('sim-window-1')).toBeVisible();
    await expect(page.getByTestId('sim-window-2')).toBeVisible();
    expect(extraPopups).toHaveLength(0);
    expect(errors).toEqual([]);
  });

  test('enforces Pause-on-Overlap, locks Goal Flag until all coins collected, and runs lag-free', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.getByRole('button', { name: 'PLAY' }).click();
    await page.getByRole('button', { name: /THE COIN LOCK/i }).click();
    await expect(page.getByTestId('sim-window-0')).toBeVisible();

    // Verify no 60Hz full-UI React re-renders
    const beforeRenders = await page.evaluate(
      () => (window as unknown as { __OOB_DEBUG__: DebugHook }).__OOB_DEBUG__.renderCount,
    );
    await page.waitForTimeout(500);
    const afterRenders = await page.evaluate(
      () => (window as unknown as { __OOB_DEBUG__: DebugHook }).__OOB_DEBUG__.renderCount,
    );
    expect(afterRenders - beforeRenders).toBeLessThan(15);

    // 1. Drag GOAL directly on top of START -> triggers Pause-on-Overlap
    const startBox = await page.getByTestId('sim-window-0').boundingBox();
    const goalTitleBar = page.getByTestId('sim-titlebar-2');
    const goalTitleBox = await goalTitleBar.boundingBox();
    expect(startBox).not.toBeNull();
    expect(goalTitleBox).not.toBeNull();

    if (startBox && goalTitleBox) {
      await page.mouse.move(
        goalTitleBox.x + goalTitleBox.width / 2,
        goalTitleBox.y + goalTitleBox.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(startBox.x + startBox.width / 2, startBox.y + 40, { steps: 10 });
      await page.mouse.up();

      await expect(page.getByText('OVERLAP DETECTED — GAME PAUSED!')).toBeVisible();

      // 2. Separate GOAL right next to START (clear of COIN LEDGE -> unpauses, cheese attempt!)
      const movedGoalBox = await goalTitleBar.boundingBox();
      const coinBox = await page.getByTestId('sim-window-1').boundingBox();
      if (movedGoalBox && coinBox) {
        const grabX = movedGoalBox.x + movedGoalBox.width / 2;
        const grabY = movedGoalBox.y + movedGoalBox.height / 2;
        const safeTopY = Math.min(440, Math.max(startBox.y + 40, coinBox.y + coinBox.height + 18));
        await page.mouse.move(grabX, grabY);
        await page.mouse.down();
        await page.mouse.move(
          startBox.x + startBox.width + movedGoalBox.width / 2 + 12,
          safeTopY + 15,
          { steps: 10 },
        );
        await page.mouse.up();
      }
      await expect(page.getByText('OVERLAP DETECTED — GAME PAUSED!')).toHaveCount(0);

      // Walk/jump right onto GOAL Flagpole without all coins -> flag stays LOCKED (no Course Clear!)
      await page.keyboard.down('KeyD');
      await page.waitForTimeout(450);
      await page.keyboard.down('Space');
      await page.waitForTimeout(220);
      await page.keyboard.up('Space');
      await page.waitForTimeout(1100);
      await page.keyboard.up('KeyD');

      await expect(page.getByText('COURSE CLEAR!')).toHaveCount(0);
    }

    expect(errors).toEqual([]);
  });

  test('unlocks Goal Flag once all 5 coins are collected on 1-1 and reveals Flagsmith cohort after rating', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.getByRole('button', { name: 'PLAY' }).click();
    await page.getByRole('button', { name: /THE COIN LOCK/i }).click();
    await expect(page.getByTestId('sim-window-0')).toBeVisible();
    await expect(async () => {
      const b2 = await page.getByTestId('sim-window-2').boundingBox();
      expect(b2?.x ?? 0).toBeGreaterThan(400);
    }).toPass();

    const startBox = await page.getByTestId('sim-window-0').boundingBox();
    const coinWinBox = await page.getByTestId('sim-window-1').boundingBox();
    const coinTitleBox = await page.getByTestId('sim-titlebar-1').boundingBox();
    const goalWinBox = await page.getByTestId('sim-window-2').boundingBox();
    const goalTitleBox = await page.getByTestId('sim-titlebar-2').boundingBox();
    expect(startBox && coinWinBox && coinTitleBox && goalWinBox && goalTitleBox).toBeTruthy();

    if (startBox && coinWinBox && coinTitleBox && goalWinBox && goalTitleBox) {
      // Align COIN LEDGE immediately right of START so floor/ledge transitions smoothly
      await page.mouse.move(
        coinTitleBox.x + coinTitleBox.width / 2,
        coinTitleBox.y + coinTitleBox.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(
        startBox.x + startBox.width + coinWinBox.width / 2 + 6,
        startBox.y + 42,
        { steps: 10 },
      );
      await page.mouse.up();

      // Align GOAL immediately right of COIN LEDGE at matching platform height
      await page.mouse.move(
        goalTitleBox.x + goalTitleBox.width / 2,
        goalTitleBox.y + goalTitleBox.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(
        startBox.x + startBox.width + coinWinBox.width + goalWinBox.width / 2 + 12,
        startBox.y + 8,
        { steps: 10 },
      );
      await page.mouse.up();
    }

    await expect(page.getByText('OVERLAP DETECTED — GAME PAUSED!')).toHaveCount(0);

    // Deterministic keyboard run across START -> COIN LEDGE -> GOAL using real player positions
    const windowsAfterArrange = await page.evaluate(
      () => (window as unknown as { __OOB_DEBUG__: DebugHook }).__OOB_DEBUG__.windows,
    );
    const w0 = windowsAfterArrange[0]!;
    const w1 = windowsAfterArrange[1]!;
    const w2 = windowsAfterArrange[2]!;

    await page.keyboard.down('KeyD');
    const trace: string[] = [
      `w0=(${w0.viewX},${w0.viewY}) w1=(${w1.viewX},${w1.viewY}) w2=(${w2.viewX},${w2.viewY})`,
    ];
    let cleared = false;
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      const snap = await page.evaluate(() => {
        const d = (window as unknown as { __OOB_DEBUG__: DebugHook }).__OOB_DEBUG__;
        return {
          cleared: d.levelCleared,
          px: Math.round(d.player.x),
          py: Math.round(d.player.y),
          grounded: d.player.groundedPieceIndex,
        };
      });
      if (snap.cleared) {
        cleared = true;
        break;
      }

      if (snap.grounded !== null) {
        const rel0 = snap.px - w0.viewX;
        const rel1 = snap.px - w1.viewX;
        const rel2 = snap.px - w2.viewX;

        let holdMs = 0;
        if (snap.grounded === 0 && rel0 >= 55 && rel0 < 90) {
          // Hop onto START step (180..252, y=132) -> walks through Coin 1 (216, 102)
          holdMs = 20;
        } else if (snap.grounded === 0 && rel0 >= 195 && rel0 <= 235) {
          // Hop off START step across gap onto COIN LEDGE (~x=29..50, before Coin 2 at x=72)
          holdMs = 20;
        } else if (snap.grounded === 1 && rel1 >= 78 && rel1 < 105) {
          // Low hop right after Coin 2 (72, 90) -> Coin 3 (120, 68) & lands into Coin 4 (168, 90)
          holdMs = 20;
        } else if (snap.grounded === 1 && rel1 >= 170 && rel1 <= 205) {
          // Low hop across COIN LEDGE -> GOAL gap (lands ~x=24..50 on GOAL)
          holdMs = 25;
        } else if (snap.grounded === 2 && rel2 >= 32 && rel2 <= 65) {
          // Low hop right into Coin 5 (84, 118) & unlocked Flagpole (168)
          holdMs = 20;
        }

        if (holdMs > 0) {
          trace.push(
            `J g=${snap.grounded} p=(${snap.px},${snap.py}) r=(${rel0},${rel1},${rel2}) h=${holdMs}`,
          );
          const tapBrake = snap.grounded === 1 && rel1 >= 78 && rel1 < 105;
          if (tapBrake) {
            await page.keyboard.up('KeyD');
          }
          await page.keyboard.down('Space');
          await page.waitForTimeout(holdMs);
          await page.keyboard.up('Space');
          if (tapBrake) {
            await page.waitForTimeout(300);
            await page.keyboard.down('KeyD');
          }
        }
      }

      await page.waitForTimeout(25);
    }
    await page.keyboard.up('KeyD');

    expect(cleared, `Failed to clear within 5s. Trace:\n${trace.join('\n')}`).toBe(true);
    await expect(page.getByText('COURSE CLEAR!')).toBeVisible();
    await expect(page.getByText('COHORT STATUS: [ CLASSIFIED ]')).toBeVisible();

    await page.getByRole('button', { name: '4', exact: true }).click();
    await expect(page.getByText(/RATED 4\/5 — COHORT REVEALED!/i)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('keeps PINNED windows immovable on Level 1-2 (BOXED IN)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.getByRole('button', { name: 'PLAY' }).click();
    await page.getByRole('button', { name: /BOXED IN/i }).click();

    await expect(page.getByTestId('sim-window-0')).toBeVisible();
    await expect(page.getByText('PINNED').first()).toBeVisible();

    const startWin = page.getByTestId('sim-titlebar-0');
    const before = await page.getByTestId('sim-window-0').boundingBox();
    expect(before).not.toBeNull();
    if (before) {
      const tb = await startWin.boundingBox();
      if (tb) {
        await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2);
        await page.mouse.down();
        await page.mouse.move(tb.x + 220, tb.y - 120, { steps: 8 });
        await page.mouse.up();
      }
      const after = await page.getByTestId('sim-window-0').boundingBox();
      expect(after?.x).toBe(before.x);
      expect(after?.y).toBe(before.y);
    }

    expect(errors).toEqual([]);
  });

  test('hides cohort re-roll in normal Settings and delivers level_quit to Flagsmith on pagehide', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.waitForFunction(() => {
      const fs = (window as unknown as { __OOB_FLAGSMITH__?: DebugHook['flagsmith'] })
        .__OOB_FLAGSMITH__;
      return Boolean(fs?.initialized && fs?.connectedToServer);
    });

    // Cohort re-roll ("NEW ID") must stay hidden in normal play to protect experiment integrity
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('button', { name: 'NEW ID' })).toHaveCount(0);
    await page.getByRole('button', { name: 'X', exact: true }).click();

    await page.getByRole('button', { name: 'PLAY' }).click();
    await page.getByRole('button', { name: /THE COIN LOCK/i }).click();
    await expect(page.getByTestId('sim-window-0')).toBeVisible();

    // Move Pip so level_quit marks an active run, then close/leave page to fire pagehide
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(260);
    await page.keyboard.up('KeyD');

    const quitRequestPromise = page.waitForRequest(
      (req) =>
        req.url().includes('events.api.flagsmith.com/v1/events') &&
        req.method() === 'POST' &&
        (req.postData() ?? '').includes('level_quit'),
      { timeout: 8000 },
    );

    // Fire real pagehide event and verify exact keepalive wire payload + env header
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    const quitReq = await quitRequestPromise;
    expect(quitReq.headers()['x-environment-key']).toBe('DQBHRkhsB7vqL4yxGwmzyN');
    const payload = JSON.parse(quitReq.postData() ?? '{}') as {
      events?: Array<{ event?: string; identifier?: string; metadata?: Record<string, unknown> }>;
    };
    expect(payload.events?.[0]?.event).toBe('level_quit');
    expect(payload.events?.[0]?.identifier).toBe('e2e_playwright_runner');
    expect(payload.events?.[0]?.metadata?.level_id).toBe('1-1');
    const quitRes = await quitReq.response();
    expect(quitRes?.status()).toBe(202);
    expect(errors).toEqual([]);
  });
});
