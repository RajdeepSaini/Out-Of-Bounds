# Out of Bounds

**A Mario-style 2D puzzle platformer where draggable browser windows *are* the level.**  
Built for **Toggle Wars — Flagsmith Experimentation Hackathon (Track 01: Test Something Real)**.

Start from a classic overworld Title Menu and World 1 Select (`1-1` to `1-5`), then arrange floating windows on the sky canvas to connect walkable paths, vault high walls with springs, and dodge pulsed lasers—**without letting any two windows overlap** (overlapping pauses gameplay until separated) and while **collecting every coin in the level to unlock the Goal Flag** around **Pinned** anchor rooms. As Pip leaps from window to window, watch the jump arc carry cleanly across the open sky background behind the frames.

---

## Puzzle Mechanics & Levels (`1-1` to `1-5`)

- **All Coins Unlock the Flag:** Touching the Goal Flag early won’t end the course (`GET COINS!` lock indicator)—players must route their windows through every coin room.
- **Pinned Landmarks (`PINNED`):** Levels `1-2` through `1-5` anchor key rooms (`START`, walled `GOAL` bunkers, center `LASER TOWER`) so you cannot drag the Goal next to Start—you must solve tight spatial puzzles around them.
- **No Overlapping Allowed:** Any AABB window intersection immediately pauses physics with an `OVERLAP DETECTED` warning until windows are separated.

---

## How & Where Flagsmith Is Used (Track 01)

Flagsmith runs cleanly under the hood without cluttering gameplay (`src/game/flagsmith.ts` + Settings cog):

- **Initialization & Subject Identity:** Initializes `@flagsmith/flagsmith` (`enableAnalytics: true`, `enableEvents: true`) with Environment Key `DQBHRkhsB7vqL4yxGwmzyN` (via `.env` `VITE_FLAGSMITH_ENV_ID` or Settings override) and calls `flagsmith.identify(playerId)`.
- **Live Feature Toggle (`show_demo_button`):** Evaluated live via `hasFeature('show_demo_button')` to gate the Title Screen `[DEMO]` auto-arrange showcase button.
- **Track 01 Experiment (`parkour_physics_variant`):** Blindly splits players across:
  - `strict_purist`: `0ms` coyote time, `0ms` jump buffer, `0` drag-fling.
  - `secret_coyote`: `115ms` coyote time, `115ms` jump buffer.
  - `portal_momentum`: `75ms` grace + window drag fling inertia + mid-air boost.
- **Remote Config Knobs:**
  - `max_platforms_allowed` (`2`–`6`): dynamically caps active window pieces per level.
  - `window_fling_force`: scales velocity imparted by dragging windows.
  - `hazard_lasers_enabled`: toggles pulsed laser hazards live.
- **Telemetry & Blind Reveal:** Fires `course_clear`, `player_death`, `level_quit`, and `fairness_rating` (`1`–`5` submitted inside `CourseClearModal` **before** revealing the hidden physics cohort) with `flushEvents()`.
- **The Judge's Test:** Click `DISABLE FS` inside Settings to immediately apply strict offline constraints (`2` platforms max, `0` fling, hazards disabled, `strict_purist`).

---

## Controls & Verification

- **Move:** `A / D` or `Arrow Left / Arrow Right`
- **Jump:** `W / Arrow Up / Space`
- **Restart Level:** `R`
- **Arrange Course:** Drag movable window frames without overlapping

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run typecheck
npm test
npm run build
npm run test:e2e
```
