# Pool Simulator

A Phaser-powered pool prototype built with Node.js and TypeScript. The project focuses on understandable, coefficient-driven billiards physics rather than full rule simulation.

## What is in v1
- Cue ball shot input with mouse or touch drag-and-release
- Ball-ball momentum transfer using a custom simulation step
- Cushion bounce with tunable restitution
- Six table pockets with deterministic sink logic
- Friction-based slowdown with a configurable stop threshold
- Numbered solid and stripe ball rendering
- Click/touch new-game menu for player-break or AI-break matches
- Basic solids/stripes turn rules with on-screen score and turn state
- Simple AI opponent that picks physical shot lines toward pockets, with a 50/50 chance to choose a progress-making attempt
- `R` opens the new-game menu
- Production-style container serving via `docker compose up`

## Local development
1. Install dependencies:
   ```bash
   npm ci
   ```
2. Start the app:
   ```bash
   npm run dev
   ```
3. Open `http://127.0.0.1:5173`.

Development and preview bind to loopback. See the [Vite security review](docs/security/CVE-2026-140097.md) for upgrade and verification steps.

## Tests
Run the simulation test suite with:

```bash
npm test
```

## Production build
Create the GitHub Pages-ready static build in `/docs` with:

```bash
npm run build
```

The build keeps the markdown files already in `docs/` and writes the app entrypoint to `docs/index.html` with relative asset paths so GitHub Pages can serve it from the repository's `/docs` folder.

## Docker Compose
Build and serve the compiled app with:

```bash
docker compose up --build
```

Then open `http://localhost:1331`.

## Project structure
- `src/scenes/PoolScene.ts`: Phaser scene, rendering, input, HUD, and fixed-timestep loop
- `src/game/poolGame.ts`: rack layout, turn resolution, AI planning, shot application, and match helpers
- `src/physics/poolPhysics.ts`: friction, wall response, and ball-ball impulse resolution
- `docs/architecture.md`: runtime and module overview
- `docs/physics-algorithm.md`: simulation algorithm and tuning notes

## Release 1.0.1

This release fixes the GitHub Pages asset references and includes the [Vite security patch](docs/security/CVE-2026-140097.md). Build with Node 22 and the committed lockfile. The updated Vitest runner replaces the old Tinypool dependency.

Use a modern Docker Compose implementation that accepts `pull_policy: build`. Check with `docker compose config` before deploying. A plain `docker compose up -d` now rebuilds the image from the checkout, using cached build layers when their inputs are unchanged. The Dockerfile builds on Node 22 and serves only the compiled app with nginx 1.30.9.

After a build, check that the JavaScript and CSS paths in `docs/index.html` resolve to files under `docs/assets/`. Compare these files with the output of `npm run build -- --outDir dist`. After deploying, verify both asset requests in the browser. If deployment fails, keep serving the last verified static bundle and investigate before replacing it.
