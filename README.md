# Out of Bounds

**A Mario-style 2D browser parkour platformer where OS pop-up windows *are* the level platforms.**  
Built for **Toggle Wars — Flagsmith Experimentation Hackathon (Track 01: Test Something Real)**.

Start from a classic overworld Title Screen and World 1 Select (`1-1` to `1-5`), then launch into a level: the main browser tab becomes the animated overworld sky background while each level piece opens in its own fixed-geometry pop-up window (`START`, bridges, spring pads, laser gates, `GOAL`). Drag pop-up windows around your desktop to connect jumps, keep every window strictly separated (**overlapping windows automatically pause the game** until separated), and play seamlessly with keyboard forwarding across windows or the built-in **In-Page Simulated Windows** fallback.

---

## How & Where Flagsmith Is Used (Track 01)

Flagsmith runs cleanly under the hood without cluttering the game UI (`src/game/flagsmith.ts` + Settings cog):

- **Initialization & Subject Identity:** Initializes `@flagsmith/flagsmith` (`enableAnalytics: true`, `enableEvents: true`) with Environment Key `DQBHRkhsB7vqL4yxGwmzyN` (via `.env` `VITE_FLAGSMITH_ENV_ID` or in-app Settings override) and calls `flagsmith.identify(playerId)`.
- **Live Feature Toggle (`show_demo_button`):** Evaluated live via `hasFeature('show_demo_button')` to gate the Title Screen `[DEMO]` auto-arrange showcase button.
- **Track 01 Experiment (`parkour_physics_variant`):** Blindly splits players across:
  - `strict_purist`: `0ms` coyote time, `0ms` jump buffer, `0` drag-fling.
  - `secret_coyote`: `110ms` coyote time, `110ms` jump buffer.
  - `portal_momentum`: window drag fling inertia + mid-air momentum boost.
- **Remote Config Knobs:**
  - `max_platforms_allowed` (`2`–`6`): dynamically caps active window pieces per level.
  - `window_fling_force`: scales velocity imparted by dragging windows.
  - `hazard_lasers_enabled`: toggles pulsed laser hazards live.
- **Telemetry & Blind Reveal:** Fires `course_clear`, `player_death`, `level_quit`, and `fairness_rating` (`1`–`5` submitted inside `CourseClearModal` **before** revealing the hidden physics cohort) with `flushEvents()`.
- **The Judge's Test:** Use `DISABLE FS` in Settings (or disconnect/clear key) to switch immediately into strict offline limits (`2` platforms max, `0` fling, hazards disabled, `strict_purist`).

---

## Controls & Running Locally

- **Move:** `A / D` or `Arrow Left / Arrow Right`
- **Jump:** `W / Arrow Up / Space`
- **Restart Level:** `R`
- **Drag Platforms:** Drag browser popup windows (or window titlebars in In-Page mode) without overlapping

```bash
npm install
npm run dev      # http://127.0.0.1:5173
```

### Verification Commands

```bash
npm run typecheck
npm test
npm run build
npm run test:e2e
```
