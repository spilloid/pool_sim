# Physics Algorithm

## Simulation parameters
- `frictionCoefficient`: Rolling resistance coefficient.
- `gravityEquivalent`: Converts the friction coefficient into pixels-per-second deceleration.
- `ballRestitution`: Energy retained in ball-ball collisions.
- `cushionRestitution`: Energy retained after rail impacts.
- `stopSpeedEpsilon`: Speed threshold below which the ball is considered at rest.
- `maxShotPower`: Clamp for launch speed.
- `shotPowerScale`: Converts drag distance into launch speed.

## Frame stepping
The scene accumulates real frame time and advances the simulation using a fixed timestep of `1 / 120` seconds. This keeps motion and collision behavior more stable than using raw frame deltas directly.

## Per-step algorithm
1. Apply friction.
   - Compute current speed.
   - Reduce speed by `frictionCoefficient * gravityEquivalent * dt`.
   - Preserve direction while shrinking magnitude.
   - Snap to zero if speed drops below `stopSpeedEpsilon`.
2. Integrate position.
   - `x += vx * dt`
   - `y += vy * dt`
3. Resolve cushion collisions.
   - Clamp the ball back inside the table rectangle.
   - Flip the impacted velocity component.
   - Multiply it by `cushionRestitution`.
4. Resolve ball-ball collisions.
   - Detect overlap using center distance versus combined radii.
   - Separate the pair along the collision normal.
   - Measure relative normal velocity.
   - Apply an impulse scaled by `ballRestitution` and inverse mass.
5. Final stabilization.
   - Zero-out tiny velocities so input unlocks cleanly once the table settles.

## Shot injection
- Aim starts only when the pointer begins near the cue ball.
- Drag direction is measured from the cue ball toward the release point.
- Launch direction is the opposite of the drag vector, like pulling back a cue.
- Shot speed is `min(maxShotPower, dragDistance * shotPowerScale)`.

## V1 boundaries
- No pockets, spin, english, fouls, or rule enforcement yet.
- All balls use equal mass.
- The simulation aims for readable and fun, not tournament-grade realism.
