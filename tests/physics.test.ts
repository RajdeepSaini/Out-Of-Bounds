import { describe, expect, it, vi } from 'vitest';
import { getLevelById } from '../src/game/levels';
import {
  PhysicsContext,
  createInitialPlayer,
  detectWindowOverlaps,
  stepPhysics,
} from '../src/game/physics';
import type { PhysicsVariant, WindowRect } from '../src/game/types';

function makeContext(variant: PhysicsVariant = 'strict_purist'): PhysicsContext {
  const level = getLevelById('1-1');
  const windows: WindowRect[] = level.pieces.map((p, idx) => ({
    pieceIndex: idx,
    outerX: idx * 320,
    outerY: 160,
    outerW: p.width + 6,
    outerH: p.height + 29,
    viewX: idx * 320 + 3,
    viewY: 186,
    viewW: p.width,
    viewH: p.height,
    velX: 0,
    velY: 0,
    open: true,
    lastSeenTs: 0,
  }));
  return {
    pieces: level.pieces,
    windows,
    prevWindowPos: new Map(windows.map((w) => [w.pieceIndex, { viewX: w.viewX, viewY: w.viewY }])),
    player: createInitialPlayer(level.pieces[0], windows[0]),
    collectedCoins: new Set(),
    goalLockedFlashTimer: 0,
    springBounceTimers: {},
    particles: [],
    laserTime: 0,
    lasersEnabled: true,
    variant,
    windowFlingForce: 0.45,
    coyoteTimerMs: 0,
    jumpBufferMs: 0,
    recentWindowVel: { vx: 0, vy: 0, ttl: 0 },
  };
}

const noopCallbacks = {
  onJump: vi.fn(),
  onCoin: vi.fn(),
  onSpring: vi.fn(),
  onDeath: vi.fn(),
  onRespawn: vi.fn(),
  onGoal: vi.fn(),
  onGoalLocked: vi.fn(),
};

