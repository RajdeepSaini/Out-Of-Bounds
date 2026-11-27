#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { createFlagsmithInstance } from '@flagsmith/flagsmith/isomorphic';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const ENV_ID = process.env.VITE_FLAGSMITH_ENV_ID || 'DQBHRkhsB7vqL4yxGwmzyN';
const args = process.argv.slice(2);
const countArg = args.find((a) => a.startsWith('--count='));
const sigmaArg = args.find((a) => a.startsWith('--sigma='));
const SAMPLE_COUNT = Math.max(1, Number(countArg?.split('=')[1] ?? 120));
const REACTION_SD_MS = Math.max(5, Number(sigmaArg?.split('=')[1] ?? 60));
const SWEEP_MODE = args.includes('--sweep');
const DRY_RUN = args.includes('--dry-run') || SWEEP_MODE;
const BATCH_SIZE = 10;
const SEED_TAG = args.find((a) => a.startsWith('--tag='))?.split('=')[1] || 'phys_sim_v1';

const FIXED_DT = 1 / 120;
const ABYSS_Y = 600;
const MAX_SIM_SECONDS_PER_ATTEMPT = 10;
const MAX_ATTEMPTS_BEFORE_QUIT = 3;

// Deterministic PRNG per bot identity for reproducible science
function createRng(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Box-Muller standard normal sample N(0, 1)
function sampleNormal(rng) {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: async (k) => (store.has(k) ? store.get(k) : null),
    setItem: async (k, v) => {
      store.set(k, v);
    },
    getItemSync: (k) => (store.has(k) ? store.get(k) : null),
  };
}

function build11CourseWindows(pieces) {
  // Arranged with realistic ~42px sky gaps (similar to demoRelPos) so jumping across gaps matters:
  // w0 step right = 63+252 = 315; w1 brick left = 375+24 = 399 (84px platform-to-platform jump)
  // w1 brick right = 375+216 = 591; w2 floor left = 665+12 = 677 (86px platform-to-platform jump)
  // Step (y=132 -> 439), Brick (y=124 -> 439), Goal floor (y=168 -> 439) sit level across the sky!
  const positions = [
    { outerX: 60, outerY: 280 },   // viewY = 307 -> step top = 439
    { outerX: 372, outerY: 288 },  // viewY = 315 -> brick top = 439
    { outerX: 662, outerY: 244 },  // viewY = 271 -> floor top = 439
  ];
  return pieces.map((piece, idx) => {
    const pos = positions[idx];
    const outerW = piece.width + 6;
    const outerH = piece.height + 27;
    return {
      pieceIndex: idx,
      outerX: pos.outerX,
      outerY: pos.outerY,
      outerW,
      outerH,
      viewX: pos.outerX + 3,
      viewY: pos.outerY + 27,
      viewW: piece.width,
      viewH: piece.height,
      velX: 0,
      velY: 0,
      open: true,
      lastSeenTs: 0,
    };
  });
}

/**
 * Runs a real headless playthrough on Level 1-1 using the actual stepPhysics engine.
 * Every bot gets identical human-like timing jitter (Gaussian SD = 60ms) around ledges
 * and landing targets — ZERO hardcoded variant clear/death outcomes.
 */
