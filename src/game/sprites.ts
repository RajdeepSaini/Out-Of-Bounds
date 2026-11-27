import { BlockStyle, GoalDef, LaserDef, PlayerAnimState, SpringDef } from './types';

// ============================================================================
// CHARACTER 16x16 PIXEL SPRITE MATRICES (Drawn at 2x = 32x32)
// ============================================================================

const CHAR_PALETTE: Record<string, string> = {
  R: '#D82800', // Red cap & tunic
  r: '#901000', // Red shadow
  S: '#FCA868', // Skin
  s: '#D87838', // Skin shade
  H: '#582800', // Hair / boots
  B: '#2038EC', // Blue overalls
  b: '#101C98', // Overalls shadow
  Y: '#FCD800', // Overall buttons / badge
  W: '#FFFFFF', // White gloves / eyes / cap emblem
  K: '#000000', // Crisp black outline / pupil
};

const SPRITE_IDLE: string[] = [
  '.....KKKKKK.....',
  '....KRRRRRRK....',
  '...KRRRRWWRKK...',
  '...KRRRRRRRRRK..',
  '...KHHHSSKSSK...',
  '..KHSKHSSKSSK...',
  '..KHSKHHSSSSHK..',
  '..KHHSSSSHHHHK..',
  '...KKRRRRRRKK...',
  '..KRRBRRRRBRRK..',
  '.KWWRBYBBYBRWWK.',
  '.KWWKBBBBBBKWWK.',
  '..KKKBBBBBBKKK..',
  '...KBBBKKBBBK...',
  '..KHHHK..KHHHK..',
  '..KKKK....KKKK..',
];

const SPRITE_RUN1: string[] = [
  '.....KKKKKK.....',
  '....KRRRRRRK....',
  '...KRRRRWWRKK...',
  '...KRRRRRRRRRK..',
  '...KHHHSSKSSK...',
  '..KHSKHSSKSSK...',
  '..KHSKHHSSSSHK..',
  '..KHHSSSSHHHHK..',
  '....KRRRRRRK....',
  '..KKRBRRRRBRKK..',
  '.KWWKBYBBYBWWK..',
  '..KK.KBBBBKKK...',
  '....KBBBBBBBK...',
  '...KBBBK..KBBK..',
  '..KHHHK....KHHK.',
  '..KKKK......KKK.',
];

const SPRITE_RUN2: string[] = [
  '.....KKKKKK.....',
  '....KRRRRRRK....',
  '...KRRRRWWRKK...',
  '...KRRRRRRRRRK..',
  '...KHHHSSKSSK...',
  '..KHSKHSSKSSK...',
  '..KHSKHHSSSSHK..',
  '..KHHSSSSHHHHK..',
  '...KKRRRRRRKK...',
  '...KRBRRRRBRK...',
  '..KWWBYBBYBRWK..',
  '..KWWKBBBBKKWK..',
  '...KKKBBBBKKK...',
  '....KBBKKBBK....',
  '...KHHK..KHHK...',
  '...KKK....KKK...',
];

const SPRITE_RUN3: string[] = [
  '.....KKKKKK.....',
  '....KRRRRRRK....',
  '...KRRRRWWRKK...',
  '...KRRRRRRRRRK..',
  '...KHHHSSKSSK...',
  '..KHSKHSSKSSK...',
  '..KHSKHHSSSSHK..',
  '..KHHSSSSHHHHK..',
  '...KRRRRRRKK....',
  '..KRBRRRRBRWWK..',
  '.KWWBYBBYBWWK...',
  '..KKBBBBBBKK....',
  '...KBBK.KBBBK...',
  '..KHHK...KBBBK..',
  '.KHHK.....KHHK..',
  '.KKK.......KKK..',
];

