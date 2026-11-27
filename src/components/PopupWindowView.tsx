import React, { useEffect, useRef } from 'react';
import { getActivePiecesForLevel, getLevelById } from '../game/levels';
import { renderPieceCanvas } from '../game/renderer';
import {
  GameTickPayload,
  HostToPopupMessage,
  PopupToHostMessage,
  WindowRect,
} from '../game/types';

export interface PopupParams {
  sessionId: string;
  levelId: string;
  pieceIndex: number;
  maxPlatforms: number;
}

const FORWARDED_CODES = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'KeyA',
  'KeyD',
  'KeyW',
  'KeyS',
  'Space',
  'KeyR',
]);

function measurePopupRect(
  pieceIndex: number,
  velX: number,
  velY: number
): Omit<WindowRect, 'open' | 'lastSeenTs'> {
  const outerX = window.screenX ?? window.screenLeft ?? 0;
  const outerY = window.screenY ?? window.screenTop ?? 0;
  const outerW = Math.max(window.outerWidth || 0, window.innerWidth);
  const outerH = Math.max(window.outerHeight || 0, window.innerHeight);

  // Estimate native browser chrome border + titlebar height
  const chromeX = Math.max(0, Math.round((outerW - window.innerWidth) / 2));
  const chromeTop = Math.max(0, outerH - window.innerHeight - chromeX);

  return {
    pieceIndex,
    outerX,
    outerY,
    outerW,
    outerH,
    viewX: outerX + chromeX,
    viewY: outerY + chromeTop,
    viewW: window.innerWidth,
    viewH: window.innerHeight,
    velX,
    velY,
  };
}

