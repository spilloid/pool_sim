# Physics Algorithm

## Simulation parameters
- `frictionCoefficient`: Rolling resistance coefficient.
- `gravityEquivalent`: Converts the friction coefficient into pixels-per-second deceleration.
- `ballRestitution`: Energy retained in ball-ball collisions.
- `cushionRestitution`: Energy retained after rail impacts.
- `stopSpeedEpsilon`: Speed threshold below which the ball is considered at rest.
- `maxShotPower`: Clamp for launch speed.
- `shotPowerScale`: Converts drag distance into launch speed.
- `pocketRadius`: Radius of each rendered table pocket.
- `pocketCaptureRadius`: Distance from a pocket center where a ball is considered pocketed.
- `pocketAutoSinkMargin`: Extra depth beyond the capture radius that guarantees a fall even if the ball arrives fast.
- `rollingSpinFactor`: Converts linear speed into target visual/physical roll spin.
- `spinDecay`: Rate at which free spin settles over time.
- `cushionSpinInfluence`: How strongly side spin changes the tangent component after a rail rebound.
- `collisionSpinTransfer`: How much tangential contact shares spin between balls.

## Frame stepping
The scene accumulates real frame time and advances the simulation using a fixed timestep of `1 / 120` seconds. This keeps motion and collision behavior more stable than using raw frame deltas directly.

## Per-step algorithm
1. Apply friction.
   - Compute current speed.
   - Reduce speed by `frictionCoefficient * gravityEquivalent * dt`.
   - Preserve direction while shrinking magnitude.
   - Snap to zero if speed drops below `stopSpeedEpsilon`.
   - Relax current spin toward a rolling target derived from speed.
   - Decay any excess spin over time.
2. Integrate position.
   - `x += vx * dt`
   - `y += vy * dt`
   - `rotation += spin * dt`
3. Resolve cushion collisions.
   - Clamp the ball back inside the table rectangle.
   - Flip the impacted velocity component.
   - Multiply it by `cushionRestitution`.
   - Add or subtract tangent velocity based on current spin, then damp the spin slightly.
4. Resolve pocket capture.
   - Test each active ball against all six pocket centers.
   - If its center moves inside `pocketCaptureRadius`, use a simple sink heuristic:
     - definitely sink when it is more than `pocketAutoSinkMargin * ballRadius` deeper than the threshold
     - otherwise sink when it is entering the pocket cleanly or has slowed enough to drop
   - Pocketed balls are marked inactive and their velocity is zeroed.
5. Resolve ball-ball collisions.
   - Detect overlap using center distance versus combined radii.
   - Separate the pair along the collision normal.
   - Measure relative normal velocity.
   - Apply an impulse scaled by `ballRestitution` and inverse mass.
   - Share a small amount of tangential velocity into spin so glancing contacts feel less dead.
6. Final stabilization.
   - Zero-out tiny velocities so input unlocks cleanly once the table settles.

## Shot injection
- Aim starts only when the pointer begins near the cue ball.
- Drag direction is measured from the cue ball toward the release point.
- Launch direction is the opposite of the drag vector, like pulling back a cue.
- Shot speed is `min(maxShotPower, dragDistance * shotPowerScale)`.

## Pocket behavior baseline
- Six pockets are positioned at the four corners and the two side middles.
- Pocketing removes the ball from future simulation and collision checks.
- The cue ball is allowed to pocket for now; no scratch or ball-in-hand rules are enforced yet.
- The capture rule is intentionally readable instead of tournament-grade: once a ball center travels at least `0.25 * ballRadius` deeper than the capture threshold, it definitely drops.

## Visual baseline
- Table art shows pocket openings as black circles inset into the rails.
- Balls render with a dark stroke, centered number badge, and either a solid fill or a stripe band.
- Ball skins rotate with motion so stripes and numbers visibly roll across the table.
- Pocketed balls should disappear with a lightweight sink/fade treatment rather than a complicated 3D drop.

## V1 boundaries
- No aimed cue-tip english input, masse, fouls, or rule enforcement yet.
- All balls use equal mass.
- The simulation aims for readable and fun, not tournament-grade realism.
