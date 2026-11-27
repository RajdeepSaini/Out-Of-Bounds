import {
  computeNonOverlappingPositions,
  getActivePiecesForLevel,
  getLevelById,
} from './levels';
import { LevelPieceDef } from './types';

export interface OpenedPopupBatch {
  sessionId: string;
  levelId: string;
  maxPlatforms: number;
  handles: Map<number, Window>;
  blockedIndices: number[];
  initialPositions: { x: number; y: number }[];
}

// Estimated browser chrome margins for initial popup placement
const EST_POPUP_CHROME_W = 16;
const EST_POPUP_CHROME_H = 68;

export function buildPopupUrl(
  sessionId: string,
  levelId: string,
  pieceIndex: number,
  maxPlatforms: number
): string {
  const base = window.location.href.split('?')[0].split('#')[0];
  const params = new URLSearchParams({
    popup: '1',
    session: sessionId,
    level: levelId,
    piece: String(pieceIndex),
    maxp: String(maxPlatforms),
  });
  return `${base}?${params.toString()}`;
}

export function isLikelyIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isPopupUrlSupported(): boolean {
  const proto = window.location.protocol;
  return proto === 'http:' || proto === 'https:' || proto === 'file:';
}

export function computeDesktopPopupPositions(
  pieces: LevelPieceDef[]
): { x: number; y: number }[] {
  const availLeft =
    (window.screen as unknown as { availLeft?: number }).availLeft ?? 0;
  const availTop =
    (window.screen as unknown as { availTop?: number }).availTop ?? 0;
  const availW = Math.max(800, window.screen.availWidth || window.innerWidth);
  const availH = Math.max(600, window.screen.availHeight || window.innerHeight);

  // Leave top strip visible for the main tab HUD bar
  return computeNonOverlappingPositions(
    pieces,
    availLeft,
    availTop + 72,
    availW,
    Math.max(420, availH - 84),
    EST_POPUP_CHROME_W,
    EST_POPUP_CHROME_H,
    false
  );
}

/**
 * Must be invoked synchronously inside a user click gesture for best popup permission success.
 */
export function openPopupsForLevel(
  levelId: string,
  maxPlatforms: number,
  existingSessionId?: string,
  existingHandles?: Map<number, Window>
): OpenedPopupBatch {
  const sessionId =
    existingSessionId ??
    `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const level = getLevelById(levelId);
  const pieces = getActivePiecesForLevel(level, maxPlatforms);
  const initialPositions = computeDesktopPopupPositions(pieces);

  const handles = new Map<number, Window>(existingHandles ?? []);
  const blockedIndices: number[] = [];

  if (!isPopupUrlSupported()) {
    for (const p of pieces) {
      blockedIndices.push(p.index);
    }
    return {
      sessionId,
      levelId,
      maxPlatforms,
      handles,
      blockedIndices,
      initialPositions,
    };
  }

  for (let i = 0; i < pieces.length; i++) {
    const piece = pieces[i];
    const existing = handles.get(piece.index);
    if (existing && !existing.closed) {
      try {
        existing.focus();
      } catch {
        // ignore focus restriction
      }
      continue;
    }

    const pos = initialPositions[i] ?? { x: 60 + i * 280, y: 120 };
    const url = buildPopupUrl(sessionId, levelId, piece.index, maxPlatforms);
    const features = [
      `width=${piece.width}`,
      `height=${piece.height}`,
      `left=${pos.x}`,
      `top=${pos.y}`,
      'menubar=no',
      'toolbar=no',
      'location=no',
      'status=no',
      'scrollbars=no',
      'resizable=no',
    ].join(',');

    try {
      const win = window.open(
        url,
        `oob_${sessionId}_p${piece.index}`,
        features
      );
      if (win && !win.closed) {
        handles.set(piece.index, win);
      } else {
        blockedIndices.push(piece.index);
      }
    } catch {
      blockedIndices.push(piece.index);
    }
  }

  return {
    sessionId,
    levelId,
    maxPlatforms,
    handles,
    blockedIndices,
    initialPositions,
  };
}

export function closePopupBatch(
  handles: Map<number, Window>,
  channel?: BroadcastChannel | null
) {
  if (channel) {
    try {
      channel.postMessage({ type: 'CLOSE_POPUP' });
    } catch {
      // ignore
    }
  }
  for (const [, win] of handles) {
    try {
      if (win && !win.closed) {
        win.close();
      }
    } catch {
      // ignore
    }
  }
  handles.clear();
}
