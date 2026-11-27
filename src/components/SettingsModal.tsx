import React, { useEffect, useState } from 'react';
import { audio } from '../game/audio';
import { flagsmithService, VARIANT_DETAILS } from '../game/flagsmith';
import { FlagsmithRuntimeState, WindowMode } from '../game/types';
import { CheckIcon, SettingsIcon } from './PixelIcons';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  windowMode: WindowMode;
  onChangeWindowMode: (mode: WindowMode) => void;
  flagsmithState: FlagsmithRuntimeState;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  windowMode,
  onChangeWindowMode,
  flagsmithState,
  musicEnabled,
  sfxEnabled,
  onToggleMusic,
  onToggleSfx,
}) => {
  const [envInput, setEnvInput] = useState(flagsmithState.environmentId);
  const [busy, setBusy] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setEnvInput(flagsmithState.environmentId);
      setStatusNote(null);
    }
  }, [open, flagsmithState.environmentId]);

  if (!open) return null;

  const handleApplyEnv = async () => {
    audio.playClick();
    setBusy(true);
    setStatusNote('CONNECTING...');
    await flagsmithService.setDisabledForTest(false);
    await flagsmithService.init(envInput.trim() || 'DQBHRkhsB7vqL4yxGwmzyN');
    setBusy(false);
    const st = flagsmithService.getState();
    setStatusNote(
      st.connectedToServer
        ? 'CONNECTED TO FLAGSMITH!'
        : 'USING FALLBACK (MOCK/UNREACHABLE ID)'
    );
  };

  const handleToggleJudgeDisable = async () => {
    audio.playClick();
    setBusy(true);
    const nextDisabled = !flagsmithService.isDisabledForTest();
    await flagsmithService.setDisabledForTest(nextDisabled);
    setBusy(false);
    setStatusNote(
      nextDisabled
        ? 'FLAGSMITH DISABLED: 2 PLATFORMS, 0 FLING, NO LASERS'
        : 'FLAGSMITH RE-ENABLED!'
    );
  };

  const handleRefresh = async () => {
    audio.playClick();
    setBusy(true);
    setStatusNote('REFRESHING FLAGS...');
    await flagsmithService.refreshFlags();
    setBusy(false);
    const st = flagsmithService.getState();
    setStatusNote(
      st.connectedToServer ? 'FLAGS UPDATED LIVE!' : 'FALLBACK ACTIVE'
    );
  };

  const handleNewPlayer = async () => {
    audio.playClick();
    setBusy(true);
    await flagsmithService.resetPlayerIdentity();
    setBusy(false);
    setStatusNote('NEW PLAYER ID ASSIGNED (COHORT RE-HIDDEN)');
  };

  const revealedInfo = VARIANT_DETAILS[flagsmithState.physicsVariant];

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          audio.playClick();
          onClose();
        }
      }}
    >
      <div className="pixel-panel-dark w-full max-w-lg text-white">
        {/* Modal Header */}
        <div className="flex items-center justify-between bg-[#2038EC] px-4 py-3 border-b-[3px] border-black">
          <div className="flex items-center gap-2 text-xs tracking-wider">
            <SettingsIcon size={16} />
            <span>SETTINGS</span>
          </div>
          <button
            type="button"
            onClick={() => {
              audio.playClick();
              onClose();
            }}
            className="pixel-btn-hud px-2.5 py-1 text-[10px]"
          >
            X
          </button>
        </div>

        <div className="p-5 space-y-5 text-[10px] leading-relaxed">
          {/* Audio Section */}
          <div className="space-y-2.5">
            <div className="text-[#FCD800] text-[10px] tracking-wider">
              AUDIO
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  audio.playClick();
                  onToggleMusic();
                }}
                className={`pixel-btn px-3 py-2.5 text-[10px] ${
                  musicEnabled ? 'pixel-btn-green' : 'pixel-btn-brick'
                }`}
              >
                <span>BGM: {musicEnabled ? 'ON' : 'OFF'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  audio.playClick();
                  onToggleSfx();
                }}
                className={`pixel-btn px-3 py-2.5 text-[10px] ${
                  sfxEnabled ? 'pixel-btn-green' : 'pixel-btn-brick'
                }`}
              >
                <span>SFX: {sfxEnabled ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>

          {/* Window Mode Section */}
          <div className="space-y-2.5 pt-2 border-t-2 border-[#303450]">
            <div className="text-[#FCD800] text-[10px] tracking-wider">
              WINDOW MODE
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  audio.playClick();
                  onChangeWindowMode('popups');
                }}
                className={`pixel-btn px-3 py-2.5 text-[9px] ${
                  windowMode === 'popups' ? 'pixel-btn-gold' : 'pixel-btn-blue'
                }`}
              >
                {windowMode === 'popups' && <CheckIcon size={12} />}
                <span>REAL POPUPS</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  audio.playClick();
                  onChangeWindowMode('simulated');
                }}
                className={`pixel-btn px-3 py-2.5 text-[9px] ${
                  windowMode === 'simulated' ? 'pixel-btn-gold' : 'pixel-btn-blue'
                }`}
              >
                {windowMode === 'simulated' && <CheckIcon size={12} />}
                <span>IN-PAGE SIM</span>
              </button>
            </div>
            <p className="text-[8px] text-[#B8C4E8] leading-4">
              REAL POPUPS OPEN SEPARATE BROWSER WINDOWS VIA WINDOW.OPEN(). USE
              IN-PAGE SIM IF POPUPS ARE BLOCKED OR INSIDE AN IFRAME.
            </p>
          </div>

          {/* Flagsmith Config Section */}
          <div className="space-y-2.5 pt-2 border-t-2 border-[#303450]">
            <div className="flex items-center justify-between">
              <span className="text-[#FCD800] text-[10px] tracking-wider">
                FLAGSMITH LIVE CONFIG
              </span>
              <span
                className={`px-2 py-0.5 text-[8px] border-2 border-black ${
                  flagsmithState.connectedToServer
                    ? 'bg-[#00A800] text-white'
                    : 'bg-[#C84C0C] text-white'
                }`}
              >
                {flagsmithState.connectedToServer ? 'LIVE' : 'MOCK/LOCAL'}
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[8px] text-[#B8C4E8]">
                ENVIRONMENT ID (OVERRIDE VITE_FLAGSMITH_ENV_ID)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={envInput}
                  onChange={(e) => setEnvInput(e.target.value)}
                  placeholder="DQBHRkhsB7vqL4yxGwmzyN"
                  className="flex-1 bg-[#0C0C18] text-white border-2 border-[#5C94FC] px-2.5 py-2 text-[10px] font-mono outline-none focus:border-[#FCD800]"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleApplyEnv}
                  className="pixel-btn pixel-btn-green px-3 py-2 text-[9px]"
                >
                  APPLY
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="text-[8px] text-[#94A4D4]">
                PLAYER: <span className="text-white">{flagsmithState.playerId}</span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRefresh}
                  className="pixel-btn-hud px-2.5 py-1.5 text-[8px]"
                >
                  REFRESH FLAGS
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleNewPlayer}
                  className="pixel-btn-hud px-2.5 py-1.5 text-[8px]"
                >
                  NEW ID
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleToggleJudgeDisable}
                  className={`pixel-btn px-2.5 py-1.5 text-[8px] ${
                    flagsmithService.isDisabledForTest()
                      ? 'pixel-btn-gold'
                      : 'pixel-btn-red'
                  }`}
                >
                  {flagsmithService.isDisabledForTest() ? 'ENABLE FS' : 'DISABLE FS'}
                </button>
              </div>
            </div>

            {/* Experiment cohort stays strictly blind until level clear + fairness rating! */}
            <div className="bg-[#0F1020] border-2 border-[#384064] p-2.5 text-[8px] space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[#94A4D4]">EXPERIMENT COHORT:</span>
                {flagsmithState.cohortRevealed ? (
                  <span
                    className="px-2 py-0.5 text-white border border-black"
                    style={{ backgroundColor: revealedInfo.color }}
                  >
                    {revealedInfo.label}
                  </span>
                ) : (
                  <span className="text-[#FCD800]">
                    HIDDEN (CLEAR A LEVEL TO REVEAL)
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between text-[#94A4D4]">
                <span>MAX PLATFORMS KNOB:</span>
                <span className="text-white">
                  {flagsmithState.maxPlatformsAllowed}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#94A4D4]">
                <span>HAZARD LASERS:</span>
                <span className="text-white">
                  {flagsmithState.hazardLasersEnabled ? 'ENABLED' : 'OFFLINE'}
                </span>
              </div>
            </div>

            {statusNote && (
              <div className="text-[8px] text-[#80D010] pt-0.5">{statusNote}</div>
            )}
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => {
                audio.playClick();
                onClose();
              }}
              className="pixel-btn pixel-btn-gold px-5 py-2.5 text-[10px]"
            >
              DONE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
