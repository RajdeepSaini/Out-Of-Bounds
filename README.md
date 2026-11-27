# Out of Bounds

**Mario-style 2D puzzle platformer where draggable windows *are* the level.** Built for Toggle Wars (Track 01: Test Something Real).

- **Live Playable App:** https://rajdeepsaini.github.io/Out-Of-Bounds/ *(auto-deployed on `main` via GitHub Actions)*
- **Flagsmith Project:** `parkour_physics_variant` (`DQBHRkhsB7vqL4yxGwmzyN`)
- **Hypothesis:** Granting invisible **`115ms` coyote time + `115ms` jump buffer** (`secret_coyote`) over `0ms` strict rules (`strict_purist`)—with identical run speed (`276 px/s`) and air acceleration (`1420`)—increases Level `1-1` completion rate and reduces fall deaths when player jump timing varies around window edges.
- **Primary Metric (`Course Clear Rate`):** **`course_clear` (`Occurrence`)** per Flagsmith `$flag_exposure`, counting quitters (`level_quit` on Exit and `pagehide`) and deaths (`player_death`) equally so results avoid rating-only survivorship bias.

## Timing-Jitter Sensitivity Sweep (`stepPhysics` @ 120Hz)

Headless bots run the real [src/game/physics.ts](src/game/physics.ts) loop on Level `1-1` (`N = 200` bots per arm per sigma, max `3` attempts) via `npm run simulate:sweep`:

| Human Timing Error (`SD`) | `strict_purist` Clear Rate (`0ms`) | `strict_purist` Avg Deaths | `secret_coyote` Clear Rate (`115ms`) | `secret_coyote` Avg Deaths | Lift |
| --- | ---: | ---: | ---: | ---: | ---: |
| **20ms** *(high precision)* | 100.0% | 0.09 | 100.0% | 0.00 | +0.0pp |
| **40ms** | 90.5% | 0.67 | 100.0% | 0.00 | +9.5pp |
| **60ms** | 72.0% | 1.32 | 100.0% | 0.07 | +28.0pp |
| **80ms** *(casual jitter)* | 47.0% | 1.99 | 100.0% | 0.21 | +53.0pp |

> *Honest scope: bots validate the Flagsmith pipeline and demonstrate the mechanism—coyote time has minimal impact when timing stays tight (`~20ms` SD) and becomes decisive past `~40ms` SD. Human player evaluation is gathered separately via a live Flagsmith Segment filter (`simulated != true` and `automated_test != true`).*

---

## Experiment Integrity & Flagsmith Setup

- **Single-Variable A/B Arms:** `strict_purist` vs. `secret_coyote` share identical speed, gravity, jump cut, and air acceleration; `portal_momentum` is retired (`0%` allocation in Flagsmith).
- **Clean Traffic Separation:** Headless bots identify with `simulated: true`, Playwright E2E intercepts `v1/events` under a fixed `e2e_playwright_runner` ID with `automated_test: true`, and offline / `DISABLE FS` sessions suppress experiment events.
- **Cohort Lock & Quit Reliability:** Cohort locks per run in [LevelPlayView.tsx](src/components/LevelPlayView.tsx), `NEW ID` stays hidden in production Settings (requires `?debug=1`), and tab closes emit `level_quit` via `pagehide` (`keepalive: true`).
- **Operational Controls** *(separate from the experiment)*: `hazard_lasers_enabled`, `max_platforms_allowed`, `window_fling_force`, `show_demo_button`, plus **Judge's Test (`DISABLE FS`)** in Settings (`2`-platform offline fallback).

## Gameplay & Local Commands

- **Rules:** Drag floating windows to bridge sky gaps (overlapping pauses physics), **collect all coins to unlock the Flagpole** (`GET COINS!`), and route around `PINNED` landmarks across `1-1` to `1-5`.
- **Controls:** `A / D` or `Arrows` move • `W / Up / Space` jump • `R` restart • Drag titlebars.

```bash
npm install
npm run dev                  # http://127.0.0.1:5173
npm run typecheck            # TypeScript strict check
npm test                     # Vitest (real ledge walk-off coyote test + goal lock + flagsmith guard)
npm run build                # Production bundle (dist/)
npm run test:e2e             # Playwright Chromium (0 popups, goal lock, cohort reveal, pagehide payload)
npm run simulate:sweep       # Reproducible stepPhysics sigma sweep (20/40/60/80ms)
npm run simulate:experiment  # Live Flagsmith ingestion run (marks simulated: true)
```
