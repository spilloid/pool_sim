# Pool Simulator Architecture

## Purpose
Build a practical pool simulator that is engineered enough to grow without turning the first milestone into a giant rules engine.

## Runtime flow
1. `src/main.ts` boots Phaser and loads `PoolScene`.
2. `PoolScene` creates a `GameSnapshot`, draws the table, and maps simulation state to display objects.
3. Pointer input becomes `ShotInput`, which is handled by `src/game/poolGame.ts`.
4. `src/game/poolGame.ts` also resolves turn outcomes, suit assignment, score, and AI shot planning once a shot settles.
5. A fixed-timestep loop advances `stepPoolPhysics(...)` for deterministic-ish motion.
6. Pocket state changes stay in the shared snapshot so rendering can animate sink/fade transitions without embedding game rules in Phaser objects.
7. Rendering stays in Phaser while the billiards logic remains plain TypeScript.

## Module boundaries
- `src/config/gameConfig.ts`
  - Tunable table, pocket, and physics coefficients.
- `src/types.ts`
  - Shared simulation contracts for balls, pockets, shots, table config, and snapshot state.
- `src/game/poolGame.ts`
  - Rack generation, cue-ball lookup, shot application, reset behavior, AI planning, and turn resolution.
- `src/physics/poolPhysics.ts`
  - Friction, pocket capture, cushion bounce, collision separation, and momentum transfer.
- `src/scenes/PoolScene.ts`
  - Phaser scene lifecycle, menu overlays, HUD, input wiring, AI turn orchestration, ball skinning, and syncing visuals to state.

## Design choices
- Keep the physics custom and explicit rather than hiding it behind a generic engine.
- Use coefficient-based tuning so the feel is easy to change later.
- Maintain a small service boundary between scene code and simulation code.
- Keep rules and AI heuristics lightweight and explicit so they are easy to tune with tests.
- Prefer readable fixed-timestep logic over clever but opaque update tricks.