const SPRITE_JUMP: string[] = [
  '...........KKK..',
  '....KKKKKKKWWK..',
  '...KRRRRRRKWWK..',
  '..KRRRRWWRKRRK..',
  '..KRRRRRRRRRRK..',
  '..KHHHSSKSSRRK..',
  '.KHSKHSSKSSKK...',
  '.KHSKHHSSSSK....',
  '.KHHSSSSHHHK....',
  '..KKRBRRRRBRK...',
  '.KWWKBYBBYBBK...',
  '.KWWKBBBBBBBK...',
  '..KKBBBBK.KBBK..',
  '..KHHHK....KHHK.',
  '..KKKK......KKK.',
  '................',
];

const SPRITE_FALL: string[] = [
  '.KKK........KKK.',
  '.KWWKKKKKK.KWWK.',
  '.KWWKRRRRRKWWK..',
  '..KRRRWWRKRRK...',
  '..KRRRRRRRRK....',
  '..KHHHSSKSSK....',
  '.KHSKHSSKSSK....',
  '.KHSKHHSSSSHK...',
  '..KHHSSSSHHK....',
  '...KRBRRRRBRK...',
  '...KBBYBBYBBK...',
  '...KBBBBBBBBK...',
  '..KBBBK..KBBBK..',
  '.KHHHK....KHHHK.',
  '.KKKK......KKKK.',
  '................',
];

const SPRITE_SKID: string[] = [
  '.....KKKKKK.....',
  '....KRRRRRRK....',
  '...KRRRRWWRKK...',
  '...KRRRRRRRRRK..',
  '...KHHHSSKSSK...',
  '..KHSKHSSKSSK...',
  '..KHSKHHSSSSHK..',
  '..KHHSSSSHHHHK..',
  '..KKRRRRRRRKK...',
  '.KWWKBRRRRBRWWK.',
  '..KKKBYBBYBKKK..',
  '...KBBBBBBBBK...',
  '..KBBBK..KBBBK..',
  '.KHHHK....KHHHK.',
  '.KKKK......KKKK.',
  '................',
];

const SPRITE_DEATH: string[] = [
  '.KKK........KKK.',
  '.KWWK.KKKK.KWWK.',
  '..KRRKRRRRKRRK..',
  '..KRRRRWWRRRRK..',
  '...KHSSWWSSHK...',
  '...KSSWKWWSSK...',
  '...KSSKKKKSSK...',
  '...KSSSSSSSSK...',
  '....KRBBBBBRK...',
  '...KRBYBBYBRK...',
  '...KBBBBBBBBK...',
  '..KBBBK..KBBBK..',
  '.KHHHK....KHHHK.',
  '.KKKK......KKKK.',
  '................',
  '................',
];

const SPRITE_VICTORY: string[] = [
  '.KKK........KKK.',
  '.KWWKKKKKKKKWWK.',
  '.KWWKRRRRRRKWWK.',
  '..KRRRRWWRRRRK..',
  '..KRRRRRRRRRRK..',
  '...KHHHSSKSSK...',
  '..KHSKHSSKSSK...',
  '..KHSKHHSSSSHK..',
  '...KKRRRRRRKK...',
  '...KRBYBBYBRK...',
  '...KBBBBBBBBK...',
  '...KBBBBBBBBK...',
  '...KBBBKKBBBK...',
  '..KHHHK..KHHHK..',
  '..KKKK....KKKK..',
  '................',
];

export function drawPlayerSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  animState: PlayerAnimState,
  animTime: number
) {
  let matrix = SPRITE_IDLE;
  if (animState === 'death') {
    matrix = SPRITE_DEATH;
  } else if (animState === 'victory') {
    matrix = SPRITE_VICTORY;
  } else if (animState === 'jump') {
    matrix = SPRITE_JUMP;
  } else if (animState === 'fall') {
    matrix = SPRITE_FALL;
  } else if (animState === 'skid') {
    matrix = SPRITE_SKID;
  } else if (animState === 'run') {
    const frame = Math.floor(animTime * 14) % 4;
    matrix =
      frame === 0
        ? SPRITE_RUN1
        : frame === 1
          ? SPRITE_RUN2
          : frame === 2
            ? SPRITE_RUN3
            : SPRITE_RUN2;
  }

  const scale = 2;
  const rx = Math.round(x);
  const ry = Math.round(y);

  for (let row = 0; row < matrix.length; row++) {
    const line = matrix[row];
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      if (ch === '.') continue;
      const color = CHAR_PALETTE[ch];
      if (!color) continue;
      const drawCol = facing === 1 ? col : 15 - col;
      ctx.fillStyle = color;
      ctx.fillRect(rx + drawCol * scale, ry + row * scale, scale, scale);
    }
  }
}

