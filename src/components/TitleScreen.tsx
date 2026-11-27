import React, { useEffect, useRef, useState } from 'react';
import { audio } from '../game/audio';
import { countLevelCoins, getActivePiecesForLevel, LEVELS } from '../game/levels';
import {
  drawCoin,
  drawGoalFlag,
  drawOverworldSkyBackground,
  drawPlatform,
  drawPlayerSprite,
} from '../game/sprites';
import {
  BackIcon,
  CheckIcon,
  CoinIcon,
  FlagIcon,
  PlayIcon,
  SettingsIcon,
  SpeakerOffIcon,
  SpeakerOnIcon,
  StarIcon,
  WindowIcon,
} from './PixelIcons';

export interface LevelProgress {
  cleared: boolean;
  bestTimeSec?: number;
  bestCoins?: number;
}

interface TitleScreenProps {
  initialView?: 'title' | 'levels';
  showDemoButton: boolean;
  maxPlatformsAllowed: number;
  muted: boolean;
  progress: Record<string, LevelProgress>;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onSelectLevel: (levelId: string, isDemo?: boolean) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  initialView = 'title',
  showDemoButton,
  maxPlatformsAllowed,
  muted,
  progress,
  onToggleMute,
  onOpenSettings,
  onSelectLevel,
}) => {
  const [view, setView] = useState<'title' | 'levels'>(initialView);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Animated Mario-style pixel overworld backdrop with live running character jumping between floating frames
  useEffect(() => {
    let rafId = 0;
    const startTs = performance.now();

    const draw = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const w = window.innerWidth;
        const h = window.innerHeight;
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const t = (now - startTs) / 1000;
          drawOverworldSkyBackground(ctx, w, h, t, false);

          // Classic Mario brick/grass ground bar along bottom
          const groundY = h - 48;
          drawPlatform(ctx, 0, groundY, w, 48, 'ground', t);

          // Decorative floating pixel-art bricks & coin arc on the title screen
          if (w >= 640) {
            const leftPlatX = Math.round(w * 0.1);
            const leftPlatY = groundY - 88;
            drawPlatform(ctx, leftPlatX, leftPlatY, 96, 24, 'brick', t);
            drawPlatform(ctx, leftPlatX + 24, leftPlatY, 24, 24, 'gold', t);
            drawCoin(ctx, leftPlatX + 36, leftPlatY - 26, t);

            const rightPlatX = Math.round(w * 0.78);
            const rightPlatY = groundY - 76;
            drawPlatform(ctx, rightPlatX, rightPlatY, 96, 24, 'brick', t);
            drawGoalFlag(
              ctx,
              { x: rightPlatX + 64, y: rightPlatY, poleHeight: 84 },
              t,
              false
            );
          }

          // Cheerful runner looping across the bottom ground with periodic happy hops!
          const cycle = (t * 95) % (w + 96);
          const runnerX = cycle - 48;
          const jumpPhase = (t * 1.4) % 1;
          const isJumping = jumpPhase > 0.62 && jumpPhase < 0.92;
          const jumpArc = isJumping
            ? Math.sin(((jumpPhase - 0.62) / 0.3) * Math.PI) * 52
            : 0;
          const runnerY = groundY - 32 - jumpArc;

          drawPlayerSprite(
            ctx,
            runnerX,
            runnerY,
            1,
            isJumping ? (jumpPhase < 0.77 ? 'jump' : 'fall') : 'run',
            t
          );
        }
      }
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const clearedCount = LEVELS.filter((l) => progress[l.id]?.cleared).length;

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      {/* Live Mario-sky pixel canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* Minimal Top-Right Audio + Settings Controls (zero debug clutter) */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
        <button
          type="button"
          title={muted ? 'Unmute Audio' : 'Mute Audio'}
          onClick={() => {
            audio.unlock();
            onToggleMute();
          }}
          className="pixel-btn-hud px-3 py-2 text-[10px]"
        >
          {muted ? <SpeakerOffIcon size={15} /> : <SpeakerOnIcon size={15} />}
        </button>
        <button
          type="button"
          title="Settings"
          onClick={() => {
            audio.unlock();
            audio.playClick();
            onOpenSettings();
          }}
          className="pixel-btn-hud px-3 py-2 text-[10px]"
        >
          <SettingsIcon size={15} />
        </button>
      </div>

      {/* Center Foreground */}
      <div className="relative z-10 w-full h-full flex flex-col items-center justify-center px-4 pb-12">
        {view === 'title' ? (
          <div className="flex flex-col items-center gap-7 max-w-2xl w-full">
            {/* Classic Mario-style Brick Title Plaque */}
            <div className="bg-[#C84C0C] border-[4px] border-black shadow-[8px_8px_0_#000000] px-7 py-6 sm:px-12 sm:py-8 text-center relative">
              {/* Inner crisp pixel highlight border & corner rivets */}
              <div className="absolute inset-[4px] border-2 border-[#FC9838] pointer-events-none" />
              <div className="w-2.5 h-2.5 bg-[#000000] absolute top-2.5 left-2.5" />
              <div className="w-2.5 h-2.5 bg-[#000000] absolute top-2.5 right-2.5" />
              <div className="w-2.5 h-2.5 bg-[#000000] absolute bottom-2.5 left-2.5" />
              <div className="w-2.5 h-2.5 bg-[#000000] absolute bottom-2.5 right-2.5" />

              <div className="text-[10px] sm:text-xs text-[#FCD800] tracking-[0.2em] mb-3 pixel-text-shadow-sm">
                WORLD 1 • MULTI-WINDOW PARKOUR
              </div>
              <h1 className="text-3xl sm:text-5xl text-white leading-tight tracking-wider pixel-text-shadow">
                OUT OF
                <br />
                BOUNDS
              </h1>
            </div>

            {/* Clean Primary Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  audio.unlock();
                  audio.playClick();
                  setView('levels');
                }}
                className="pixel-btn pixel-btn-gold px-9 py-4 text-sm sm:text-base min-w-[230px]"
              >
                <PlayIcon size={16} />
                <span>PLAY</span>
              </button>

              {showDemoButton && (
                <button
                  type="button"
                  onClick={() => {
                    audio.unlock();
                    audio.playClick();
                    onSelectLevel('1-2', true);
                  }}
                  className="pixel-btn pixel-btn-green px-6 py-4 text-xs sm:text-sm"
                >
                  <StarIcon size={16} />
                  <span>DEMO</span>
                </button>
              )}
            </div>

            {/* Concise Play Hint Box */}
            <div className="bg-[#181828] border-[3px] border-black shadow-[4px_4px_0_#000000] px-5 py-3 text-center max-w-lg">
              <p className="text-[9px] sm:text-[10px] text-[#FCF4D8] leading-5">
                ARRANGE FLOATING WINDOWS &amp; COLLECT ALL COINS TO UNLOCK THE FLAG.
                <br />
                <span className="text-[#FCD800]">
                  NEVER LET TWO WINDOWS OVERLAP!
                </span>
              </p>
            </div>
          </div>
        ) : (
          /* WORLD 1 LEVEL SELECT (1-1 TO 1-5) */
          <div className="w-full max-w-4xl flex flex-col items-center gap-5">
            {/* Level Select Header */}
            <div className="w-full flex items-center justify-between bg-[#181828] border-[3px] border-black shadow-[5px_5px_0_#000000] px-4 py-3">
              <button
                type="button"
                onClick={() => {
                  audio.unlock();
                  audio.playClick();
                  setView('title');
                }}
                className="pixel-btn-hud px-3 py-2 text-[10px]"
              >
                <BackIcon size={14} />
                <span>TITLE</span>
              </button>

              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#FCD800] pixel-text-shadow-sm">
                <FlagIcon size={18} />
                <span>WORLD 1 SELECT</span>
              </div>

              <div className="flex items-center gap-2 text-[10px] text-white">
                <span>
                  {clearedCount}/{LEVELS.length}
                </span>
                {showDemoButton && (
                  <button
                    type="button"
                    onClick={() => {
                      audio.unlock();
                      audio.playClick();
                      onSelectLevel('1-2', true);
                    }}
                    className="pixel-btn pixel-btn-green px-2.5 py-1.5 text-[9px] ml-1"
                  >
                    DEMO
                  </button>
                )}
              </div>
            </div>

            {/* 5 Mario Course Cards (1-1 to 1-5) */}
            <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              {LEVELS.map((level) => {
                const activePieces = getActivePiecesForLevel(
                  level,
                  maxPlatformsAllowed
                );
                const totalCoins = countLevelCoins(activePieces);
                const stats = progress[level.id];
                const isCleared = Boolean(stats?.cleared);

                return (
                  <button
                    key={level.id}
                    type="button"
                    onClick={() => {
                      audio.unlock();
                      audio.playClick();
                      onSelectLevel(level.id, false);
                    }}
                    className="group text-left bg-[#FCF4D8] text-[#181828] border-[3px] border-black shadow-[5px_5px_0_#000000] hover:-translate-y-1 active:translate-y-0.5 transition-transform cursor-pointer flex flex-col justify-between overflow-hidden"
                  >
                    {/* Top Mario Course Header Band */}
                    <div
                      className={`px-3 py-2.5 border-b-[3px] border-black flex items-center justify-between ${
                        isCleared
                          ? 'bg-[#00A800] text-white'
                          : 'bg-[#C84C0C] text-white group-hover:bg-[#D82800]'
                      }`}
                    >
                      <span className="text-sm tracking-wider pixel-text-shadow-sm">
                        {level.world}
                      </span>
                      {isCleared ? (
                        <span className="bg-[#FCD800] text-black px-1.5 py-0.5 text-[8px] border-2 border-black flex items-center gap-1">
                          <CheckIcon size={10} />
                          CLR
                        </span>
                      ) : (
                        <PlayIcon size={12} />
                      )}
                    </div>

                    {/* Course Body */}
                    <div className="p-3 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <div className="text-[10px] leading-4 text-[#181828] mb-1.5">
                          {level.name}
                        </div>
                        <div className="text-[8px] leading-3.5 text-[#545464]">
                          {level.subtitle}
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-2 border-t-2 border-[#D8C494] text-[8px]">
                        <div className="flex items-center justify-between text-[#2038EC]">
                          <span className="flex items-center gap-1">
                            <WindowIcon size={12} />
                            <span>WINDOWS</span>
                          </span>
                          <span>{activePieces.length}</span>
                        </div>
                        <div className="flex items-center justify-between text-[#985400]">
                          <span className="flex items-center gap-1">
                            <CoinIcon size={12} />
                            <span>COINS</span>
                          </span>
                          <span>
                            {stats?.bestCoins !== undefined
                              ? `${stats.bestCoins}/${totalCoins}`
                              : totalCoins}
                          </span>
                        </div>
                        {stats?.bestTimeSec !== undefined && (
                          <div className="flex items-center justify-between text-[#007800]">
                            <span>BEST</span>
                            <span>{stats.bestTimeSec.toFixed(1)}S</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Clean Controls Footer */}
            <div className="bg-[#181828] border-[3px] border-black shadow-[4px_4px_0_#000000] px-5 py-2.5 text-[8px] sm:text-[9px] text-[#FCF4D8] flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5">
              <span>
                <span className="text-[#FCD800]">MOVE:</span> WASD / ARROWS
              </span>
              <span>
                <span className="text-[#FCD800]">JUMP:</span> SPACE / W / UP
              </span>
              <span>
                <span className="text-[#FCD800]">RESTART:</span> R
              </span>
              <span>
                <span className="text-[#FCD800]">RULE:</span> DRAG WINDOWS — NO
                OVERLAP!
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
