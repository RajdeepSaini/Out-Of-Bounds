import flagsmith, { createFlagsmithInstance, IFlagsmith } from '@flagsmith/flagsmith';
import { FlagsmithRuntimeState, PhysicsVariant } from './types';

const DEFAULT_ENV_ID = 'DQBHRkhsB7vqL4yxGwmzyN';
const STORAGE_ENV_KEY = 'oob_flagsmith_env_id';
const STORAGE_PLAYER_KEY = 'oob_player_id';
const STORAGE_REVEALED_KEY = 'oob_cohort_revealed';
const STORAGE_DISABLED_KEY = 'oob_flagsmith_disabled';

const VALID_VARIANTS: PhysicsVariant[] = [
  'strict_purist',
  'secret_coyote',
  'portal_momentum',
];

function generatePlayerId(): string {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `oob_player_${hex}`;
}

function getOrCreatePlayerId(): string {
  try {
    const existing = window.localStorage.getItem(STORAGE_PLAYER_KEY);
    if (existing && existing.trim().length > 0) return existing;
    const created = generatePlayerId();
    window.localStorage.setItem(STORAGE_PLAYER_KEY, created);
    return created;
  } catch {
    return generatePlayerId();
  }
}

export function getInitialEnvironmentId(): string {
  try {
    const stored = window.localStorage.getItem(STORAGE_ENV_KEY);
    if (stored && stored.trim().length > 0) {
      return stored.trim();
    }
  } catch {
    // ignore storage errors
  }
  const viteEnv = (import.meta as unknown as { env?: Record<string, string> })
    ?.env?.VITE_FLAGSMITH_ENV_ID;
  if (viteEnv && viteEnv.trim().length > 0) {
    return viteEnv.trim();
  }
  return DEFAULT_ENV_ID;
}

function deterministicVariantFallback(playerId: string): PhysicsVariant {
  let hash = 2166136261;
  for (let i = 0; i < playerId.length; i++) {
    hash ^= playerId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const idx = Math.abs(hash) % VALID_VARIANTS.length;
  return VALID_VARIANTS[idx];
}

function parseVariant(raw: unknown): PhysicsVariant | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (
    cleaned === 'strict_purist' ||
    cleaned === 'secret_coyote' ||
    cleaned === 'portal_momentum'
  ) {
    return cleaned;
  }
  return null;
}