// ============================================================================
// TILE / PLATFORM RENDERING (24x24 pixel blocks)
// ============================================================================

const TILE = 24;

function drawGroundTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  isTop: boolean
) {
  // Base dirt fill
  ctx.fillStyle = '#C84C0C';
  ctx.fillRect(x, y, TILE, TILE);

  // Dirt texture bevels & cracks
  ctx.fillStyle = '#FC9838';
  ctx.fillRect(x + 2, y + 2, TILE - 4, 2);
  ctx.fillRect(x + 2, y + 2, 2, TILE - 4);
  ctx.fillStyle = '#882C00';
  ctx.fillRect(x + 2, y + TILE - 4, TILE - 4, 2);
  ctx.fillRect(x + TILE - 4, y + 2, 2, TILE - 4);

  // Inner cobblestone splits
  ctx.fillStyle = '#000000';
  ctx.fillRect(x + 11, y + 8, 2, 14);
  ctx.fillRect(x + 4, y + 14, 16, 2);
  ctx.fillStyle = '#FC9838';
  ctx.fillRect(x + 5, y + 10, 4, 2);
  ctx.fillRect(x + 15, y + 18, 4, 2);

  if (isTop) {
    // Lush NES grass cap
    ctx.fillStyle = '#00A800';
    ctx.fillRect(x, y, TILE, 8);
    ctx.fillStyle = '#80D010';
    ctx.fillRect(x + 2, y + 2, TILE - 4, 2);
    // Scalloped hanging grass tufts
    ctx.fillStyle = '#00A800';
    ctx.fillRect(x + 2, y + 8, 4, 2);
    ctx.fillRect(x + 10, y + 8, 6, 3);
    ctx.fillRect(x + 18, y + 8, 4, 2);
    ctx.fillStyle = '#005800';
    ctx.fillRect(x, y + 7, TILE, 1);
  }

  // Crisp black tile outline
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
}

function drawBrickTile(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#C84C0C';
  ctx.fillRect(x, y, TILE, TILE);

  // Brick top highlights
  ctx.fillStyle = '#FC9838';
  ctx.fillRect(x + 2, y + 2, 9, 2);
  ctx.fillRect(x + 13, y + 2, 9, 2);
  ctx.fillRect(x + 2, y + 13, 4, 2);
  ctx.fillRect(x + 8, y + 13, 14, 2);

  // Mortar lines
  ctx.fillStyle = '#000000';
  ctx.fillRect(x, y + 11, TILE, 2);
  ctx.fillRect(x + 11, y, 2, 11);
  ctx.fillRect(x + 6, y + 11, 2, 13);
  ctx.fillRect(x + 18, y + 11, 2, 13);

  // Outer frame
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
}

function drawGoldTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  timeSec: number
) {
  const pulse = Math.floor(timeSec * 4) % 4;
  const fill = pulse === 0 ? '#FFE848' : pulse === 3 ? '#F0B800' : '#FCD800';
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, TILE, TILE);

  // Bevels
  ctx.fillStyle = '#FFF8A8';
  ctx.fillRect(x + 2, y + 2, TILE - 4, 2);
  ctx.fillRect(x + 2, y + 2, 2, TILE - 4);
  ctx.fillStyle = '#C87400';
  ctx.fillRect(x + 2, y + TILE - 4, TILE - 4, 2);
  ctx.fillRect(x + TILE - 4, y + 2, 2, TILE - 4);

  // Corner bolts
  ctx.fillStyle = '#000000';
  ctx.fillRect(x + 4, y + 4, 2, 2);
  ctx.fillRect(x + TILE - 6, y + 4, 2, 2);
  ctx.fillRect(x + 4, y + TILE - 6, 2, 2);
  ctx.fillRect(x + TILE - 6, y + TILE - 6, 2, 2);

  // Crisp pixel '?' glyph
  ctx.fillStyle = '#884000';
  ctx.fillRect(x + 9, y + 7, 8, 2);
  ctx.fillRect(x + 15, y + 9, 2, 4);
  ctx.fillRect(x + 11, y + 11, 4, 2);
  ctx.fillRect(x + 11, y + 13, 2, 2);
  ctx.fillRect(x + 11, y + 17, 2, 2);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x + 8, y + 6, 8, 2);
  ctx.fillRect(x + 14, y + 8, 2, 4);
  ctx.fillRect(x + 10, y + 10, 4, 2);
  ctx.fillRect(x + 10, y + 12, 2, 2);
  ctx.fillRect(x + 10, y + 16, 2, 2);

  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
}

function drawStoneTile(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#7C7C88';
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = '#BCBCC8';
  ctx.fillRect(x + 2, y + 2, TILE - 4, 3);
  ctx.fillRect(x + 2, y + 2, 3, TILE - 4);
  ctx.fillStyle = '#40404C';
  ctx.fillRect(x + 2, y + TILE - 5, TILE - 4, 3);
  ctx.fillRect(x + TILE - 5, y + 2, 3, TILE - 4);
  ctx.fillStyle = '#585864';
  ctx.fillRect(x + 6, y + 6, TILE - 12, TILE - 12);

  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
}

function drawCastleTile(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#545464';
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = '#9090A4';
  ctx.fillRect(x + 2, y + 2, 8, 2);
  ctx.fillRect(x + 14, y + 2, 8, 2);
  ctx.fillRect(x + 2, y + 14, 20, 2);

  ctx.fillStyle = '#000000';
  ctx.fillRect(x, y + 11, TILE, 2);
  ctx.fillRect(x + 11, y, 2, 11);
  ctx.fillRect(x + 5, y + 11, 2, 13);
  ctx.fillRect(x + 17, y + 11, 2, 13);

  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
}

export function drawPlatform(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  style: BlockStyle,
  timeSec: number
) {
  const cols = Math.max(1, Math.ceil(w / TILE));
  const rows = Math.max(1, Math.ceil(h / TILE));

  ctx.save();
  ctx.beginPath();
  ctx.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  ctx.clip();

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tx = Math.round(x + c * TILE);
      const ty = Math.round(y + r * TILE);
      switch (style) {
        case 'ground':
          drawGroundTile(ctx, tx, ty, r === 0);
          break;
        case 'brick':
          drawBrickTile(ctx, tx, ty);
          break;
        case 'gold':
          drawGoldTile(ctx, tx, ty, timeSec);
          break;
        case 'stone':
          drawStoneTile(ctx, tx, ty);
          break;
        case 'castle':
          drawCastleTile(ctx, tx, ty);
          break;
      }
    }
  }
  ctx.restore();
}

// ============================================================================
// SPINNING PIXEL COIN
// ============================================================================

