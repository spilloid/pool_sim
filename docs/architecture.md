# Pool Simulator Architecture

## Purpose
Build a practical pool simulator that is engineered enough to grow without turning the first milestone into a giant rules engine.

## Runtime flow
1. `src/main.ts` boots Phaser and loads `PoolScene`.
2. `PoolScene` creates a `GameSnapshot`, draws the table, and maps simulation state to display objects.
3. Pointer input becomes `ShotInput`, which is handled by `src/game/poolGame.ts`.
4. A fixed-timestep loop advances `stepPoolPhysics(...)` for deterministic-ish motion.
5. Rendering stays in Phaser while the billiards logic remains plain TypeScript.

## Module boundaries
- `src/config/gameConfig.ts`
  - Tunable table and physics coefficients.
- `src/types.ts`
  - Shared simulation contracts for balls, shots, table config, and snapshot state.
- `src/game/poolGame.ts`
  - Rack generation, cue-ball lookup, shot application, reset behavior, and shot gating.
- `src/physics/poolPhysics.ts`
  - Friction, cushion bounce, collision separation, and momentum transfer.
- `src/scenes/PoolScene.ts`
  - Phaser scene lifecycle, table art, HUD, input wiring, and syncing visuals to state.

## Design choices
- Keep the physics custom and explicit rather than hiding it behind a generic engine.
- Use coefficient-based tuning so the feel is easy to change later.
- Maintain a small service boundary between scene code and simulation code.
- Prefer readable fixed-timestep logic over clever but opaque update tricks.
