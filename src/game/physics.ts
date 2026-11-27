import { doesRectOverlap } from './renderer';
import { getLaserPhase } from './sprites';
import {
  LevelPieceDef,
  Particle,
  PhysicsVariant,
  PlayerState,
  WindowRect,
} from './types';

export const PLAYER_HITBOX_W = 22;
export const PLAYER_HITBOX_H = 30;

// Tuned generously so jumping between separated browser popup windows (with titlebars) feels crisp & rewarding!
const GRAVITY = 1480;
const FALL_GRAVITY_MULT = 1.18;
const MAX_FALL_SPEED = 800;
const JUMP_VELOCITY = -670; // ~152px jump height & ~236px horizontal reach across window gaps & chrome!
const JUMP_CUT_MULT = 0.48; // variable height jump when releasing jump early
const GROUND_ACCEL = 2200;
const GROUND_FRICTION = 2100;
const AIR_FRICTION = 320;

export interface InputState {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
}

export interface PhysicsContext {
  pieces: LevelPieceDef[];
  windows: WindowRect[];
  prevWindowPos: Map<number, { viewX: number; viewY: number }>;
  player: PlayerState;
  collectedCoins: Set<number>;
  goalLockedFlashTimer: number;
  abyssY?: number;
  springBounceTimers: Record<string, number>;
  particles: Particle[];
  laserTime: number;
  lasersEnabled: boolean;
  variant: PhysicsVariant;
  windowFlingForce: number;
  coyoteTimerMs: number;
  jumpBufferMs: number;
  recentWindowVel: { vx: number; vy: number; ttl: number };
}

export interface PhysicsCallbacks {
  onJump: () => void;
  onCoin: (coinId: number) => void;
  onSpring: (springId: string) => void;
  onDeath: (cause: 'fall' | 'laser') => void;
  onRespawn: () => void;
  onGoal: () => void;
  onGoalLocked?: () => void;
}

/**
 * Strictly checks AABB intersection of outer bounding boxes for all open windows.
 * Touching edges (===) is allowed; any positive overlap pauses gameplay.
 */
export function detectWindowOverlaps(windows: WindowRect[]): number[] {
  const overlapping = new Set<number>();
  const openWindows = windows.filter((w) => w.open);

  for (let i = 0; i < openWindows.length; i++) {
    const a = openWindows[i];
    for (let j = i + 1; j < openWindows.length; j++) {
      const b = openWindows[j];
      const intersects =
        a.outerX < b.outerX + b.outerW &&
        a.outerX + a.outerW > b.outerX &&
        a.outerY < b.outerY + b.outerH &&
        a.outerY + a.outerH > b.outerY;
      if (intersects) {
        overlapping.add(a.pieceIndex);
        overlapping.add(b.pieceIndex);
      }
    }
  }

  return Array.from(overlapping).sort((a, b) => a - b);
}

export function createInitialPlayer(
  startPiece: LevelPieceDef,
  startWindow: WindowRect
): PlayerState {
  const localSpawn = startPiece.spawn ?? { x: 40, y: 100 };
  return {
    x: startWindow.viewX + localSpawn.x,
    y: startWindow.viewY + localSpawn.y,
    w: PLAYER_HITBOX_W,
    h: PLAYER_HITBOX_H,
    vx: 0,
    vy: 0,
    facing: 1,
    animState: 'idle',
    animTime: 0,
    onGround: false,
    groundedPieceIndex: null,
    dead: false,
    deathTimer: 0,
    deathCause: null,
    won: false,
    winTimer: 0,
  };
}

export function spawnParticles(
  particles: Particle[],
  x: number,
  y: number,
  color: string,
  count: number,
  speed = 130,
  gravity = 320
) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const spd = speed * (0.45 + Math.random() * 0.75);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - 45,
      size: Math.random() > 0.4 ? 4 : 6,
      color,
      life: 0,
      maxLife: 0.28 + Math.random() * 0.25,
      gravity,
    });
  }
  // Cap total particles for guaranteed 60fps performance
  if (particles.length > 90) {
    particles.splice(0, particles.length - 90);
  }
}

export function stepParticles(particles: Particle[], dt: number) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      particles.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

