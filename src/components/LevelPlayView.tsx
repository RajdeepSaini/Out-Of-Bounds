import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audio } from '../game/audio';
import { flagsmithService } from '../game/flagsmith';
import {
  computeNonOverlappingPositions,
  countLevelCoins,
  getActivePiecesForLevel,
  getLevelById,
  LEVELS,
} from '../game/levels';
import {
  createInitialPlayer,
  detectWindowOverlaps,
  PhysicsContext,
  stepPhysics,
} from '../game/physics';
import {
  closePopupBatch,
  OpenedPopupBatch,
  openPopupsForLevel,
} from '../game/popupManager';
import { doesRectOverlap, renderPieceCanvas } from '../game/renderer';
import { drawOverworldSkyBackground, drawPlayerSprite } from '../game/sprites';
import {
  FlagsmithRuntimeState,
  GameTickPayload,
  HudSnapshot,
  LevelPieceDef,
  PhysicsVariant,
  PopupToHostMessage,
  WindowMode,
  WindowRect,
} from '../game/types';
import { CourseClearModal } from './CourseClearModal';
import {
  BackIcon,
  ClockIcon,
  CoinIcon,
  GripIcon,
  LockIcon,
  RestartIcon,
  SettingsIcon,
  SkullIcon,
  SpeakerOffIcon,
  SpeakerOnIcon,
  WarningIcon,
  WindowIcon,
} from './PixelIcons';

const HUD_HEIGHT = 44;
const SIM_BORDER = 3;
const SIM_TITLEBAR_H = 26;
const FIXED_DT = 1 / 120;

interface LevelPlayViewProps {
  levelId: string;
  windowMode: WindowMode;
  isDemoRun: boolean;
  initialPopupBatch: OpenedPopupBatch | null;
  flagsmithState: FlagsmithRuntimeState;
  muted: boolean;
  settingsOpen: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onChangeWindowMode: (mode: WindowMode) => void;
  onBackToMenu: () => void;
  onSelectNextLevel: (nextLevelId: string, popupBatch: OpenedPopupBatch | null) => void;
  onLevelClearedProgress: (
    levelId: string,
    timeSec: number,
    coins: number
  ) => void;
}

function makeSimulatedWindowRect(
  piece: LevelPieceDef,
  outerX: number,
  outerY: number
): WindowRect {
  return {
    pieceIndex: piece.index,
    outerX,
    outerY,
    outerW: piece.width + SIM_BORDER * 2,
    outerH: piece.height + SIM_TITLEBAR_H + SIM_BORDER,
    viewX: outerX + SIM_BORDER,
    viewY: outerY + SIM_TITLEBAR_H,
    viewW: piece.width,
    viewH: piece.height,
    velX: 0,
    velY: 0,
    open: true,
    lastSeenTs: performance.now(),
  };
}

