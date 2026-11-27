import { describe, expect, it, vi } from 'vitest';
import { getLevelById } from '../src/game/levels';
import { createInitialPlayer } from '../src/game/physics';
import { doesRectOverlap, renderPieceCanvas } from '../src/game/renderer';
import * as sprites from '../src/game/sprites';

function makeMockCtx() {
  const ctx: Record<string, unknown> = {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'top',
    imageSmoothingEnabled: true,
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    rect: vi.fn(),
    clip: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
  };
  return ctx as unknown as CanvasRenderingContext2D;
}

describe('Per-Popup Isolated Rendering & Single-Character Ownership', () => {
  it('draws ONLY the assigned piece platforms and renders player strictly when inside window bounds', () => {
    const level = getLevelById('1-1');
    const startPiece = level.pieces[0];
    const coinPiece = level.pieces[1];

    const startWinRect = { viewX: 50, viewY: 200, viewW: startPiece.width, viewH: startPiece.height };
    const coinWinRect = { viewX: 500, viewY: 200, viewW: coinPiece.width, viewH: coinPiece.height };
    const player = createInitialPlayer(startPiece, {
      ...startWinRect,
      pieceIndex: 0,
      outerX: 47,
      outerY: 174,
      outerW: startPiece.width + 6,
      outerH: startPiece.height + 29,
      velX: 0,
      velY: 0,
      open: true,
      lastSeenTs: 0,
    });

    const platformSpy = vi.spyOn(sprites, 'drawPlatform');
    const playerSpy = vi.spyOn(sprites, 'drawPlayerSprite');

    // Render Piece 0 (START) where Pip stands
    renderPieceCanvas({
      ctx: makeMockCtx(),
      canvasWidth: startPiece.width,
      canvasHeight: startPiece.height,
      piece: startPiece,
      windowRect: startWinRect,
      player,
      collectedCoins: [],
      springBounceTimers: {},
      laserTime: 0,
      lasersEnabled: true,
      timeSec: 0,
      levelCleared: false,
      isOverlapping: false,
      pausedOverlap: false,
      particles: [],
    });

    expect(platformSpy).toHaveBeenCalledTimes(startPiece.platforms.length);
    expect(playerSpy).toHaveBeenCalledTimes(1);

    platformSpy.mockClear();
    playerSpy.mockClear();

    // Render Piece 1 (COIN LEDGE) far away from Pip
    renderPieceCanvas({
      ctx: makeMockCtx(),
      canvasWidth: coinPiece.width,
      canvasHeight: coinPiece.height,
      piece: coinPiece,
      windowRect: coinWinRect,
      player,
      collectedCoins: [],
      springBounceTimers: {},
      laserTime: 0,
      lasersEnabled: true,
      timeSec: 0,
      levelCleared: false,
      isOverlapping: false,
      pausedOverlap: false,
      particles: [],
    });

    expect(platformSpy).toHaveBeenCalledTimes(coinPiece.platforms.length);
    expect(playerSpy).not.toHaveBeenCalled();
    expect(
      doesRectOverlap(player.x, player.y, player.w, player.h, coinWinRect.viewX, coinWinRect.viewY, coinWinRect.viewW, coinWinRect.viewH),
    ).toBe(false);

    platformSpy.mockRestore();
    playerSpy.mockRestore();
  });
});