export function stepPhysics(
  ctx: PhysicsContext,
  input: InputState,
  dt: number,
  callbacks: PhysicsCallbacks
) {
  const { player, windows, pieces } = ctx;

  // Update spring & locked-goal timers
  for (const key of Object.keys(ctx.springBounceTimers)) {
    ctx.springBounceTimers[key] = Math.max(0, ctx.springBounceTimers[key] - dt);
  }
  if (ctx.goalLockedFlashTimer > 0) {
    ctx.goalLockedFlashTimer = Math.max(0, ctx.goalLockedFlashTimer - dt);
  }

  stepParticles(ctx.particles, dt);

  // Advance laser clock
  ctx.laserTime += dt;

  // Handle death tumble animation & respawn
  if (player.dead) {
    player.deathTimer -= dt;
    player.vy += GRAVITY * 0.85 * dt;
    player.y += player.vy * dt;
    player.animState = 'death';
    if (player.deathTimer <= 0) {
      const startWin = windows.find((w) => w.pieceIndex === 0 && w.open) ?? windows[0];
      const startPiece = pieces[0];
      if (startWin && startPiece) {
        const fresh = createInitialPlayer(startPiece, startWin);
        Object.assign(player, fresh);
        ctx.coyoteTimerMs = 0;
        ctx.jumpBufferMs = 0;
        ctx.recentWindowVel = { vx: 0, vy: 0, ttl: 0 };
        callbacks.onRespawn();
      }
    }
    return;
  }

  // Handle victory celebration
  if (player.won) {
    player.winTimer += dt;
    player.animState = 'victory';
    player.vx *= 0.85;
    // Gently land if airborne during win
    player.vy = Math.min(player.vy + GRAVITY * 0.5 * dt, 300);
    // Keep resting on goal window floor
    for (const win of windows) {
      if (!win.open) continue;
      const piece = pieces[win.pieceIndex];
      if (!piece) continue;
      for (const plat of piece.platforms) {
        const px = win.viewX + plat.x;
        const py = win.viewY + plat.y;
        if (
          doesRectOverlap(
            player.x,
            player.y + player.vy * dt,
            player.w,
            player.h,
            px,
            py,
            plat.w,
            plat.h
          ) &&
          player.y + player.h <= py + 12
        ) {
          player.y = py - player.h;
          player.vy = 0;
        }
      }
    }
    player.y += player.vy * dt;
    return;
  }

  // 1. Follow moving window when grounded on one of its platforms
  if (player.onGround && player.groundedPieceIndex !== null) {
    const groundedWin = windows.find(
      (w) => w.pieceIndex === player.groundedPieceIndex && w.open
    );
    const prevPos = ctx.prevWindowPos.get(player.groundedPieceIndex);
    if (groundedWin && prevPos) {
      const dx = groundedWin.viewX - prevPos.viewX;
      const dy = groundedWin.viewY - prevPos.viewY;
      if (dx !== 0 || dy !== 0) {
        player.x += dx;
        player.y += dy;
        ctx.recentWindowVel = {
          vx: groundedWin.velX,
          vy: groundedWin.velY,
          ttl: 0.16,
        };
      }
    }
  }

  if (ctx.recentWindowVel.ttl > 0) {
    ctx.recentWindowVel.ttl = Math.max(0, ctx.recentWindowVel.ttl - dt);
  }

  // Record current window positions for next tick's grounded delta
  for (const w of windows) {
    if (w.open) {
      ctx.prevWindowPos.set(w.pieceIndex, { viewX: w.viewX, viewY: w.viewY });
    }
  }

  // 2. Variant-specific physics tuning (blind Flagsmith A/B experiment!)
  const isCoyoteVariant = ctx.variant === 'secret_coyote';
  const isPortalVariant = ctx.variant === 'portal_momentum';

  const maxCoyoteMs = isCoyoteVariant ? 115 : isPortalVariant ? 75 : 0;
  const maxJumpBufferMs = isCoyoteVariant ? 115 : isPortalVariant ? 75 : 0;
  const maxRunSpeed = isPortalVariant ? 310 : 276;
  // Isolate pure coyote+buffer timing between strict_purist and secret_coyote (identical airAccel)
  const airAccel = isPortalVariant ? 1960 : 1420;

  // Update coyote & jump buffer timers
  if (player.onGround) {
    ctx.coyoteTimerMs = maxCoyoteMs;
  } else {
    ctx.coyoteTimerMs = Math.max(0, ctx.coyoteTimerMs - dt * 1000);
  }

  if (input.jumpJustPressed) {
    ctx.jumpBufferMs = maxJumpBufferMs > 0 ? maxJumpBufferMs : 1; // 1ms = current frame only for strict/portal
  } else {
    ctx.jumpBufferMs = Math.max(0, ctx.jumpBufferMs - dt * 1000);
  }

  // 3. Horizontal movement
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0) {
    player.facing = moveDir as 1 | -1;
    const accel = player.onGround ? GROUND_ACCEL : airAccel;
    // Extra turn responsiveness on ground
    const reversing = player.vx !== 0 && Math.sign(player.vx) !== moveDir;
    const appliedAccel = reversing && player.onGround ? accel * 1.65 : accel;
    player.vx += moveDir * appliedAccel * dt;

    // Allow portal momentum fling speeds above base run cap to decay smoothly in air
    const softCap = isPortalVariant && !player.onGround ? Math.max(maxRunSpeed, Math.abs(player.vx) - 180 * dt) : maxRunSpeed;
    if (Math.abs(player.vx) > softCap) {
      player.vx = Math.sign(player.vx) * softCap;
    }
  } else {
    const friction = player.onGround ? GROUND_FRICTION : AIR_FRICTION;
    if (Math.abs(player.vx) <= friction * dt) {
      player.vx = 0;
    } else {
      player.vx -= Math.sign(player.vx) * friction * dt;
    }
  }

  // 4. Jump execution (strict, coyote+buffer, or portal momentum fling)
  const allowsAssist = isCoyoteVariant || isPortalVariant;
  const canJump = player.onGround || (allowsAssist && ctx.coyoteTimerMs > 0);
  const wantsJump = input.jumpJustPressed || (allowsAssist && ctx.jumpBufferMs > 0);

  if (canJump && wantsJump) {
    player.vy = JUMP_VELOCITY;
    player.onGround = false;
    player.groundedPieceIndex = null;
    ctx.coyoteTimerMs = 0;
    ctx.jumpBufferMs = 0;

    // Portal Momentum variant: impart window drag velocity fling + slight air boost!
    if (isPortalVariant) {
      const flingScale = ctx.windowFlingForce;
      if (ctx.recentWindowVel.ttl > 0 && flingScale > 0) {
        const flingX = Math.max(-340, Math.min(340, ctx.recentWindowVel.vx * flingScale));
        const flingY = Math.max(-240, Math.min(0, ctx.recentWindowVel.vy * flingScale * 0.85));
        player.vx += flingX;
        player.vy += flingY;
      }
      // Subtle mid-air launch boost in movement direction
      if (moveDir !== 0) {
        player.vx += moveDir * 36;
      }
    }

    spawnParticles(
      ctx.particles,
      player.x + player.w / 2,
      player.y + player.h,
      '#FFFFFF',
      5,
      90,
      200
    );
    callbacks.onJump();
  }

  // Variable jump height when jump key is released mid-ascent
  if (!input.jumpHeld && player.vy < -180) {
    player.vy *= Math.pow(JUMP_CUT_MULT, dt * 16);
  }

  // 5. Gravity
  const grav = player.vy > 0 ? GRAVITY * FALL_GRAVITY_MULT : GRAVITY;
  player.vy = Math.min(MAX_FALL_SPEED, player.vy + grav * dt);

  // Collect all active platforms in screen space
  const worldPlatforms: {
    x: number;
    y: number;
    w: number;
    h: number;
    pieceIndex: number;
  }[] = [];

  for (const win of windows) {
    if (!win.open) continue;
    const piece = pieces[win.pieceIndex];
    if (!piece) continue;
    for (const plat of piece.platforms) {
      worldPlatforms.push({
        x: win.viewX + plat.x,
        y: win.viewY + plat.y,
        w: plat.w,
        h: plat.h,
        pieceIndex: win.pieceIndex,
      });
    }
  }

  // 6. Move X & Resolve Horizontal Collisions (with Mario ledge-step forgiveness)
  player.x += player.vx * dt;
  for (const plat of worldPlatforms) {
    if (
      doesRectOverlap(
        player.x,
        player.y,
        player.w,
        player.h,
        plat.x,
        plat.y,
        plat.w,
        plat.h
      )
    ) {
      // If Pip barely clips the top 8px lip of a landing platform mid-jump, step cleanly up onto it
      const lipPenetration = player.y + player.h - plat.y;
      if (player.vy >= -90 && lipPenetration > 0 && lipPenetration <= 8) {
        const steppedY = plat.y - player.h;
        const blockedAbove = worldPlatforms.some(
          (other) =>
            other !== plat &&
            doesRectOverlap(player.x, steppedY, player.w, player.h, other.x, other.y, other.w, other.h),
        );
        if (!blockedAbove) {
          player.y = steppedY;
          continue;
        }
      }

      if (player.vx > 0) {
        player.x = plat.x - player.w;
        player.vx = 0;
      } else if (player.vx < 0) {
        player.x = plat.x + plat.w;
        player.vx = 0;
      }
    }
  }

  // 7. Move Y & Resolve Vertical Collisions (with overhead corner nudge)
  const wasOnGround = player.onGround;
  player.onGround = false;
  player.groundedPieceIndex = null;
  player.y += player.vy * dt;

  for (const plat of worldPlatforms) {
    if (
      doesRectOverlap(
        player.x,
        player.y,
        player.w,
        player.h,
        plat.x,
        plat.y,
        plat.w,
        plat.h
      )
    ) {
      if (player.vy >= 0) {
        player.y = plat.y - player.h;
        if (!wasOnGround && player.vy > 220) {
          spawnParticles(
            ctx.particles,
            player.x + player.w / 2,
            player.y + player.h,
            '#FCF4D8',
            4,
            75,
            180
          );
        }
        player.vy = 0;
        player.onGround = true;
        player.groundedPieceIndex = plat.pieceIndex;
      } else if (player.vy < 0) {
        // Mario corner-bonk nudge if head barely clips 6px of a block corner
        const overlapLeftEdge = player.x + player.w - plat.x;
        const overlapRightEdge = plat.x + plat.w - player.x;
        if (overlapLeftEdge > 0 && overlapLeftEdge <= 6) {
          player.x = plat.x - player.w;
        } else if (overlapRightEdge > 0 && overlapRightEdge <= 6) {
          player.x = plat.x + plat.w;
        } else {
          player.y = plat.y + plat.h;
          player.vy = 0;
        }
      }
    }
  }

  // 8. Check Interactive Objects (Coins, Springs, Lasers, Goal Flag) across open windows
  const playerCenterX = player.x + player.w / 2;
  const playerCenterY = player.y + player.h / 2;

  for (const win of windows) {
    if (!win.open) continue;
    const piece = pieces[win.pieceIndex];
    if (!piece) continue;

    // 8a. Coins
    for (const coin of piece.coins) {
      if (ctx.collectedCoins.has(coin.id)) continue;
      const cx = win.viewX + coin.x;
      const cy = win.viewY + coin.y;
      const distSq = (playerCenterX - cx) ** 2 + (playerCenterY - cy) ** 2;
      if (distSq <= 24 * 24) {
        ctx.collectedCoins.add(coin.id);
        spawnParticles(ctx.particles, cx, cy, '#FCD800', 8, 130, 220);
        callbacks.onCoin(coin.id);
      }
    }

    // 8b. Springs
    for (const sp of piece.springs) {
      const sx = win.viewX + sp.x;
      const sy = win.viewY + sp.y;
      if (
        doesRectOverlap(
          player.x,
          player.y,
          player.w,
          player.h,
          sx,
          sy,
          sp.w,
          sp.h
        ) &&
        player.vy >= -80
      ) {
        player.y = sy - player.h;
        player.vy = -sp.power;
        player.onGround = false;
        player.groundedPieceIndex = null;
        ctx.coyoteTimerMs = 0;
        ctx.springBounceTimers[sp.id] = 0.28;
        spawnParticles(
          ctx.particles,
          sx + sp.w / 2,
          sy,
          '#FF4868',
          8,
          150,
          260
        );
        callbacks.onSpring(sp.id);
      }
    }

    // 8c. Pulsed Lasers
    if (ctx.lasersEnabled) {
      for (const laser of piece.lasers) {
        if (getLaserPhase(laser, ctx.laserTime, true) !== 'active') continue;
        const lx = win.viewX + laser.x;
        const ly = win.viewY + laser.y;
        const lw = laser.orientation === 'vertical' ? laser.thickness : laser.length;
        const lh = laser.orientation === 'vertical' ? laser.length : laser.thickness;

        // Slight 3px inner forgiveness on player hitbox so close dodges feel great
        if (
          doesRectOverlap(
            player.x + 3,
            player.y + 3,
            player.w - 6,
            player.h - 6,
            lx,
            ly,
            lw,
            lh
          )
        ) {
          triggerPlayerDeath(ctx, 'laser', callbacks);
          return;
        }
      }
    }

    // 8d. Goal Flagpole (MUST collect ALL level coins before Goal Flag unlocks!)
    if (piece.goal) {
      const gx = win.viewX + piece.goal.x - 16;
      const gy = win.viewY + piece.goal.y - piece.goal.poleHeight - 12;
      const gw = 32;
      const gh = piece.goal.poleHeight + 14;
      if (doesRectOverlap(player.x, player.y, player.w, player.h, gx, gy, gw, gh)) {
        const totalCoins = pieces.reduce((acc, p) => acc + p.coins.length, 0);
        if (ctx.collectedCoins.size < totalCoins) {
          if (ctx.goalLockedFlashTimer <= 0.1) {
            ctx.goalLockedFlashTimer = 1.1;
            spawnParticles(
              ctx.particles,
              win.viewX + piece.goal.x,
              win.viewY + piece.goal.y - piece.goal.poleHeight / 2,
              '#FCD800',
              6,
              110,
              200,
            );
            callbacks.onGoalLocked?.();
          } else {
            ctx.goalLockedFlashTimer = Math.max(ctx.goalLockedFlashTimer, 0.35);
          }
        } else {
          player.won = true;
          player.winTimer = 0;
          player.animState = 'victory';
          spawnParticles(
            ctx.particles,
            win.viewX + piece.goal.x,
            win.viewY + piece.goal.y - piece.goal.poleHeight,
            '#FCD800',
            14,
            190,
            260
          );
          spawnParticles(
            ctx.particles,
            win.viewX + piece.goal.x,
            win.viewY + piece.goal.y - piece.goal.poleHeight / 2,
            '#FF3828',
            10,
            170,
            260
          );
          callbacks.onGoal();
          return;
        }
      }
    }
  }

  // 9. Fall Out of Bounds Death Check (respects visible sky hazard chevron floor when provided)
  const openWins = windows.filter((w) => w.open);
  if (openWins.length > 0) {
    const lowestBottom = Math.max(...openWins.map((w) => w.viewY + w.viewH));
    const killY =
      ctx.abyssY !== undefined ? Math.max(ctx.abyssY, lowestBottom + 48) : lowestBottom + 135;
    if (player.y > killY) {
      triggerPlayerDeath(ctx, 'fall', callbacks);
      return;
    }
  }

  // 10. Update Animation State
  player.animTime += dt;
  if (!player.onGround) {
    player.animState = player.vy < 0 ? 'jump' : 'fall';
  } else if (Math.abs(player.vx) > 22) {
    const skidding = moveDir !== 0 && Math.sign(player.vx) !== moveDir;
    player.animState = skidding ? 'skid' : 'run';
  } else {
    player.animState = 'idle';
  }
}

function triggerPlayerDeath(
  ctx: PhysicsContext,
  cause: 'fall' | 'laser',
  callbacks: PhysicsCallbacks
) {
  const { player } = ctx;
  player.dead = true;
  player.deathCause = cause;
  player.deathTimer = 0.85;
  player.vx = 0;
  player.vy = -420;
  player.onGround = false;
  player.groundedPieceIndex = null;
  player.animState = 'death';

  spawnParticles(
    ctx.particles,
    player.x + player.w / 2,
    player.y + player.h / 2,
    cause === 'laser' ? '#FF2828' : '#FFFFFF',
    12,
    170,
    300
  );
  callbacks.onDeath(cause);
}
