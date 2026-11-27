import { LevelDef, LevelPieceDef } from './types';

export const LEVELS: LevelDef[] = [
  // =========================================================================
  // LEVEL 1-1: THE FIRST GAP
  // Teaches dragging windows closer to bridge an impossible gap + grabbing coins
  // =========================================================================
  {
    id: '1-1',
    world: '1-1',
    name: 'THE FIRST GAP',
    subtitle: 'DRAG WINDOWS TO BRIDGE THE SKY',
    parTimeSec: 18,
    pieces: [
      {
        index: 0,
        role: 'start',
        title: '1-1 :: START',
        width: 264,
        height: 204,
        headerColor: '#C84C0C',
        platforms: [
          { id: '1-1-p0-floor', x: 12, y: 156, w: 240, h: 48, style: 'ground' },
          { id: '1-1-p0-step', x: 180, y: 132, w: 72, h: 24, style: 'brick' },
        ],
        coins: [{ id: 1, x: 216, y: 102 }],
        springs: [],
        lasers: [],
        spawn: { x: 48, y: 120 },
        initialRelPos: { rx: 0.04, ry: 0.52 },
        demoRelPos: { rx: 0.1, ry: 0.48 },
      },
      {
        index: 1,
        role: 'platform',
        title: '1-1 :: COIN LEDGE',
        width: 240,
        height: 196,
        headerColor: '#2038EC',
        platforms: [
          { id: '1-1-p1-brick1', x: 24, y: 124, w: 72, h: 24, style: 'brick' },
          { id: '1-1-p1-gold', x: 96, y: 124, w: 48, h: 24, style: 'gold' },
          { id: '1-1-p1-brick2', x: 144, y: 124, w: 72, h: 24, style: 'brick' },
        ],
        coins: [
          { id: 2, x: 72, y: 84 },
          { id: 3, x: 120, y: 68 },
          { id: 4, x: 168, y: 84 },
        ],
        springs: [],
        lasers: [],
        initialRelPos: { rx: 0.42, ry: 0.14 },
        demoRelPos: { rx: 0.39, ry: 0.44 },
      },
      {
        index: 2,
        role: 'goal',
        title: '1-1 :: GOAL',
        width: 264,
        height: 216,
        headerColor: '#00A800',
        platforms: [
          { id: '1-1-p2-floor', x: 12, y: 168, w: 240, h: 48, style: 'ground' },
          { id: '1-1-p2-base', x: 156, y: 144, w: 24, h: 24, style: 'castle' },
        ],
        coins: [{ id: 5, x: 84, y: 118 }],
        springs: [],
        lasers: [],
        goal: { x: 168, y: 144, poleHeight: 112 },
        initialRelPos: { rx: 0.72, ry: 0.54 },
        demoRelPos: { rx: 0.67, ry: 0.42 },
      },
    ],
  },

  // =========================================================================
  // LEVEL 1-2: BOING PROTOCOL
  // Introduces the Spring Pad to vault vertically between windows
  // =========================================================================
  {
    id: '1-2',
    world: '1-2',
    name: 'BOING PROTOCOL',
    subtitle: 'POSITION THE SPRING TO LAUNCH HIGH',
    parTimeSec: 22,
    pieces: [
      {
        index: 0,
        role: 'start',
        title: '1-2 :: START',
        width: 252,
        height: 196,
        headerColor: '#C84C0C',
        platforms: [
          { id: '1-2-p0-floor', x: 12, y: 148, w: 228, h: 48, style: 'ground' },
          { id: '1-2-p0-gold', x: 156, y: 100, w: 24, h: 24, style: 'gold' },
        ],
        coins: [{ id: 1, x: 168, y: 70 }],
        springs: [],
        lasers: [],
        spawn: { x: 44, y: 112 },
        initialRelPos: { rx: 0.04, ry: 0.6 },
        demoRelPos: { rx: 0.1, ry: 0.56 },
      },
      {
        index: 1,
        role: 'spring',
        title: '1-2 :: SPRING PAD',
        width: 240,
        height: 204,
        headerColor: '#B81C5C',
        platforms: [
          { id: '1-2-p1-floor', x: 24, y: 156, w: 192, h: 48, style: 'brick' },
        ],
        coins: [
          { id: 2, x: 120, y: 88 },
          { id: 3, x: 120, y: 42 },
        ],
        springs: [{ id: '1-2-sp1', x: 96, y: 132, w: 48, h: 24, power: 960 }],
        lasers: [],
        initialRelPos: { rx: 0.68, ry: 0.6 },
        demoRelPos: { rx: 0.39, ry: 0.56 },
      },
      {
        index: 2,
        role: 'goal',
        title: '1-2 :: SKY GOAL',
        width: 264,
        height: 212,
        headerColor: '#00A800',
        platforms: [
          { id: '1-2-p2-floor', x: 12, y: 164, w: 240, h: 48, style: 'ground' },
          { id: '1-2-p2-base', x: 168, y: 140, w: 24, h: 24, style: 'castle' },
        ],
        coins: [
          { id: 4, x: 64, y: 120 },
          { id: 5, x: 112, y: 98 },
        ],
        springs: [],
        lasers: [],
        goal: { x: 180, y: 140, poleHeight: 112 },
        initialRelPos: { rx: 0.36, ry: 0.08 },
        demoRelPos: { rx: 0.65, ry: 0.14 },
      },
    ],
  },

  // =========================================================================
  // LEVEL 1-3: STAIRWAY OUT
  // 4 windows: multi-step ascent + spring vault to an upper goal
  // =========================================================================
  {
    id: '1-3',
    world: '1-3',
    name: 'STAIRWAY OUT',
    subtitle: 'BUILD A SKY STAIRCASE WITHOUT OVERLAP',
    parTimeSec: 28,
    pieces: [
      {
        index: 0,
        role: 'start',
        title: '1-3 :: START',
        width: 240,
        height: 192,
        headerColor: '#C84C0C',
        platforms: [
          { id: '1-3-p0-floor', x: 12, y: 144, w: 216, h: 48, style: 'ground' },
        ],
        coins: [{ id: 1, x: 176, y: 108 }],
        springs: [],
        lasers: [],
        spawn: { x: 40, y: 108 },
        initialRelPos: { rx: 0.03, ry: 0.62 },
        demoRelPos: { rx: 0.05, ry: 0.58 },
      },
      {
        index: 1,
        role: 'platform',
        title: '1-3 :: TWIN STEPS',
        width: 240,
        height: 196,
        headerColor: '#2038EC',
        platforms: [
          { id: '1-3-p1-low', x: 16, y: 140, w: 96, h: 24, style: 'brick' },
          { id: '1-3-p1-high', x: 124, y: 96, w: 96, h: 24, style: 'gold' },
        ],
        coins: [
          { id: 2, x: 64, y: 106 },
          { id: 3, x: 172, y: 60 },
        ],
        springs: [],
        lasers: [],
        optional: true,
        initialRelPos: { rx: 0.68, ry: 0.1 },
        demoRelPos: { rx: 0.29, ry: 0.54 },
      },
      {
        index: 2,
        role: 'spring',
        title: '1-3 :: SPRING WELL',
        width: 240,
        height: 204,
        headerColor: '#B81C5C',
        platforms: [
          { id: '1-3-p2-left', x: 16, y: 132, w: 48, h: 48, style: 'stone' },
          { id: '1-3-p2-mid', x: 64, y: 156, w: 112, h: 24, style: 'brick' },
          { id: '1-3-p2-right', x: 176, y: 132, w: 48, h: 48, style: 'stone' },
        ],
        coins: [
          { id: 4, x: 120, y: 84 },
          { id: 5, x: 120, y: 38 },
        ],
        springs: [{ id: '1-3-sp1', x: 96, y: 132, w: 48, h: 24, power: 975 }],
        lasers: [],
        initialRelPos: { rx: 0.36, ry: 0.62 },
        demoRelPos: { rx: 0.53, ry: 0.52 },
      },
      {
        index: 3,
        role: 'goal',
        title: '1-3 :: CLOUD GOAL',
        width: 256,
        height: 208,
        headerColor: '#00A800',
        platforms: [
          { id: '1-3-p3-floor', x: 12, y: 160, w: 232, h: 48, style: 'ground' },
          { id: '1-3-p3-base', x: 164, y: 136, w: 24, h: 24, style: 'castle' },
        ],
        coins: [{ id: 6, x: 80, y: 114 }],
        springs: [],
        lasers: [],
        goal: { x: 176, y: 136, poleHeight: 108 },
        initialRelPos: { rx: 0.06, ry: 0.08 },
        demoRelPos: { rx: 0.74, ry: 0.1 },
      },
    ],
  },

  // =========================================================================
  // LEVEL 1-4: LASER GATE
  // Introduces Pulsed Laser hazards (respects Flagsmith hazard_lasers_enabled)
  // =========================================================================
  {
    id: '1-4',
    world: '1-4',
    name: 'LASER GATE',
    subtitle: 'TIME YOUR JUMPS PAST PULSED BEAMS',
    parTimeSec: 32,
    pieces: [
      {
        index: 0,
        role: 'start',
        title: '1-4 :: START',
        width: 240,
        height: 192,
        headerColor: '#C84C0C',
        platforms: [
          { id: '1-4-p0-floor', x: 12, y: 144, w: 216, h: 48, style: 'ground' },
        ],
        coins: [{ id: 1, x: 184, y: 108 }],
        springs: [],
        lasers: [],
        spawn: { x: 40, y: 108 },
        initialRelPos: { rx: 0.03, ry: 0.1 },
        demoRelPos: { rx: 0.05, ry: 0.56 },
      },
      {
        index: 1,
        role: 'laser',
        title: '1-4 :: LASER GATE',
        width: 264,
        height: 204,
        headerColor: '#981818',
        platforms: [
          { id: '1-4-p1-floor', x: 12, y: 156, w: 240, h: 48, style: 'stone' },
        ],
        coins: [
          { id: 2, x: 76, y: 114 },
          { id: 3, x: 188, y: 114 },
        ],
        springs: [],
        lasers: [
          {
            id: '1-4-lz1',
            orientation: 'vertical',
            x: 126,
            y: 22,
            length: 134,
            thickness: 12,
            cycleSec: 2.8,
            activeSec: 1.0,
            warnSec: 0.6,
            phaseOffset: 0.0,
          },
        ],
        initialRelPos: { rx: 0.68, ry: 0.58 },
        demoRelPos: { rx: 0.29, ry: 0.54 },
      },
      {
        index: 2,
        role: 'spring',
        title: '1-4 :: SPRING VAULT',
        width: 236,
        height: 204,
        headerColor: '#B81C5C',
        platforms: [
          { id: '1-4-p2-floor', x: 36, y: 156, w: 164, h: 48, style: 'brick' },
        ],
        coins: [
          { id: 4, x: 118, y: 82 },
          { id: 5, x: 118, y: 38 },
        ],
        springs: [{ id: '1-4-sp1', x: 94, y: 132, w: 48, h: 24, power: 985 }],
        lasers: [],
        optional: true,
        initialRelPos: { rx: 0.36, ry: 0.08 },
        demoRelPos: { rx: 0.55, ry: 0.54 },
      },
      {
        index: 3,
        role: 'goal',
        title: '1-4 :: CASTLE GOAL',
        width: 264,
        height: 212,
        headerColor: '#00A800',
        platforms: [
          { id: '1-4-p3-floor', x: 12, y: 164, w: 240, h: 48, style: 'castle' },
          { id: '1-4-p3-base', x: 176, y: 140, w: 24, h: 24, style: 'gold' },
        ],
        coins: [{ id: 6, x: 78, y: 116 }],
        springs: [],
        lasers: [
          {
            id: '1-4-lz2',
            orientation: 'vertical',
            x: 114,
            y: 22,
            length: 142,
            thickness: 12,
            cycleSec: 3.0,
            activeSec: 0.95,
            warnSec: 0.65,
            phaseOffset: 1.4,
          },
        ],
        goal: { x: 188, y: 140, poleHeight: 112 },
        initialRelPos: { rx: 0.04, ry: 0.6 },
        demoRelPos: { rx: 0.75, ry: 0.1 },
      },
    ],
  },

  // =========================================================================
  // LEVEL 1-5: OUT OF BOUNDS (FINALE)
  // 5 windows: split bricks, pulsed lasers, turbo spring, guarded castle flag
  // =========================================================================
  {
    id: '1-5',
    world: '1-5',
    name: 'OUT OF BOUNDS',
    subtitle: 'MASTER THE 5-WINDOW GAUNTLET',
    parTimeSec: 40,
    pieces: [
      {
        index: 0,
        role: 'start',
        title: '1-5 :: START',
        width: 228,
        height: 188,
        headerColor: '#C84C0C',
        platforms: [
          { id: '1-5-p0-floor', x: 12, y: 140, w: 204, h: 48, style: 'ground' },
        ],
        coins: [{ id: 1, x: 172, y: 102 }],
        springs: [],
        lasers: [],
        spawn: { x: 36, y: 104 },
        initialRelPos: { rx: 0.02, ry: 0.62 },
        demoRelPos: { rx: 0.02, ry: 0.58 },
      },
      {
        index: 1,
        role: 'platform',
        title: '1-5 :: SPLIT BRICKS',
        width: 240,
        height: 188,
        headerColor: '#2038EC',
        platforms: [
          { id: '1-5-p1-left', x: 16, y: 132, w: 72, h: 24, style: 'brick' },
          { id: '1-5-p1-right', x: 144, y: 108, w: 80, h: 24, style: 'gold' },
        ],
        coins: [
          { id: 2, x: 116, y: 78 },
          { id: 3, x: 184, y: 72 },
        ],
        springs: [],
        lasers: [],
        optional: true,
        initialRelPos: { rx: 0.36, ry: 0.06 },
        demoRelPos: { rx: 0.22, ry: 0.56 },
      },
      {
        index: 2,
        role: 'laser',
        title: '1-5 :: LASER TOWER',
        width: 252,
        height: 196,
        headerColor: '#981818',
        platforms: [
          { id: '1-5-p2-floor', x: 12, y: 148, w: 228, h: 48, style: 'stone' },
        ],
        coins: [
          { id: 4, x: 64, y: 108 },
          { id: 5, x: 188, y: 108 },
        ],
        springs: [],
        lasers: [
          {
            id: '1-5-lz1',
            orientation: 'vertical',
            x: 120,
            y: 22,
            length: 126,
            thickness: 12,
            cycleSec: 2.5,
            activeSec: 0.95,
            warnSec: 0.55,
            phaseOffset: 0.3,
          },
        ],
        initialRelPos: { rx: 0.72, ry: 0.6 },
        demoRelPos: { rx: 0.44, ry: 0.52 },
      },
      {
        index: 3,
        role: 'spring',
        title: '1-5 :: TURBO SPRING',
        width: 224,
        height: 196,
        headerColor: '#B81C5C',
        platforms: [
          { id: '1-5-p3-floor', x: 32, y: 148, w: 160, h: 48, style: 'brick' },
        ],
        coins: [
          { id: 6, x: 112, y: 80 },
          { id: 7, x: 112, y: 34 },
        ],
        springs: [{ id: '1-5-sp1', x: 88, y: 124, w: 48, h: 24, power: 1015 }],
        lasers: [],
        optional: true,
        initialRelPos: { rx: 0.04, ry: 0.08 },
        demoRelPos: { rx: 0.68, ry: 0.5 },
      },
      {
        index: 4,
        role: 'goal',
        title: '1-5 :: FINAL FLAG',
        width: 264,
        height: 212,
        headerColor: '#00A800',
        platforms: [
          { id: '1-5-p4-floor', x: 12, y: 164, w: 240, h: 48, style: 'castle' },
          { id: '1-5-p4-base', x: 180, y: 140, w: 24, h: 24, style: 'gold' },
        ],
        coins: [{ id: 8, x: 80, y: 76 }],
        springs: [],
        lasers: [
          {
            id: '1-5-lz2',
            orientation: 'horizontal',
            x: 22,
            y: 116,
            length: 132,
            thickness: 12,
            cycleSec: 2.7,
            activeSec: 1.0,
            warnSec: 0.55,
            phaseOffset: 1.1,
          },
        ],
        goal: { x: 192, y: 140, poleHeight: 112 },
        initialRelPos: { rx: 0.7, ry: 0.06 },
        demoRelPos: { rx: 0.72, ry: 0.08 },
      },
    ],
  },
];