function runHeadlessPhysicsSession(engine, variant, rng, reactionSdMs = REACTION_SD_MS) {
  const { getLevelById, createInitialPlayer, detectWindowOverlaps, stepPhysics } = engine;
  const level = getLevelById('1-1');
  const pieces = level.pieces;
  const windows = build11CourseWindows(pieces);
  if (detectWindowOverlaps(windows).length > 0) {
    throw new Error('Simulation window layout has illegal overlap');
  }

  const w0 = windows[0];
  const w1 = windows[1];
  const w2 = windows[2];

  let deaths = 0;
  let cleared = false;
  let totalElapsedSec = 0;
  let collectedMax = 0;

  // Player skill affects mean jump accuracy slightly; every bot has reactionSdMs timing SD
  const playerReactionBiasMs = sampleNormal(rng) * Math.min(18, reactionSdMs * 0.3);
  const SPEED_PX_PER_SEC = 276;

  // Attempt loop: bots retry up to MAX_ATTEMPTS_BEFORE_QUIT before quitting in frustration
  for (let attempt = 0; attempt < MAX_ATTEMPTS_BEFORE_QUIT && !cleared; attempt++) {
    const prevWindowPos = new Map(windows.map((w) => [w.pieceIndex, { viewX: w.viewX, viewY: w.viewY }]));
    const ctx = {
      pieces,
      windows,
      prevWindowPos,
      player: createInitialPlayer(pieces[0], w0),
      collectedCoins: new Set(),
      goalLockedFlashTimer: 0,
      abyssY: ABYSS_Y,
      springBounceTimers: {},
      particles: [],
      laserTime: 0,
      lasersEnabled: true,
      variant,
      windowFlingForce: variant === 'portal_momentum' ? 0.45 : 0,
      coyoteTimerMs: 0,
      jumpBufferMs: 0,
      recentWindowVel: { vx: 0, vy: 0, ttl: 0 },
    };

    const jitterMs = () => playerReactionBiasMs + sampleNormal(rng) * reactionSdMs;

    // Schedule spatial jump targets comfortably before ledges (~55ms nominal safety margin) + Gaussian jitter (SD = reactionSdMs)
    const jStepTriggerX = w0.viewX + 108 + (jitterMs() / 1000) * 140;
    const jGap1TriggerX = w0.viewX + 236 + (jitterMs() / 1000) * SPEED_PX_PER_SEC; // w0 step ends at 252
    const jCoin3TriggerX = w1.viewX + 76 + (jitterMs() / 1000) * 120;
    const jGap2TriggerX = w1.viewX + 198 + (jitterMs() / 1000) * SPEED_PX_PER_SEC; // w1 brick ends at 216
    const jGoalTriggerX = w2.viewX + 60 + (jitterMs() / 1000) * 120;  // after j4 lands (~46), before Coin 5 (84)

    const fired = new Set();
    let holdTicksRemaining = 0;
    let attemptDead = false;

    const maxTicks = Math.round(MAX_SIM_SECONDS_PER_ATTEMPT / FIXED_DT);
    for (let tick = 0; tick < maxTicks; tick++) {
      totalElapsedSec += FIXED_DT;
      const p = ctx.player;
      let jumpJustPressed = false;

      const triggerJump = (key, holdSec) => {
        fired.add(key);
        jumpJustPressed = true;
        holdTicksRemaining = Math.max(1, Math.round(holdSec / FIXED_DT));
      };

      // Jump 1: Step wall on START (w0 x=180)
      if (!fired.has('j1') && p.x >= jStepTriggerX && p.onGround) {
        triggerJump('j1', 0.02);
      }
      // Jump 2: Ledge jump across w0 -> w1 sky gap (aim at edge 252; +jitter tests real coyote time!)
      if (!fired.has('j2') && p.x >= jGap1TriggerX) {
        triggerJump('j2', 0.03);
      }
      // Jump 3: Coin 3 arc on COIN LEDGE (fires on ground OR buffers into landing on secret_coyote!)
      if (!fired.has('j3') && p.x >= jCoin3TriggerX && p.x < w1.viewX + 135) {
        triggerJump('j3', 0.02);
      }
      // Jump 4: Ledge jump across w1 -> w2 sky gap (aim at edge 216; +jitter tests real coyote time!)
      if (!fired.has('j4') && p.x >= jGap2TriggerX) {
        triggerJump('j4', 0.03);
      }
      // Jump 5: Hop on GOAL through Coin 5 (84, 118) & onto castle Flagpole
      if (!fired.has('j5') && p.x >= jGoalTriggerX) {
        triggerJump('j5', 0.02);
      }

      const jumpHeld = holdTicksRemaining > 0;
      if (holdTicksRemaining > 0) holdTicksRemaining--;

      // Ease horizontal air speed briefly after passing Coin 3 so player descends through Coin 4 on w1
      const featherCoin4 =
        fired.has('j3') && !p.onGround && p.x > w1.viewX + 100 && p.x < w1.viewX + 148;
      const rightHeld = !featherCoin4;

      stepPhysics(
        ctx,
        { left: false, right: rightHeld, jumpHeld, jumpJustPressed },
        FIXED_DT,
        {
          onJump: () => {},
          onCoin: () => {
            collectedMax = Math.max(collectedMax, ctx.collectedCoins.size);
          },
          onSpring: () => {},
          onDeath: () => {
            deaths += 1;
            attemptDead = true;
          },
          onRespawn: () => {},
          onGoal: () => {
            cleared = true;
          },
          onGoalLocked: () => {},
        },
      );

      if (cleared || attemptDead) {
        collectedMax = Math.max(collectedMax, ctx.collectedCoins.size);
        break;
      }
    }

    // If timed out walking into locked base or wall without dying, treat attempt as failed
    if (!cleared && !attemptDead) {
      deaths += 1;
    }
  }

  const elapsedMs = Math.round(totalElapsedSec * 1000);
  // Outcome-driven fairness rating strictly from actual deaths & speed (blind to variant)
  const rating = cleared
    ? Math.max(1, Math.min(5, Math.round(5 - deaths * 0.9 - (elapsedMs > 18000 ? 0.5 : 0))))
    : null;

  return {
    cleared,
    deaths,
    elapsedMs,
    coins: collectedMax,
    rating,
  };
}

