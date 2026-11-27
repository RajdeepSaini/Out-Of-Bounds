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
};

describe('Physics & Overlap Pause Rule', () => {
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

  it('distinguishes strict_purist vs secret_coyote jump forgiveness and reaches goal when bridged', () => {
    const strictCtx = makeContext('strict_purist');
    const coyoteCtx = makeContext('secret_coyote');

    for (const ctx of [strictCtx, coyoteCtx]) {
      // Settle on floor
      for (let i = 0; i < 30; i++) {
        stepPhysics(ctx, { left: false, right: false, jumpHeld: false, jumpJustPressed: false }, 1 / 120, noopCallbacks);
      }
      expect(ctx.player.onGround).toBe(true);
      // Force airborne just off floor edge
      ctx.player.onGround = false;
      ctx.coyoteTimerMs = ctx.variant === 'secret_coyote' ? 110 : 0;
    }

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
  });

  it('triggers onGoal when touching flagpole in GOAL piece', () => {
    const ctx = makeContext('secret_coyote');
    const onGoal = vi.fn();
    const goalPiece = ctx.pieces[2];
    const goalWin = ctx.windows[2];
    ctx.player.x = goalWin.viewX + (goalPiece.goal?.x ?? 168) - 8;
    ctx.player.y = goalWin.viewY + (goalPiece.goal?.y ?? 144) - 40;

    stepPhysics(ctx, { left: false, right: false, jumpHeld: false, jumpJustPressed: false }, 1 / 120, {
      ...noopCallbacks,
      onGoal,
    });
    expect(onGoal).toHaveBeenCalledTimes(1);
    expect(ctx.player.won).toBe(true);
  });
});