export function getLevelById(levelId: string): LevelDef {
  return LEVELS.find((l) => l.id === levelId) ?? LEVELS[0];
}

/**
 * Respects Flagsmith's `max_platforms_allowed` remote config knob cleanly.
 * Always keeps START (first) and GOAL (last), and keeps up to maxAllowed total windows.
 */
export function getActivePiecesForLevel(
  level: LevelDef,
  maxPlatformsAllowed: number
): LevelPieceDef[] {
  const cap = Math.max(2, Math.min(8, Math.floor(maxPlatformsAllowed || 5)));
  if (level.pieces.length <= cap) {
    return level.pieces.map((p, idx) => ({ ...p, index: idx }));
  }

  const start = level.pieces[0];
  const goal = level.pieces[level.pieces.length - 1];
  const middle = level.pieces.slice(1, -1);

  // Prioritize required (non-optional) pieces first
  const required = middle.filter((p) => !p.optional);
  const optional = middle.filter((p) => p.optional);
  const selectedMiddle = [...required, ...optional].slice(0, cap - 2);
  // Restore original order
  selectedMiddle.sort((a, b) => a.index - b.index);

  return [start, ...selectedMiddle, goal].map((p, idx) => ({
    ...p,
    index: idx,
  }));
}

export function countLevelCoins(pieces: LevelPieceDef[]): number {
  return pieces.reduce((sum, p) => sum + p.coins.length, 0);
}