export function drawCoin(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  timeSec: number
) {
  const bob = Math.round(Math.sin(timeSec * 5 + cx * 0.1) * 2);
  const frame = Math.floor(timeSec * 8 + cx * 0.05) % 4;
  const widths = [14, 10, 4, 10];
  const w = widths[frame];
  const h = 18;
  const x = Math.round(cx - w / 2);
  const y = Math.round(cy - h / 2 + bob);

  // Black outline
  ctx.fillStyle = '#000000';
  ctx.fillRect(x - 2, y, w + 4, h);
  ctx.fillRect(x, y - 2, w, h + 4);

  // Gold body
  ctx.fillStyle = '#FCD800';
  ctx.fillRect(x, y, w, h);

  // Inner glint & bevel
  if (w >= 10) {
    ctx.fillStyle = '#FFF8A8';
    ctx.fillRect(x + 2, y + 2, 2, h - 4);
    ctx.fillStyle = '#C87400';
    ctx.fillRect(x + w - 4, y + 2, 2, h - 4);
    if (w >= 14) {
      ctx.fillStyle = '#D88800';
      ctx.fillRect(x + 6, y + 4, 2, h - 8);
    }
  } else {
    ctx.fillStyle = '#FFF8A8';
    ctx.fillRect(x, y + 2, 2, h - 4);
  }
}

// ============================================================================
// COILED PIXEL SPRING
// ============================================================================

export function drawSpring(
  ctx: CanvasRenderingContext2D,
  sp: SpringDef,
  bounceTimer: number
) {
  const x = Math.round(sp.x);
  const y = Math.round(sp.y);
  const w = Math.round(sp.w);
  const h = Math.round(sp.h);

  // Extend slightly upward when bouncing
  const extend = bounceTimer > 0 ? Math.round(Math.sin(bounceTimer * Math.PI * 5) * 6) : 0;
  const topY = y - Math.max(0, extend);
  const coilTop = topY + 8;
  const coilBottom = y + h - 6;

  // Metallic base plate
  ctx.fillStyle = '#000000';
  ctx.fillRect(x + 2, y + h - 6, w - 4, 6);
  ctx.fillStyle = '#7C7C88';
  ctx.fillRect(x + 4, y + h - 4, w - 8, 2);

  // Steel zigzag coils
  ctx.fillStyle = '#BCBCC8';
  const coilMidY = Math.round((coilTop + coilBottom) / 2);
  ctx.fillRect(x + 8, coilTop, w - 16, 3);
  ctx.fillRect(x + 12, coilMidY - 1, w - 24, 3);
  ctx.fillRect(x + 8, coilBottom - 3, w - 16, 3);
  ctx.fillStyle = '#000000';
  ctx.fillRect(x + 10, coilTop + 3, 2, Math.max(2, coilBottom - coilTop - 3));
  ctx.fillRect(x + w - 12, coilTop + 3, 2, Math.max(2, coilBottom - coilTop - 3));

  // Crimson bouncy top cap
  ctx.fillStyle = '#000000';
  ctx.fillRect(x, topY, w, 10);
  ctx.fillStyle = bounceTimer > 0 ? '#FF4868' : '#E40058';
  ctx.fillRect(x + 2, topY + 2, w - 4, 6);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x + 4, topY + 2, w - 8, 2);
  // Upward chevron arrow pixels on top pad
  ctx.fillStyle = '#FCD800';
  const mid = x + Math.floor(w / 2);
  ctx.fillRect(mid - 2, topY + 4, 4, 2);
}

// ============================================================================
// PULSED LASER HAZARD
// ============================================================================

export type LaserPhase = 'off' | 'safe' | 'warn' | 'active';

export function getLaserPhase(
  laser: LaserDef,
  laserTime: number,
  lasersEnabled: boolean
): LaserPhase {
  if (!lasersEnabled) return 'off';
  const t = ((laserTime + laser.phaseOffset) % laser.cycleSec + laser.cycleSec) % laser.cycleSec;
  const safeDur = Math.max(0.2, laser.cycleSec - laser.warnSec - laser.activeSec);
  if (t < safeDur) return 'safe';
  if (t < safeDur + laser.warnSec) return 'warn';
  return 'active';
}