export const LevelPlayView: React.FC<LevelPlayViewProps> = ({
  levelId,
  windowMode,
  isDemoRun,
  initialPopupBatch,
  flagsmithState,
  muted,
  settingsOpen,
  onToggleMute,
  onOpenSettings,
  onChangeWindowMode,
  onBackToMenu,
  onSelectNextLevel,
  onLevelClearedProgress,
}) => {
  const level = useMemo(() => getLevelById(levelId), [levelId]);
  const activePieces = useMemo(
    () => getActivePiecesForLevel(level, flagsmithState.maxPlatformsAllowed),
    [level, flagsmithState.maxPlatformsAllowed]
  );
  const totalCoins = useMemo(() => countLevelCoins(activePieces), [activePieces]);

  const nextLevel = useMemo(() => {
    const idx = LEVELS.findIndex((l) => l.id === levelId);
    return idx >= 0 && idx + 1 < LEVELS.length ? LEVELS[idx + 1] : null;
  }, [levelId]);

  // Discrete React HUD state (NEVER updated at 60fps!)
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    levelId: level.id,
    levelName: level.name,
    coins: 0,
    totalCoins,
    goalUnlocked: totalCoins === 0,
    timeSec: 0,
    deaths: 0,
    pausedOverlap: false,
    overlapPieceIndices: [],
    levelCleared: false,
    openPopupCount: windowMode === 'simulated' ? activePieces.length : 0,
    expectedPopupCount: activePieces.length,
    missingPieceIndices: [],
    demoAutoPlaying: isDemoRun,
  }));

  // Refs for 60fps zero-lag engine state
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const simWindowElsRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const simCanvasElsRef = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const renderCountRef = useRef(0);
  renderCountRef.current += 1;

  const popupSessionIdRef = useRef<string>(
    initialPopupBatch?.sessionId ??
    `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  );
  const popupHandlesRef = useRef<Map<number, Window>>(
    new Map(initialPopupBatch?.handles ?? [])
  );
  const channelRef = useRef<BroadcastChannel | null>(null);
  const popupHelloReceivedRef = useRef<Set<number>>(new Set());
  const pendingCloseTimerRef = useRef<number | null>(null);

  const settingsOpenRef = useRef(settingsOpen);
  settingsOpenRef.current = settingsOpen;

  const flagsmithRef = useRef(flagsmithState);
  flagsmithRef.current = flagsmithState;

  const windowModeRef = useRef(windowMode);
  windowModeRef.current = windowMode;

  // Per-source keyboard state map ("host" + each popup's sourceId)
  const heldKeysBySourceRef = useRef<Map<string, Set<string>>>(new Map());
  const jumpQueuedRef = useRef(false);

  // Physics simulation state stored strictly in refs (ZERO React re-renders at 60fps!)
  const physRef = useRef<PhysicsContext | null>(null);
  const elapsedMsRef = useRef(0);
  const deathsRef = useRef(0);
  const pausedOverlapRef = useRef(false);
  const overlapIndicesRef = useRef<number[]>([]);
  const levelClearedRef = useRef(false);
  const quitSentRef = useRef(false);
  const playerMovedYetRef = useRef(false);
  const clearTimeSecRef = useRef(0);
  const lockedVariantRef = useRef<PhysicsVariant>(flagsmithState.physicsVariant);
  const lockedFromServerRef = useRef<boolean>(flagsmithState.connectedToServer);

  // Drag state for In-Page Simulated Windows (strictly refs)
  const dragStateRef = useRef<{
    pieceIndex: number;
    pointerId: number;
    offsetX: number;
    offsetY: number;
    lastX: number;
    lastY: number;
    lastTs: number;
  } | null>(null);
  const topZRef = useRef(20);

  // Demo auto-arrange animation refs
  const demoAnimRef = useRef<{
    active: boolean;
    elapsed: number;
    duration: number;
    from: { x: number; y: number }[];
    to: { x: number; y: number }[];
  } | null>(null);

  // Helper to sync discrete HUD updates only when meaningful values change
  const pushHudSnapshot = useCallback(
    (force = false) => {
      const phys = physRef.current;
      if (!phys) return;

      const missing: number[] = [];
      let openCount = 0;
      for (const w of phys.windows) {
        if (w.open) {
          openCount++;
        } else {
          missing.push(w.pieceIndex);
        }
      }

      const next: HudSnapshot = {
        levelId: level.id,
        levelName: level.name,
        coins: phys.collectedCoins.size,
        totalCoins,
        goalUnlocked: phys.collectedCoins.size >= totalCoins,
        timeSec: levelClearedRef.current
          ? clearTimeSecRef.current
          : elapsedMsRef.current / 1000,
        deaths: deathsRef.current,
        pausedOverlap: pausedOverlapRef.current,
        overlapPieceIndices: [...overlapIndicesRef.current],
        levelCleared: levelClearedRef.current,
        openPopupCount: openCount,
        expectedPopupCount: activePieces.length,
        missingPieceIndices: missing,
        demoAutoPlaying: Boolean(demoAnimRef.current?.active),
      };

      setHud((prev) => {
        if (
          !force &&
          prev.coins === next.coins &&
          prev.deaths === next.deaths &&
          prev.pausedOverlap === next.pausedOverlap &&
          prev.levelCleared === next.levelCleared &&
          prev.openPopupCount === next.openPopupCount &&
          prev.demoAutoPlaying === next.demoAutoPlaying &&
          Math.floor(prev.timeSec * 4) === Math.floor(next.timeSec * 4) &&
          prev.missingPieceIndices.join(',') ===
          next.missingPieceIndices.join(',')
        ) {
          return prev;
        }
        return next;
      });
    },
    [activePieces.length, level.id, level.name, totalCoins]
  );

  // Apply simulated window DOM transforms directly without React setState
  const syncSimulatedDomPositions = useCallback(() => {
    const phys = physRef.current;
    if (!phys || windowModeRef.current !== 'simulated') return;

    const overlapSet = new Set(overlapIndicesRef.current);
    for (const win of phys.windows) {
      const el = simWindowElsRef.current.get(win.pieceIndex);
      if (!el) continue;
      el.style.transform = `translate3d(${Math.round(win.outerX)}px, ${Math.round(win.outerY)}px, 0)`;
      const isOv = overlapSet.has(win.pieceIndex);
      el.style.borderColor = isOv ? '#FF2020' : '#000000';
      el.style.boxShadow = isOv
        ? '0 0 0 3px #FCD800, 6px 6px 0 #000000'
        : '6px 6px 0 #000000';
    }
  }, []);

  // Build fresh simulation state for current level & windowMode
  const initSimulation = useCallback(
    (mode: WindowMode, keepExistingPopups = false) => {
      const availW = window.innerWidth;
      const availH = Math.max(360, window.innerHeight - HUD_HEIGHT - 20);

      let windows: WindowRect[];

      if (mode === 'simulated') {
        const positions = computeNonOverlappingPositions(
          activePieces,
          0,
          HUD_HEIGHT + 6,
          availW,
          availH - 8,
          SIM_BORDER * 2,
          SIM_TITLEBAR_H + SIM_BORDER,
          false
        );

        windows = activePieces.map((piece, idx) => {
          const pos = positions[idx] ?? { x: 24 + idx * 260, y: HUD_HEIGHT + 24 };
          return makeSimulatedWindowRect(piece, pos.x, pos.y);
        });

        // If launched from Flagsmith [DEMO] showcase button, smoothly glide into demo formation!
        if (isDemoRun) {
          const targetPositions = computeNonOverlappingPositions(
            activePieces,
            0,
            HUD_HEIGHT + 6,
            availW,
            availH - 8,
            SIM_BORDER * 2,
            SIM_TITLEBAR_H + SIM_BORDER,
            true
          );
          demoAnimRef.current = {
            active: true,
            elapsed: 0,
            duration: 1.25,
            from: positions,
            to: targetPositions,
          };
        } else {
          demoAnimRef.current = null;
        }
      } else {
        // Real Browser Popup Mode
        demoAnimRef.current = null;
        if (!keepExistingPopups) {
          popupHelloReceivedRef.current.clear();
        }
        const batchPositions =
          initialPopupBatch && initialPopupBatch.levelId === level.id
            ? initialPopupBatch.initialPositions
            : computeNonOverlappingPositions(
              activePieces,
              0,
              72,
              Math.max(800, window.screen.availWidth || window.innerWidth),
              Math.max(500, (window.screen.availHeight || window.innerHeight) - 84),
              16,
              68,
              false
            );

        windows = activePieces.map((piece, idx) => {
          const handle = popupHandlesRef.current.get(piece.index);
          const isOpen = Boolean(handle && !handle.closed);
          const est = batchPositions[idx] ?? { x: 60 + idx * 280, y: 120 };
          return {
            pieceIndex: piece.index,
            outerX: est.x,
            outerY: est.y,
            outerW: piece.width + 16,
            outerH: piece.height + 68,
            viewX: est.x + 8,
            viewY: est.y + 60,
            viewW: piece.width,
            viewH: piece.height,
            velX: 0,
            velY: 0,
            open: isOpen,
            lastSeenTs: performance.now(),
          };
        });
      }

      const startPiece = activePieces[0];
      const startWin = windows[0];
      const player = createInitialPlayer(startPiece, startWin);

      const prevWindowPos = new Map<number, { viewX: number; viewY: number }>();
      for (const w of windows) {
        prevWindowPos.set(w.pieceIndex, { viewX: w.viewX, viewY: w.viewY });
      }

      const lockedVariant = flagsmithRef.current.physicsVariant;
      lockedVariantRef.current = lockedVariant;
      lockedFromServerRef.current = flagsmithRef.current.connectedToServer;

      physRef.current = {
        pieces: activePieces,
        windows,
        prevWindowPos,
        player,
        collectedCoins: new Set<number>(),
        goalLockedFlashTimer: 0,
        abyssY: Math.max(400, window.innerHeight - 24),
        springBounceTimers: {},
        particles: [],
        laserTime: 0,
        lasersEnabled: flagsmithRef.current.hazardLasersEnabled,
        variant: lockedVariant,
        windowFlingForce: flagsmithRef.current.windowFlingForce,
        coyoteTimerMs: 0,
        jumpBufferMs: 0,
        recentWindowVel: { vx: 0, vy: 0, ttl: 0 },
      };

      elapsedMsRef.current = 0;
      deathsRef.current = 0;
      pausedOverlapRef.current = false;
      overlapIndicesRef.current = [];
      levelClearedRef.current = false;
      quitSentRef.current = false;
      playerMovedYetRef.current = false;
      clearTimeSecRef.current = 0;

      // Sync simulated DOM positions right after mount
      requestAnimationFrame(() => syncSimulatedDomPositions());
      pushHudSnapshot(true);
    },
    [
      activePieces,
      initialPopupBatch,
      isDemoRun,
      level.id,
      pushHudSnapshot,
      syncSimulatedDomPositions,
    ]
  );

  // Reset run in place (keeps arranged window positions intact!)
  const handleRestartLevel = useCallback(() => {
    const phys = physRef.current;
    if (!phys) return;
    audio.playClick();
    const startWin = phys.windows[0];
    const startPiece = phys.pieces[0];
    if (startWin && startPiece) {
      phys.player = createInitialPlayer(startPiece, startWin);
    }
    const freshVariant = flagsmithRef.current.physicsVariant;
    lockedVariantRef.current = freshVariant;
    lockedFromServerRef.current = flagsmithRef.current.connectedToServer;
    phys.variant = freshVariant;
    phys.collectedCoins.clear();
    phys.goalLockedFlashTimer = 0;
    phys.springBounceTimers = {};
    phys.particles = [];
    phys.laserTime = 0;
    phys.coyoteTimerMs = 0;
    phys.jumpBufferMs = 0;
    phys.recentWindowVel = { vx: 0, vy: 0, ttl: 0 };

    elapsedMsRef.current = 0;
    deathsRef.current = 0;
    levelClearedRef.current = false;
    quitSentRef.current = false;
    playerMovedYetRef.current = false;
    clearTimeSecRef.current = 0;

    audio.startMusic();
    pushHudSnapshot(true);
  }, [pushHudSnapshot]);

  // Open any blocked/closed popups synchronously inside button click gesture
  const handleOpenMissingPopups = useCallback(() => {
    audio.unlock();
    audio.playClick();

    const batch = openPopupsForLevel(
      level.id,
      flagsmithRef.current.maxPlatformsAllowed,
      popupSessionIdRef.current,
      popupHandlesRef.current
    );
    popupSessionIdRef.current = batch.sessionId;
    popupHandlesRef.current = batch.handles;

    const phys = physRef.current;
    if (phys) {
      for (const win of phys.windows) {
        const handle = popupHandlesRef.current.get(win.pieceIndex);
        if (handle && !handle.closed) {
          win.open = true;
          win.lastSeenTs = performance.now();
        }
      }
      // Ask open popups to report exact positions
      channelRef.current?.postMessage({ type: 'PING' });
      pushHudSnapshot(true);
    }
  }, [level.id, pushHudSnapshot]);

  // Toggle between Real Browser Popups and In-Page Simulated Windows
  const handleToggleWindowMode = useCallback(() => {
    audio.unlock();
    audio.playClick();

    if (windowModeRef.current === 'popups') {
      closePopupBatch(popupHandlesRef.current, channelRef.current);
      onChangeWindowMode('simulated');
    } else {
      // Open popups synchronously right inside this click handler!
      const batch = openPopupsForLevel(
        level.id,
        flagsmithRef.current.maxPlatformsAllowed
      );
      popupSessionIdRef.current = batch.sessionId;
      popupHandlesRef.current = batch.handles;
      onChangeWindowMode('popups');
    }
  }, [level.id, onChangeWindowMode]);

  // Setup simulation, BroadcastChannel, keyboard listeners, and master 60fps rAF loop
  useEffect(() => {
    // Cancel any deferred StrictMode close timer if remounting into popups mode
    if (pendingCloseTimerRef.current !== null && windowMode === 'popups') {
      window.clearTimeout(pendingCloseTimerRef.current);
      pendingCloseTimerRef.current = null;
    }

    // Absorb any newly passed initialPopupBatch (e.g. switched via Settings)
    if (
      windowMode === 'popups' &&
      initialPopupBatch &&
      initialPopupBatch.levelId === level.id &&
      initialPopupBatch.handles.size > 0 &&
      popupHandlesRef.current.size === 0
    ) {
      popupSessionIdRef.current = initialPopupBatch.sessionId;
      popupHandlesRef.current = new Map(initialPopupBatch.handles);
    }

    audio.startMusic();

    // If entering Popups mode without pre-opened handles for this level, try opening them now
    if (
      windowMode === 'popups' &&
      popupHandlesRef.current.size === 0
    ) {
      const batch = openPopupsForLevel(
        level.id,
        flagsmithRef.current.maxPlatformsAllowed,
        popupSessionIdRef.current
      );
      popupSessionIdRef.current = batch.sessionId;
      popupHandlesRef.current = batch.handles;
    }

    const onHostBeforeUnload = () => {
      closePopupBatch(popupHandlesRef.current, channelRef.current);
    };
    const onPageHide = () => {
      if (
        !levelClearedRef.current &&
        !quitSentRef.current &&
        playerMovedYetRef.current &&
        lockedFromServerRef.current
      ) {
        quitSentRef.current = true;
        flagsmithService.trackLevelQuit({
          levelId: level.id,
          deaths: deathsRef.current,
          timeMs: elapsedMsRef.current,
          coins: physRef.current?.collectedCoins.size ?? 0,
          variantOverride: lockedVariantRef.current,
          keepalive: true,
        });
      }
    };
    window.addEventListener('beforeunload', onHostBeforeUnload);
    window.addEventListener('pagehide', onPageHide);

    initSimulation(windowMode, true);

    // Setup BroadcastChannel for real popup mode
    let channel: BroadcastChannel | null = null;
    if (windowMode === 'popups') {
      channel = new BroadcastChannel(`out-of-bounds-${popupSessionIdRef.current}`);
      channelRef.current = channel;

      channel.onmessage = (ev: MessageEvent<PopupToHostMessage>) => {
        const msg = ev.data;
        if (!msg || typeof msg !== 'object') return;
        const phys = physRef.current;
        if (!phys) return;

        if (msg.type === 'POPUP_HELLO' || msg.type === 'POPUP_RECT') {
          const win = phys.windows.find((w) => w.pieceIndex === msg.pieceIndex);
          if (win) {
            const firstHelloForStart =
              msg.pieceIndex === 0 && !popupHelloReceivedRef.current.has(0);

            win.outerX = msg.rect.outerX;
            win.outerY = msg.rect.outerY;
            win.outerW = msg.rect.outerW;
            win.outerH = msg.rect.outerH;
            win.viewX = msg.rect.viewX;
            win.viewY = msg.rect.viewY;
            win.viewW = msg.rect.viewW;
            win.viewH = msg.rect.viewH;
            win.velX = msg.rect.velX;
            win.velY = msg.rect.velY;
            const wasClosed = !win.open;
            win.open = true;
            win.lastSeenTs = performance.now();
            popupHelloReceivedRef.current.add(msg.pieceIndex);

            // Snap player onto START window exact coordinates once START popup reports in!
            if (firstHelloForStart && !playerMovedYetRef.current) {
              phys.player = createInitialPlayer(phys.pieces[0], win);
              phys.prevWindowPos.set(0, { viewX: win.viewX, viewY: win.viewY });
            } else if (!phys.prevWindowPos.has(msg.pieceIndex)) {
              phys.prevWindowPos.set(msg.pieceIndex, {
                viewX: win.viewX,
                viewY: win.viewY,
              });
            }

            if (wasClosed) {
              pushHudSnapshot(true);
            }
          }
        } else if (msg.type === 'POPUP_CLOSED') {
          const win = phys.windows.find((w) => w.pieceIndex === msg.pieceIndex);
          if (win) {
            win.open = false;
            popupHandlesRef.current.delete(msg.pieceIndex);
            pushHudSnapshot(true);
          }
        } else if (msg.type === 'INPUT_KEY') {
          if (settingsOpenRef.current) return;
          audio.unlock();
          let set = heldKeysBySourceRef.current.get(msg.sourceId);
          if (!set) {
            set = new Set<string>();
            heldKeysBySourceRef.current.set(msg.sourceId, set);
          }
          if (msg.pressed) {
            if (msg.code === 'KeyR') {
              handleRestartLevel();
              return;
            }
            if (
              !set.has(msg.code) &&
              (msg.code === 'Space' ||
                msg.code === 'ArrowUp' ||
                msg.code === 'KeyW')
            ) {
              jumpQueuedRef.current = true;
            }
            set.add(msg.code);
            playerMovedYetRef.current = true;
          } else {
            set.delete(msg.code);
          }
        } else if (msg.type === 'INPUT_BLUR') {
          heldKeysBySourceRef.current.delete(msg.sourceId);
        }
      };

      // Ping any already-loaded popups so they immediately report their exact coords
      channel.postMessage({ type: 'PING' });
    }

    // Main tab keyboard controls
    const HOST_SOURCE = 'host';
    const onKeyDown = (e: KeyboardEvent) => {
      if (settingsOpenRef.current) return;
      if (
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
      }
      audio.unlock();

      if (e.code === 'KeyR' && !e.repeat) {
        handleRestartLevel();
        return;
      }

      let set = heldKeysBySourceRef.current.get(HOST_SOURCE);
      if (!set) {
        set = new Set<string>();
        heldKeysBySourceRef.current.set(HOST_SOURCE, set);
      }
      if (
        !set.has(e.code) &&
        (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW')
      ) {
        jumpQueuedRef.current = true;
      }
      set.add(e.code);
      if (
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'KeyA' ||
        e.code === 'KeyD' ||
        e.code === 'Space' ||
        e.code === 'KeyW' ||
        e.code === 'ArrowUp'
      ) {
        playerMovedYetRef.current = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const set = heldKeysBySourceRef.current.get(HOST_SOURCE);
      if (set) set.delete(e.code);
    };

    const onBlur = () => {
      heldKeysBySourceRef.current.delete(HOST_SOURCE);
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    const onWindowPointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      const phys = physRef.current;
      if (!phys) return;
      const win = phys.windows.find((w) => w.pieceIndex === drag.pieceIndex);
      if (!win) return;

      const now = performance.now();
      const dt = Math.max(0.006, (now - drag.lastTs) / 1000);

      const minX = 4;
      const maxX = Math.max(minX, window.innerWidth - win.outerW - 4);
      const minY = HUD_HEIGHT + 4;
      const maxY = Math.max(minY, window.innerHeight - win.outerH - 22);

      const nextX = Math.max(minX, Math.min(maxX, e.clientX - drag.offsetX));
      const nextY = Math.max(minY, Math.min(maxY, e.clientY - drag.offsetY));

      const instVx = (nextX - drag.lastX) / dt;
      const instVy = (nextY - drag.lastY) / dt;
      win.velX = win.velX * 0.4 + instVx * 0.6;
      win.velY = win.velY * 0.4 + instVy * 0.6;

      win.outerX = nextX;
      win.outerY = nextY;
      win.viewX = nextX + SIM_BORDER;
      win.viewY = nextY + SIM_TITLEBAR_H;

      drag.lastX = nextX;
      drag.lastY = nextY;
      drag.lastTs = now;

      const el = simWindowElsRef.current.get(win.pieceIndex);
      if (el) {
        el.style.transform = `translate3d(${Math.round(nextX)}px, ${Math.round(nextY)}px, 0)`;
      }
    };

    const onWindowPointerUp = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (drag && drag.pointerId === e.pointerId) {
        dragStateRef.current = null;
      }
    };

    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerUp);

    // Master 60fps rAF loop: physics + background canvas + simulated canvases + popup ticks
    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    let lastHudTimerPush = performance.now();
    let lastPopupHealthCheck = performance.now();

    const loop = (now: number) => {
      const rawDt = Math.min(0.035, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const phys = physRef.current;
      if (phys) {
        // Sync server assignment cleanly BEFORE player moves if Flagsmith init resolved just after mount;
        // once player moves or server was already locked, keep cohort frozen for the entire attempt.
        if (
          !lockedFromServerRef.current &&
          flagsmithRef.current.connectedToServer &&
          !playerMovedYetRef.current
        ) {
          lockedVariantRef.current = flagsmithRef.current.physicsVariant;
          lockedFromServerRef.current = true;
          phys.variant = lockedVariantRef.current;
        }
        // Update operational remote kill-switches live without mutating locked experiment cohort mid-run
        phys.windowFlingForce = flagsmithRef.current.windowFlingForce;
        phys.lasersEnabled = flagsmithRef.current.hazardLasersEnabled;

        // 1. Demo Showcase smooth auto-arrange easing (only when launched via Flagsmith [DEMO])
        if (demoAnimRef.current?.active && windowMode === 'simulated') {
          const anim = demoAnimRef.current;
          anim.elapsed += rawDt;
          const p = Math.min(1, anim.elapsed / anim.duration);
          // Cubic ease-in-out
          const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

          for (let i = 0; i < phys.windows.length; i++) {
            const win = phys.windows[i];
            if (phys.pieces[i]?.pinned) continue;
            const f = anim.from[i];
            const t = anim.to[i];
            if (!f || !t) continue;
            const nx = f.x + (t.x - f.x) * ease;
            const ny = f.y + (t.y - f.y) * ease;
            win.outerX = nx;
            win.outerY = ny;
            win.viewX = nx + SIM_BORDER;
            win.viewY = ny + SIM_TITLEBAR_H;
          }

          // Keep player parked on START pad during demo slide
          const startWin = phys.windows[0];
          if (startWin && !playerMovedYetRef.current) {
            phys.player = createInitialPlayer(phys.pieces[0], startWin);
          }

          if (p >= 1) {
            anim.active = false;
            pushHudSnapshot(true);
          }
        }

        // 2. Check closed/moved popup windows smoothly (handles Windows OS modal titlebar drag pause)
        if (windowMode === 'popups') {
          let changed = false;
          for (const win of phys.windows) {
            const handle = popupHandlesRef.current.get(win.pieceIndex);
            if (!handle) continue;
            if (handle.closed) {
              if (win.open) {
                win.open = false;
                popupHandlesRef.current.delete(win.pieceIndex);
                changed = true;
              }
              continue;
            }
            try {
              const sx = handle.screenX;
              const sy = handle.screenY;
              const iw = handle.innerWidth;
              const ih = handle.innerHeight;
              const ow = Math.max(handle.outerWidth || 0, iw);
              const oh = Math.max(handle.outerHeight || 0, ih);
              if (Number.isFinite(sx) && Number.isFinite(sy) && sx > -10000 && sy > -10000 && iw >= 100 && ih >= 80) {
                if (sx !== win.outerX || sy !== win.outerY || iw !== win.viewW || ih !== win.viewH) {
                  const chromeX = Math.max(0, Math.round((ow - iw) / 2));
                  const chromeTop = Math.max(0, oh - ih - chromeX);
                  const dtPoll = Math.max(0.008, rawDt);
                  const nextVx = (sx - win.outerX) / dtPoll;
                  const nextVy = (sy - win.outerY) / dtPoll;
                  win.velX = win.velX * 0.45 + nextVx * 0.55;
                  win.velY = win.velY * 0.45 + nextVy * 0.55;
                  win.outerX = sx;
                  win.outerY = sy;
                  win.outerW = ow;
                  win.outerH = oh;
                  win.viewX = sx + chromeX;
                  win.viewY = sy + chromeTop;
                  win.viewW = iw;
                  win.viewH = ih;
                  win.lastSeenTs = now;
                  if (!win.open) changed = true;
                  win.open = true;
                }
              }
            } catch {
              // Ignore transient cross-window metrics read error
            }
          }
          if (changed) pushHudSnapshot(true);
        } else if (now - lastPopupHealthCheck > 150) {
          lastPopupHealthCheck = now;
        }

        // 3. Decay simulated window drag velocity smoothly when not dragging
        if (windowMode === 'simulated') {
          for (const win of phys.windows) {
            if (
              !dragStateRef.current ||
              dragStateRef.current.pieceIndex !== win.pieceIndex
            ) {
              win.velX *= 0.7;
              win.velY *= 0.7;
              if (Math.abs(win.velX) < 5) win.velX = 0;
              if (Math.abs(win.velY) < 5) win.velY = 0;
            }
          }
        }

        // 4. CRITICAL NO-OVERLAP RULE CHECK (AABB intersection of outer bounds)
        const overlaps = detectWindowOverlaps(phys.windows);
        const nowOverlapping = overlaps.length > 0;
        const overlapChanged =
          nowOverlapping !== pausedOverlapRef.current ||
          overlaps.join(',') !== overlapIndicesRef.current.join(',');

        if (overlapChanged) {
          if (nowOverlapping && !pausedOverlapRef.current) {
            audio.playOverlapWarn();
          }
          pausedOverlapRef.current = nowOverlapping;
          overlapIndicesRef.current = overlaps;
          pushHudSnapshot(true);
        }

        // 5. Merge held keys across host + all popups
        let left = false;
        let right = false;
        let jumpHeld = false;
        for (const keySet of heldKeysBySourceRef.current.values()) {
          if (keySet.has('ArrowLeft') || keySet.has('KeyA')) left = true;
          if (keySet.has('ArrowRight') || keySet.has('KeyD')) right = true;
          if (
            keySet.has('Space') ||
            keySet.has('ArrowUp') ||
            keySet.has('KeyW')
          ) {
            jumpHeld = true;
          }
        }

        // 6. Step Fixed-Timestep Physics ONLY when NOT paused by overlap & NOT in settings
        const blockedByMissingStart =
          windowMode === 'popups' && !phys.windows[0]?.open;

        if (!nowOverlapping && !settingsOpenRef.current && !blockedByMissingStart) {
          if (!levelClearedRef.current && !phys.player.dead) {
            elapsedMsRef.current += rawDt * 1000;
          }

          accumulator += rawDt;
          let firstStep = true;
          while (accumulator >= FIXED_DT) {
            stepPhysics(
              phys,
              {
                left,
                right,
                jumpHeld,
                jumpJustPressed: firstStep && jumpQueuedRef.current,
              },
              FIXED_DT,
              {
                onJump: () => {
                  audio.playJump();
                },
                onCoin: () => {
                  audio.playCoin();
                  pushHudSnapshot(true);
                },
                onSpring: () => {
                  audio.playSpring();
                },
                onGoalLocked: () => {
                  audio.playOverlapWarn();
                },
                onDeath: (cause) => {
                  deathsRef.current += 1;
                  audio.playDeath();
                  if (lockedFromServerRef.current) {
                    flagsmithService.trackPlayerDeath({
                      levelId: level.id,
                      cause,
                      deaths: deathsRef.current,
                      timeMs: elapsedMsRef.current,
                      variantOverride: lockedVariantRef.current,
                    });
                  }
                  pushHudSnapshot(true);
                },
                onRespawn: () => {
                  // Clean respawn inside START
                },
                onGoal: () => {
                  levelClearedRef.current = true;
                  quitSentRef.current = true;
                  clearTimeSecRef.current = elapsedMsRef.current / 1000;
                  audio.stopMusic();
                  audio.playClear();
                  if (lockedFromServerRef.current) {
                    flagsmithService.trackCourseClear({
                      levelId: level.id,
                      timeMs: elapsedMsRef.current,
                      deaths: deathsRef.current,
                      coins: phys.collectedCoins.size,
                      totalCoins,
                      windowMode: windowModeRef.current,
                      variantOverride: lockedVariantRef.current,
                    });
                  }
                  onLevelClearedProgress(
                    level.id,
                    clearTimeSecRef.current,
                    phys.collectedCoins.size
                  );
                  pushHudSnapshot(true);
                },
              }
            );
            firstStep = false;
            accumulator -= FIXED_DT;
          }
          jumpQueuedRef.current = false;
        } else {
          // Clear queued jump while paused so player doesn't accidentally spring on unpause
          jumpQueuedRef.current = false;
        }

        const timeSec = now / 1000;

        // 7. Render Main Tab Flat Mario-Sky Background Canvas
        const bgCanvas = bgCanvasRef.current;
        if (bgCanvas) {
          const bw = window.innerWidth;
          const bh = Math.max(1, window.innerHeight - HUD_HEIGHT);
          if (bgCanvas.width !== bw || bgCanvas.height !== bh) {
            bgCanvas.width = bw;
            bgCanvas.height = bh;
          }
          const bgCtx = bgCanvas.getContext('2d');
          if (bgCtx) {
            drawOverworldSkyBackground(bgCtx, bw, bh, timeSec, true);

            const spriteW = 32;
            const spriteH = 32;
            const sx = phys.player.x - (spriteW - phys.player.w) / 2;
            const sy = phys.player.y - (spriteH - phys.player.h);

            if (windowMode === 'simulated') {
              // Render Pip & particles continuously behind windows so jumps across open sky gaps are clearly visible!
              for (const p of phys.particles) {
                bgCtx.fillStyle = p.color;
                bgCtx.fillRect(Math.round(p.x), Math.round(p.y - HUD_HEIGHT), p.size, p.size);
              }
              drawPlayerSprite(
                bgCtx,
                sx,
                sy - HUD_HEIGHT,
                phys.player.facing,
                phys.player.animState,
                phys.player.animTime,
              );
            } else {
              const insideAnyPopup = phys.windows.some(
                (w) =>
                  w.open &&
                  doesRectOverlap(sx, sy, spriteW, spriteH, w.viewX, w.viewY, w.viewW, w.viewH),
              );
              if (!insideAnyPopup) {
                const hostChromeX = Math.max(0, Math.round((window.outerWidth - window.innerWidth) / 2));
                const hostChromeTop = Math.max(0, window.outerHeight - window.innerHeight - hostChromeX);
                const hostViewX = (window.screenX ?? 0) + hostChromeX;
                const hostViewY = (window.screenY ?? 0) + hostChromeTop + HUD_HEIGHT;
                drawPlayerSprite(
                  bgCtx,
                  sx - hostViewX,
                  sy - hostViewY,
                  phys.player.facing,
                  phys.player.animState,
                  phys.player.animTime,
                );
              }
            }
          }
        }

        // 8. Render In-Page Simulated Windows OR Broadcast Tick to Real Popups
        if (windowMode === 'simulated') {
          syncSimulatedDomPositions();
          const overlapSet = new Set(overlapIndicesRef.current);

          for (const win of phys.windows) {
            const canvas = simCanvasElsRef.current.get(win.pieceIndex);
            const piece = phys.pieces[win.pieceIndex];
            if (!canvas || !piece) continue;
            if (canvas.width !== piece.width || canvas.height !== piece.height) {
              canvas.width = piece.width;
              canvas.height = piece.height;
            }
            const ctx = canvas.getContext('2d');
            if (!ctx) continue;

            // CRITICAL: Each window ONLY renders its own piece & ONLY renders player if overlapping!
            renderPieceCanvas({
              ctx,
              canvasWidth: piece.width,
              canvasHeight: piece.height,
              piece,
              windowRect: win,
              player: phys.player,
              collectedCoins: phys.collectedCoins,
              goalUnlocked: phys.collectedCoins.size >= totalCoins,
              goalLockedFlashTimer: phys.goalLockedFlashTimer,
              springBounceTimers: phys.springBounceTimers,
              laserTime: phys.laserTime,
              lasersEnabled: phys.lasersEnabled,
              timeSec,
              levelCleared: levelClearedRef.current,
              isOverlapping: overlapSet.has(win.pieceIndex),
              pausedOverlap: pausedOverlapRef.current,
              particles: phys.particles,
            });
          }
        } else if (channel) {
          const tick: GameTickPayload = {
            type: 'GAME_TICK',
            levelId: level.id,
            player: phys.player,
            collectedCoins: Array.from(phys.collectedCoins),
            goalUnlocked: phys.collectedCoins.size >= totalCoins,
            goalLockedFlashTimer: phys.goalLockedFlashTimer,
            springBounceTimers: { ...phys.springBounceTimers },
            laserTime: phys.laserTime,
            lasersEnabled: phys.lasersEnabled,
            pausedOverlap: pausedOverlapRef.current,
            overlapPieceIndices: overlapIndicesRef.current,
            levelCleared: levelClearedRef.current,
            particles: phys.particles,
            timeSec,
          };
          try {
            channel.postMessage(tick);
          } catch {
            // ignore
          }
        }

        // 9. Update HUD Timer at ~4Hz (every 250ms) — ZERO 60fps setState!
        if (now - lastHudTimerPush >= 250) {
          lastHudTimerPush = now;
          pushHudSnapshot(false);
        }

        (window as unknown as Record<string, unknown>).__OOB_DEBUG__ = {
          levelId: level.id,
          windowMode: windowModeRef.current,
          renderCount: renderCountRef.current,
          pausedOverlap: pausedOverlapRef.current,
          overlapIndices: overlapIndicesRef.current,
          levelCleared: levelClearedRef.current,
          player: phys.player,
          windows: phys.windows,
          flagsmith: flagsmithRef.current,
        };
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    const sessionAtMount = popupSessionIdRef.current;

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
      window.removeEventListener('beforeunload', onHostBeforeUnload);
      window.removeEventListener('pagehide', onPageHide);
      audio.stopMusic();

      if (windowMode === 'popups') {
        const ch = channel;
        if (channelRef.current === ch) {
          channelRef.current = null;
        }
        // Defer close slightly so React StrictMode dev double-mount doesn't kill live popups,
        // while real unmount or switching to simulated mode closes them cleanly.
        const handlesToClose = new Map(popupHandlesRef.current);
        pendingCloseTimerRef.current = window.setTimeout(() => {
          if (popupSessionIdRef.current === sessionAtMount || windowModeRef.current !== 'popups') {
            closePopupBatch(handlesToClose, ch);
          }
          try {
            ch?.close();
          } catch {
            // ignore
          }
          pendingCloseTimerRef.current = null;
        }, 60);
      }
    };
  }, [
    handleRestartLevel,
    initSimulation,
    initialPopupBatch,
    level.id,
    onLevelClearedProgress,
    pushHudSnapshot,
    syncSimulatedDomPositions,
    totalCoins,
    windowMode,
  ]);

  // Simulated Window Pointer Drag Handler (ZERO React setState during drag!)
  const handleSimPointerDown = (
    pieceIndex: number,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (e.button !== 0) return;
    const phys = physRef.current;
    if (!phys) return;
    if (phys.pieces[pieceIndex]?.pinned) return;
    e.preventDefault();
    audio.unlock();
    const win = phys.windows.find((w) => w.pieceIndex === pieceIndex);
    if (!win) return;

    // Cancel demo animation immediately if player grabs a window
    if (demoAnimRef.current?.active) {
      demoAnimRef.current.active = false;
      pushHudSnapshot(true);
    }

    topZRef.current += 1;
    const el = simWindowElsRef.current.get(pieceIndex);
    if (el) {
      el.style.zIndex = String(topZRef.current);
    }

    dragStateRef.current = {
      pieceIndex,
      pointerId: e.pointerId,
      offsetX: e.clientX - win.outerX,
      offsetY: e.clientY - win.outerY,
      lastX: win.outerX,
      lastY: win.outerY,
      lastTs: performance.now(),
    };
  };

  const handleExitToMenu = () => {
    audio.playClick();
    if (
      !levelClearedRef.current &&
      !quitSentRef.current &&
      playerMovedYetRef.current &&
      lockedFromServerRef.current
    ) {
      quitSentRef.current = true;
      flagsmithService.trackLevelQuit({
        levelId: level.id,
        deaths: deathsRef.current,
        timeMs: elapsedMsRef.current,
        coins: physRef.current?.collectedCoins.size ?? 0,
        variantOverride: lockedVariantRef.current,
      });
    }
    closePopupBatch(popupHandlesRef.current, channelRef.current);
    onBackToMenu();
  };

  const handleGoNextLevel = () => {
    if (!nextLevel) return;
    closePopupBatch(popupHandlesRef.current, channelRef.current);
    let nextBatch: OpenedPopupBatch | null = null;
    if (windowMode === 'popups') {
      nextBatch = openPopupsForLevel(
        nextLevel.id,
        flagsmithRef.current.maxPlatformsAllowed
      );
    }
    onSelectNextLevel(nextLevel.id, nextBatch);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#5C94FC]">
      {/* MINIMAL TOP HUD BAR */}
      <header
        style={{ height: HUD_HEIGHT }}
        className="relative z-[100] w-full bg-[#181828] border-b-[3px] border-black px-2.5 sm:px-4 flex items-center justify-between gap-2 text-white"
      >
        {/* Left: Back + Level + Stats */}
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
          <button
            type="button"
            title="Back to Menu"
            onClick={handleExitToMenu}
            className="pixel-btn-hud px-2.5 py-1.5 text-[9px] shrink-0"
          >
            <BackIcon size={13} />
            <span className="hidden sm:inline">MENU</span>
          </button>

          <div className="flex items-center gap-1.5 text-[10px] shrink-0">
            <span className="bg-[#C84C0C] border-2 border-black px-2 py-0.5 text-[#FCD800]">
              {hud.levelId}
            </span>
            <span className="hidden lg:inline text-[#FCF4D8] truncate max-w-[160px]">
              {hud.levelName}
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 text-[10px] shrink-0">
            <div className="flex items-center gap-1.5" title="Collect all coins to unlock the Goal Flag">
              <CoinIcon size={14} />
              <span className={hud.goalUnlocked ? 'text-[#80D010]' : 'text-[#FCD800]'}>
                {hud.coins}/{hud.totalCoins}
                {hud.goalUnlocked ? ' FLAG OPEN' : ''}
              </span>
            </div>

            <div className="flex items-center gap-1.5" title="Time">
              <ClockIcon size={14} />
              <span>{hud.timeSec.toFixed(1)}S</span>
            </div>

            <div className="flex items-center gap-1.5" title="Deaths">
              <SkullIcon size={14} />
              <span>{hud.deaths}</span>
            </div>
          </div>
        </div>

        {/* Right: Restart + Mute + Settings */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            title="Restart Level (R)"
            onClick={handleRestartLevel}
            className="pixel-btn-hud px-2.5 py-1.5 text-[9px]"
          >
            <RestartIcon size={13} />
            <span className="hidden md:inline">RESTART</span>
          </button>

          <button
            type="button"
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            onClick={() => {
              audio.unlock();
              onToggleMute();
            }}
            className="pixel-btn-hud px-2.5 py-1.5 text-[9px]"
          >
            {muted ? <SpeakerOffIcon size={14} /> : <SpeakerOnIcon size={14} />}
          </button>

          <button
            type="button"
            title="Settings"
            onClick={() => {
              audio.unlock();
              audio.playClick();
              onOpenSettings();
            }}
            className="pixel-btn-hud px-2.5 py-1.5 text-[9px]"
          >
            <SettingsIcon size={14} />
          </button>
        </div>
      </header>

      {/* MAIN TAB FLAT MARIO-SKY OVERWORLD BACKGROUND CANVAS */}
      <canvas
        ref={bgCanvasRef}
        style={{ top: HUD_HEIGHT, height: `calc(100vh - ${HUD_HEIGHT}px)`, pointerEvents: 'none', zIndex: 0 }}
        className="absolute left-0 right-0 w-full block pointer-events-none"
      />

      {/* CRITICAL NO-OVERLAP PAUSE WARNING BANNER */}
      {hud.pausedOverlap && !hud.levelCleared && (
        <div className="fixed top-[56px] left-1/2 -translate-x-1/2 z-[140] w-[92%] max-w-2xl pointer-events-none">
          <div className="animate-overlap-flash border-[4px] border-[#FCD800] shadow-[6px_6px_0_#000000] px-4 py-3 flex items-center justify-center gap-3 text-white text-center">
            <WarningIcon size={22} className="shrink-0" />
            <div>
              <div className="text-xs sm:text-sm tracking-wider pixel-text-shadow-sm">
                OVERLAP DETECTED — GAME PAUSED!
              </div>
              <div className="text-[8px] sm:text-[9px] text-[#FCD800] mt-1">
                SEPARATE THE OVERLAPPING WINDOWS TO RESUME PARKOUR
              </div>
            </div>
            <WarningIcon size={22} className="shrink-0" />
          </div>
        </div>
      )}

      {/* REAL POPUPS STATUS / POPUP-BLOCKER HELPER OVERLAY */}
      {windowMode === 'popups' && !hud.levelCleared && (
        <div className="absolute inset-x-0 bottom-8 z-[90] flex flex-col items-center px-4 pointer-events-none">
          {hud.missingPieceIndices.length > 0 ? (
            <div className="pointer-events-auto pixel-panel-dark max-w-xl w-full p-5 text-center space-y-3.5">
              <div className="flex items-center justify-center gap-2 text-[#FCD800] text-xs">
                <WarningIcon size={18} />
                <span>
                  PLATFORMS OPEN: {hud.openPopupCount}/{hud.expectedPopupCount}
                </span>
              </div>

              <p className="text-[9px] text-[#FCF4D8] leading-5">
                YOUR BROWSER BLOCKED{' '}
                <span className="text-[#FF5848]">
                  {hud.missingPieceIndices.length}
                </span>{' '}
                POPUP PLATFORM WINDOW
                {hud.missingPieceIndices.length > 1 ? 'S' : ''}. ALLOW POPUPS IN
                THE ADDRESS BAR, THEN CLICK BELOW — OR PLAY WITH IN-PAGE
                SIMULATED WINDOWS.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleOpenMissingPopups}
                  className="pixel-btn pixel-btn-gold px-4 py-2.5 text-[9px]"
                >
                  <WindowIcon size={14} />
                  <span>OPEN MISSING PLATFORMS</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleWindowMode}
                  className="pixel-btn pixel-btn-green px-4 py-2.5 text-[9px]"
                >
                  <span>USE IN-PAGE WINDOWS</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="pointer-events-auto bg-[#181828] border-[3px] border-black shadow-[4px_4px_0_#000000] px-4 py-2.5 text-center max-w-xl">
              <div className="text-[9px] text-[#80D010] mb-1">
                ALL {hud.expectedPopupCount} PLATFORM POPUPS LIVE!
              </div>
              <div className="text-[8px] text-[#FCF4D8] leading-4">
                DRAG POPUPS TO CONNECT THE COURSE WITHOUT OVERLAPPING • MOVE:
                WASD / ARROWS • JUMP: SPACE
              </div>
            </div>
          )}
        </div>
      )}

      {/* IN-PAGE SIMULATED WINDOWS LAYER */}
      {windowMode === 'simulated' && (
        <div className="absolute inset-0 z-[40] pointer-events-none">
          {activePieces.map((piece) => (
            <div
              key={`${level.id}-sim-${piece.index}`}
              data-testid={`sim-window-${piece.index}`}
              ref={(el) => {
                if (el) {
                  simWindowElsRef.current.set(piece.index, el);
                } else {
                  simWindowElsRef.current.delete(piece.index);
                }
              }}
              onPointerDown={(e) => handleSimPointerDown(piece.index, e)}
              style={{
                width: piece.width + SIM_BORDER * 2,
                height: piece.height + SIM_TITLEBAR_H + SIM_BORDER,
                borderWidth: SIM_BORDER,
                borderStyle: 'solid',
                borderColor: '#000000',
                boxShadow: '6px 6px 0 #000000',
                willChange: 'transform',
              }}
                className={`pointer-events-auto absolute top-0 left-0 bg-[#5C94FC] select-none overflow-hidden ${
                  piece.pinned ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
                }`}
              >
                {/* Crisp Pixel Window Titlebar */}
                <div
                  data-testid={`sim-titlebar-${piece.index}`}
                  style={{
                    height: SIM_TITLEBAR_H,
                    backgroundColor: piece.headerColor,
                  }}
                  className="w-full border-b-[3px] border-black px-2 flex items-center justify-between text-white"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {piece.pinned ? (
                      <LockIcon size={11} className="shrink-0" />
                    ) : (
                      <GripIcon size={10} className="shrink-0 opacity-85" />
                    )}
                    <span className="text-[8px] tracking-wide truncate pixel-text-shadow-sm">
                      {piece.title}
                    </span>
                  </div>
                  <span className="bg-black/40 border border-white/40 px-1.5 py-0.5 text-[7px] shrink-0">
                    {piece.pinned ? 'PINNED' : `#${piece.index + 1}`}
                  </span>
                </div>

              {/* Dedicated Piece Canvas (1 Window = 1 Stationary Level Piece!) */}
              <canvas
                ref={(el) => {
                  if (el) {
                    simCanvasElsRef.current.set(piece.index, el);
                  } else {
                    simCanvasElsRef.current.delete(piece.index);
                  }
                }}
                width={piece.width}
                height={piece.height}
                className="block"
              />
            </div>
          ))}

          {/* Subtle bottom control bar hint in simulated mode */}
          {!hud.levelCleared && (
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[15] pointer-events-none">
              <div className="bg-[#181828]/90 border-2 border-black px-3.5 py-1.5 text-[8px] text-[#FCF4D8] whitespace-nowrap">
                {hud.demoAutoPlaying
                  ? 'DEMO SHOWCASE: AUTO-ARRANGING WINDOWS...'
                  : 'DRAG WINDOWS (NO OVERLAP!) • COLLECT ALL COINS TO UNLOCK THE FLAG • WASD / SPACE'}
              </div>
            </div>
          )}
        </div>
      )}

      {/* COURSE CLEAR + BLIND FAIRNESS RATING + FLAGSMITH COHORT REVEAL MODAL */}
      {hud.levelCleared && (
        <CourseClearModal
          levelId={level.id}
          levelName={level.name}
          timeSec={hud.timeSec}
          coins={hud.coins}
          totalCoins={hud.totalCoins}
          deaths={hud.deaths}
          physicsVariant={lockedVariantRef.current}
          lockedFromServer={lockedFromServerRef.current}
          hasNextLevel={Boolean(nextLevel)}
          onReplay={handleRestartLevel}
          onNextLevel={handleGoNextLevel}
          onBackToMenu={handleExitToMenu}
        />
      )}
    </div>
  );
};