describe('Physics, Overlap Pause & Anti-Cheese Goal Lock', () => {
  it('detects outer bounding-box overlap between any two windows and resumes when separated', () => {
    const ctx = makeContext();
    expect(detectWindowOverlaps(ctx.windows)).toEqual([]);

    // Overlap piece 1 onto piece 0
    ctx.windows[1].outerX = ctx.windows[0].outerX + 40;
    expect(detectWindowOverlaps(ctx.windows)).toEqual([0, 1]);

    // Edge-touching (0px overlap) is allowed
    ctx.windows[1].outerX = ctx.windows[0].outerX + ctx.windows[0].outerW;
    expect(detectWindowOverlaps(ctx.windows)).toEqual([]);
  });

  it('distinguishes strict_purist vs secret_coyote coyote time when walking off a real ledge (identical airAccel)', () => {
    const strictCtx = makeContext('strict_purist');
    const coyoteCtx = makeContext('secret_coyote');

    const startFloor = strictCtx.pieces[0].platforms[0];
    const ledgeX = strictCtx.windows[0].viewX + startFloor.x + startFloor.w - strictCtx.player.w;

    for (const ctx of [strictCtx, coyoteCtx]) {
      // Settle solidly on the right edge of 1-1 START floor
      ctx.player.x = ledgeX;
      ctx.player.y = strictCtx.windows[0].viewY + startFloor.y - ctx.player.h;
      for (let i = 0; i < 6; i++) {
        stepPhysics(ctx, { left: false, right: false, jumpHeld: false, jumpJustPressed: false }, 1 / 120, noopCallbacks);
      }
      expect(ctx.player.onGround).toBe(true);

      // Walk right off the ledge via real physics until airborne (~42ms past edge, inside 115ms coyote window)
      for (let i = 0; i < 16 && ctx.player.onGround; i++) {
        stepPhysics(ctx, { left: false, right: true, jumpHeld: false, jumpJustPressed: false }, 1 / 120, noopCallbacks);
      }
      for (let i = 0; i < 4; i++) {
        stepPhysics(ctx, { left: false, right: true, jumpHeld: false, jumpJustPressed: false }, 1 / 120, noopCallbacks);
      }
      expect(ctx.player.onGround).toBe(false);
    }

    // Strict purist grants 0ms coyote time; secret_coyote grants real countdown > 0ms automatically
    expect(strictCtx.coyoteTimerMs).toBe(0);
    expect(coyoteCtx.coyoteTimerMs).toBeGreaterThan(70);
    // Zero air-acceleration confounding between strict and coyote cohorts
    expect(coyoteCtx.player.vx).toBeCloseTo(strictCtx.player.vx, 5);

    const onJumpStrict = vi.fn();
    stepPhysics(strictCtx, { left: false, right: false, jumpHeld: true, jumpJustPressed: true }, 1 / 120, {
      ...noopCallbacks,
      onJump: onJumpStrict,
    });
    expect(onJumpStrict).not.toHaveBeenCalled();

    const onJumpCoyote = vi.fn();
    stepPhysics(coyoteCtx, { left: false, right: false, jumpHeld: true, jumpJustPressed: true }, 1 / 120, {
      ...noopCallbacks,
      onJump: onJumpCoyote,
    });
    expect(onJumpCoyote).toHaveBeenCalledTimes(1);
    expect(coyoteCtx.player.vy).toBeLessThan(-600);
  });

  it('locks Goal Flag until ALL level coins are collected (anti-cheese)', () => {
    const ctx = makeContext('secret_coyote');
    const onGoal = vi.fn();
    const onGoalLocked = vi.fn();
    const goalPiece = ctx.pieces[2];
    const goalWin = ctx.windows[2];

    ctx.player.x = goalWin.viewX + (goalPiece.goal?.x ?? 168) - 8;
    ctx.player.y = goalWin.viewY + (goalPiece.goal?.y ?? 144) - 40;

    // Touching flag before collecting coins is rejected cleanly
    stepPhysics(ctx, { left: false, right: false, jumpHeld: false, jumpJustPressed: false }, 1 / 120, {
      ...noopCallbacks,
      onGoal,
      onGoalLocked,
    });
    expect(onGoal).not.toHaveBeenCalled();
    expect(onGoalLocked).toHaveBeenCalledTimes(1);
    expect(ctx.player.won).toBe(false);
    expect(ctx.goalLockedFlashTimer).toBeGreaterThan(0);

    // Collect every coin in the level, then touch Goal Flag
    for (const p of ctx.pieces) {
      for (const c of p.coins) ctx.collectedCoins.add(c.id);
    }
    stepPhysics(ctx, { left: false, right: false, jumpHeld: false, jumpJustPressed: false }, 1 / 120, {
      ...noopCallbacks,
      onGoal,
      onGoalLocked,
    });
    expect(onGoal).toHaveBeenCalledTimes(1);
    expect(ctx.player.won).toBe(true);
  });

  it('steps smoothly up onto a window platform lip (<= 8px) when jumping across gaps', () => {
    const ctx = makeContext('secret_coyote');
    const targetWin = ctx.windows[1];
    const targetPlat = ctx.pieces[1].platforms[0];
    const platScreenX = targetWin.viewX + targetPlat.x;
    const platScreenY = targetWin.viewY + targetPlat.y;

    ctx.player.x = platScreenX - ctx.player.w - 1;
    ctx.player.y = platScreenY - ctx.player.h + 5; // 5px below top lip
    ctx.player.vx = 240;
    ctx.player.vy = 20;

    stepPhysics(ctx, { left: false, right: true, jumpHeld: false, jumpJustPressed: false }, 1 / 60, noopCallbacks);
    expect(ctx.player.vx).toBeGreaterThan(200);
    expect(ctx.player.y).toBe(platScreenY - ctx.player.h);
  });
});
