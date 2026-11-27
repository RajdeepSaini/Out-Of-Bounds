import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LevelPlayView } from './components/LevelPlayView';
import { PopupParams, PopupWindowView } from './components/PopupWindowView';
import { SettingsModal } from './components/SettingsModal';
import { LevelProgress, TitleScreen } from './components/TitleScreen';
import { audio } from './game/audio';
import { flagsmithService } from './game/flagsmith';
import { OpenedPopupBatch, openPopupsForLevel } from './game/popupManager';
import { FlagsmithRuntimeState, WindowMode } from './game/types';

const PROGRESS_STORAGE_KEY = 'oob_world1_progress_v1';

function parsePopupParams(): PopupParams | null {
  try {
    const search = window.location.search;
    const hashQuery = window.location.hash.includes('?')
      ? window.location.hash.slice(window.location.hash.indexOf('?'))
      : '';
    const params = new URLSearchParams(search || hashQuery);
    if (params.get('popup') !== '1') return null;

    const sessionId = params.get('session') ?? 'default';
    const levelId = params.get('level') ?? '1-1';
    const pieceIndex = Math.max(0, Number(params.get('piece') ?? 0) || 0);
    const maxPlatforms = Math.max(2, Number(params.get('maxp') ?? 5) || 5);
    return { sessionId, levelId, pieceIndex, maxPlatforms };
  } catch {
    return null;
  }
}

function loadSavedProgress(): Record<string, LevelProgress> {
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch {
    // ignore storage errors
  }
  return {};
}

export function App() {
  const popupParams = useMemo(() => parsePopupParams(), []);

  // If this browser window was spawned via window.open(?popup=1&...), render ONLY the popup view!
  if (popupParams) {
    return <PopupWindowView {...popupParams} />;
  }

  return <MainGameApp />;
}

const MainGameApp: React.FC = () => {
  const [screen, setScreen] = useState<'title' | 'levels' | 'playing'>('title');
  const [activeLevelId, setActiveLevelId] = useState<string>('1-1');
  const [isDemoRun, setIsDemoRun] = useState<boolean>(false);
  const [windowMode, setWindowMode] = useState<WindowMode>('popups');
  const [initialPopupBatch, setInitialPopupBatch] =
    useState<OpenedPopupBatch | null>(null);

  const [muted, setMuted] = useState<boolean>(false);
  const [musicEnabled, setMusicEnabled] = useState<boolean>(true);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(true);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  const [progress, setProgress] = useState<Record<string, LevelProgress>>(() =>
    loadSavedProgress()
  );

  const [flagsmithState, setFlagsmithState] = useState<FlagsmithRuntimeState>(
    () => flagsmithService.getState()
  );

  // Initialize Flagsmith SDK once on app mount & subscribe to live flag changes
  useEffect(() => {
    const unsub = flagsmithService.subscribe((next) => {
      setFlagsmithState(next);
      (window as unknown as Record<string, unknown>).__OOB_FLAGSMITH__ = next;
    });
    flagsmithService.init();
    return unsub;
  }, []);

  const handleToggleMute = useCallback(() => {
    const nowMuted = audio.toggleMute();
    setMuted(nowMuted);
  }, []);

  const handleToggleMusic = useCallback(() => {
    const next = !audio.isMusicEnabled();
    audio.setMusicEnabled(next);
    setMusicEnabled(next);
  }, []);

  const handleToggleSfx = useCallback(() => {
    const next = !audio.isSfxEnabled();
    audio.setSfxEnabled(next);
    setSfxEnabled(next);
  }, []);

  // Synchronous user-gesture level launch so window.open() gets popup permission!
  const handleSelectLevel = useCallback(
    (levelId: string, demo = false) => {
      audio.unlock();
      setActiveLevelId(levelId);
      setIsDemoRun(demo);

      if (demo) {
        setWindowMode('simulated');
        setInitialPopupBatch(null);
      } else if (windowMode === 'popups') {
        const batch = openPopupsForLevel(
          levelId,
          flagsmithService.getState().maxPlatformsAllowed
        );
        setInitialPopupBatch(batch);
      } else {
        setInitialPopupBatch(null);
      }

      setScreen('playing');
    },
    [windowMode]
  );

  const handleSelectNextLevel = useCallback(
    (nextLevelId: string, popupBatch: OpenedPopupBatch | null) => {
      setActiveLevelId(nextLevelId);
      setIsDemoRun(false);
      setInitialPopupBatch(popupBatch);
      setScreen('playing');
    },
    []
  );

  const handleChangeWindowMode = useCallback(
    (mode: WindowMode) => {
      if (mode === 'popups' && screen === 'playing' && windowMode !== 'popups') {
        const batch = openPopupsForLevel(
          activeLevelId,
          flagsmithService.getState().maxPlatformsAllowed
        );
        setInitialPopupBatch(batch);
      } else if (mode === 'simulated') {
        setInitialPopupBatch(null);
      }
      setWindowMode(mode);
    },
    [activeLevelId, screen, windowMode]
  );

  const handleBackToMenu = useCallback(() => {
    setInitialPopupBatch(null);
    setIsDemoRun(false);
    setScreen('levels');
  }, []);

  const handleLevelClearedProgress = useCallback(
    (levelId: string, timeSec: number, coins: number) => {
      setProgress((prev) => {
        const current = prev[levelId];
        const nextEntry: LevelProgress = {
          cleared: true,
          bestTimeSec:
            current?.bestTimeSec !== undefined
              ? Math.min(current.bestTimeSec, timeSec)
              : timeSec,
          bestCoins:
            current?.bestCoins !== undefined
              ? Math.max(current.bestCoins, coins)
              : coins,
        };
        const updated = { ...prev, [levelId]: nextEntry };
        try {
          window.localStorage.setItem(
            PROGRESS_STORAGE_KEY,
            JSON.stringify(updated)
          );
        } catch {
          // ignore
        }
        return updated;
      });
    },
    []
  );

  return (
    <>
      {screen === 'playing' ? (
        <LevelPlayView
          key={activeLevelId}
          levelId={activeLevelId}
          windowMode={windowMode}
          isDemoRun={isDemoRun}
          initialPopupBatch={initialPopupBatch}
          flagsmithState={flagsmithState}
          muted={muted}
          settingsOpen={settingsOpen}
          onToggleMute={handleToggleMute}
          onOpenSettings={() => setSettingsOpen(true)}
          onChangeWindowMode={setWindowMode}
          onBackToMenu={handleBackToMenu}
          onSelectNextLevel={handleSelectNextLevel}
          onLevelClearedProgress={handleLevelClearedProgress}
        />
      ) : (
        <TitleScreen
          key={screen}
          initialView={screen === 'levels' ? 'levels' : 'title'}
          showDemoButton={flagsmithState.showDemoButton}
          maxPlatformsAllowed={flagsmithState.maxPlatformsAllowed}
          muted={muted}
          progress={progress}
          onToggleMute={handleToggleMute}
          onOpenSettings={() => setSettingsOpen(true)}
          onSelectLevel={handleSelectLevel}
        />
      )}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        windowMode={windowMode}
        onChangeWindowMode={handleChangeWindowMode}
        flagsmithState={flagsmithState}
        musicEnabled={musicEnabled}
        sfxEnabled={sfxEnabled}
        onToggleMusic={handleToggleMusic}
        onToggleSfx={handleToggleSfx}
      />
    </>
  );
};

export default App;