function parseNumeric(raw: unknown, fallback: number, min: number, max: number): number {
  if (raw === null || raw === undefined || raw === '') return fallback;
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export const VARIANT_DETAILS: Record<
  PhysicsVariant,
  {
    label: string;
    shortTag: string;
    color: string;
    summary: string;
    mechanics: string[];
  }
> = {
  strict_purist: {
    label: 'STRICT PURIST',
    shortTag: 'CONTROL',
    color: '#2038EC',
    summary:
      'Pure, unforgiving classic NES frame-exact physics with zero hidden forgiveness.',
    mechanics: [
      '0ms coyote time on ledge walk-offs',
      '0ms jump input buffering before landing',
      'No window-drag launch momentum boost',
    ],
  },
  secret_coyote: {
    label: 'SECRET COYOTE',
    shortTag: 'ASSIST 115MS',
    color: '#00A800',
    summary:
      'Subtle feel-good platformer forgiveness hidden invisibly inside your jump timing.',
    mechanics: [
      '115ms coyote time after leaving a ledge',
      '115ms jump buffer before touching ground',
      'Identical run speed, gravity & air acceleration',
    ],
  },
  portal_momentum: {
    label: 'PORTAL MOMENTUM',
    shortTag: 'FLING + AIR',
    color: '#D82800',
    summary:
      'Kinetic multi-window physics that turns dragging browser windows into a launch tool.',
    mechanics: [
      'Dragging a window imparts fling momentum on jumps',
      'Enhanced mid-air horizontal acceleration boost',
      'Dynamic window-velocity transfer across gaps',
    ],
  },
};

type Listener = (state: FlagsmithRuntimeState) => void;

class FlagsmithService {
  private client: IFlagsmith = flagsmith;
  private hasUsedDefaultSingleton = false;
  private listeners = new Set<Listener>();
  private state: FlagsmithRuntimeState;
  private initPromise: Promise<void> | null = null;

  private disabledForJudgeTest = false;

  constructor() {
    let revealed = false;
    try {
      revealed = window.localStorage.getItem(STORAGE_REVEALED_KEY) === '1';
      this.disabledForJudgeTest =
        window.localStorage.getItem(STORAGE_DISABLED_KEY) === '1';
    } catch {
      revealed = false;
      this.disabledForJudgeTest = false;
    }

    const playerId = getOrCreatePlayerId();
    const environmentId = getInitialEnvironmentId();

    this.state = {
      initialized: false,
      connectedToServer: false,
      environmentId,
      playerId,
      showDemoButton: false,
      physicsVariant: deterministicVariantFallback(playerId),
      maxPlatformsAllowed: 5,
      windowFlingForce: 0.45,
      hazardLasersEnabled: true,
      cohortRevealed: revealed,
      lastError: null,
    };
  }

  public getState(): FlagsmithRuntimeState {
    return this.state;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const snapshot = { ...this.state };
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  public isDisabledForTest(): boolean {
    return this.disabledForJudgeTest;
  }

  public async setDisabledForTest(disabled: boolean): Promise<void> {
    this.disabledForJudgeTest = disabled;
    try {
      if (disabled) {
        window.localStorage.setItem(STORAGE_DISABLED_KEY, '1');
      } else {
        window.localStorage.removeItem(STORAGE_DISABLED_KEY);
      }
    } catch {
      // ignore
    }

    if (disabled) {
      try {
        this.client.stopListening();
      } catch {
        // ignore
      }
      this.state = {
        ...this.state,
        initialized: true,
        connectedToServer: false,
        showDemoButton: false,
        physicsVariant: 'strict_purist',
        maxPlatformsAllowed: 2,
        windowFlingForce: 0,
        hazardLasersEnabled: false,
        lastError: 'Disabled via Judge Test mode',
      };
      this.emit();
    } else {
      await this.init(this.state.environmentId);
    }
  }

  public async init(overrideEnvId?: string): Promise<void> {
    const envId = (overrideEnvId ?? this.state.environmentId).trim() || DEFAULT_ENV_ID;

    if (overrideEnvId !== undefined) {
      try {
        if (envId === DEFAULT_ENV_ID) {
          window.localStorage.removeItem(STORAGE_ENV_KEY);
        } else {
          window.localStorage.setItem(STORAGE_ENV_KEY, envId);
        }
      } catch {
        // ignore
      }
    }

    if (this.disabledForJudgeTest) {
      await this.setDisabledForTest(true);
      return;
    }

    // Close previous instance if re-initializing
    if (this.hasUsedDefaultSingleton) {
      try {
        await this.client.close(400);
      } catch {
        // ignore close errors
      }
      this.client = createFlagsmithInstance();
    } else {
      this.hasUsedDefaultSingleton = true;
    }

    this.state = {
      ...this.state,
      environmentId: envId,
      lastError: null,
    };
    this.emit();

    const runInit = async () => {
      try {
        await this.client.init({
          environmentID: envId,
          enableAnalytics: true,
          enableEvents: true,
          cacheFlags: false,
          defaultFlags: {
            show_demo_button: { enabled: false, value: false },
            parkour_physics_variant: {
              enabled: true,
              value: deterministicVariantFallback(this.state.playerId),
            },
            max_platforms_allowed: { enabled: true, value: 5 },
            window_fling_force: { enabled: true, value: 0.45 },
            hazard_lasers_enabled: { enabled: true, value: true },
          },
          onChange: (_prev, params) => {
            this.syncFromClient(Boolean(params?.isFromServer));
          },
          onError: (err) => {
            this.state = {
              ...this.state,
              connectedToServer: false,
              lastError: err?.message ?? 'Flagsmith request failed',
            };
            this.emit();
          },
        });

        // Identify the player so cohort & events attach cleanly; tag automated webdriver runs
        const isAutomated =
          typeof navigator !== 'undefined' && Boolean(navigator.webdriver);
        await this.client.identify(this.state.playerId, {
          game: 'out_of_bounds',
          ...(isAutomated ? { automated_test: true } : {}),
        });

        const src = this.client.loadingState?.source;
        const serverConnected = src === 'SERVER' || src === 'CACHE';
        this.syncFromClient(serverConnected);
      } catch (err) {
        this.state = {
          ...this.state,
          initialized: true,
          connectedToServer: false,
          lastError:
            err instanceof Error ? err.message : 'Offline / mock Flagsmith ID',
        };
        this.syncFromClient(false);
      }
    };

    this.initPromise = runInit();
    await this.initPromise;
  }

  private syncFromClient(isFromServer: boolean) {
    let showDemo = false;
    let variant: PhysicsVariant = deterministicVariantFallback(this.state.playerId);
    let maxPlatforms = 5;
    let flingForce = 0.45;
    let lasersEnabled = true;

    try {
      // 1. Live evaluation of show_demo_button
      showDemo = this.client.hasFeature('show_demo_button', { fallback: false });

      // 2. Multivariate A/B experiment: parkour_physics_variant
      const expFlag = this.client.getExperimentFlag('parkour_physics_variant');
      const rawVariant =
        expFlag?.value ??
        this.client.getValue('parkour_physics_variant', {
          fallback: variant,
        });
      const parsed = parseVariant(rawVariant);
      if (parsed) {
        variant = parsed;
      }

      // 3. Remote config knobs
      const rawMaxPlatforms = this.client.getValue('max_platforms_allowed', {
        fallback: 5,
      });
      maxPlatforms = Math.round(parseNumeric(rawMaxPlatforms, 5, 2, 6));

      const rawFlingForce = this.client.getValue('window_fling_force', {
        fallback: 0.45,
      });
      flingForce = parseNumeric(rawFlingForce, 0.45, 0, 1.5);

      const allFlags = this.client.getAllFlags();
      if (allFlags && 'hazard_lasers_enabled' in allFlags) {
        const flag = allFlags['hazard_lasers_enabled'];
        if (!flag.enabled) {
          lasersEnabled = false;
        } else if (flag.value === false || flag.value === 'false' || flag.value === 0) {
          lasersEnabled = false;
        } else {
          lasersEnabled = true;
        }
      } else {
        lasersEnabled = this.client.hasFeature('hazard_lasers_enabled', {
          fallback: true,
        });
      }
    } catch {
      // Safe fallback defaults already set
    }

    this.state = {
      ...this.state,
      initialized: true,
      connectedToServer: isFromServer,
      showDemoButton: showDemo,
      physicsVariant: variant,
      maxPlatformsAllowed: maxPlatforms,
      windowFlingForce: flingForce,
      hazardLasersEnabled: lasersEnabled,
      lastError: isFromServer ? null : this.state.lastError,
    };
    this.emit();

    if (isFromServer && !this.disabledForJudgeTest) {
      try {
        this.client.flushEvents().catch(() => {});
      } catch {
        // ignore flush errors
      }
    }
  }

  public async refreshFlags(): Promise<void> {
    try {
      await this.client.getFlags();
      const serverConnected = this.client.loadingState?.source === 'SERVER';
      this.syncFromClient(serverConnected);
    } catch (err) {
      this.state = {
        ...this.state,
        connectedToServer: false,
        lastError: err instanceof Error ? err.message : 'Unable to fetch flags',
      };
      this.emit();
    }
  }

  public async resetPlayerIdentity(): Promise<void> {
    const newId = generatePlayerId();
    try {
      window.localStorage.setItem(STORAGE_PLAYER_KEY, newId);
      window.localStorage.removeItem(STORAGE_REVEALED_KEY);
    } catch {
      // ignore
    }

    this.state = {
      ...this.state,
      playerId: newId,
      cohortRevealed: false,
      physicsVariant: deterministicVariantFallback(newId),
    };
    this.emit();

    try {
      await this.client.identify(newId, { game: 'out_of_bounds' });
      const serverConnected = this.client.loadingState?.source === 'SERVER';
      this.syncFromClient(serverConnected);
    } catch {
      this.syncFromClient(false);
    }
  }

  public revealCohort() {
    try {
      window.localStorage.setItem(STORAGE_REVEALED_KEY, '1');
    } catch {
      // ignore
    }
    this.state = {
      ...this.state,
      cohortRevealed: true,
    };
    this.emit();
  }

  // ==========================================================================
  // EVENT TRACKING + FLUSH (strictly gated to live non-disabled sessions)
  // ==========================================================================

  private canTrackExperimentEvents(): boolean {
    return !this.disabledForJudgeTest && this.state.connectedToServer;
  }

  public trackCourseClear(params: {
    levelId: string;
    timeMs: number;
    deaths: number;
    coins: number;
    totalCoins: number;
    windowMode: string;
    variantOverride?: PhysicsVariant;
  }) {
    if (!this.canTrackExperimentEvents()) return;
    const variant = params.variantOverride ?? this.state.physicsVariant;
    try {
      this.client.trackEvent('course_clear', {
        identifier: this.state.playerId,
        value: Math.round(params.timeMs),
        metadata: {
          level_id: params.levelId,
          time_ms: Math.round(params.timeMs),
          deaths: params.deaths,
          coins: params.coins,
          total_coins: params.totalCoins,
          window_mode: params.windowMode,
          physics_variant: variant,
        },
      });
      this.client.flushEvents().catch(() => {});
    } catch {
      // never disrupt gameplay
    }
  }

  public trackPlayerDeath(params: {
    levelId: string;
    cause: 'fall' | 'laser';
    deaths: number;
    timeMs: number;
    variantOverride?: PhysicsVariant;
  }) {
    if (!this.canTrackExperimentEvents()) return;
    const variant = params.variantOverride ?? this.state.physicsVariant;
    try {
      this.client.trackEvent('player_death', {
        identifier: this.state.playerId,
        value: params.deaths,
        metadata: {
          level_id: params.levelId,
          cause: params.cause,
          deaths: params.deaths,
          time_ms: Math.round(params.timeMs),
          physics_variant: variant,
        },
      });
      this.client.flushEvents().catch(() => {});
    } catch {
      // ignore
    }
  }

  public trackLevelQuit(params: {
    levelId: string;
    deaths: number;
    timeMs: number;
    coins: number;
    variantOverride?: PhysicsVariant;
    keepalive?: boolean;
  }) {
    if (!this.canTrackExperimentEvents()) return;
    const variant = params.variantOverride ?? this.state.physicsVariant;
    const roundedTime = Math.round(params.timeMs);

    if (params.keepalive && typeof fetch !== 'undefined') {
      try {
        fetch('https://events.api.flagsmith.com/v1/events', {
          method: 'POST',
          keepalive: true,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'X-Environment-Key': this.state.environmentId,
          },
          body: JSON.stringify({
            events: [
              {
                event: 'level_quit',
                feature_name: null,
                identifier: this.state.playerId,
                value: String(roundedTime),
                metadata: {
                  level_id: params.levelId,
                  deaths: params.deaths,
                  time_ms: roundedTime,
                  coins: params.coins,
                  physics_variant: variant,
                },
                timestamp: Date.now(),
              },
            ],
          }),
        }).catch(() => {});
        return;
      } catch {
        // fall through to standard flush below
      }
    }

    try {
      this.client.trackEvent('level_quit', {
        identifier: this.state.playerId,
        value: roundedTime,
        metadata: {
          level_id: params.levelId,
          deaths: params.deaths,
          time_ms: roundedTime,
          coins: params.coins,
          physics_variant: variant,
        },
      });
      this.client.flushEvents().catch(() => {});
    } catch {
      // ignore
    }
  }

  public async trackFairnessRating(params: {
    levelId: string;
    rating: number; // 1..5
    deaths: number;
    timeMs: number;
    variantOverride?: PhysicsVariant;
    allowServerTrack?: boolean;
  }) {
    if (this.canTrackExperimentEvents() && params.allowServerTrack !== false) {
      const variant = params.variantOverride ?? this.state.physicsVariant;
      try {
        this.client.trackEvent('fairness_rating', {
          identifier: this.state.playerId,
          value: params.rating,
          metadata: {
            level_id: params.levelId,
            rating: params.rating,
            deaths: params.deaths,
            time_ms: Math.round(params.timeMs),
            physics_variant: variant,
          },
        });
        await this.client.flushEvents();
      } catch {
        // ignore network error on mock env ID
      }
    }
    this.revealCohort();
  }
}

export const flagsmithService = new FlagsmithService();