export function drawLaser(
  ctx: CanvasRenderingContext2D,
  laser: LaserDef,
  laserTime: number,
  lasersEnabled: boolean
) {
  const phase = getLaserPhase(laser, laserTime, lasersEnabled);
  const x = Math.round(laser.x);
  const y = Math.round(laser.y);
  const len = Math.round(laser.length);
  const thick = Math.round(laser.thickness);

  const ledColor =
    phase === 'off'
      ? '#484854'
      : phase === 'safe'
        ? '#00D800'
        : phase === 'warn'
          ? Math.floor(laserTime * 16) % 2 === 0
            ? '#FCD800'
            : '#FF6800'
          : '#FF1818';

  // Draw beam first (behind emitters)
  if (phase === 'warn') {
    const blink = Math.floor(laserTime * 18) % 2 === 0;
    ctx.fillStyle = blink ? '#FCD800' : '#FF7800';
    if (laser.orientation === 'vertical') {
      for (let py = y; py < y + len; py += 12) {
        ctx.fillRect(x + Math.floor(thick / 2) - 2, py, 4, 6);
      }
    } else {
      for (let px = x; px < x + len; px += 12) {
        ctx.fillRect(px, y + Math.floor(thick / 2) - 2, 6, 4);
      }
    }
  } else if (phase === 'active') {
    const pulse = Math.floor(laserTime * 24) % 2 === 0;
    if (laser.orientation === 'vertical') {
      // Outer red aura
      ctx.fillStyle = pulse ? '#D82800' : '#FF2020';
      ctx.fillRect(x - 2, y, thick + 4, len);
      // Inner hot red
      ctx.fillStyle = '#FF5848';
      ctx.fillRect(x + 1, y, thick - 2, len);
      // Blazing white core
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x + Math.floor(thick / 2) - 2, y, 4, len);
    } else {
      ctx.fillStyle = pulse ? '#D82800' : '#FF2020';
      ctx.fillRect(x, y - 2, len, thick + 4);
      ctx.fillStyle = '#FF5848';
      ctx.fillRect(x, y + 1, len, thick - 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x, y + Math.floor(thick / 2) - 2, len, 4);
    }
  }

  // Draw emitter caps
  const drawEmitter = (ex: number, ey: number, ew: number, eh: number) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(ex, ey, ew, eh);
    ctx.fillStyle = '#505060';
    ctx.fillRect(ex + 2, ey + 2, ew - 4, eh - 4);
    ctx.fillStyle = '#9090A4';
    ctx.fillRect(ex + 2, ey + 2, ew - 4, 2);
    // Status LED
    ctx.fillStyle = ledColor;
    ctx.fillRect(ex + Math.floor(ew / 2) - 3, ey + Math.floor(eh / 2) - 2, 6, 4);
  };

  if (laser.orientation === 'vertical') {
    const ew = thick + 12;
    const eh = 16;
    const ex = x - 6;
    drawEmitter(ex, y - eh + 2, ew, eh);
    drawEmitter(ex, y + len - 2, ew, eh);
  } else {
    const ew = 16;
    const eh = thick + 12;
    const ey = y - 6;
    drawEmitter(x - ew + 2, ey, ew, eh);
    drawEmitter(x + len - 2, ey, ew, eh);
  }
}

// ============================================================================
// GOAL FLAGPOLE
// ============================================================================

