import React, { useState } from 'react';
import { audio } from '../game/audio';
import { flagsmithService, VARIANT_DETAILS } from '../game/flagsmith';
import { PhysicsVariant } from '../game/types';
import {
  BackIcon,
  ClockIcon,
  CoinIcon,
  FlagIcon,
  PlayIcon,
  RestartIcon,
  SkullIcon,
  StarIcon,
} from './PixelIcons';

interface CourseClearModalProps {
  levelId: string;
  levelName: string;
  timeSec: number;
  coins: number;
  totalCoins: number;
  deaths: number;
  physicsVariant: PhysicsVariant;
  lockedFromServer?: boolean;
  hasNextLevel: boolean;
  onReplay: () => void;
  onNextLevel: () => void;
  onBackToMenu: () => void;
}

const RATING_LABELS: Record<number, string> = {
  1: '1 - BRUTAL / UNFAIR',
  2: '2 - TOUGH',
  3: '3 - FAIR',
  4: '4 - RESPONSIVE',
  5: '5 - BUTTER SMOOTH',
};

export const CourseClearModal: React.FC<CourseClearModalProps> = ({
  levelId,
  levelName,
  timeSec,
  coins,
  totalCoins,
  deaths,
  physicsVariant,
  lockedFromServer = true,
  hasNextLevel,
  onReplay,
  onNextLevel,
  onBackToMenu,
}) => {
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [submittedRating, setSubmittedRating] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const variantInfo = VARIANT_DETAILS[physicsVariant];

  const handleRate = async (rating: number) => {
    if (submittedRating !== null || submitting) return;
    audio.playCoin();
    setSubmitting(true);
    setSubmittedRating(rating);
    await flagsmithService.trackFairnessRating({
      levelId,
      rating,
      deaths,
      timeMs: Math.round(timeSec * 1000),
      variantOverride: physicsVariant,
      allowServerTrack: lockedFromServer,
    });
    setSubmitting(false);
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/65 p-4">
      <div className="pixel-panel-cream w-full max-w-lg overflow-hidden">
        {/* Mario Victory Top Banner */}
        <div className="bg-[#00A800] text-white border-b-[3px] border-black px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FlagIcon size={20} />
            <div>
              <div className="text-sm sm:text-base tracking-wider pixel-text-shadow-sm">
                COURSE CLEAR!
              </div>
              <div className="text-[9px] text-[#FCD800] mt-1">
                WORLD {levelId} • {levelName}
              </div>
            </div>
          </div>
          <div className="bg-[#FCD800] text-black border-2 border-black px-2 py-1 text-[9px]">
            WIN!
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Crisp Run Metrics */}
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="bg-[#181828] text-white border-2 border-black p-2.5">
              <div className="flex items-center justify-center gap-1.5 text-[8px] text-[#94A4D4] mb-1">
                <ClockIcon size={12} />
                <span>TIME</span>
              </div>
              <div className="text-xs text-[#FCD800]">{timeSec.toFixed(1)}S</div>
            </div>

            <div className="bg-[#181828] text-white border-2 border-black p-2.5">
              <div className="flex items-center justify-center gap-1.5 text-[8px] text-[#94A4D4] mb-1">
                <CoinIcon size={12} />
                <span>COINS</span>
              </div>
              <div className="text-xs text-[#FCD800]">
                {coins}/{totalCoins}
              </div>
            </div>

            <div className="bg-[#181828] text-white border-2 border-black p-2.5">
              <div className="flex items-center justify-center gap-1.5 text-[8px] text-[#94A4D4] mb-1">
                <SkullIcon size={12} />
                <span>DEATHS</span>
              </div>
              <div className="text-xs text-white">{deaths}</div>
            </div>
          </div>

          {/* 1-5 Fairness Rating Prompt -> Reveals Blind Flagsmith Variant! */}
          <div className="bg-[#181828] text-white border-[3px] border-black p-4 space-y-3">
            {submittedRating === null ? (
              <>
                <div className="text-center space-y-1.5">
                  <div className="text-[10px] text-[#FCD800]">
                    HOW FAIR DID THE CONTROLS FEEL?
                  </div>
                  <div className="text-[8px] text-[#B8C4E8] leading-4">
                    RATE 1 TO 5 TO LOG YOUR SCORE &amp; REVEAL YOUR HIDDEN
                    PHYSICS EXPERIMENT COHORT!
                  </div>
                </div>

                <div className="flex items-center justify-center gap-2 pt-1">
                  {[1, 2, 3, 4, 5].map((num) => {
                    const active = hoverRating >= num;
                    return (
                      <button
                        key={num}
                        type="button"
                        disabled={submitting}
                        onMouseEnter={() => setHoverRating(num)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => handleRate(num)}
                        className={`pixel-btn px-3 py-2.5 text-[10px] flex-col gap-1 min-w-[54px] ${
                          active ? 'pixel-btn-gold' : 'pixel-btn-blue'
                        }`}
                      >
                        <StarIcon size={16} filled={active} />
                        <span>{num}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="text-center text-[8px] text-[#80D010] min-h-[14px]">
                  {hoverRating > 0
                    ? RATING_LABELS[hoverRating]
                    : 'COHORT STATUS: [ CLASSIFIED ]'}
                </div>
              </>
            ) : (
              /* REVEALED FLAGSMITH COHORT CARD */
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 border-b-2 border-[#303450] pb-2">
                  <div className="text-[8px] text-[#80D010]">
                    RATED {submittedRating}/5 — COHORT REVEALED!
                  </div>
                  <span
                    className="px-2 py-1 text-[8px] text-white border-2 border-black"
                    style={{ backgroundColor: variantInfo.color }}
                  >
                    {variantInfo.shortTag}
                  </span>
                </div>

                <div>
                  <div className="text-xs text-[#FCD800] tracking-wider mb-1">
                    {variantInfo.label}
                  </div>
                  <div className="text-[8px] text-[#94A4D4] mb-2">
                    FLAG: parkour_physics_variant = &quot;{physicsVariant}&quot;
                  </div>
                  <p className="text-[9px] text-[#FCF4D8] leading-4">
                    {variantInfo.summary}
                  </p>
                </div>

                <div className="bg-[#0E101E] border-2 border-[#384064] p-2.5 space-y-1.5">
                  {variantInfo.mechanics.map((line) => (
                    <div
                      key={line}
                      className="flex items-start gap-2 text-[8px] text-[#B8C4E8] leading-3.5"
                    >
                      <span className="text-[#FCD800]">&gt;</span>
                      <span>{line}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                audio.playClick();
                onBackToMenu();
              }}
              className="pixel-btn pixel-btn-blue px-3.5 py-2.5 text-[9px]"
            >
              <BackIcon size={12} />
              <span>MENU</span>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  audio.playClick();
                  onReplay();
                }}
                className="pixel-btn pixel-btn-brick px-3.5 py-2.5 text-[9px]"
              >
                <RestartIcon size={12} />
                <span>REPLAY</span>
              </button>

              {hasNextLevel && (
                <button
                  type="button"
                  onClick={() => {
                    audio.playClick();
                    onNextLevel();
                  }}
                  className="pixel-btn pixel-btn-green px-4 py-2.5 text-[9px]"
                >
                  <PlayIcon size={12} />
                  <span>NEXT LEVEL</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
