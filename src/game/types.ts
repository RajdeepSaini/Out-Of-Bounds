export type BlockStyle = 'brick' | 'ground' | 'gold' | 'stone' | 'castle';

export interface PlatformDef {
  id: string;
  x: number; // local X inside this piece's viewport canvas
  y: number; // local Y inside this piece's viewport canvas
  w: number;
  h: number;
  style: BlockStyle;
}

export interface CoinDef {
  id: number; // unique within the level
  x: number; // local center X
  y: number; // local center Y
}

export interface SpringDef {
  id: string;
  x: number; // local top-left X
  y: number; // local top-left Y
  w: number;
  h: number;
  power: number; // upward launch velocity px/s
}

export interface LaserDef {
  id: string;
  orientation: 'vertical' | 'horizontal';
  x: number; // local top-left X of beam
  y: number; // local top-left Y of beam
  length: number; // length of beam in px
  thickness: number; // beam hit thickness in px
  cycleSec: number; // total cycle duration
  activeSec: number; // active deadly duration
  warnSec: number; // warning telegraph duration before active
  phaseOffset: number; // start phase offset in seconds
}

export interface GoalDef {
  x: number; // flagpole base center X (local)
  y: number; // flagpole base bottom Y (local, sits on platform)
  poleHeight: number;
}

export type PieceRole = 'start' | 'platform' | 'spring' | 'laser' | 'goal';

export interface LevelPieceDef {
  index: number;
  role: PieceRole;
  title: string; // e.g. "START", "COIN LEDGE", "GOAL"
  width: number; // canonical inner canvas width
  height: number; // canonical inner canvas height
  headerColor: string; // flat NES color for window bar
  platforms: PlatformDef[];
  coins: CoinDef[];
  springs: SpringDef[];
  lasers: LaserDef[];
  goal?: GoalDef;
  spawn?: { x: number; y: number }; // local spawn coords (piece 0 only)
  // Relative default screen layout (0..1 fractions of available work area)
  // Scattered intentionally so player must drag windows to connect parkour route
  initialRelPos: { rx: number; ry: number };
  // Pre-arranged valid non-overlapping layout for the Flagsmith [DEMO] showcase
  demoRelPos: { rx: number; ry: number };
  pinned?: boolean; // anchored in space — cannot be dragged by the player
  optional?: boolean; // can be trimmed if max_platforms_allowed < piece count
}

export interface LevelDef {
  id: string; // "1-1" .. "1-5"
  world: string; // "1-1"
  name: string;
  subtitle: string;
  parTimeSec: number;
  pieces: LevelPieceDef[];
}

export interface WindowRect {
  pieceIndex: number;
  outerX: number;
  outerY: number;
  outerW: number;
  outerH: number;
  viewX: number;
  viewY: number;
  viewW: number;
  viewH: number;
  velX: number; // px/s window drag velocity
  velY: number; // px/s window drag velocity
  open: boolean;
  lastSeenTs: number;
}

export type PlayerAnimState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'skid'
  | 'death'
  | 'victory';

export interface PlayerState {
  x: number; // screen-space top-left X
  y: number; // screen-space top-left Y
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  animState: PlayerAnimState;
  animTime: number;
  onGround: boolean;
  groundedPieceIndex: number | null;
  dead: boolean;
  deathTimer: number;
  deathCause: 'fall' | 'laser' | null;
  won: boolean;
  winTimer: number;
}

export interface Particle {
  x: number; // screen space
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

export type WindowMode = 'popups' | 'simulated';

export type PhysicsVariant =
  | 'strict_purist'
  | 'secret_coyote'
  | 'portal_momentum';

export interface FlagsmithRuntimeState {
  initialized: boolean;
  connectedToServer: boolean;
  environmentId: string;
  playerId: string;
  showDemoButton: boolean;
  physicsVariant: PhysicsVariant;
  maxPlatformsAllowed: number;
  windowFlingForce: number;
  hazardLasersEnabled: boolean;
  cohortRevealed: boolean;
  lastError: string | null;
}

export interface HudSnapshot {
  levelId: string;
  levelName: string;
  coins: number;
  totalCoins: number;
  goalUnlocked: boolean;
  timeSec: number;
  deaths: number;
  pausedOverlap: boolean;
  overlapPieceIndices: number[];
  levelCleared: boolean;
  openPopupCount: number;
  expectedPopupCount: number;
  missingPieceIndices: number[];
  demoAutoPlaying: boolean;
}

// BroadcastChannel message types between Host (main tab) and Popups
export type PopupToHostMessage =
  | {
      type: 'POPUP_HELLO';
      pieceIndex: number;
      rect: Omit<WindowRect, 'open' | 'lastSeenTs'>;
      ts: number;
    }
  | {
      type: 'POPUP_RECT';
      pieceIndex: number;
      rect: Omit<WindowRect, 'open' | 'lastSeenTs'>;
      ts: number;
    }
  | {
      type: 'INPUT_KEY';
      code: string;
      pressed: boolean;
      sourceId: string;
    }
  | {
      type: 'INPUT_BLUR';
      sourceId: string;
    }
  | {
      type: 'POPUP_CLOSED';
      pieceIndex: number;
    };

export interface GameTickPayload {
  type: 'GAME_TICK';
  levelId: string;
  player: PlayerState;
  collectedCoins: number[];
  goalUnlocked: boolean;
  goalLockedFlashTimer: number;
  springBounceTimers: Record<string, number>;
  laserTime: number;
  lasersEnabled: boolean;
  pausedOverlap: boolean;
  overlapPieceIndices: number[];
  levelCleared: boolean;
  particles: Particle[];
  timeSec: number;
}

export type HostToPopupMessage =
  | GameTickPayload
  | {
      type: 'CLOSE_POPUP';
    }
  | {
      type: 'PING';
    };