export function drawGoalFlag(
  ctx: CanvasRenderingContext2D,
  goal: GoalDef,
  timeSec: number,
  levelCleared: boolean,
  goalUnlocked = true,
  lockedFlashTimer = 0
) {
  const bx = Math.round(goal.x);
  const by = Math.round(goal.y);
  const topY = by - goal.poleHeight;

  // Pole shadow & shaft
  ctx.fillStyle = '#000000';
  ctx.fillRect(bx - 4, topY, 8, goal.poleHeight);
  ctx.fillStyle = goalUnlocked ? '#D0D8E0' : '#788098';
  ctx.fillRect(bx - 2, topY, 4, goal.poleHeight);
  ctx.fillStyle = goalUnlocked ? '#FFFFFF' : '#A4ACC4';
  ctx.fillRect(bx - 2, topY, 2, goal.poleHeight);

  // Golden top orb (dims when locked)
  ctx.fillStyle = '#000000';
  ctx.fillRect(bx - 7, topY - 12, 14, 14);
  ctx.fillStyle = goalUnlocked ? '#FCD800' : '#707890';
  ctx.fillRect(bx - 5, topY - 10, 10, 10);
  ctx.fillStyle = goalUnlocked ? '#FFF8A8' : '#A8B0C8';
  ctx.fillRect(bx - 4, topY - 9, 4, 4);

  // Fluttering pennant flag (slides down slightly if cleared, muted until all coins collected!)
  const flagY = levelCleared ? by - 36 : topY + 6;
  const wave = goalUnlocked ? Math.floor(timeSec * 6) % 2 : 0;

  // Flag border
  ctx.fillStyle = '#000000';
  ctx.fillRect(bx - 36, flagY - 2, 34, 24);
  // Red pennant when unlocked, cool slate when locked
  ctx.fillStyle = goalUnlocked ? '#D82800' : '#4C5470';
  ctx.fillRect(bx - 34, flagY, 30, 20);

  if (goalUnlocked) {
    ctx.fillStyle = '#5C94FC';
    if (wave === 0) {
      ctx.fillRect(bx - 36, flagY + 14, 4, 8);
    } else {
      ctx.fillRect(bx - 36, flagY - 2, 4, 8);
    }
    // White cross / gold emblem inside flag
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(bx - 22, flagY + 4, 4, 12);
    ctx.fillRect(bx - 26, flagY + 8, 12, 4);
    ctx.fillStyle = '#FCD800';
    ctx.fillRect(bx - 22, flagY + 8, 4, 4);
  } else {
    // Crisp pixel padlock inside locked flag
    ctx.fillStyle = '#FCD800';
    ctx.fillRect(bx - 22, flagY + 4, 6, 4);
    ctx.fillStyle = '#4C5470';
    ctx.fillRect(bx - 20, flagY + 6, 2, 2);
    ctx.fillStyle = '#FCD800';
    ctx.fillRect(bx - 24, flagY + 8, 10, 8);
    ctx.fillStyle = '#000000';
    ctx.fillRect(bx - 20, flagY + 10, 2, 4);

    if (lockedFlashTimer > 0) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(bx - 52, topY - 30, 92, 16);
      ctx.fillStyle = '#D82800';
      ctx.fillRect(bx - 50, topY - 28, 88, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 7px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GET COINS!', bx - 6, topY - 22);
    }
  }
}

// ============================================================================
// OVERWORLD MARIO-SKY BACKGROUND SCENERY (Main Tab Canvas)
// ============================================================================

function drawPixelCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 2
) {
  const s = scale;
  const rx = Math.round(x);
  const ry = Math.round(y);
  // Crisp flat white puffs with sky-blue underside shadow & black outline
  ctx.fillStyle = '#000000';
  ctx.fillRect(rx + 6 * s, ry, 18 * s, 2 * s);
  ctx.fillRect(rx + 2 * s, ry + 2 * s, 4 * s, 4 * s);
  ctx.fillRect(rx + 24 * s, ry + 2 * s, 4 * s, 4 * s);
  ctx.fillRect(rx, ry + 6 * s, 32 * s, 10 * s);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(rx + 6 * s, ry + 2 * s, 18 * s, 12 * s);
  ctx.fillRect(rx + 2 * s, ry + 6 * s, 28 * s, 8 * s);

  // Under-shadow strip
  ctx.fillStyle = '#B8D8FF';
  ctx.fillRect(rx + 2 * s, ry + 12 * s, 28 * s, 2 * s);

  // Subtle retro cloud dots
  ctx.fillStyle = '#000000';
  ctx.fillRect(rx + 12 * s, ry + 6 * s, 2 * s, 3 * s);
  ctx.fillRect(rx + 18 * s, ry + 6 * s, 2 * s, 3 * s);
}

