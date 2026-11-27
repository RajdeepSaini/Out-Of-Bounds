import {
  drawCoin,
  drawGoalFlag,
  drawLaser,
  drawPlatform,
  drawPlayerSprite,
  drawSpring,
} from './sprites';
import { LevelPieceDef, Particle, PlayerState, WindowRect } from './types';

export interface PieceRenderParams {
  ctx: CanvasRenderingContext2D;
  canvasWidth: number;
  canvasHeight: number;
  piece: LevelPieceDef;
  windowRect: Pick<WindowRect, 'viewX' | 'viewY' | 'viewW' | 'viewH'>;
  player: PlayerState;
  collectedCoins: Set<number> | number[];
  goalUnlocked?: boolean;
  goalLockedFlashTimer?: number;
  springBounceTimers: Record<string, number>;
  laserTime: number;
  lasersEnabled: boolean;
  timeSec: number;
  levelCleared: boolean;
  isOverlapping: boolean;
  pausedOverlap: boolean;
  particles: Particle[];
}

export function doesRectOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

/**
 * Renders ONE level piece cleanly inside its assigned window canvas.
 * - NEVER renders other windows' platforms.
 * - ONLY renders the player character when the player's screen bounding box
 *   physically overlaps this window's viewport screen bounding box.
 */
export function renderPieceCanvas(params: PieceRenderParams) {
  const {
    ctx,
    canvasWidth,
    canvasHeight,
    piece,
    windowRect,
    player,
    collectedCoins,
    goalUnlocked = true,
    goalLockedFlashTimer = 0,
    springBounceTimers,
    laserTime,
    lasersEnabled,
    timeSec,
    levelCleared,
    isOverlapping,
    pausedOverlap,
    particles,
  } = params;

  ctx.imageSmoothingEnabled = false;

  // 1. Flat Mario-sky window interior (slightly brighter crisp sky frame)
  ctx.fillStyle = '#5C94FC';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Subtle decorative sky cloud accent anchored inside piece (never distracting)
  ctx.fillStyle = '#78AAFF';
  ctx.fillRect(14, 18, 28, 6);
  ctx.fillRect(18, 14, 16, 4);
  ctx.fillRect(canvasWidth - 46, 26, 24, 6);
  ctx.fillRect(canvasWidth - 42, 22, 14, 4);

  // Crisp subtle pixel corner brackets inside the window bounds
  ctx.fillStyle = '#386CD8';
  ctx.fillRect(4, 4, 8, 2);
  ctx.fillRect(4, 4, 2, 8);
  ctx.fillRect(canvasWidth - 12, 4, 8, 2);
  ctx.fillRect(canvasWidth - 6, 4, 2, 8);
  ctx.fillRect(4, canvasHeight - 6, 8, 2);
  ctx.fillRect(4, canvasHeight - 12, 2, 8);
  ctx.fillRect(canvasWidth - 12, canvasHeight - 6, 8, 2);
  ctx.fillRect(canvasWidth - 6, canvasHeight - 12, 2, 8);

  // 2. Render THIS piece's stationary platforms ONLY
  for (const plat of piece.platforms) {
    drawPlatform(ctx, plat.x, plat.y, plat.w, plat.h, plat.style, timeSec);
  }

  // 3. Render THIS piece's Goal Flag (if this is the Goal piece)
  if (piece.goal) {
    drawGoalFlag(ctx, piece.goal, timeSec, levelCleared, goalUnlocked, goalLockedFlashTimer);
  }

  // 4. Render THIS piece's Springs
  for (const sp of piece.springs) {
    const bounceTimer = springBounceTimers[sp.id] ?? 0;
    drawSpring(ctx, sp, bounceTimer);
  }

  // 5. Render THIS piece's uncollected Coins
  const isCollected = (coinId: number) =>
    collectedCoins instanceof Set
      ? collectedCoins.has(coinId)
      : collectedCoins.includes(coinId);

  for (const coin of piece.coins) {
    if (!isCollected(coin.id)) {
      drawCoin(ctx, coin.x, coin.y, timeSec);
    }
  }

  // 6. Render THIS piece's Pulsed Lasers
  for (const laser of piece.lasers) {
    drawLaser(ctx, laser, laserTime, lasersEnabled);
  }

  // 7. Render particles that physically fall inside this window's viewport box
  for (const p of particles) {
    if (
      doesRectOverlap(
        p.x,
        p.y,
        p.size,
        p.size,
        windowRect.viewX,
        windowRect.viewY,
        windowRect.viewW,
        windowRect.viewH
      )
    ) {
      ctx.fillStyle = p.color;
      ctx.fillRect(
        Math.round(p.x - windowRect.viewX),
        Math.round(p.y - windowRect.viewY),
        p.size,
        p.size
      );
    }
  }

  // 8. CRITICAL RULE: Render Player ONLY IF player's screen bounding box
  //    physically overlaps this window's inner screen bounding box!
  const spriteVisualW = 32;
  const spriteVisualH = 32;
  const spriteScreenX = player.x - (spriteVisualW - player.w) / 2;
  const spriteScreenY = player.y - (spriteVisualH - player.h);

  const playerOverlapsThisWindow = doesRectOverlap(
    spriteScreenX,
    spriteScreenY,
    spriteVisualW,
    spriteVisualH,
    windowRect.viewX,
    windowRect.viewY,
    windowRect.viewW,
    windowRect.viewH
  );

  if (playerOverlapsThisWindow) {
    const localDrawX = spriteScreenX - windowRect.viewX;
    const localDrawY = spriteScreenY - windowRect.viewY;
    drawPlayerSprite(
      ctx,
      localDrawX,
      localDrawY,
      player.facing,
      player.animState,
      player.animTime
    );
  }

  // 9. Spawn pad indicator on START window (subtle ground arrow marker)
  if (piece.role === 'start' && piece.spawn) {
    const sx = Math.round(piece.spawn.x + 8);
    const sy = Math.round(piece.spawn.y + 34);
    ctx.fillStyle = '#FCD800';
    ctx.fillRect(sx, sy, 12, 2);
  }

  // 10. Overlap warning overlay inside overlapping windows (and subtle dim on paused non-overlapping windows)
  if (isOverlapping) {
    const flash = Math.floor(timeSec * 8) % 2 === 0;
    ctx.fillStyle = flash ? 'rgba(216, 40, 0, 0.34)' : 'rgba(152, 16, 0, 0.22)';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    // Thick flashing red/gold pixel border
    ctx.strokeStyle = flash ? '#FF2020' : '#FCD800';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, canvasWidth - 6, canvasHeight - 6);

    // Crisp warning strip at top
    ctx.fillStyle = '#D82800';
    ctx.fillRect(6, 6, canvasWidth - 12, 22);
    ctx.fillStyle = '#000000';
    ctx.fillRect(6, 28, canvasWidth - 12, 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 9px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OVERLAP! MOVE APART', canvasWidth / 2, 18);
  } else if (pausedOverlap) {
    ctx.fillStyle = 'rgba(24, 24, 40, 0.25)';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  }
}
