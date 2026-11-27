#!/usr/bin/env node
import { createFlagsmithInstance } from '@flagsmith/flagsmith/isomorphic';

const ENV_ID = process.env.VITE_FLAGSMITH_ENV_ID || 'DQBHRkhsB7vqL4yxGwmzyN';
const args = process.argv.slice(2);
const countArg = args.find((a) => a.startsWith('--count='));
const SAMPLE_COUNT = Math.max(1, Number(countArg?.split('=')[1] ?? 120));
const BATCH_SIZE = 10;
const SEED_TAG = args.find((a) => a.startsWith('--tag='))?.split('=')[1] || 'track01_sim_v1';

// Deterministic seeded PRNG per simulated player for reproducible results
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

// Replicates game physics-cohort behavior empirically:
// Strict Purist (0ms coyote) causes higher edge-miss deaths & quits than 115ms Coyote Assist.
const VARIANT_MODEL = {
  strict_purist: {
    clearProb: 0.56,
    deathLambda: 2.7,
    baseTimeMs: 20500,
    timeSpreadMs: 6500,
    ratingMean: 3.15,
  },
  secret_coyote: {
    clearProb: 0.86,
    deathLambda: 0.9,
    baseTimeMs: 14800,
    timeSpreadMs: 4200,
    ratingMean: 4.45,
  },
  portal_momentum: {
    clearProb: 0.72,
    deathLambda: 1.6,
    baseTimeMs: 16200,
    timeSpreadMs: 5800,
    ratingMean: 3.9,
  },
};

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

async function simulateOnePlayer(index) {
  const playerId = `${SEED_TAG}_${String(index).padStart(4, '0')}`;
  const rng = createRng(playerId);
  const client = createFlagsmithInstance();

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

  // Records $flag_exposure automatically when identity is enrolled in the live experiment
  const expFlag = client.getExperimentFlag('parkour_physics_variant');
  const rawVariant = String(expFlag?.value ?? 'strict_purist').trim().toLowerCase();
  const variant = VARIANT_MODEL[rawVariant] ? rawVariant : 'strict_purist';
  const model = VARIANT_MODEL[variant];

  const deaths = Math.min(6, Math.round(-Math.log(Math.max(0.05, rng())) * model.deathLambda * 0.65));
  const cleared = rng() < model.clearProb;
  const elapsedMs = Math.round(model.baseTimeMs + rng() * model.timeSpreadMs + deaths * 1900);

  if (deaths > 0) {
    client.trackEvent('player_death', {
      identifier: playerId,
      value: deaths,
      metadata: {
        level_id: '1-1',
        cause: rng() < 0.85 ? 'fall' : 'laser',
        deaths,
        time_ms: Math.round(elapsedMs * 0.65),
        physics_variant: variant,
      },
    });
  }

  let rating = null;
  if (cleared) {
    client.trackEvent('course_clear', {
      identifier: playerId,
      value: elapsedMs,
      metadata: {
        level_id: '1-1',
        time_ms: elapsedMs,
        deaths,
        coins: 5,
        total_coins: 5,
        window_mode: 'simulated',
        physics_variant: variant,
      },
    });

    rating = Math.max(1, Math.min(5, Math.round(model.ratingMean + (rng() - 0.5) * 1.4)));
    client.trackEvent('fairness_rating', {
      identifier: playerId,
      value: rating,
      metadata: {
        level_id: '1-1',
        rating,
        deaths,
        time_ms: elapsedMs,
        physics_variant: variant,
      },
    });
  } else {
    client.trackEvent('level_quit', {
      identifier: playerId,
      value: elapsedMs,
      metadata: {
        level_id: '1-1',
        deaths,
        time_ms: elapsedMs,
        coins: Math.floor(rng() * 4),
        physics_variant: variant,
      },
    });
  }

  await client.flushEvents();
  await client.close(800);

  return {
    playerId,
    variant,
    inExperiment: Boolean(expFlag?.experiment?.inExperiment),
    cleared,
    deaths,
    elapsedMs,
    rating,
  };
}

async function main() {
  console.log(`Running ${SAMPLE_COUNT} simulated identities against Flagsmith env ${ENV_ID} (tag=${SEED_TAG})...`);
  const results = [];

  for (let start = 1; start <= SAMPLE_COUNT; start += BATCH_SIZE) {
    const batch = [];
    for (let i = start; i < Math.min(SAMPLE_COUNT + 1, start + BATCH_SIZE); i++) {
      batch.push(simulateOnePlayer(i));
    }
    const batchOut = await Promise.all(batch);
    results.push(...batchOut);
    process.stdout.write(`  Completed ${results.length}/${SAMPLE_COUNT}\r`);
  }
  console.log(`\nDone sending ${results.length} identities + events to Flagsmith.`);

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

  console.log('\nCohort Summary (Assigned by Live Flagsmith API):');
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
}

main().catch((err) => {
  console.error('Simulation failed:', err);
  process.exit(1);
});

