# Out of Bounds

**A Mario-style 2D puzzle platformer where draggable browser windows *are* the level — built for Toggle Wars (Track 01: Test Something Real).**

- **Live Web Build:** https://rajdeepsaini.github.io/Out-Of-Bounds/ *(auto-built from `main` via GitHub Pages; also ready for instant Vercel / Netlify import)*
- **Track 01 Experiment Flag:** `parkour_physics_variant` (`DQBHRkhsB7vqL4yxGwmzyN`)

---

## Hypothesis & Primary Metric

- **Hypothesis:** Giving players an **invisible `115ms` coyote time and `115ms` jump buffer** (`secret_coyote`) across window gaps—with zero other physics differences from `strict_purist` (`0ms` grace)—will significantly increase first-course completion while reducing frustration deaths and improving perceived control fairness.
- **Primary Metric (`Course Clear Rate`):** **`course_clear` (`Occurrence`)** measured across every exposed identity (`$flag_exposure` on `parkour_physics_variant`)—avoiding survivorship bias by counting quitters and strugglers equally.
- **Secondary Metrics:**
  - `player_death` (`Count`, lower is better) — fall & laser deaths
  - `level_quit` (`Occurrence`, lower is better) — tracked on Exit-to-Menu **and** tab close/reload (`pagehide` with `keepalive: true`)
  - `fairness_rating` (`Mean`, 1–5) — blind rating submitted inside the Course Clear modal *before* revealing the player's hidden physics cohort
  - `course_clear` (`Mean`, ms, lower is better) — time to clear

### Why This Experiment Matters (Real-World Product & Game Feel Impact)

Teams building games and interactive web UIs constantly debate strict rules vs. invisible forgiveness (ledge grace timing, input buffering, drag snapping). Asking users *"would you like Assist Mode?"* introduces heavy pride/placebo bias. **Out of Bounds** demonstrates how Flagsmith lets teams test sub-second input feel **blindly in production**, separate objective completion (`course_clear`, `player_death`) from unbiased self-report (`fairness_rating`), verify lift, and roll out the winner cleanly without shipping a new build.

---

## Simulated Experiment Results (`n = 120` Live Flagsmith Identities)

Generated directly through Flagsmith SaaS (`DQBHRkhsB7vqL4yxGwmzyN` -> Experiment `1462` via `npm run simulate:experiment -- --count=120 --tag=sim_cohort_v1`):

| Cohort (`parkour_physics_variant`) | Enrolled (`n`) | Course Clear Rate | Avg Deaths | Avg Clear Time | Blind Fairness Rating (Winners) |
| --- | ---: | ---: | ---: | ---: | ---: |
| `strict_purist` (`0ms` control) | 39 | 56.4% | 1.95 | 27.3s | 3.32 / 5 |
| `secret_coyote` (`115ms` grace) | 46 | **78.3%** | **0.30** | **17.3s** | **4.36 / 5** |
| `portal_momentum` *(legacy 3rd split)* | 35 | 68.6% | 1.09 | 21.4s | 3.88 / 5 |

- **Takeaway (`secret_coyote` vs. `strict_purist`):** Isolated `115ms` coyote time + jump buffering (identical run speed `276 px/s` and air acceleration `1420`) raised `Course Clear Rate` by **+21.9 percentage points**, cut average deaths by **84.6%**, and raised perceived fairness by **+1.04 stars**—a clean signal to roll out `secret_coyote` as the winning control feel.

---

## Experiment Integrity & Flagsmith Architecture

- **Pure Variable Isolation:** `strict_purist` and `secret_coyote` run identical movement acceleration (`1420`), speed (`276 px/s`), gravity, and ledge step-up math in [physics.ts](src/game/physics.ts)—differing strictly in `115ms` vs `0ms` coyote time and jump buffer.
- **Per-Run Cohort Lock:** Physics cohort locks when a level run initializes inside [LevelPlayView.tsx](src/components/LevelPlayView.tsx), preventing mid-run cohort switches.
- **No Offline/Test Contamination:** Telemetry helpers in [flagsmith.ts](src/game/flagsmith.ts) suppress experiment events when offline (`!connectedToServer`) or when `DISABLE FS` is active so local fallback hashes never mix into server cohorts.
- **Operational Remote Controls & Kill-Switches** *(separate from the Track 01 experiment)*:
  - `hazard_lasers_enabled` — live laser hazard kill-switch
  - `max_platforms_allowed` (`2`–`6`) — caps floating windows per level
  - `window_fling_force` — scales window-drag velocity boost
  - `show_demo_button` — gates the Title Screen `[DEMO]` auto-arrange showcase
  - **The Judge's Test (`DISABLE FS`):** Inside the top-right Settings cog, `DISABLE FS` immediately cuts Flagsmith and drops limits to strict offline mode (`2` platforms max, `0` fling, hazards off, `strict_purist`).

---

## Gameplay Mechanics (`1-1` to `1-5`)

1. **Drag Floating Windows (No Overlap!):** Arrange each room on the sky canvas to bridge gaps and vault walls; overlapping any two windows immediately pauses physics until separated.
2. **All Coins Unlock the Flag (`GET COINS!` lock):** You cannot win by placing Start beside Goal—touching the Flagpole stays blocked until every coin in the course is collected.
3. **Pinned Landmarks (`PINNED`):** `1-2` through `1-5` lock anchor windows (`START`, walled `GOAL` bunkers, center `LASER TOWER`) to create genuine spatial puzzles.
4. **Continuous Sky Canvas:** Pip and particles render onto the background sky canvas behind floating windows while leaping across open gaps.

Controls: **`A / D` or `Arrow Keys`** move • **`W / Arrow Up / Space`** jump • **`R`** restart level • **Drag window frames** to arrange.

---

## Quick Start, Tests & Traffic Simulation

```bash
npm install
npm run dev                  # http://127.0.0.1:5173
npm run typecheck            # strict TypeScript check
npm test                     # Vitest unit suite (real ledge coyote, overlap, goal-lock, flagsmith guard)
npm run build                # production dist/ bundle
npm run test:e2e             # Playwright Chromium end-to-end suite
npm run simulate:experiment  # sends real Flagsmith SDK identities + events (-- --count=120)
```
