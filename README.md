# Out of Bounds

**Mario-style 2D puzzle platformer where draggable windows *are* the level.** Built for Toggle Wars (Track 01: Test Something Real).

- **Live Playable App:** https://rajdeepsaini.github.io/Out-Of-Bounds/ *(auto-deployed on `main` via GitHub Actions)*
- **Flagsmith Project:** `parkour_physics_variant` (`DQBHRkhsB7vqL4yxGwmzyN`)
- **Hypothesis:** Granting invisible **`115ms` coyote time + `115ms` jump buffer** (`secret_coyote`) over `0ms` strict rules (`strict_purist`)—with identical run speed (`276 px/s`) and air acceleration (`1420`)—increases level completion without alerting players or changing difficulty perception.
- **Primary Metric (`Course Clear Rate`):** **`course_clear` (`Occurrence`)** per Flagsmith `$flag_exposure`, counting quitters (`level_quit` on Exit and `pagehide`) and deaths (`player_death`) equally so results have zero survivorship bias.

## Real-Physics Headless Results (`n = 120` Flagsmith Identities)

Run by [simulate-experiment.mjs](scripts/simulate-experiment.mjs) executing the actual `120Hz` game engine (`stepPhysics` in [src/game/physics.ts](src/game/physics.ts)) across Level `1-1` (`3` attempts max before quit, Gaussian reaction jitter `SD = 60ms`, `simulated: true` trait set on identities):

| Cohort (`parkour_physics_variant`) | `n` (Live Enrolled) | Course Clear Rate | Avg Deaths | Avg Clear Time | Fairness Rating (Winners) |
| --- | ---: | ---: | ---: | ---: | ---: |
| `strict_purist` (`0ms` control) | 36 | 30.6% | 2.25 | 5.8s | 4.45 / 5 |
| `secret_coyote` (`115ms` grace) | 42 | **100.0%** | **0.02** | **2.6s** | **4.98 / 5** |
| `portal_momentum` *(legacy 3rd split — set to `0%` in Flagsmith)* | 42 | 4.8% | 2.90 | 3.4s | 4.00 / 5 |

> *These numbers emerge directly from `stepPhysics` edge-timing outcomes (zero hardcoded per-variant probabilities) to validate the end-to-end Flagsmith pipeline alongside human playtesting.*

---

## Experiment Integrity & Flagsmith Usage

- **Pure 2-Arm Variable (`strict_purist` vs. `secret_coyote`):** Identical speed, gravity, jump cut, and air acceleration; only coyote time + jump buffer (`0ms` vs `115ms`) differ.
- **Cohort Protection:** Cohort locks per level run (`lockedVariantRef`), `NEW ID` is hidden in normal Settings (enabled only via `?debug=1`), and offline / `DISABLE FS` runs never emit experiment events.
- **Tab-Close Quit Delivery:** Leaving mid-run fires `level_quit` on `pagehide` (`keepalive: true` -> HTTP `202` verified against `events.api.flagsmith.com/v1/events`).
- **Operational Controls** *(separate from the experiment)*: `hazard_lasers_enabled`, `max_platforms_allowed`, `window_fling_force`, `show_demo_button`, plus **Judge's Test (`DISABLE FS`)** in Settings (falls back to strict `2`-platform offline mode).

## Gameplay & Local Commands

- **Puzzle Rules:** Drag floating windows to bridge gaps (overlapping pauses physics), **collect every coin to unlock the Flagpole** (`GET COINS!` anti-cheese), and route around `PINNED` rooms across `1-1` to `1-5`.
- **Controls:** `A / D` or `Arrows` move • `W / Up / Space` jump • `R` restart • Drag window titlebars.

```bash
npm install
npm run dev                  # http://127.0.0.1:5173
npm run typecheck            # TypeScript strict check
npm test                     # Vitest (real ledge walk-off coyote test + goal lock + flagsmith guard)
npm run build                # Production bundle (dist/)
npm run test:e2e             # Playwright Chromium (0 popups, goal lock, cohort reveal, pagehide 202)
npm run simulate:experiment  # Real stepPhysics headless bots -> Flagsmith (-- --count=120)
```