async function simulateOnePlayer(engine, index) {
  const playerId = `${SEED_TAG}_${String(index).padStart(4, '0')}`;
  const rng = createRng(playerId);

  let variant = 'strict_purist';
  let inExperiment = false;
  let client = null;

  if (DRY_RUN) {
    // Alternating unbiased coin flip locally for dry-run inspection
    variant = index % 2 === 0 ? 'secret_coyote' : 'strict_purist';
    inExperiment = true;
  } else {
    client = createFlagsmithInstance();
    await client.init({
      environmentID: ENV_ID,
      enableAnalytics: true,
      enableEvents: true,
      cacheFlags: false,
      AsyncStorage: createMemoryStorage(),
    });
    await client.identify(playerId, {
      game: 'out_of_bounds',
      simulated: true,
    });

    const expFlag = client.getExperimentFlag('parkour_physics_variant');
    const rawVariant = String(expFlag?.value ?? 'strict_purist').trim().toLowerCase();
    variant =
      rawVariant === 'secret_coyote' || rawVariant === 'portal_momentum'
        ? rawVariant
        : 'strict_purist';
    inExperiment = Boolean(expFlag?.experiment?.inExperiment);
  }

  const outcome = runHeadlessPhysicsSession(engine, variant, rng);

  if (!DRY_RUN && client) {
    if (outcome.deaths > 0) {
      client.trackEvent('player_death', {
        identifier: playerId,
        value: outcome.deaths,
        metadata: {
          level_id: '1-1',
          cause: 'fall',
          deaths: outcome.deaths,
          time_ms: outcome.elapsedMs,
          physics_variant: variant,
        },
      });
    }

    if (outcome.cleared) {
      client.trackEvent('course_clear', {
        identifier: playerId,
        value: outcome.elapsedMs,
        metadata: {
          level_id: '1-1',
          time_ms: outcome.elapsedMs,
          deaths: outcome.deaths,
          coins: 5,
          total_coins: 5,
          window_mode: 'simulated',
          physics_variant: variant,
        },
      });
      if (outcome.rating !== null) {
        client.trackEvent('fairness_rating', {
          identifier: playerId,
          value: outcome.rating,
          metadata: {
            level_id: '1-1',
            rating: outcome.rating,
            deaths: outcome.deaths,
            time_ms: outcome.elapsedMs,
            physics_variant: variant,
          },
        });
      }
    } else {
      client.trackEvent('level_quit', {
        identifier: playerId,
        value: outcome.elapsedMs,
        metadata: {
          level_id: '1-1',
          deaths: outcome.deaths,
          time_ms: outcome.elapsedMs,
          coins: outcome.coins,
          physics_variant: variant,
        },
      });
    }

    await client.flushEvents();
    await client.close(800);
  }

  return {
    playerId,
    variant,
    inExperiment,
    ...outcome,
  };
}