/**
 * Computes guaranteed non-overlapping outer top-left coordinates for windows
 * inside an available bounding box (either monitor availWidth/Height or in-page container).
 */
export function computeNonOverlappingPositions(
  pieces: LevelPieceDef[],
  areaX: number,
  areaY: number,
  areaW: number,
  areaH: number,
  chromeW: number,
  chromeH: number,
  useDemoLayout = false
): { x: number; y: number }[] {
  const margin = 16;
  const gap = 18;
  const placed: { x: number; y: number; w: number; h: number }[] = [];

  for (const piece of pieces) {
    const outerW = piece.width + chromeW;
    const outerH = piece.height + chromeH;
    const rel = useDemoLayout ? piece.demoRelPos : piece.initialRelPos;

    let x = Math.round(areaX + margin + rel.rx * Math.max(0, areaW - outerW - margin * 2));
    let y = Math.round(areaY + margin + rel.ry * Math.max(0, areaH - outerH - margin * 2));

    x = Math.max(areaX + margin, Math.min(areaX + areaW - outerW - margin, x));
    y = Math.max(areaY + margin, Math.min(areaY + areaH - outerH - margin, y));

    const collides = (cx: number, cy: number, pad: number) =>
      placed.some(
        (b) =>
          cx < b.x + b.w + pad &&
          cx + outerW + pad > b.x &&
          cy < b.y + b.h + pad &&
          cy + outerH + pad > b.y
      );

    if (collides(x, y, gap)) {
      const targetX = x;
      const targetY = y;
      const minX = areaX + margin;
      const maxX = Math.max(minX, areaX + areaW - outerW - margin);
      const minY = areaY + margin;
      const maxY = Math.max(minY, areaY + areaH - outerH - margin);

      let found = false;
      for (const pad of [gap, 6, 1]) {
        let bestX = targetX;
        let bestY = targetY;
        let bestDist = Infinity;
        const stepX = 16;
        const stepY = 16;

        for (let cy = minY; cy <= maxY; cy += stepY) {
          for (let cx = minX; cx <= maxX; cx += stepX) {
            if (!collides(cx, cy, pad)) {
              const dist = (cx - targetX) * (cx - targetX) + (cy - targetY) * (cy - targetY);
              if (dist < bestDist) {
                bestDist = dist;
                bestX = cx;
                bestY = cy;
              }
            }
          }
        }
        if (bestDist < Infinity) {
          x = bestX;
          y = bestY;
          found = true;
          break;
        }
      }

      // Final clean non-overlapping extension if screen height cannot physically hold all rows
      if (!found) {
        const rightEdge = placed.reduce((m, b) => Math.max(m, b.x + b.w + 8), areaX + margin);
        x = rightEdge;
        y = minY;
      }
    }

    placed.push({ x, y, w: outerW, h: outerH });
  }

  return placed.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
}
