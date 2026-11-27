import { describe, expect, it } from 'vitest';
import {
  LEVELS,
  computeNonOverlappingPositions,
  getActivePiecesForLevel,
  getLevelById,
} from '../src/game/levels';
import { detectWindowOverlaps } from '../src/game/physics';
import type { WindowRect } from '../src/game/types';

describe('Levels & Non-Overlapping Window Layout', () => {
  it('defines 5 progressive courses with valid START and GOAL roles', () => {
    expect(LEVELS).toHaveLength(5);
    for (const level of LEVELS) {
      expect(level.pieces[0].role).toBe('start');
      expect(level.pieces[0].spawn).toBeDefined();
      const last = level.pieces[level.pieces.length - 1];
      expect(last.role).toBe('goal');
      expect(last.goal).toBeDefined();
    }
  });

  it('caps active platforms cleanly based on Flagsmith max_platforms_allowed', () => {
    const level5 = getLevelById('1-5');
    const capped = getActivePiecesForLevel(level5, 2);
    expect(capped).toHaveLength(2);
    expect(capped[0].role).toBe('start');
    expect(capped[1].role).toBe('goal');

    const full = getActivePiecesForLevel(level5, 5);
    expect(full.length).toBeGreaterThanOrEqual(4);
  });

  it('computes strictly non-overlapping initial and demo layouts on desktop bounds', () => {
    for (const level of LEVELS) {
      for (const useDemo of [false, true]) {
        const positions = computeNonOverlappingPositions(
          level.pieces,
          0,
          60,
          1280,
          640,
          16,
          68,
          useDemo,
        );
        const windows: WindowRect[] = level.pieces.map((p, i) => ({
          pieceIndex: p.index,
          outerX: positions[i].x,
          outerY: positions[i].y,
          outerW: p.width + 16,
          outerH: p.height + 68,
          viewX: positions[i].x + 8,
          viewY: positions[i].y + 60,
          viewW: p.width,
          viewH: p.height,
          velX: 0,
          velY: 0,
          open: true,
          lastSeenTs: 0,
        }));
        expect(detectWindowOverlaps(windows)).toEqual([]);
      }
    }
  });
});
