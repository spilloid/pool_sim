# Pool Simulator

A Phaser-powered pool prototype built with Node.js and TypeScript. The project focuses on understandable, coefficient-driven billiards physics rather than full rule simulation.

## What is in v1
- Cue ball shot input with mouse or touch drag-and-release
- Ball-ball momentum transfer using a custom simulation step
- Cushion bounce with tunable restitution
- Six table pockets with deterministic sink logic
- Friction-based slowdown with a configurable stop threshold
- Numbered solid and stripe ball rendering
- Rack reset shortcut with `R`
- Production-style container serving via `docker compose up`

## Local development
1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the app:
   ```bash
   npm run dev
   ```
3. Open `http://localhost:5173`.

## Tests
Run the simulation test suite with:

```bash
npm test
```

## Production build
Create the static build with:

```bash
npm run build
```

## Docker Compose
Build and serve the compiled app with:

```bash
docker compose up --build
```

Then open `http://localhost:1331`.

## Project structure
- `src/scenes/PoolScene.ts`: Phaser scene, rendering, input, HUD, and fixed-timestep loop
- `src/game/poolGame.ts`: initial rack layout, shot application, reset behavior, and scene-facing helpers
- `src/physics/poolPhysics.ts`: friction, wall response, and ball-ball impulse resolution
- `docs/architecture.md`: runtime and module overview
- `docs/physics-algorithm.md`: simulation algorithm and tuning notes