function drawPixelHill(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  bottomY: number,
  width: number,
  height: number
) {
  const steps = Math.max(4, Math.floor(height / 8));
  for (let i = 0; i < steps; i++) {
    const frac = (i + 1) / steps;
    const rowW = Math.round(width * frac);
    const rowH = Math.ceil(height / steps) + 1;
    const rx = Math.round(centerX - rowW / 2);
    const ry = Math.round(bottomY - height + i * (height / steps));

    ctx.fillStyle = '#000000';
    ctx.fillRect(rx - 3, ry - 2, rowW + 6, rowH + 2);
    ctx.fillStyle = '#00A800';
    ctx.fillRect(rx, ry, rowW, rowH);
    // Bright highlight edge on left
    ctx.fillStyle = '#80D010';
    ctx.fillRect(rx + 3, ry, Math.min(8, Math.floor(rowW / 4)), rowH);
  }

  // Classic dark green hill spots
  ctx.fillStyle = '#006800';
  ctx.fillRect(Math.round(centerX - width * 0.16), Math.round(bottomY - height * 0.45), 10, 14);
  ctx.fillRect(Math.round(centerX + width * 0.1), Math.round(bottomY - height * 0.3), 12, 14);
}

function drawPixelBush(
  ctx: CanvasRenderingContext2D,
  x: number,
  bottomY: number,
  w: number
) {
  const rx = Math.round(x);
  const ry = Math.round(bottomY - 22);
  ctx.fillStyle = '#000000';
  ctx.fillRect(rx + 8, ry - 6, w - 16, 28);
  ctx.fillRect(rx, ry + 2, w, 20);
  ctx.fillStyle = '#00A800';
  ctx.fillRect(rx + 10, ry - 4, w - 20, 26);
  ctx.fillRect(rx + 2, ry + 4, w - 4, 18);
  ctx.fillStyle = '#80D010';
  ctx.fillRect(rx + 12, ry - 2, w - 28, 4);
  ctx.fillRect(rx + 6, ry + 6, 12, 4);
}

export function drawOverworldSkyBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  showAbyssFloor = true
) {
  ctx.imageSmoothingEnabled = false;

  // Flat NES Mario Sky Blue (zero gradients!)
  ctx.fillStyle = '#5C94FC';
  ctx.fillRect(0, 0, width, height);

  // Drifting pixel clouds
  const cloudSpacing = 280;
  const numClouds = Math.ceil(width / cloudSpacing) + 2;
  for (let i = 0; i < numClouds; i++) {
    const speed = i % 2 === 0 ? 8 : 5;
    const rawX = ((i * cloudSpacing + timeSec * speed) % (width + 160)) - 90;
    const cy = 78 + (i % 3) * 58;
    const scale = i % 2 === 0 ? 3 : 2;
    drawPixelCloud(ctx, rawX, cy, scale);
  }

  const horizonY = showAbyssFloor ? height - 18 : height;

  // Rolling distant green pixel hills along bottom horizon
  const hillSpacing = 320;
  const numHills = Math.ceil(width / hillSpacing) + 1;
  for (let i = 0; i < numHills; i++) {
    const hx = i * hillSpacing + 110;
    const hw = i % 2 === 0 ? 190 : 124;
    const hh = i % 2 === 0 ? 88 : 54;
    drawPixelHill(ctx, hx, horizonY, hw, hh);
  }

  // Pixel bushes
  for (let i = 0; i < numHills + 1; i++) {
    const bx = i * hillSpacing + 220;
    drawPixelBush(ctx, bx, horizonY, 76);
  }

  // Subtle pixel danger-zone stripe along the very bottom so players know falling = out of bounds
  if (showAbyssFloor) {
    ctx.fillStyle = '#181828';
    ctx.fillRect(0, height - 18, width, 18);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, height - 20, width, 2);
    // Alternating warning chevrons
    for (let x = 0; x < width; x += 28) {
      ctx.fillStyle = '#D82800';
      ctx.fillRect(x, height - 14, 14, 6);
      ctx.fillStyle = '#FCD800';
      ctx.fillRect(x + 14, height - 14, 14, 6);
    }
  }
}