export const PopupWindowView: React.FC<PopupParams> = ({
  sessionId,
  levelId,
  pieceIndex,
  maxPlatforms,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const latestTickRef = useRef<GameTickPayload | null>(null);

  useEffect(() => {
    const level = getLevelById(levelId);
    const activePieces = getActivePiecesForLevel(level, maxPlatforms);
    const piece = activePieces[pieceIndex] ?? activePieces[0];
    if (!piece) return;

    document.title = `${piece.title} — OUT OF BOUNDS`;

    const sourceId = `popup_${pieceIndex}_${Math.random().toString(36).slice(2, 7)}`;
    const channel = new BroadcastChannel(`out-of-bounds-${sessionId}`);

    const post = (msg: PopupToHostMessage) => {
      try {
        channel.postMessage(msg);
      } catch {
        // channel may be closed
      }
    };

    // Send initial hello with exact measured coordinates
    const initialRect = measurePopupRect(pieceIndex, 0, 0);
    post({
      type: 'POPUP_HELLO',
      pieceIndex,
      rect: initialRect,
      ts: performance.now(),
    });

    // Listen to ticks & lifecycle commands from host
    channel.onmessage = (event: MessageEvent<HostToPopupMessage>) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'GAME_TICK') {
        latestTickRef.current = msg;
      } else if (msg.type === 'CLOSE_POPUP') {
        window.close();
      } else if (msg.type === 'PING') {
        post({
          type: 'POPUP_RECT',
          pieceIndex,
          rect: measurePopupRect(pieceIndex, 0, 0),
          ts: performance.now(),
        });
      }
    };

    // Forward keyboard controls from ANY focused popup to host
    const heldLocal = new Set<string>();

    const onKeyDown = (e: KeyboardEvent) => {
      if (!FORWARDED_CODES.has(e.code)) return;
      e.preventDefault();
      if (e.repeat && heldLocal.has(e.code)) return;
      heldLocal.add(e.code);
      post({
        type: 'INPUT_KEY',
        code: e.code,
        pressed: true,
        sourceId,
      });
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (!FORWARDED_CODES.has(e.code)) return;
      e.preventDefault();
      heldLocal.delete(e.code);
      post({
        type: 'INPUT_KEY',
        code: e.code,
        pressed: false,
        sourceId,
      });
    };

    const clearHeldKeys = () => {
      if (heldLocal.size > 0) {
        heldLocal.clear();
      }
      post({
        type: 'INPUT_BLUR',
        sourceId,
      });
    };

    const onBeforeUnload = () => {
      clearHeldKeys();
      post({
        type: 'POPUP_CLOSED',
        pieceIndex,
      });
    };

    const onVisibilityChange = () => {
      if (document.hidden) clearHeldKeys();
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp, { passive: false });
    window.addEventListener('blur', clearHeldKeys);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('beforeunload', onBeforeUnload);

    // Master 60fps canvas loop & screen-rect broadcaster (ZERO React setState!)
    let rafId = 0;
    let prevX = initialRect.viewX;
    let prevY = initialRect.viewY;
    let prevOuterW = initialRect.outerW;
    let prevOuterH = initialRect.outerH;
    let prevRectTime = performance.now();
    let lastHeartbeatTime = performance.now();
    let smoothVelX = 0;
    let smoothVelY = 0;

    const frame = (now: number) => {
      const dt = Math.max(0.004, Math.min(0.1, (now - prevRectTime) / 1000));
      const rawRect = measurePopupRect(pieceIndex, 0, 0);

      const moved =
        rawRect.viewX !== prevX ||
        rawRect.viewY !== prevY ||
        rawRect.outerW !== prevOuterW ||
        rawRect.outerH !== prevOuterH;

      const instVx = (rawRect.viewX - prevX) / dt;
      const instVy = (rawRect.viewY - prevY) / dt;
      smoothVelX = moved ? smoothVelX * 0.45 + instVx * 0.55 : smoothVelX * 0.6;
      smoothVelY = moved ? smoothVelY * 0.45 + instVy * 0.55 : smoothVelY * 0.6;

      if (Math.abs(smoothVelX) < 5) smoothVelX = 0;
      if (Math.abs(smoothVelY) < 5) smoothVelY = 0;

      const currentRect = {
        ...rawRect,
        velX: smoothVelX,
        velY: smoothVelY,
      };

      if (moved || now - lastHeartbeatTime >= 75) {
        post({
          type: 'POPUP_RECT',
          pieceIndex,
          rect: currentRect,
          ts: now,
        });
        prevX = rawRect.viewX;
        prevY = rawRect.viewY;
        prevOuterW = rawRect.outerW;
        prevOuterH = rawRect.outerH;
        prevRectTime = now;
        lastHeartbeatTime = now;
      }

      // Render ONLY this popup's level piece + overlapping player
      const canvas = canvasRef.current;
      if (canvas) {
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const tick = latestTickRef.current;
          const fallbackPlayer = {
            x: piece.spawn ? currentRect.viewX + piece.spawn.x : -9999,
            y: piece.spawn ? currentRect.viewY + piece.spawn.y : -9999,
            w: 22,
            h: 30,
            vx: 0,
            vy: 0,
            facing: 1 as const,
            animState: 'idle' as const,
            animTime: now / 1000,
            onGround: true,
            groundedPieceIndex: 0,
            dead: false,
            deathTimer: 0,
            deathCause: null,
            won: false,
            winTimer: 0,
          };

          const isOverlapping = tick
            ? tick.overlapPieceIndices.includes(pieceIndex)
            : false;

          renderPieceCanvas({
            ctx,
            canvasWidth: w,
            canvasHeight: h,
            piece,
            windowRect: currentRect,
            player: tick ? tick.player : fallbackPlayer,
            collectedCoins: tick ? tick.collectedCoins : [],
            goalUnlocked: tick ? tick.goalUnlocked : true,
            goalLockedFlashTimer: tick ? tick.goalLockedFlashTimer : 0,
            springBounceTimers: tick ? tick.springBounceTimers : {},
            laserTime: tick ? tick.laserTime : now / 1000,
            lasersEnabled: tick ? tick.lasersEnabled : true,
            timeSec: tick ? tick.timeSec : now / 1000,
            levelCleared: tick ? tick.levelCleared : false,
            isOverlapping,
            pausedOverlap: tick ? tick.pausedOverlap : false,
            particles: tick ? tick.particles : [],
          });

          // Crisp corner piece tag so player instantly recognizes piece #1, #2, etc.
          if (!isOverlapping) {
            ctx.fillStyle = '#000000';
            ctx.fillRect(6, 6, 78, 16);
            ctx.fillStyle = piece.headerColor;
            ctx.fillRect(8, 8, 74, 12);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 8px "Press Start 2P", monospace';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            const badge =
              piece.role === 'start'
                ? 'START'
                : piece.role === 'goal'
                  ? 'GOAL'
                  : `PIECE ${pieceIndex + 1}`;
            ctx.fillText(badge, 12, 14);
          }
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeldKeys);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('beforeunload', onBeforeUnload);
      channel.close();
    };
  }, [sessionId, levelId, pieceIndex, maxPlatforms]);

  return (
    <div className="w-screen h-screen overflow-hidden bg-[#5C94FC] m-0 p-0">
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};