async function main() {
  const vite = await createServer({
    root: rootDir,
    server: { middlewareMode: true },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    logLevel: 'silent',
  });

  try {
    const [physicsMod, levelsMod] = await Promise.all([
      vite.ssrLoadModule('/src/game/physics.ts'),
      vite.ssrLoadModule('/src/game/levels.ts'),
    ]);

    const engine = {
      stepPhysics: physicsMod.stepPhysics,
      createInitialPlayer: physicsMod.createInitialPlayer,
      detectWindowOverlaps: physicsMod.detectWindowOverlaps,
      getLevelById: levelsMod.getLevelById,
    };

    if (SWEEP_MODE) {
      const sigmas = [20, 40, 60, 80];
      const perVariantN = 200;
      console.log(`Sigma Sweep on real stepPhysics @ 120Hz (N=${perVariantN} bots per cohort per sigma):\n`);
      console.log('sigma_ms | strict_purist_clear | strict_deaths | secret_coyote_clear | coyote_deaths | lift_pp');
      for (const sigma of sigmas) {
        const stats = { strict_purist: { clears: 0, deaths: 0 }, secret_coyote: { clears: 0, deaths: 0 } };
        for (const variant of ['strict_purist', 'secret_coyote']) {
          for (let i = 1; i <= perVariantN; i++) {
            const rng = createRng(`sweep_${sigma}_${variant}_${i}`);
            const out = runHeadlessPhysicsSession(engine, variant, rng, sigma);
            if (out.cleared) stats[variant].clears += 1;
            stats[variant].deaths += out.deaths;
          }
        }
        const sRate = (stats.strict_purist.clears / perVariantN) * 100;
        const cRate = (stats.secret_coyote.clears / perVariantN) * 100;
        const sDeaths = (stats.strict_purist.deaths / perVariantN).toFixed(2);
        const cDeaths = (stats.secret_coyote.deaths / perVariantN).toFixed(2);
        const lift = (cRate - sRate).toFixed(1);
        console.log(
          `${String(sigma).padStart(6)}ms | ${sRate.toFixed(1).padStart(18)}% | ${sDeaths.padStart(13)} | ${cRate.toFixed(1).padStart(18)}% | ${cDeaths.padStart(13)} | +${lift}pp`
        );
      }
      return;
    }

    console.log(
      `${DRY_RUN ? '[DRY RUN] ' : ''}Running ${SAMPLE_COUNT} real-physics headless bots on 1-1 via stepPhysics (sigma=${REACTION_SD_MS}ms)...`
    );
    const results = [];

    for (let start = 1; start <= SAMPLE_COUNT; start += BATCH_SIZE) {
      const batch = [];
      for (let i = start; i < Math.min(SAMPLE_COUNT + 1, start + BATCH_SIZE); i++) {
        batch.push(simulateOnePlayer(engine, i));
      }
      const batchOut = await Promise.all(batch);
      results.push(...batchOut);
      if (!DRY_RUN) {
        process.stdout.write(`  Completed ${results.length}/${SAMPLE_COUNT}\r`);
      }
    }
    if (!DRY_RUN) console.log('');

    const summary = {};
    for (const r of results) {
      if (!summary[r.variant]) {
        summary[r.variant] = { n: 0, enrolled: 0, clears: 0, deaths: 0, clearMs: 0, ratings: [] };
      }
      const s = summary[r.variant];
      s.n += 1;
      if (r.inExperiment) s.enrolled += 1;
      if (r.cleared) {
        s.clears += 1;
        s.clearMs += r.elapsedMs;
      }
      s.deaths += r.deaths;
      if (r.rating !== null) s.ratings.push(r.rating);
    }

    console.log('\nEmergent Real-Physics Results (stepPhysics @ 120Hz):');
    for (const [variant, s] of Object.entries(summary)) {
      const clearRate = ((s.clears / s.n) * 100).toFixed(1);
      const avgDeaths = (s.deaths / s.n).toFixed(2);
      const avgClearSec = s.clears > 0 ? (s.clearMs / s.clears / 1000).toFixed(1) : 'N/A';
      const avgRating = s.ratings.length > 0
        ? (s.ratings.reduce((a, b) => a + b, 0) / s.ratings.length).toFixed(2)
        : 'N/A';
      console.log(
        `  ${variant.padEnd(16)} n=${String(s.n).padStart(3)} (enrolled=${String(s.enrolled).padStart(3)}) | Clear Rate=${clearRate}% | Avg Deaths=${avgDeaths} | Avg Clear=${avgClearSec}s | Fairness=${avgRating}/5`
      );
    }
  } finally {
    await vite.close();
  }
}

main().catch((err) => {
  console.error('Real-physics simulation failed:', err);
  process.exit(1);
});
